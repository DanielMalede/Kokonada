import { createShellAdapter, policyKey, type ShellAdapterDeps, type Source, type SocketStatus } from '../adapters/shellAdapter';
import { createBootStore } from '../../pages/P1/boot/useBoot';
import { resolveRoute } from '../../pages/P1/boot/bootMachine';
import type { ConnectionCause } from '../ports/shell';

// The shell adapter's Q1 contract (B1 P1 charter §5, §2 C1–C10) over stateful fakes of each singleton:
// every fake keeps its value and notifies its subscribers as the real store does.

const UID = 'e'.repeat(24);

function source<T>(initial: T): Source<T> & { set(v: T): void } {
  let value = initial;
  const fns = new Set<() => void>();
  return { get: () => value, subscribe: (fn) => { fns.add(fn); return () => fns.delete(fn); }, set(v) { value = v; for (const fn of [...fns]) fn(); } };
}

function rig(overrides: Partial<ShellAdapterDeps> = {}) {
  const store = createBootStore();
  const kv = new Map<string, string>();
  const socket = Object.assign(source<{ status: SocketStatus; cause: ConnectionCause | null }>({ status: 'disconnected', cause: null }), { reconnects: 0, reconnect() { socket.reconnects += 1; } });
  let hold: number | null = null;
  let epoch = 3;
  const teardowns: Array<[string, number]> = [];
  const appActive = source(true);
  const connect = source({ resolved: false, moodOnly: false });
  const deps: ShellAdapterDeps = {
    store,
    session: { sessionEpoch: () => epoch, getSessionUid: () => UID, refreshHold: () => hold, hasSession: () => true },
    socket,
    user: source<{ id: string; displayName?: string | null } | null>(null),
    ingest: Object.assign(source(false), { dismiss() {} }),
    appActive,
    hideSplash: () => {},
    kv: () => ({ getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => { kv.set(k, v); return true; } }),
    connect,
    onboarding: { isSeen: () => true, markSeen: () => ({ ok: true }) },
    bundledPolicyVersion: () => 2,
    resolveLegalDoc: () => null,
    openLegalDoc: () => {},
    motion: { reduceMotion: { read: async () => false, subscribe: () => () => {} }, powerSave: { read: async () => false, subscribe: () => () => {} } },
    teardown: async (reason, e) => { teardowns.push([reason, e]); },
    ...overrides,
  };
  const adapter = createShellAdapter(deps);
  return { store, adapter, kv, socket, teardowns, appActive, connect, setHold: (v: number | null) => { hold = v; }, setEpoch: (v: number) => { epoch = v; } };
}

const signIn = (r: ReturnType<typeof rig>) => r.adapter.localFirst.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: true } });

describe('shellAdapter · connection', () => {
  it('maps the socket to up, connecting and down with its cause and the refresh hold', () => {
    const r = rig();
    expect(r.adapter.ports.connection.view()).toEqual({ status: 'down', cause: 'network', retryAfterMs: null });
    r.socket.set({ status: 'disconnected', cause: 'refused' });
    r.setHold(5000);
    expect(r.adapter.ports.connection.view()).toEqual({ status: 'down', cause: 'refused', retryAfterMs: 5000 });
    r.socket.set({ status: 'connecting', cause: null });
    expect(r.adapter.ports.connection.view()).toEqual({ status: 'connecting' });
    r.socket.set({ status: 'connected', cause: null });
    expect(r.adapter.ports.connection.view()).toEqual({ status: 'up' });
  });

  it('view() is a stable snapshot: the same object while nothing changed, a new one on each change (useSyncExternalStore readers, P6, P8, P9)', () => {
    const r = rig();
    const down = r.adapter.ports.connection.view();
    expect(r.adapter.ports.connection.view()).toBe(down);
    r.setHold(5000);
    const held = r.adapter.ports.connection.view();
    expect(held).not.toBe(down);
    expect(r.adapter.ports.connection.view()).toBe(held);
    r.socket.set({ status: 'connected', cause: null });
    const up = r.adapter.ports.connection.view();
    expect(up).toEqual({ status: 'up' });
    expect(r.adapter.ports.connection.view()).toBe(up);
    r.socket.set({ status: 'connecting', cause: null });
    expect(r.adapter.ports.connection.view()).toEqual({ status: 'connecting' });
    expect(r.adapter.ports.connection.view()).toBe(r.adapter.ports.connection.view());
  });

  it('Try again inside the hold makes no request (RA-136); outside it reconnects', () => {
    const r = rig();
    r.setHold(1000);
    r.adapter.ports.connection.reconnect();
    expect(r.socket.reconnects).toBe(0);
    r.setHold(null);
    r.adapter.ports.connection.reconnect();
    expect(r.socket.reconnects).toBe(1);
  });
});

describe('shellAdapter · the machine', () => {
  it('LOCAL_READ carries the held epoch, so an end of that epoch runs one teardown and then TEARDOWN_DONE', async () => {
    const r = rig();
    signIn(r);
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'main' });
    r.adapter.localFirst.dispatch({ type: 'ENDED', reason: 'sessionEnded', epoch: 3 });
    r.adapter.localFirst.dispatch({ type: 'ENDED', reason: 'sessionEnded', epoch: 3 });
    await new Promise((res) => setImmediate(res));
    expect(r.teardowns).toEqual([['sessionEnded', 3]]);
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'age', notice: 'sessionEnded' });
  });

  it('a background on a pre-sign-in root resets the age state; the lifecycle port feeds it', () => {
    const r = rig();
    r.adapter.localFirst.dispatch({ type: 'LOCAL_READ', session: 'none', uid: null, flags: null });
    r.adapter.ports.age.submit({ month: 1, year: 1990, consented: true, language: 'en' });
    expect(r.store.getState().facts.age).toBe('passed');
    r.appActive.set(false);
    expect(r.store.getState().facts.age).toBe('unasked');
  });

  it('connect resolving moves the machine for the record uid', () => {
    const r = rig();
    r.adapter.localFirst.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: true, connectResolved: false } });
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'connect' });
    r.connect.set({ resolved: true, moodOnly: true });
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'main' });
  });

  it('markOnboardingSeen writes for the record uid and moves on even when the write failed (RA-42)', async () => {
    const r = rig({ onboarding: { isSeen: () => false, markSeen: () => ({ ok: false }) } });
    r.adapter.localFirst.dispatch({ type: 'LOCAL_READ', session: 'active', uid: UID, flags: { uid: UID, onboardingSeen: false, connectResolved: true } });
    await expect(r.adapter.ports.flags.markOnboardingSeen()).resolves.toEqual({ ok: false });
    expect(resolveRoute(r.store.getState())).toEqual({ name: 'main' });
  });
});

describe('shellAdapter · the policy notice (C10)', () => {
  it('nothing before sign-in: no notice, and a dismiss writes no key (invariant 10)', () => {
    const r = rig();
    r.adapter.localFirst.policy.serverVersion(5);
    expect(r.adapter.ports.policy.view()).toEqual({ show: false, version: null });
    r.adapter.ports.policy.dismiss();
    expect(r.kv.size).toBe(0);
  });

  it('S above B shows; dismiss writes the record uid\'s key and the next launch shows nothing', () => {
    const r = rig();
    signIn(r);
    r.adapter.localFirst.policy.serverVersion(5);
    expect(r.adapter.ports.policy.view()).toEqual({ show: true, version: 5 });
    r.adapter.ports.policy.dismiss();
    expect(r.kv.get(policyKey(UID))).toBe('5');
    expect(r.adapter.ports.policy.view().show).toBe(false);
    r.adapter.localFirst.policy.serverVersion(5); // the next launch's /me
    expect(r.adapter.ports.policy.view().show).toBe(false);
  });

  it('another uid\'s key is ignored; a malformed key reads as absent; S not above B shows nothing', () => {
    const r = rig();
    signIn(r);
    r.kv.set(policyKey('f'.repeat(24)), '9');
    r.adapter.localFirst.policy.serverVersion(3);
    expect(r.adapter.ports.policy.view().show).toBe(true);
    r.kv.set(policyKey(UID), 'nope');
    expect(r.adapter.ports.policy.view().show).toBe(true);
    r.adapter.localFirst.policy.serverVersion(2);
    expect(r.adapter.ports.policy.view().show).toBe(false);
  });

  it('a bundled version of null (no documents yet) never shows', () => {
    const r = rig({ bundledPolicyVersion: () => null });
    signIn(r);
    r.adapter.localFirst.policy.serverVersion(9);
    expect(r.adapter.ports.policy.view().show).toBe(false);
  });
});

describe('shellAdapter · the avatar profile', () => {
  it('a display name of the record uid only; never another account', () => {
    const user = source<{ id: string; displayName?: string | null } | null>({ id: 'f'.repeat(24), displayName: 'Other' });
    const r = rig({ user });
    signIn(r);
    expect(r.adapter.ports.auth.profile()).toBeNull();
    user.set({ id: UID, displayName: 'Dana' });
    expect(r.adapter.ports.auth.profile()).toEqual({ displayName: 'Dana' });
  });
});
