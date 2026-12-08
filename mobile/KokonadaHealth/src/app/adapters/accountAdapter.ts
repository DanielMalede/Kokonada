// The account adapter (B3 P9 charter §1 "Ports and adapters", §2 "Pinned and unchanged" and C-P9-2, §4; P5
// §0.4 and §0.5). It implements AccountPort over the existing clients:
//   · identity ........ GET /api/auth/me (apiClient)
//   · withdraw ........ onConsentWithdrawn (the local feed stops first, MB-049), then consentApi.withdrawConsent;
//                       a lost or refused answer re-reads consentApi.fetchConsentStatus
//   · delete .......... profileController.deleteAccount (DELETE /api/auth/account, server-first; C9's teardown on
//                       a 2xx); a lost or refused answer re-reads /me against hasSession() (RA-117)
//   · logout .......... profileController.logout (POST /api/auth/logout best effort, then C9's teardown)
//   · export .......... GET /api/auth/account/export with the Bearer header only, streamed by the native file
//                       module (C-P9-2). This build has no such module, so export reads `unavailable`.
//   · contact, reader . Linking.openURL('mailto:…') only; ShellLinksPort.openLegalDoc.
//
// Every call captures the session epoch and the uid when it starts and settles `abandoned` when either moved
// (§0.4). Every call is bounded by T_timeout (§0.5), a withdrawal then re-reading the status; the deletion by the API
// client's own 60 s erasure deadline, which T_timeout must not undercut (RA-4), with a safety bound above it.
// Nothing here logs.

import type { AccountPort, DeleteOutcome, ExportOutcome, IdentityRead, WithdrawOutcome } from '../ports/account.ts';
import type { Unsubscribe } from '../ports/common.ts';
import type { LegalDocName } from '../ports/shell.ts';

/** (REG-050, DEC-194 item 22) The privacy contact, bound. TASKS: it belongs in src/legal/legalLinks.ts. */
export const PRIVACY_CONTACT = 'privacy@kokonada.com';

/** T_timeout (P5 §0.5). */
export const T_TIMEOUT_MS = 30_000;
/** Above apiClient's ERASURE_TIMEOUT_MS (60 s), so the client's own deadline always settles first. */
const ERASURE_BOUND_MS = 65_000;

type Answer<T> = { ok: true; data: T } | { ok: false; status?: number; error: string };

interface MeBody {
  readonly displayName?: unknown;
  readonly email?: unknown;
}

interface ConsentBody {
  readonly granted: boolean;
}

/** (C-P9-2) The native file module's result. `status` is the HTTP status of a refused GET, null when none arrived. */
export type NativeExportResult =
  | { readonly kind: 'saved' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'writeFailed' }
  | { readonly kind: 'tooLarge' }
  | { readonly kind: 'failed'; readonly status: number | null };

/**
 * (C-P9-2, planned `ExportFileModule.kt`) ACTION_CREATE_DOCUMENT, then the GET streamed into the chosen
 * document. The token travels as a header value, never in the URL (T2). JS never sees the body.
 */
export interface ExportFileModule {
  save(request: { readonly url: string; readonly authorization: string; readonly suggestedName: string; readonly inactivityMs: number }): Promise<NativeExportResult>;
  /** Stops the stream and deletes any file it created (RA-118). */
  cancel(): void;
}

export interface AccountAdapterDeps {
  getMe(): Promise<Answer<MeBody>>;
  stopFeed(): Promise<void>;
  withdraw(): Promise<Answer<ConsentBody>>;
  consentStatus(): Promise<Answer<ConsentBody>>;
  /** Server-first: the local teardown has run when this answers ok. */
  deleteAccount(): Promise<Answer<unknown>>;
  /** Best-effort server logout, then the local teardown. */
  logout(): Promise<void>;
  hasSession(): boolean;
  sessionEpoch(): number;
  uid(): string | null;
  accessToken(): string | null;
  readonly exportUrl: string;
  readonly exportFile: ExportFileModule | null;
  openURL(url: string): Promise<unknown>;
  openLegalDoc(doc: LegalDocName): void;
  onSessionEnded(listener: () => void): Unsubscribe;
  readonly boundMs?: number;
}

const TIMED_OUT = Symbol('timedOut');

function within<T>(ms: number, p: Promise<T>): Promise<T | typeof TIMED_OUT> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(TIMED_OUT), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(TIMED_OUT); },
    );
  });
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null);

export function createAccountAdapter(deps: AccountAdapterDeps): AccountPort {
  const bound = deps.boundMs ?? T_TIMEOUT_MS;
  const stamp = () => ({ epoch: deps.sessionEpoch(), uid: deps.uid() });
  const moved = (s: { epoch: number; uid: string | null }) => deps.sessionEpoch() !== s.epoch || deps.uid() !== s.uid;

  /** Granted false on the server, by a fresh read; null when it cannot tell. */
  async function withdrawnOnServer(): Promise<boolean | null> {
    const res = await within(bound, deps.consentStatus());
    if (res === TIMED_OUT || !res.ok) return null;
    return res.data.granted === false;
  }

  return {
    privacyContact: PRIVACY_CONTACT,

    async identity(): Promise<IdentityRead> {
      const s = stamp();
      const res = await within(bound, deps.getMe());
      if (moved(s)) return { kind: 'abandoned' };
      if (res === TIMED_OUT || (!res.ok && res.status === undefined)) return { kind: 'unreachable' };
      if (!res.ok) return { kind: 'failed' };
      return { kind: 'loaded', identity: { displayName: str(res.data.displayName), email: str(res.data.email) } };
    },

    async revokeHealthConsent(): Promise<WithdrawOutcome> {
      const s = stamp();
      await within(bound, deps.stopFeed());
      const res = await within(bound, deps.withdraw());
      if (moved(s)) return { kind: 'abandoned' };
      if (res !== TIMED_OUT && res.ok && res.data.granted === false) return { kind: 'done' };
      const withdrawn = await withdrawnOnServer();
      if (moved(s)) return { kind: 'abandoned' };
      return withdrawn === true ? { kind: 'done' } : { kind: 'failed' };
    },

    async deleteAccount(): Promise<DeleteOutcome> {
      const s = stamp();
      const res = await within(ERASURE_BOUND_MS, deps.deleteAccount());
      if (res !== TIMED_OUT && res.ok) return { kind: 'deleted' };
      if (moved(s) && deps.hasSession()) return { kind: 'abandoned' };
      // RA-117: a dead session after a lost answer is a deletion the server finished.
      if (deps.hasSession()) {
        const me = await within(bound, deps.getMe());
        if (me !== TIMED_OUT && me.ok) return { kind: 'failed' };
        if (deps.hasSession()) return { kind: 'failed' };
      }
      await deps.logout().catch(() => undefined);
      return { kind: 'deleted' };
    },

    async exportData(): Promise<ExportOutcome> {
      const file = deps.exportFile;
      if (file === null) return { kind: 'unavailable' };
      const token = deps.accessToken();
      if (token === null || !deps.hasSession()) return { kind: 'failed', reason: 'network' };
      const s = stamp();
      let abandoned = false;
      const stop = deps.onSessionEnded(() => {
        if (abandoned) return;
        abandoned = true;
        file.cancel();
      });
      try {
        const res = await file.save({ url: deps.exportUrl, authorization: `Bearer ${token}`, suggestedName: 'kokonada-data.json', inactivityMs: bound });
        if (abandoned || moved(s)) return { kind: 'abandoned' };
        switch (res.kind) {
          case 'saved':
          case 'cancelled':
            return { kind: res.kind };
          case 'writeFailed':
            return { kind: 'failed', reason: 'write' };
          case 'tooLarge':
            return { kind: 'failed', reason: 'tooLarge' };
          default:
            return { kind: 'failed', reason: res.status === 429 ? 'busy' : 'network' };
        }
      } catch {
        return abandoned || moved(s) ? { kind: 'abandoned' } : { kind: 'failed', reason: 'network' };
      } finally {
        stop();
      }
    },

    async logout(): Promise<void> {
      await deps.logout().catch(() => undefined);
    },

    async openPrivacyContact(): Promise<boolean> {
      try {
        await deps.openURL(`mailto:${PRIVACY_CONTACT}`);
        return true;
      } catch {
        return false;
      }
    },

    openLegalDoc(doc) {
      deps.openLegalDoc(doc);
    },
  };
}

/**
 * The production adapter, bound to the app's singletons. The composition root (P1's AppRoot) calls it once
 * and passes its ShellLinksPort.openLegalDoc. Required lazily, so a test of createAccountAdapter loads none of
 * the native clients.
 */
export function createAppAccountAdapter(links: { openLegalDoc(doc: LegalDocName): void }): AccountPort {
  /* eslint-disable @typescript-eslint/no-require-imports -- required lazily, so a test of the pure factory loads no native client */
  const { Linking, NativeModules } = require('react-native') as typeof import('react-native');
  const { apiGet } = require('../../net/apiClient') as typeof import('../../net/apiClient');
  const { BACKEND_URL } = require('../../health/config') as typeof import('../../health/config');
  const consentApi = require('../../health/consentApi') as typeof import('../../health/consentApi');
  const { onConsentWithdrawn } = require('../../health/healthLaneServices') as typeof import('../../health/healthLaneServices');
  const { profileController } = require('../../experience/profile/profileServices') as typeof import('../../experience/profile/profileServices');
  const { authSession } = require('../../auth/session') as typeof import('../../auth/session');
  const { getCurrentUserId } = require('../../auth/currentUser') as typeof import('../../auth/currentUser');
  /* eslint-enable @typescript-eslint/no-require-imports */
  const native = (NativeModules as Record<string, unknown>).KokonadaExportFile as ExportFileModule | undefined;
  return createAccountAdapter({
    getMe: () => apiGet<MeBody>('/api/auth/me'),
    stopFeed: () => onConsentWithdrawn(),
    withdraw: () => consentApi.withdrawConsent(),
    consentStatus: () => consentApi.fetchConsentStatus(),
    deleteAccount: () => profileController.deleteAccount(),
    logout: () => profileController.logout(),
    hasSession: () => authSession.hasSession(),
    sessionEpoch: () => authSession.sessionEpoch(),
    uid: () => getCurrentUserId(),
    accessToken: () => authSession.getAccessToken(),
    exportUrl: `${BACKEND_URL}/api/auth/account/export`,
    exportFile: native ?? null,
    openURL: (url) => Linking.openURL(url),
    openLegalDoc: (doc) => links.openLegalDoc(doc),
    onSessionEnded: (listener) => authSession.subscribe(() => listener()),
  });
}
