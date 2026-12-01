// The /ship resilience audit of #332 at f7c3915 (RA-1 to RA-4): C2's completeSignIn acts only for the
// session it installed, never reports a write it could not make as an invalid record, a sign-in that lands
// while phase 1 still reads a hung store gets the same session-owned wiring, and a throwing dispatch never
// rejects the ignition or leaks its one subscription. Real AuthSession over a stateful Keychain fake, the real
// SecureStore class and stores, and a fake backend that records every request.
export {};

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 31 },
  PermissionsAndroid: { PERMISSIONS: {}, RESULTS: {}, check: jest.fn(async () => false), requestMultiple: jest.fn() },
}));
const mockLog: string[] = [];
jest.mock('../experience/playback/playbackServices', () => ({
  player: { connect: jest.fn(async () => true) },
  playbackSocket: { ensureConnected: jest.fn(() => { mockLog.push('socket'); }) },
  orchestrator: { resume: jest.fn() },
  kokoSocket: { replaceFor: jest.fn() },
}));
let mockStoreOpen: () => Promise<unknown> = async () => { throw new Error('no native MMKV in jest'); };
jest.mock('../storage/secureStoreFactory', () => ({ createSecureStore: jest.fn(() => mockStoreOpen()) }));
jest.mock('../health/healthSync', () => ({ syncMedicalProfile: jest.fn(async () => ({ synced: false })) }));
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  getGrantedPermissions: jest.fn(async () => []),
  requestPermission: jest.fn(),
  readRecords: jest.fn(async () => ({ records: [] })),
}));

const SESSION_SLOT = 'com.kokonadahealth.session';
const A = 'a0'.repeat(12);
const B = 'b0'.repeat(12);
const slots = new Map<string, string>();
let requests: string[] = [];
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };

function makeSecureStore(seed: Record<string, string> = {}, writes?: string[]) {
  const { SecureStore } = require('../storage/secureStore');
  const map = new Map<string, string>(Object.entries(seed));
  return new SecureStore({
    backend: {
      encrypted: true,
      getString: (k: string) => map.get(k),
      set: (k: string, v: string) => { writes?.push(k); map.set(k, v); },
      delete: (k: string) => { map.delete(k); },
      getAllKeys: () => [...map.keys()],
      clearAll: () => map.clear(),
    },
    cipher: { encrypt: (v: string) => v, decrypt: (v: string) => v },
  });
}

function load() {
  jest.resetModules();
  const Keychain = require('react-native-keychain');
  Keychain.getGenericPassword.mockImplementation(async ({ service }: { service: string }) =>
    (slots.has(service) ? { password: slots.get(service) } : false));
  Keychain.setGenericPassword.mockImplementation(async (_u: string, password: string, { service }: { service: string }) => {
    slots.set(service, password);
    return true;
  });
  Keychain.resetGenericPassword.mockImplementation(async ({ service }: { service: string }) => { slots.delete(service); return true; });
  const prod = require('../prodBootstrap');
  const { startAppLocalFirst, completeSignIn } = require('../prodBootstrap');
  const { authSession } = require('../auth/session');
  const { currentUserStore } = require('../auth/currentUser');
  const { orchestrator } = require('../experience/playback/playbackServices');
  const events: any[] = [];
  const deps = { dispatch: (e: any) => { events.push(e); }, policy: { serverVersion: jest.fn() }, onboardingSeen: () => true };
  const exchanged = (uid: string) => ({
    record: { v: 2, access: `access-${uid}`, refresh: `refresh-${uid}`, uid },
    user: { id: uid, displayName: uid, email: `${uid}@x.io` },
    passed: true,
  });
  return { prod, startAppLocalFirst, completeSignIn, authSession, currentUserStore, orchestrator, Keychain, events, deps, exchanged };
}

beforeEach(() => {
  slots.clear();
  requests = [];
  mockLog.length = 0;
  mockStoreOpen = async () => { throw new Error('no native MMKV in jest'); };
  (global as any).fetch = jest.fn(async (url: string, init: { method?: string } = {}) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    requests.push(`${init.method ?? 'GET'} ${path}`);
    return { ok: false, status: 404, json: async () => ({}) };
  });
});

afterEach(() => { jest.useRealTimers(); });

describe('shadow · #332 RA-1 · completeSignIn acts only for the session it installed', () => {
  it('a sign-in whose Keychain write is overtaken by another account\'s: superseded, no identity and no SIGNED_IN for it', async () => {
    const w = load();
    await w.startAppLocalFirst(w.deps);
    const identities: Array<string | undefined> = [];
    w.currentUserStore.subscribe((st: any) => { identities.push(st.user?.id); });
    const { kokoSocket } = require('../experience/playback/playbackServices');
    let releaseA: () => void = () => {};
    w.Keychain.setGenericPassword.mockImplementationOnce((_u: string, password: string, { service }: { service: string }) =>
      new Promise((r) => { releaseA = () => { slots.set(service, password); r(true); }; }));
    const first = w.completeSignIn(w.exchanged(A));
    await settle();
    const second = w.completeSignIn(w.exchanged(B));
    await settle();
    releaseA();
    const [ra, rb] = await Promise.all([first, second]);
    await settle();
    expect(ra).toEqual({ ok: false, reason: 'superseded' });
    expect(rb).toEqual({ ok: true, uid: B, epoch: w.authSession.sessionEpoch() });
    expect(w.events.filter((e) => e.type === 'SIGNED_IN').map((e) => e.uid)).toEqual([B]);
    expect(w.currentUserStore.getState().user?.id).toBe(B);
    expect(identities).not.toContain(A); // A's identity is never set, not even for a moment
    expect(kokoSocket.replaceFor.mock.calls).toEqual([[w.authSession.sessionEpoch()]]); // only B's epoch
  });

  it('a session that ends while the sign-in wires itself: no SIGNED_IN dispatched, superseded', async () => {
    const w = load();
    await w.startAppLocalFirst(w.deps);
    w.orchestrator.resume.mockImplementationOnce(() => { void w.authSession.clear(); }); // inside onSignedIn
    const r = await w.completeSignIn(w.exchanged(A));
    expect(r).toEqual({ ok: false, reason: 'superseded' });
    expect(w.events.filter((e) => e.type === 'SIGNED_IN')).toEqual([]);
  });
});

describe('shadow · #332 RA-2 · a record C1 refuses is invalid; a write the Keychain refuses is not', () => {
  it('a malformed record: invalid, with the epoch unmoved and no Keychain write', async () => {
    const w = load();
    await w.startAppLocalFirst(w.deps);
    const before = w.authSession.sessionEpoch();
    w.Keychain.setGenericPassword.mockClear();
    const input = w.exchanged(A);
    const r = await w.completeSignIn({ ...input, record: { ...input.record, access: '' } });
    expect(r).toEqual({ ok: false, reason: 'invalid' });
    expect(w.authSession.sessionEpoch()).toBe(before);
    expect(w.Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it('a Keychain write that fails: storeFailed, and the session is not left installed in memory', async () => {
    const w = load();
    await w.startAppLocalFirst(w.deps);
    w.Keychain.setGenericPassword.mockImplementationOnce(async () => { throw new Error('keystore unavailable'); });
    const r = await w.completeSignIn(w.exchanged(A));
    await settle();
    expect(r).toEqual({ ok: false, reason: 'storeFailed' });
    expect(w.authSession.hasSession()).toBe(false);
    expect(w.currentUserStore.getState().user).toBeNull();
    expect(w.events.filter((e) => e.type === 'SIGNED_IN')).toEqual([]);
    expect(slots.has(SESSION_SLOT)).toBe(false);
  });
});

describe('shadow · #332 RA-3 · a sign-in during a hung phase 1', () => {
  it('gets cold persistence and its connect flags once the store opens, and no second phase 2 runs', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const { resolvedKey } = require('../experience/connect/connectStore');
    const writes: string[] = [];
    let open: (s: unknown) => void = () => {};
    mockStoreOpen = () => new Promise((r) => { open = r; });
    const w = load();
    const ignition = w.startAppLocalFirst(w.deps);
    await settle();
    const r = await w.completeSignIn(w.exchanged(A));
    expect(r.ok).toBe(true);
    open(makeSecureStore({ [resolvedKey(A)]: '1' }, writes));
    const ign = await ignition;
    await ign.network;
    await settle();
    expect(requests.filter((q) => q === 'GET /api/auth/me')).toEqual([]);
    const { connectStore } = require('../experience/connect/connectStore');
    expect(connectStore.getState().resolved).toBe(true);
    const { store } = require('../state/store');
    const { setTextPrompt } = require('../state/cold/emotionSlice');
    writes.length = 0;
    store.dispatch(setTextPrompt('after the store opened'));
    jest.advanceTimersByTime(500);
    expect(writes.filter((k) => k.startsWith('cold.'))).toEqual([`cold.emotion.${A}`]);
  });
});

describe('shadow · #332 RA-4 · a throwing dispatch never rejects the ignition or leaks its subscription', () => {
  it('LOCAL_READ throws: the ignition still resolves, and dispose stops every later delivery', async () => {
    const w = load();
    const dispatch = jest.fn((e: any) => { if (e.type === 'LOCAL_READ') throw new Error('machine fault'); });
    const ign = await w.startAppLocalFirst({ ...w.deps, dispatch });
    expect(typeof ign.dispose).toBe('function');
    ign.dispose();
    dispatch.mockClear();
    await w.authSession.setSession({ v: 2, access: 'a1', refresh: 'r1', uid: A });
    (global as any).fetch = jest.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }));
    await w.authSession.refresh(); // the refresh endpoint answers 401: the session ends as dead
    expect(w.authSession.hasSession()).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
