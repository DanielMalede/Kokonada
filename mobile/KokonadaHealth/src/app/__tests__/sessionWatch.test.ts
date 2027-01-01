// Who is signed in, for the v3 mount: the real AuthSession (over an in-memory keychain) and the real user store. A
// sign-in is a session and its identity; a sign-out, a dead refresh or a revoke ends it and takes the identity with it;
// a token rotation is the same sign-in.
import { AuthSession, type RefreshOutcome, type StoredSession } from '../../auth/authSession';
import { createCurrentUserStore } from '../../auth/currentUser';
import { bindOutboxSignedIn, signedInSource, signedInOf } from '../sessionWatch';

const UID = 'a'.repeat(24);
const OTHER = 'b'.repeat(24);
const user = (id: string) => ({ id, displayName: 'D', email: `${id.slice(0, 1)}@example.com` });

function world() {
  let stored: StoredSession | null = null;
  let refresh: RefreshOutcome = { kind: 'ok', tokens: { access: 'a2', refresh: 'r2' } };
  const session = new AuthSession({
    loadTokens: async () => stored,
    saveTokens: async (t) => { stored = t; },
    clearTokens: async () => { stored = null; },
    refreshEndpoint: async () => refresh,
    now: () => 0,
    random: () => 0,
  });
  const users = createCurrentUserStore();
  const signIn = async (id: string) => {
    await session.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: id });
    users.getState().setUser(user(id));
  };
  return { session, users, signIn, setRefresh: (r: RefreshOutcome) => { refresh = r; } };
}

describe('signedInOf', () => {
  it('a session that names its account is somebody, before /me answered too; an identity of another account is nobody', async () => {
    const w = world();
    expect(signedInOf(w.session, w.users)).toBeNull();
    await w.session.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: UID });
    const before = signedInOf(w.session, w.users);
    expect(before).toMatchObject({ accountId: UID, email: '' });
    w.users.getState().setUser(user(OTHER));
    expect(signedInOf(w.session, w.users)).toBeNull();
    w.users.getState().setUser(user(UID));
    // The same sign-in, with its email: the key does not move, so the store is not built again.
    expect(signedInOf(w.session, w.users)).toEqual({ key: before?.key, accountId: UID, email: 'a@example.com', name: 'D' });
  });

  it('UI-886: the versions of the terms and the policy in the details go along; the key does not move with them', async () => {
    const w = world();
    await w.signIn(UID);
    const before = signedInOf(w.session, w.users);
    w.users.getState().setUser({ ...user(UID), terms: { version: 2 }, policy: { version: 3 } });
    expect(signedInOf(w.session, w.users)).toEqual({ ...before, legal: { terms: 2, termsAccepted: null, policy: 3 } });
  });

  it('a v1 pair names nobody: it waits for the identity', async () => {
    const w = world();
    await w.session.setSession({ access: 'a1', refresh: 'r1' });
    expect(signedInOf(w.session, w.users)).toBeNull();
    w.users.getState().setUser(user(UID));
    expect(signedInOf(w.session, w.users)?.accountId).toBe(UID);
  });
});

describe('signedInSource', () => {
  it('a sign-in, a rotation, a sign-out and a second sign-in: the key moves only when the person or the session changes', async () => {
    const w = world();
    const src = signedInSource(w.session, w.users);
    const seen: Array<string | null> = [];
    const un = src.subscribe(() => seen.push(src.key()));
    expect(src.key()).toBeNull();
    await w.signIn(UID);
    const first = src.key();
    expect(first).not.toBeNull();
    await w.session.refresh();
    expect(src.key()).toBe(first);
    await w.session.clear();
    expect(src.key()).toBeNull();
    expect(w.users.getState().user).toBeNull();
    await w.signIn(UID);
    expect(src.key()).not.toBeNull();
    expect(src.key()).not.toBe(first);
    un();
    // A change may be told more than once; what it reads moves sign-in, nobody, sign-in.
    const moves = seen.filter((k, i) => i === 0 || k !== seen[i - 1]);
    expect(moves.map((k) => k === null)).toEqual([false, true, false]);
    expect(moves[0]).toBe(first);
  });

  it('a dead refresh ends it and forgets the identity, so the fallback cannot show the tabs to nobody', async () => {
    const w = world();
    const src = signedInSource(w.session, w.users);
    const un = src.subscribe(() => undefined);
    await w.signIn(UID);
    w.setRefresh({ kind: 'dead' });
    await w.session.refresh();
    expect(src.key()).toBeNull();
    expect(w.users.getState().user).toBeNull();
    un();
  });

  it('after unsubscribing nothing is cleared any more', async () => {
    const w = world();
    const src = signedInSource(w.session, w.users);
    src.subscribe(() => undefined)();
    await w.signIn(UID);
    await w.session.clear();
    expect(w.users.getState().user).not.toBeNull();
  });
});

describe('bindOutboxSignedIn (MB-383)', () => {
  it('names the account on every sign-in and nobody on every end; nothing is said while nobody was ever signed in', async () => {
    const w = world();
    const marks: Array<string | null> = [];
    const outbox = { setSignedIn: async (id: string | null) => { marks.push(id); } };
    const un = bindOutboxSignedIn(signedInSource(w.session, w.users), outbox);
    expect(marks).toEqual([]);
    await w.signIn(UID);
    await w.session.endAsRevoked('other_phone');
    await w.signIn(OTHER);
    await w.session.clear();
    un();
    await w.signIn(UID);
    expect(marks).toEqual([UID, null, OTHER, null]);
  });

  it('a session already signed in when it binds is named at once', async () => {
    const w = world();
    await w.signIn(UID);
    const marks: Array<string | null> = [];
    bindOutboxSignedIn(signedInSource(w.session, w.users), { setSignedIn: async (id) => { marks.push(id); } });
    expect(marks).toEqual([UID]);
  });
});
