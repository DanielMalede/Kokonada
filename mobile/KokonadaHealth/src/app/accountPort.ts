// The production AccountPort: Google sign-in over src/auth/, and the e-mail accounts (emailCalls.ts, H-30 to H-40; the store
// offers them only while EMAIL_ACCOUNTS_ENABLED is on, flags.ts, and the server answers 404 while its own flag is off). Google's own step
// and the backend exchange (H-51) run through googleStep() and exchangeGoogle(); the session pair is installed into
// the one AuthSession token plane, which the socket and the REST client read. Step-up, deletion, "sign out every other
// phone" and the export are accountCalls.ts over accountApi (H-42 to H-49). The methods the server has no route
// for (held health data) are left out, so the store answers 'unavailable'; a sentence report goes through the moments client (H-13).
//
// The sign-in carries this phone's installation (H-34: src/auth/installationProof.ts), and the erase token it brings goes
// straight to the native outbox. A phone that cannot sign still signs in; it holds no erase token, so a deletion made with
// no network is refused there and the store says so.
//
// TODO(track 6, H-51; integration): the exchange carries `ageAttestation`, `ageConsent` and `terms` only when the
// age check and the terms screens hand them over (ExchangeSends); until the coordinator reconciles that wire this adapter
// sends none, and a server that requires them answers `attestationRequired` / `termsOutdated`, which the sign-in screen
// shows as its own lines. The e-mail routes have no such fields (http.md H-30 to H-37), so nothing is sent there either.
import { authSession } from '../auth/session';
import { handleRevoked } from '../auth/authSession';
import { apiClient } from '../net/apiClient';
import { currentUserStore } from '../auth/currentUser';
import { exchangeGoogle, googleConfirm, googlePick, googleStep, signOut as googleSignOut, type KokonadaUser } from '../auth/auth';
import { accountApi } from '../auth/accountApi';
import { googleAccount, installationProof } from '../auth/installationProof';
import { createAccountCalls } from './accountCalls';
import { createEmailCalls } from './emailCalls';
import { exportKeeper } from './exportFiles';
import { newId } from './ids';
import { thisPhone } from './thisPhone';
import type { Lang, StrKey } from '../i18n/v3/t';
import { previousPhoneOf } from '../state/v3/previousPhone';
import type { AccountPort, AccountSession, GoogleFailKind, GoogleOutcome } from '../state/v3/accountPort';

const FAIL_KINDS: readonly GoogleFailKind[] = [
  'network', 'playServices', 'noAccount', 'noEmail', 'rateLimited', 'rejected', 'server', 'unknown',
  'termsOutdated', 'attestationRequired', 'emailHasPassword',
];
const asKind = (k: string): GoogleFailKind => (FAIL_KINDS as readonly string[]).includes(k) ? (k as GoogleFailKind) : 'unknown';

/** Spec r12: the first 24 h after this phone signed in. The server names no such time, so it runs from the session record's. */
const NEW_PHONE_MS = 24 * 3_600_000;
export const newPhoneUntilOf = (signedInAt: number | null): string | null => (signedInAt === null ? null : new Date(signedInAt + NEW_PHONE_MS).toISOString());
/** The server's own logout is waited for this long; the phone signs out whatever it answers. */
const LOGOUT_WAIT_MS = 3_000;

/** The name the server holds, or null when it holds none. */
export const nameOf = (u: { displayName?: unknown }): string | null => (typeof u.displayName === 'string' && u.displayName.trim() ? u.displayName.trim() : null);

/** Which kind of account it is, as the server says it: `googleLinked` comes with an email account only (http.md H-31, H-69). */
export const kindOf = (googleLinked: unknown): Pick<AccountSession, 'kind' | 'googleLinked'> =>
  (typeof googleLinked === 'boolean' ? { kind: 'email', googleLinked } : { kind: 'google' });

const sessionOf = (u: KokonadaUser, at: number): AccountSession => {
  const previousPhone = previousPhoneOf(u);
  return { id: u.id, ...kindOf(u.googleLinked), email: u.email, newPhoneUntil: newPhoneUntilOf(at), name: nameOf(u), ...(previousPhone ? { previousPhone } : {}) };
};

/**
 * `known`: the account the app already holds a session for (signed in before this store, through the v2 flow or a
 * launch that restored it; src/app/sessionWatch.ts). The port answers it until it signs in or out itself.
 * `beforeShown`: runs once the session is installed and before the app is told who signed in (the mount looks up there
 * where the new store starts); it never fails a sign-in; `toast`: what an e-mail sign-in says there. `lang`: the language the app speaks now, for the export's page.
 */
export function googleAccountPort(known: () => AccountSession | null = () => null, beforeShown?: (accountId: string, toast?: StrKey) => Promise<void>, lang: () => Lang = () => 'he'): AccountPort {
  let current: AccountSession | null = null;
  let own = false;
  const session = () => (own ? current : known());
  return {
    session,
    ...createAccountCalls({
      api: accountApi, phone: thisPhone, session, newId, now: () => new Date(), confirmGoogle: googleConfirm, pickGoogle: googlePick, ...exportKeeper(lang),
      googleLinked(id, on) {
        if (current?.id === id) current = { ...current, googleLinked: on };
        const user = currentUserStore.getState().user;
        if (user?.id === id) currentUserStore.getState().setUser({ ...user, googleLinked: on });
      },
      async email() {
        const held = session()?.email;
        if (held) return held;
        // Opened with no network: the session is known by its account only; who it is comes from the server.
        const me = await apiClient.get<KokonadaUser>('/api/auth/me');
        return me.ok && me.data?.id === session()?.id && me.data.email ? me.data.email : null;
      },
    }),

    async signInGoogle(_lang): Promise<GoogleOutcome> {
      const step = await googleStep();
      if (step.type === 'cancelled' || step.type === 'inProgress') return { type: 'cancelled' };
      if (step.type === 'failed') return { type: 'failed', kind: asKind(step.kind) };
      const account = googleAccount(step.idToken);
      const proof = account ? await installationProof(thisPhone, { purpose: 'sign_in', account }) : null;
      const out = await exchangeGoogle(step.idToken, proof ? { installation: proof } : {});
      if (out.type === 'failed') return { type: 'failed', kind: asKind(out.kind) };
      const at = Date.now();
      const before = authSession.sessionEpoch();
      const install = authSession.setSession({ ...out.record, signedInAt: at });
      const epoch = authSession.sessionEpoch();
      // A session the keychain did not take would be gone at the next start: this sign-in fails now, where it can be retried.
      try { await install; } catch {
        if (epoch !== before) await authSession.clear({ onlyIfEpoch: epoch }).catch(() => undefined);
        return { type: 'failed', kind: 'unknown' };
      }
      if (out.eraseToken) void accountApi.holdEraseToken(out.user.id, out.eraseToken);
      await beforeShown?.(out.user.id).catch(() => undefined);
      if (authSession.sessionEpoch() !== epoch) return { type: 'failed', kind: 'unknown' }; // it ended, or another sign-in owns it
      // The identity goes where the app reads it, as the v2 sign-in does: the mount and the v2 flow route from it.
      // The policy in force rides beside the user in the exchange, and on it in GET /me (UI-886).
      currentUserStore.getState().setUser(out.policyVersion === undefined ? out.user : { ...out.user, policy: { version: out.policyVersion } });
      current = sessionOf(out.user, at);
      own = true;
      return { type: 'signedIn', session: current };
    },

    async signOut() {
      current = null;
      own = false;
      // Security L2, as the v2 sign-out: the server revokes the held refresh token's whole family.
      const refreshToken = authSession.getRefreshToken();
      if (refreshToken) {
        const told = apiClient.post('/api/auth/logout', { refreshToken }).catch(() => undefined);
        await Promise.race([told, new Promise((r) => setTimeout(r, LOGOUT_WAIT_MS))]);
      }
      await googleSignOut();
    },

    async ended(reason) {
      current = null;
      own = false;
      await handleRevoked({ reason });
    },

    ...createEmailCalls({
      api: accountApi, phone: thisPhone, lang, session,
      async entered(user, toast) {
        const epoch = authSession.sessionEpoch();
        await beforeShown?.(user.id, toast).catch(() => undefined);
        // It ended meanwhile, or another sign-in owns it.
        if (authSession.sessionEpoch() !== epoch || authSession.getSessionUid() !== user.id) return null;
        current = sessionOf(user, authSession.getSignedInAt() ?? Date.now());
        own = true;
        currentUserStore.getState().setUser(user);
        return current;
      },
      renewed(user) {
        if (own && current?.id === user.id) current = { ...current, email: user.email, ...kindOf(user.googleLinked) }; // a new address takes Google off (H-40)
        const held = currentUserStore.getState().user;
        currentUserStore.getState().setUser(held?.id === user.id ? { ...held, ...user } : user);
      },
      async passwordReset() {
        current = null;
        own = false;
        if (authSession.hasSession()) await authSession.clear().catch(() => undefined); // it is dead on the server
      },
    }),
  };
}
