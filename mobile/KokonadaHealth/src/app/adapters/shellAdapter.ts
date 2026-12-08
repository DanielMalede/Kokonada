// The shell adapter (B1 P1 charter §5 ShellPorts; §2 C1–C10): binds every ShellPorts member over the
// app's singletons, hands prodBootstrap's local-first ignition its LocalFirstDeps, and runs the session
// end the machine starts. createShellAdapter takes its sources injected (the tests pass stateful fakes);
// bindShellAdapter (shellBindings.ts) wires the real ones.
//   · connection: the socket's status and cause from the warm store; "Try again" inside the refresh hold
//     makes no request (RA-136); retryAfterMs is AuthSession's read-only refreshHold() (C1).
//   · lifecycle: the app's foreground; a background on a pre-sign-in root becomes PRE_SIGNIN_EXIT in the
//     machine (LIFECYCLE), so no page reads AppState.
//   · flags: the record uid's per-account flags (C8, the connect store); a person finishing onboarding or
//     connect moves the machine (ONBOARDING_DONE, CONNECT_RESOLVED), for their own uid only.
//   · policy (C10): S in memory only, B the bundled document's version, L the per-account key
//     `koko.connect.<uid>.policyNotice` (under the connect prefix, so an account deletion removes it and a
//     logout keeps it, F-96K A); written only at a dismissal, only for the record's uid, never lowered.
//   · The end: once the machine is `ending` for an epoch, the teardown for its reason runs once, and
//     TEARDOWN_DONE follows at its end or its deadline (teardownHold.ts).

import type { ConnectionCause, ConnectionView, ShellPorts, LegalDoc, LegalDocName } from '../ports/shell.ts';
import type { CatalogLanguage, OnChange, Unsubscribe, WriteResult } from '../ports/common.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import type { BootFlags, LocalFirstDeps } from '../../prodBootstrap.ts';
import type { BootStore } from '../../pages/P1/boot/useBoot.ts';
import type { EndReason } from '../../pages/P1/boot/bootMachine.ts';
import { holdTeardown } from '../../pages/P1/boot/teardownHold.ts';
import { readDismissed, shouldShowPolicyNotice } from '../../pages/P1/system/policyNotice.ts';
import { createAgeAdapter } from './ageAdapter.ts';

export type SocketStatus = 'connected' | 'connecting' | 'disconnected';

export interface Source<T> {
  get(): T;
  subscribe(onChange: OnChange): Unsubscribe;
}

export interface ShellAdapterDeps {
  readonly store: BootStore;
  readonly session: { sessionEpoch(): number; getSessionUid(): string | null; refreshHold(): number | null; hasSession(): boolean };
  readonly socket: Source<{ readonly status: SocketStatus; readonly cause: ConnectionCause | null }> & { reconnect(): void };
  readonly user: Source<{ readonly id: string; readonly displayName?: string | null } | null>;
  readonly ingest: Source<boolean> & { dismiss(): void };
  readonly appActive: Source<boolean>;
  readonly hideSplash: () => void;
  /** The encrypted per-account store the boot opened, or null. */
  readonly kv: () => { getItem(key: string): string | null; setItem(key: string, value: string): boolean } | null;
  readonly connect: Source<{ readonly resolved: boolean; readonly moodOnly: boolean }>;
  readonly onboarding: { isSeen(uid: string): boolean; markSeen(uid: string): WriteResult };
  readonly bundledPolicyVersion: () => number | null;
  readonly resolveLegalDoc: (doc: LegalDocName, language: CatalogLanguage) => LegalDoc | null;
  readonly openLegalDoc: (doc: LegalDocName) => void;
  readonly motion: MotionPorts;
  /** The session's teardown for the reason the machine ended it. */
  readonly teardown: (reason: Exclude<EndReason, 'none'>, epoch: number) => Promise<void>;
  readonly teardownHoldMs?: number;
}

export interface ShellAdapter {
  readonly ports: ShellPorts;
  readonly localFirst: LocalFirstDeps;
  dispose(): void;
}

export const policyKey = (uid: string): string => `koko.connect.${uid}.policyNotice`;

export function createShellAdapter(deps: ShellAdapterDeps): ShellAdapter {
  const { store } = deps;
  const offs: Unsubscribe[] = [];

  // ── The machine's inputs from the app ──────────────────────────────────────────────────────────
  offs.push(deps.appActive.subscribe(() => store.dispatch({ type: 'LIFECYCLE', active: deps.appActive.get() })));
  let lastConnect = deps.connect.get().resolved;
  offs.push(deps.connect.subscribe(() => {
    const now = deps.connect.get().resolved;
    const uid = store.getState().facts.uid;
    if (now && !lastConnect && uid) store.dispatch({ type: 'CONNECT_RESOLVED', uid });
    lastConnect = now;
  }));

  // ── The end: one teardown per epoch, TEARDOWN_DONE at its end or its deadline ────────────────────
  const torn = new Set<number>();
  offs.push(store.subscribe(() => {
    const s = store.getState();
    if (s.facts.session !== 'ending' || s.endingEpoch === null || torn.has(s.endingEpoch)) return;
    const epoch = s.endingEpoch;
    torn.add(epoch);
    const reason = s.facts.endReason === 'none' ? 'sessionEnded' : s.facts.endReason;
    void holdTeardown(epoch, () => deps.teardown(reason, epoch), store.dispatch, deps.teardownHoldMs);
  }));

  // ── The policy notice (C10) ───────────────────────────────────────────────────────────────────
  let serverVersion: unknown = null;
  const policyListeners = new Set<OnChange>();
  const policyNotify = () => { for (const fn of [...policyListeners]) fn(); };
  offs.push(store.subscribe(() => {
    // A teardown clears the in-memory version (§4 TEARDOWN_DONE).
    if (store.getState().facts.session === 'none' && serverVersion !== null) { serverVersion = null; policyNotify(); }
  }));
  const dismissedFor = (uid: string): number | null => {
    try { return readDismissed(deps.kv()?.getItem(policyKey(uid))); } catch { return null; }
  };
  const recordUid = (): string | null => {
    const s = store.getState();
    return s.facts.session === 'active' ? s.facts.uid : null;
  };

  // A stable snapshot: the pages read it through useSyncExternalStore, which needs the same object while nothing
  // changed (a fresh object on every read is an endless re-render). A new one only when a field moved.
  let lastView: ConnectionView | null = null;
  const sameView = (a: ConnectionView, b: ConnectionView): boolean =>
    a.status === b.status && (a.status !== 'down' || (b.status === 'down' && a.cause === b.cause && a.retryAfterMs === b.retryAfterMs));
  const connectionView = (): ConnectionView => {
    const { status, cause } = deps.socket.get();
    const next: ConnectionView = status === 'connected'
      ? { status: 'up' }
      : status === 'connecting'
        ? { status: 'connecting' }
        : { status: 'down', cause: cause ?? 'network', retryAfterMs: deps.session.refreshHold() };
    if (lastView === null || !sameView(lastView, next)) lastView = next;
    return lastView;
  };

  const ports: ShellPorts = {
    auth: {
      profile: () => {
        const u = deps.user.get();
        const own = recordUid();
        if (!u || (own !== null && u.id !== own)) return null;
        return { displayName: typeof u.displayName === 'string' ? u.displayName : null };
      },
      // The policy notice has no subscribe of its own (PolicyPort): its changes ride on the auth port's.
      subscribe: (onChange) => {
        const off = deps.user.subscribe(onChange);
        policyListeners.add(onChange);
        return () => { off(); policyListeners.delete(onChange); };
      },
    },
    connection: {
      view: connectionView,
      subscribe: deps.socket.subscribe,
      reconnect: () => {
        if (deps.session.refreshHold() !== null) return; // RA-136: inside the hold, no request
        if (!deps.session.hasSession()) return;
        deps.socket.reconnect();
      },
    },
    ingest: { pending: deps.ingest.get, subscribe: deps.ingest.subscribe, dismiss: deps.ingest.dismiss },
    lifecycle: { active: deps.appActive.get, subscribe: deps.appActive.subscribe },
    links: { openLegalDoc: deps.openLegalDoc, resolveLegalDoc: deps.resolveLegalDoc },
    splash: { hide: deps.hideSplash },
    flags: {
      connectResolved: () => deps.connect.get().resolved,
      moodOnly: () => deps.connect.get().moodOnly,
      subscribe: deps.connect.subscribe,
      markOnboardingSeen: async () => {
        const uid = recordUid();
        if (!uid) return { ok: false };
        const result = deps.onboarding.markSeen(uid);
        store.dispatch({ type: 'ONBOARDING_DONE', uid }); // one-way for this process, even when the write failed (RA-42)
        return result;
      },
    },
    motion: deps.motion,
    age: createAgeAdapter({ dispatch: store.dispatch }),
    policy: {
      view: () => {
        const uid = recordUid();
        if (!uid) return { show: false, version: null };
        const show = shouldShowPolicyNotice({ server: serverVersion, bundled: deps.bundledPolicyVersion(), dismissed: dismissedFor(uid) });
        return { show, version: show ? (serverVersion as number) : null };
      },
      dismiss: () => {
        const uid = recordUid();
        if (!uid || typeof serverVersion !== 'number') return;
        const held = dismissedFor(uid);
        if (held !== null && held >= serverVersion) return; // never lowered
        try { deps.kv()?.setItem(policyKey(uid), String(serverVersion)); } catch { /* shows again next launch */ }
        serverVersion = null; // gone for this process, whatever the write did
        policyNotify();
      },
    },
  };

  const localFirst: LocalFirstDeps = {
    dispatch: (event) => {
      // C2's LOCAL_READ names no epoch: the session it read is the one held now.
      if (event.type === 'LOCAL_READ') {
        store.dispatch({ ...event, flags: event.flags as BootFlags | null, ...(event.session === 'active' ? { epoch: deps.session.sessionEpoch() } : {}) });
        return;
      }
      store.dispatch(event);
    },
    policy: { serverVersion: (v) => { serverVersion = v; policyNotify(); } },
    onboardingSeen: (uid) => deps.onboarding.isSeen(uid),
  };

  return { ports, localFirst, dispose: () => { for (const off of offs.splice(0)) off(); } };
}
