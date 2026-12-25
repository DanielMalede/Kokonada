// MB-441: the v3 app's own start, once per process, in place of the v2 flow's startApp(): the encrypted store, the stored
// session, who that is (GET /me), and the health lane that follows the session. The v2 playback socket, its player, its
// cold persistence and its push demand are not started: a session has one socket, the v3 one (productionServices).
//
// `known()` is false only while the stored session is being read (UI-742): a read that fails is tried again and is never
// taken for "signed out". After DEADLINE_MS the app opens anyway, so nobody is kept outside; a read that succeeds later
// still brings the session up.
import type { AuthSession } from '../auth/authSession';
import type { KokonadaUser } from '../auth/auth';
import type { CurrentUserStore } from '../auth/currentUser';
import type { SignedInSource } from './sessionWatch';

export const DEADLINE_MS = 8_000;
const READ_RETRY_MS: readonly number[] = [250, 500, 1_000, 2_000, 4_000, 8_000, 15_000, 30_000];

export type IgnitionDeps = {
  /** Opens the encrypted store and hands it to what reads it; called again while a read of the session fails. */
  openStore(): Promise<void>;
  session: Pick<AuthSession, 'bootstrap' | 'hasSession' | 'getSessionUid' | 'sessionEpoch' | 'endAsDead'>;
  users: CurrentUserStore;
  source: SignedInSource;
  me(): Promise<{ ok: true; data: KokonadaUser } | { ok: false }>;
  /** The health lane: `restored` is a launch with a stored session, else a new sign-in. `stop` also forgets its credential. */
  health: { start(restored: boolean): void; stop(): Promise<void> };
  /** The app came back to the front; returns the unsubscribe. */
  onActive(cb: () => void): () => void;
};

export interface PebbleIgnition {
  known(): boolean;
  subscribe(cb: () => void): () => void;
  /** The key of the session this start found on the phone, or null. */
  restoredKey(): string | null;
  /** Starts it; a second call does nothing. */
  start(): void;
}

export function createIgnition(d: IgnitionDeps): PebbleIgnition {
  let started = false;
  let known = false;
  /** The epoch of the session the phone held at the start; it moves with a sign-in or an end, never with a rotation. */
  let restoredEpoch: number | null = null;
  const isRestored = () => restoredEpoch !== null && d.session.sessionEpoch() === restoredEpoch;
  const listeners = new Set<() => void>();
  const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
  let deadline: ReturnType<typeof setTimeout> | null = null;
  const open = () => {
    if (deadline) clearTimeout(deadline);
    deadline = null;
    if (!known) { known = true; [...listeners].forEach((l) => l()); }
  };

  /** One question at a time: who the held session is. No answer keeps the session, and the next return to the app asks again. */
  let asking = false;
  const identify = async () => {
    if (asking || !d.session.hasSession() || d.users.getState().user) return;
    asking = true;
    const epoch = d.session.sessionEpoch();
    try {
      const me = await d.me().catch(() => ({ ok: false as const }));
      if (!me.ok || d.session.sessionEpoch() !== epoch || !d.session.hasSession()) return;
      const uid = d.session.getSessionUid();
      // RA-1 (S0): the token is not the record's account. That session ends; nothing runs under it.
      if (uid !== null && me.data.id !== uid) { await d.session.endAsDead({ onlyIfEpoch: epoch }); return; }
      d.users.getState().setUser(me.data);
    } finally { asking = false; }
  };

  /** The health lane follows the person, once /me or the sign-in named them (its gate reads the identity). */
  let healthKey: string | null = null;
  const followHealth = () => {
    const key = d.users.getState().user ? d.source.key() : null;
    if (key === healthKey) return;
    const first = healthKey === null;
    healthKey = key;
    if (first && key !== null && isRestored()) { d.health.start(true); return; }
    // One account's feed and credential never carry another's readings: both go before the new one's gate is read.
    void d.health.stop().catch(() => undefined).then(() => { if (key !== null && healthKey === key) d.health.start(false); });
  };

  const readSession = async () => {
    const epoch = d.session.sessionEpoch();
    for (let i = 0; ; i += 1) {
      await d.openStore().catch(() => undefined);
      try { await d.session.bootstrap(); break; } catch { await wait(READ_RETRY_MS[Math.min(i, READ_RETRY_MS.length - 1)]); }
      if (d.session.sessionEpoch() !== epoch) return; // a sign-in came meanwhile: the session is its own
    }
    if (d.session.sessionEpoch() !== epoch) return;
    if (d.session.hasSession()) restoredEpoch = epoch;
    if (d.session.getSessionUid() !== null) {
      d.source.changed();
      open();
      await identify();
      return;
    }
    // A v1 pair names nobody: only /me can say who it is, and the app waits for that (up to the deadline).
    await identify();
  };

  return {
    known: () => known,
    subscribe: (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    restoredKey: () => (isRestored() ? d.source.key() : null),
    start() {
      if (started) return;
      started = true;
      d.source.subscribe(followHealth);
      d.onActive(() => { void identify(); });
      deadline = setTimeout(open, DEADLINE_MS);
      void readSession().catch(() => undefined).then(open);
    },
  };
}
