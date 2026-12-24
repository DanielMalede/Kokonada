// MB-441: the v3 start over the real AuthSession, identity store and sign-in source; the keychain, the server's /me and the
// health lane are stateful fakes. What matters: a session still being read, or one that cannot be read, is never "signed
// out"; nobody waits past the deadline; the identity must be the record's own; one health lane, one account at a time.
import { AuthSession, type RefreshOutcome, type StoredSession } from '../../auth/authSession';
import { createCurrentUserStore } from '../../auth/currentUser';
import { signedInSource } from '../sessionWatch';
import { createIgnition, DEADLINE_MS } from '../pebbleIgnition';

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const user = (id: string) => ({ id, displayName: 'D', email: `${id[0]}@example.com` });

function world(stored: StoredSession | null) {
  const w = {
    stored, readFails: 0, hangs: false, opened: 0, meIs: A as string, meOk: true, asked: 0, health: [] as string[],
    active: null as null | (() => void),
  };
  const session = new AuthSession({
    loadTokens: async () => {
      if (w.hangs) return new Promise<never>(() => undefined);
      if (w.readFails > 0) { w.readFails -= 1; throw new Error('keystore'); }
      return w.stored;
    },
    saveTokens: async (t) => { w.stored = t; }, clearTokens: async () => { w.stored = null; },
    refreshEndpoint: async (): Promise<RefreshOutcome> => ({ kind: 'unavailable' }), now: () => 0, random: () => 0,
  });
  const users = createCurrentUserStore();
  const source = signedInSource(session, users);
  const ig = createIgnition({
    openStore: async () => { w.opened += 1; }, session, users, source,
    me: async () => { w.asked += 1; return w.meOk ? { ok: true, data: user(w.meIs) } : { ok: false }; },
    health: { start: (r) => { w.health.push(r ? 'start restored' : 'start'); }, stop: async () => { w.health.push('stop'); } },
    onActive: (cb) => { w.active = cb; return () => undefined; },
  });
  const signIn = async (id: string) => { await session.setSession({ v: 2, access: 'n', refresh: 'n', uid: id }); users.getState().setUser(user(id)); };
  return { w, session, users, source, ig, signIn };
}
const v2 = (uid: string): StoredSession => ({ v: 2, access: 'a', refresh: 'r', uid });

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms = 0) => jest.advanceTimersByTimeAsync(ms);

it('a stored session opens the app as its account, before /me answers and without it; the next return to the app asks again', async () => {
  const x = world(v2(A));
  x.w.meOk = false;
  expect(x.ig.known()).toBe(false);
  x.ig.start();
  await pass();
  expect([x.ig.known(), x.source.current()?.accountId, x.source.current()?.email]).toEqual([true, A, '']);
  expect(x.ig.restoredKey()).toBe(x.source.key());
  expect(x.w.health).toEqual([]); // the lane's gate reads the identity: nothing starts for a name nobody confirmed
  const key = x.source.key();
  x.w.meOk = true;
  x.w.active!();
  await pass();
  expect([x.source.key(), x.source.current()?.email]).toEqual([key, 'a@example.com']);
  expect(x.w.health).toEqual(['start restored']);
});

it('nobody stored: known, nobody, and no request', async () => {
  const x = world(null);
  x.ig.start();
  await pass();
  expect([x.ig.known(), x.source.key(), x.ig.restoredKey(), x.w.asked]).toEqual([true, null, null, 0]);
});

it('UI-742: a session that cannot be read is waited for and read again, never taken for signed out', async () => {
  const x = world(v2(A));
  x.w.readFails = 3;
  x.ig.start();
  await pass(700);
  expect(x.ig.known()).toBe(false);
  await pass(1_200);
  expect([x.ig.known(), x.source.current()?.accountId, x.w.opened]).toEqual([true, A, 4]);
});

it('nobody waits past the deadline, and a read that succeeds later still brings the session up', async () => {
  const x = world(v2(A));
  x.w.readFails = 6; // the seventh read is at 15.75 s
  const moves: Array<string | null> = [];
  x.source.subscribe(() => { moves.push(x.source.key()); });
  x.ig.start();
  await pass(DEADLINE_MS);
  expect([x.ig.known(), x.source.key()]).toEqual([true, null]);
  await pass(8_000);
  expect(moves).toContain(x.source.key());
  expect(x.source.current()?.accountId).toBe(A);

  const hung = world(v2(A));
  hung.w.hangs = true;
  hung.ig.start();
  await pass(DEADLINE_MS - 1);
  expect(hung.ig.known()).toBe(false);
  await pass(1);
  expect(hung.ig.known()).toBe(true);
});

it('a sign-in after the deadline owns the session: a late read changes nothing', async () => {
  const x = world(v2(A));
  x.w.readFails = 6;
  x.ig.start();
  await pass(DEADLINE_MS);
  await x.signIn(B);
  await pass(60_000);
  expect([x.source.current()?.accountId, x.ig.restoredKey()]).toEqual([B, null]);
});

it('RA-1: a token that is another account\'s ends that session; no identity and no health lane', async () => {
  const x = world(v2(A));
  x.w.meIs = B;
  x.ig.start();
  await pass();
  expect([x.session.hasSession(), x.source.key(), x.users.getState().user]).toEqual([false, null, null]);
  expect(x.w.health).toEqual([]);
});

it('a v1 pair names nobody: the app waits for /me, up to the deadline', async () => {
  const x = world({ access: 'a', refresh: 'r' });
  x.ig.start();
  await pass();
  expect([x.ig.known(), x.source.current()?.accountId]).toEqual([true, A]);
  expect(x.ig.restoredKey()).toBe(x.source.key());
  expect(x.w.health).toEqual(['start restored']);
});

it('the health lane: a sign-in starts it from nothing, a sign-out stops it, another account never meets the first one\'s', async () => {
  const x = world(null);
  x.ig.start();
  await pass();
  await x.signIn(A);
  await pass();
  expect(x.w.health).toEqual(['stop', 'start']);
  await x.session.clear();
  await pass();
  await x.signIn(B);
  await pass();
  expect(x.w.health).toEqual(['stop', 'start', 'stop', 'stop', 'start']);
});

it('a second start does nothing', async () => {
  const x = world(v2(A));
  x.ig.start(); x.ig.start();
  await pass();
  expect([x.w.opened, x.w.asked]).toEqual([1, 1]);
});
