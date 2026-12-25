// A module, not a script: this suite only require()s at run time, and without a top-level import
// or export TypeScript would merge its helpers into the global scope of every other such suite.
export {};

// H2 — the production ignition (prodBootstrap) against a FAKE BACKEND, not mocked internals.
//
// What runs for real: AuthSession (tokens from a stateful Keychain fake), the shared apiClient, the
// consent client, the health lane and its live-HR chain (startBiometrics → startLiveHr →
// getWatchToken), the live-HR switch, the real SecureStore class and every store. What is replaced:
// the native-heavy playback graph (a recording player + socket), the encrypted-store factory (a real
// SecureStore over an in-memory encrypted backend, or none), the Health Connect sync (a recorder),
// and the device (a stateful Health Connect grant list and an Android platform). The backend is a
// stateful fake `fetch` that answers by path and logs every request, so the assertions are about
// what actually leaves the device — and in what order, and on which credential.

const mockAppState = { current: 'active' as string, listeners: new Set<(state: string) => void>() };
jest.setTimeout(20000); // the first load of the module graph is slow on a cold transform cache (a 5 s default failed the first case)
jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 31 },
  AppState: {
    get currentState() { return mockAppState.current; },
    addEventListener: jest.fn((_type: string, fn: (state: string) => void) => {
      mockAppState.listeners.add(fn);
      return { remove: () => { mockAppState.listeners.delete(fn); } };
    }),
  },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    check: jest.fn(async () => false), // no Bluetooth grant: the Health Connect fallback carries the feed
    requestMultiple: jest.fn(),
  },
}));
jest.mock('../experience/playback/playbackServices', () => ({
  player: { connect: jest.fn(async () => true) },
  playbackSocket: { ensureConnected: jest.fn(() => { mockEvents.push('socket'); }) },
  orchestrator: { resume: jest.fn() },
  kokoSocket: {
    replaceFor: jest.fn((epoch: number) => { mockEvents.push(`replaceFor ${epoch}`); }),
    abandonPendingHeart: jest.fn(() => { mockEvents.push('abandonPendingHeart'); }),
  },
}));
let mockSecure: unknown = null;
jest.mock('../storage/secureStoreFactory', () => ({
  createSecureStore: jest.fn(async () => {
    if (!mockSecure) throw new Error('no native MMKV in jest');
    return mockSecure;
  }),
}));
const mockEvents: string[] = [];
jest.mock('../health/healthSync', () => ({
  syncMedicalProfile: jest.fn(async () => { mockEvents.push('hc-sync'); return { synced: false, reason: 'no-data' }; }),
}));
const mockHc = { granted: [] as unknown[], records: [] as unknown[] };
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  getGrantedPermissions: jest.fn(async () => mockHc.granted),
  requestPermission: jest.fn(),
  readRecords: jest.fn(async () => ({ records: mockHc.records })),
}));

const SESSION_SLOT = 'com.kokonadahealth.session';
const WATCH_SLOT = 'com.kokonadahealth.watchToken';
const HC_GRANT = { accessType: 'read', recordType: 'HeartRate' };
// The Keychain, by service — it outlives a process the way the real one does.
const keychainSlots = new Map<string, string>();

type Answer = 'ok' | 'offline' | 'hang' | number; // 'offline': the request throws, as RN's fetch does with no network; 'hang': it never settles

// Account ids are Mongo ids: C1's session record holds only a 24-hex uid.
const U1 = 'c1'.repeat(12);
const ACCOUNT_A = 'a0'.repeat(12);
const ACCOUNT_B = 'b0'.repeat(12);

interface FakeBackend {
  me: { id: string; displayName: string; email: string; policy?: unknown };
  meAnswer: Answer; // how GET /api/auth/me answers the boot's stored access token
  refreshAnswer: Answer; // how POST /api/auth/refresh answers (ok rotates to access-2/refresh-2)
  spotifyConnected: boolean;
  consent: { granted: boolean; staleVersion: boolean };
  mints: number;
  requests: Array<{ method: string; path: string; auth: string | null }>;
}

let backend: FakeBackend;

function installFakeBackend(): void {
  backend = {
    me: { id: U1, displayName: 'Dan', email: 'd@x.io' },
    meAnswer: 'ok',
    refreshAnswer: 'ok',
    spotifyConnected: false,
    consent: { granted: false, staleVersion: false },
    mints: 0,
    requests: [],
  };
  (global as any).fetch = jest.fn(async (url: string, init: { method?: string; headers?: Record<string, string> } = {}) => {
    const method = init.method ?? 'GET';
    const path = String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const auth = init.headers?.Authorization ?? null;
    backend.requests.push({ method, path, auth });
    mockEvents.push(`${method} ${path}`);
    const json = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
    const current = backend.consent.granted && !backend.consent.staleVersion;
    if (path === '/api/auth/me') {
      // A rotated token is always accepted; the stored one answers as the test says.
      if (auth === 'Bearer access-2' || backend.meAnswer === 'ok') return json(200, backend.me);
      if (backend.meAnswer === 'offline') throw new TypeError('Network request failed');
      if (backend.meAnswer === 'hang') return new Promise(() => {});
      return json(backend.meAnswer, { error: 'x' });
    }
    if (method === 'POST' && path === '/api/auth/refresh') {
      if (backend.refreshAnswer === 'offline') throw new TypeError('Network request failed');
      if (backend.refreshAnswer === 'hang') return new Promise(() => {});
      if (backend.refreshAnswer === 'ok') return json(200, { token: 'access-2', refreshToken: 'refresh-2' });
      return json(backend.refreshAnswer, { error: 'Invalid refresh token' });
    }
    if (path === '/api/integrations/status') return json(200, { spotifyConnected: backend.spotifyConnected });
    if (path === '/api/consent/status') return json(200, { ...backend.consent, currentVersion: 1 });
    if (method === 'POST' && path === '/api/integrations/watch/token') {
      if (!current) return json(403, { error: 'consent_required' });
      backend.mints += 1;
      return json(201, { token: `whr_minted_${backend.mints}` });
    }
    if (method === 'POST' && path === '/api/integrations/watch/hr') return json(202, { ok: true });
    return json(404, { error: 'not found' });
  });
}

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
const hits = (path: string) => backend.requests.filter((r) => r.path === path).length;
const HEALTH_PATHS = ['/api/consent/status', '/api/integrations/watch/token', '/api/integrations/watch/hr'];

// A REAL SecureStore over an in-memory encrypted backend (identity cipher), so the boot's KV
// bindings read and write through the same class production uses.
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

// The encrypted disk of a phone on which the given accounts made an explicit wearable link earlier.
const linkedDisk = (links: Record<string, 'on' | 'off'>) => {
  const { liveHrLinkKey } = require('../health/liveHrSwitch');
  return makeSecureStore(Object.fromEntries(Object.entries(links).map(([uid, v]) => [liveHrLinkKey(uid), v])));
};

let lane: { stop: () => Promise<void> } | null = null;

// MB-330, DEC-194 items 155, 162 and 165: the interim push demand holds only while ALL of these hold at once:
// the foreground, the signed-in account's own Live choice (the toggle moved while it was signed in), v1's
// player status 'connected', a track loaded, and playback not paused. Each helper below moves one of them
// through the real store the composition root reads.
const conditions = {
  foreground: (on: boolean) => {
    mockAppState.current = on ? 'active' : 'background';
    for (const l of [...mockAppState.listeners]) l(mockAppState.current);
  },
  ownLive: (on: boolean) => { require('../experience/generate/liveModeStore').liveModeStore.getState().setLiveMode(on); },
  connected: (on: boolean) => { require('../experience/player/playerStatusStore').playerStatusStore.getState().set(on ? 'connected' : 'connecting'); },
  trackLoaded: (on: boolean) => {
    const np = require('../experience/playback/nowPlayingStore').nowPlayingStore;
    np.getState().set({ track: on ? { id: 'trk-1', title: 'T', artist: 'A' } : null, isPlaying: np.getState().isPlaying });
  },
  playing: (on: boolean) => {
    const np = require('../experience/playback/nowPlayingStore').nowPlayingStore;
    np.getState().set({ track: np.getState().track, isPlaying: on });
  },
} as const;
type Condition = keyof typeof conditions;
const CONDITIONS = Object.keys(conditions) as Condition[];
const liveOn = (except?: Condition) => { for (const c of CONDITIONS) conditions[c](c !== except); };

// Fresh module graph per test (or per simulated process): prodBootstrap holds singletons (session,
// current user, stores, lane). The Keychain and the encrypted disk carry over, as they do on a phone.
// signedIn 'as-left': the session slot is whatever the previous process left in the Keychain.
// C2: `ignition` names the boot under test. v1 is startApp + the sign-in screen's own sequence; localFirst is
// startAppLocalFirst + completeSignIn over a recording boot machine. `uid` stores C1's v2 record for that
// account instead of v1's bare pair (both ignitions read it).
type IgnitionName = 'v1' | 'localFirst';
const IGNITIONS: ReadonlyArray<readonly [string, IgnitionName]> = [
  ['v1 (startApp, onSignedIn)', 'v1'],
  ['local-first (startAppLocalFirst, completeSignIn)', 'localFirst'],
];
const recordFor = (uid: string, n = '1') => JSON.stringify({ v: 2, access: `access-${n}`, refresh: `refresh-${n}`, uid });

function load(opts: { signedIn: boolean | 'as-left'; ignition?: IgnitionName; uid?: string }) {
  jest.resetModules();
  const Keychain = require('react-native-keychain');
  if (opts.signedIn === true) {
    keychainSlots.set(SESSION_SLOT, opts.uid ? recordFor(opts.uid) : JSON.stringify({ access: 'access-1', refresh: 'refresh-1' }));
  } else if (opts.signedIn === false) keychainSlots.delete(SESSION_SLOT);
  Keychain.getGenericPassword.mockImplementation(async ({ service }: { service: string }) =>
    (keychainSlots.has(service) ? { password: keychainSlots.get(service) } : false));
  Keychain.setGenericPassword.mockImplementation(async (_u: string, password: string, { service }: { service: string }) => {
    keychainSlots.set(service, password);
    return true;
  });
  Keychain.resetGenericPassword.mockImplementation(async ({ service }: { service: string }) => {
    keychainSlots.delete(service);
    return true;
  });
  const prod = require('../prodBootstrap');
  const { startAppLocalFirst, completeSignIn } = require('../prodBootstrap');
  const { player, orchestrator, playbackSocket, kokoSocket } = require('../experience/playback/playbackServices');
  const { syncMedicalProfile } = require('../health/healthSync');
  const { requestMultiple } = require('react-native').PermissionsAndroid;
  const services = require('../health/healthLaneServices');
  const { currentUserStore } = require('../auth/currentUser');
  const { authSession } = require('../auth/session');
  const hc = require('react-native-health-connect');
  lane = services.healthLane;
  // The boot machine and the policy port the composition root binds at the cutover, recorded.
  const machine = { events: [] as any[], requestsAtLocalRead: -1, epochAtLocalRead: -1, seen: new Set<string>() };
  const policyVersions: unknown[] = [];
  const deps = {
    dispatch: (e: any) => {
      if (e.type === 'LOCAL_READ') {
        machine.requestsAtLocalRead = backend.requests.length;
        machine.epochAtLocalRead = authSession.sessionEpoch();
      }
      machine.events.push(e);
      mockEvents.push(`dispatch ${e.type}`);
    },
    policy: { serverVersion: (v: unknown) => { policyVersions.push(v); } },
    onboardingSeen: (uid: string) => machine.seen.has(uid),
  };
  const ignition = opts.ignition ?? 'v1';
  let ignited: any = null;
  const boot = async () => {
    if (ignition === 'v1') return prod.startApp();
    ignited = await startAppLocalFirst(deps);
    await ignited.network;
  };
  // The sign-in screen's own sequence: the provider answers, the identity lands, then onSignedIn.
  // Local-first: the sign-in adapter hands completeSignIn the exchange's record and user, with the pass.
  const signIn = async (id: string) => {
    if (ignition === 'localFirst') {
      const r = await completeSignIn({
        record: { v: 2, access: `access-${id}`, refresh: `refresh-${id}`, uid: id },
        user: { id, displayName: id, email: `${id}@x.io` },
        passed: true,
      });
      expect(r).toEqual(expect.objectContaining({ ok: true }));
      return;
    }
    await authSession.setSession({ access: `access-${id}`, refresh: `refresh-${id}` });
    currentUserStore.getState().setUser({ id, displayName: id, email: `${id}@x.io` });
    await prod.onSignedIn();
  };
  const watchReads = () => Keychain.getGenericPassword.mock.calls.filter(([o]: any[]) => o?.service === WATCH_SLOT).length;
  const types = () => machine.events.map((e) => e.type);
  return {
    prod, player, orchestrator, playbackSocket, kokoSocket, syncMedicalProfile, requestMultiple, healthLane: services.healthLane, services,
    currentUserStore, authSession, signIn, boot, hc, watchReads, deps, machine, types, policyVersions, ignition: () => ignited,
  };
}

beforeEach(() => {
  installFakeBackend();
  mockAppState.current = 'active';
  mockAppState.listeners.clear();
  mockSecure = null;
  mockEvents.length = 0;
  mockHc.granted = [];
  mockHc.records = [];
  keychainSlots.clear();
});

afterEach(async () => {
  // Stop any lane a test left running so the fallback's 3-minute interval never outlives it.
  if (lane) await lane.stop();
  lane = null;
  jest.useRealTimers();
});

describe('prodBootstrap — the Spotify player at boot (H2)', () => {
  it('signed-out boot: no Spotify connect and no integrations read', async () => {
    const { prod, player } = load({ signedIn: false });
    backend.spotifyConnected = true; // even a linked account on the server must not matter
    await prod.startApp();
    await settle();
    expect(player.connect).not.toHaveBeenCalled();
    expect(hits('/api/integrations/status')).toBe(0);
  });

  it('signed-in boot with Spotify linked on the server: connects exactly once', async () => {
    const { prod, player } = load({ signedIn: true });
    backend.spotifyConnected = true;
    await prod.startApp();
    await settle();
    expect(hits('/api/integrations/status')).toBe(1);
    expect(player.connect).toHaveBeenCalledTimes(1);
  });

  it('signed-in boot, Spotify NOT linked: never connects (no login screen at launch)', async () => {
    const { prod, player } = load({ signedIn: true });
    backend.spotifyConnected = false;
    await prod.startApp();
    await settle();
    expect(player.connect).not.toHaveBeenCalled();
  });

  // HX-2 B1: Disconnect Spotify suspends the playback conductor so a late playlist cannot reconnect
  // Spotify. A fresh sign-in (a new session, maybe a new account) lifts that — without connecting.
  it('onSignedIn lifts a Spotify-disconnect suspension (resume), and still does not connect', async () => {
    const { prod, player, orchestrator, signIn } = load({ signedIn: false });
    await prod.startApp();
    await signIn('u1');
    await settle();
    expect(orchestrator.resume).toHaveBeenCalledTimes(1);
    expect(player.connect).not.toHaveBeenCalled();
  });

  it('onSignedIn never connects the player', async () => {
    const { prod, player, signIn } = load({ signedIn: false });
    backend.spotifyConnected = true;
    await prod.startApp();
    await signIn('u1');
    await settle();
    expect(player.connect).not.toHaveBeenCalled();
  });
});

// QA-098 (RA-11, C2): every case runs over both ignitions. v1's startApp and onSignedIn stay until the
// cutover, and the local-first ignition must open no other door to live heart rate, the whr_ mint or
// Bluetooth: the same cases, the same disk, the same fake backend.
describe.each(IGNITIONS)('prodBootstrap — the health lane at boot and sign-in (H2) · %s', (_name, ign) => {
  it('signed-out boot: no consent read, no whr_ mint, no Health Connect sync', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const { boot, syncMedicalProfile } = load({ signedIn: false, ignition: ign });
    mockHc.granted = [HC_GRANT]; // a device-level grant must not matter
    backend.consent = { granted: true, staleVersion: false };
    await boot();
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(syncMedicalProfile).not.toHaveBeenCalled();
  });

  it('signed-in, mood-only (no wearable link): no health request leaves the device, no prompt, and the boot sync does not run', async () => {
    mockSecure = makeSecureStore();
    const { boot, syncMedicalProfile, requestMultiple, healthLane } = load({ signedIn: true, ignition: ign, uid: U1 });
    backend.consent = { granted: true, staleVersion: false }; // even a server grant must not matter
    await boot();
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(syncMedicalProfile).not.toHaveBeenCalled();
    expect(requestMultiple).not.toHaveBeenCalled();
    expect(healthLane.status()).toBe('idle');
  });

  it('signed-in, linked here + a current grant: one consent read, the boot sync, and NO whr_ mint until a push is demanded (item 124) — never a prompt', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const { boot, syncMedicalProfile, requestMultiple, healthLane } = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = { granted: true, staleVersion: false };
    await boot();
    await settle();
    expect(hits('/api/consent/status')).toBe(1);
    expect(hits('/api/integrations/watch/token')).toBe(0);
    expect(healthLane.status()).toBe('running');
    liveOn();
    await settle();
    expect(hits('/api/integrations/watch/token')).toBe(1); // lazily, at the first allowed push
    expect(hits('/api/integrations/watch/hr')).toBe(1);
    expect(syncMedicalProfile).toHaveBeenCalledTimes(1);
    // The sync reads and uploads Art.9 data, so it waits for the gate's answer.
    expect(mockEvents.indexOf('hc-sync')).toBeGreaterThan(mockEvents.indexOf('GET /api/consent/status'));
    expect(requestMultiple).not.toHaveBeenCalled();
  });

  it.each([
    ['no grant on file', { granted: false, staleVersion: false }],
    ['a stale grant', { granted: true, staleVersion: true }],
  ])('signed-in, linked here, but %s: no mint, and the boot sync does not run', async (_l, consent) => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const { boot, syncMedicalProfile, healthLane } = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = consent;
    await boot();
    await settle();
    expect(hits('/api/consent/status')).toBe(1);
    expect(hits('/api/integrations/watch/token')).toBe(0);
    expect(syncMedicalProfile).not.toHaveBeenCalled();
    expect(healthLane.status()).toBe('idle');
  });

  it('a Disconnect from an earlier session (the durable switch in the encrypted store) keeps live HR off — the Art.9 sync still runs', async () => {
    mockSecure = linkedDisk({ [U1]: 'off' });
    const { boot, syncMedicalProfile, healthLane } = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    await boot();
    await settle();
    expect(hits('/api/integrations/watch/token')).toBe(0);
    expect(healthLane.status()).toBe('idle');
    expect(syncMedicalProfile).toHaveBeenCalledTimes(1);
  });

  it('a sign-in, linked here + a current grant: starts the lane once (one consent read), and mints only once the account turns Live on', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const { boot, healthLane, signIn } = load({ signedIn: false, ignition: ign });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = { granted: true, staleVersion: false };
    await boot();
    await signIn(U1);
    await settle();
    expect(hits('/api/consent/status')).toBe(1);
    expect(hits('/api/integrations/watch/token')).toBe(0);
    expect(healthLane.status()).toBe('running');
    liveOn();
    await settle();
    expect(hits('/api/integrations/watch/token')).toBe(1);
  });

  it('a sign-in, mood-only: no health request leaves the device', async () => {
    mockSecure = makeSecureStore();
    const { boot, signIn } = load({ signedIn: false, ignition: ign });
    await boot();
    await signIn(U1);
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
  });
});

// Review H2-C1 through the real ignition: the phone holds account A's Health Connect grant and A's
// link; account B, holding a current Art.9 grant given on ANOTHER phone, signs in here. Nothing
// health-related may happen for B — not at sign-in, and not at B's next boot, whose Health Connect
// history sync would otherwise upload this phone's data to B.
describe.each(IGNITIONS)('prodBootstrap — account B on the phone where account A linked (review H2-C1) · %s', (_name, ign) => {
  it('B signs in: no consent read, no mint, no credential read, no Health Connect read — and B\'s next boot runs no sync', async () => {
    mockSecure = linkedDisk({ [ACCOUNT_A]: 'on' });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = { granted: true, staleVersion: false };

    // Process 1: a signed-out launch, then B signs in.
    const first = load({ signedIn: false, ignition: ign });
    await first.boot();
    await first.signIn(ACCOUNT_B);
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(first.watchReads()).toBe(0);
    expect(first.hc.readRecords).not.toHaveBeenCalled();
    expect(first.healthLane.status()).toBe('idle');

    // Process 2: B's stored session boots the app.
    backend.me = { id: ACCOUNT_B, displayName: 'B', email: 'b@x.io' };
    const second = load({ signedIn: true, ignition: ign, uid: ACCOUNT_B });
    await second.boot();
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(second.watchReads()).toBe(0);
    expect(second.hc.readRecords).not.toHaveBeenCalled();
    expect(second.syncMedicalProfile).not.toHaveBeenCalled();
    expect(second.healthLane.status()).toBe('idle');
  });
});

// The class the review names, one step further: whatever an EARLIER identity left behind on this
// phone must not carry the next account's readings. A session can die without a logout (a revoked
// refresh family: the socket's auth-expired path and the boot's dead-token path only clear the session
// pair), so the logout teardown that stops the feed and wipes the whr_ credential never ran. The
// credential belongs to the account it was minted for; the Keychain slot belongs to the phone.
describe.each(IGNITIONS)('prodBootstrap — a fresh sign-in starts the health lane from nothing (identity boundary) · %s', (_name, ign) => {
  const current = { granted: true, staleVersion: false };
  const pushesOn = (token: string) =>
    backend.requests.filter((r) => r.path === '/api/integrations/watch/hr' && r.auth === `Bearer ${token}`).length;

  it('a feed still running on account A\'s credential is stopped when B signs in, and B\'s readings ride only a credential minted for B', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const { FALLBACK_INTERVAL_MS } = require('../health/restFallback');
    mockSecure = linkedDisk({ [ACCOUNT_A]: 'on', [ACCOUNT_B]: 'on' }); // both linked this phone before
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = current;
    backend.me = { id: ACCOUNT_A, displayName: 'A', email: 'a@x.io' };

    const w = load({ signedIn: true, ignition: ign, uid: ACCOUNT_A });
    await w.boot();
    await settle();
    liveOn(); // A turns Live on
    await settle();
    expect(pushesOn('whr_minted_1')).toBe(1); // A's feed is live on A's credential

    await w.authSession.clear(); // A's session dies — no logout, no teardown
    await w.signIn(ACCOUNT_B);
    await settle();
    expect(backend.mints).toBe(1); // item 155: A's Live is not B's; nothing is minted for B yet
    conditions.ownLive(false);
    conditions.ownLive(true); // B's own choice
    await settle();

    expect(backend.mints).toBe(2); // B gets a credential of its own
    expect(keychainSlots.get(WATCH_SLOT)).toBe('whr_minted_2');
    const aBefore = pushesOn('whr_minted_1');
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
    await settle();
    expect(pushesOn('whr_minted_1')).toBe(aBefore); // A's feed is gone for good
    expect(pushesOn('whr_minted_2')).toBeGreaterThan(0);
    expect(w.healthLane.status()).toBe('running');
  });

  it('a credential account A left in the Keychain (its session died, so nothing wiped it) is never used for B', async () => {
    mockSecure = linkedDisk({ [ACCOUNT_B]: 'on' });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = current;
    keychainSlots.set(WATCH_SLOT, 'whr_account_a');

    const w = load({ signedIn: false, ignition: ign }); // the boot found A's session dead and landed on SignIn
    await w.boot();
    await w.signIn(ACCOUNT_B);
    await settle();
    liveOn(); // B turns Live on
    await settle();

    expect(pushesOn('whr_account_a')).toBe(0);
    expect(backend.mints).toBe(1);
    expect(keychainSlots.get(WATCH_SLOT)).toBe('whr_minted_1');
    expect(pushesOn('whr_minted_1')).toBe(1);
  });

  it('B with no link here: A\'s running feed and A\'s credential are both gone, and nothing is minted', async () => {
    mockSecure = linkedDisk({ [ACCOUNT_A]: 'on' });
    mockHc.granted = [HC_GRANT];
    backend.consent = current;
    backend.me = { id: ACCOUNT_A, displayName: 'A', email: 'a@x.io' };

    const w = load({ signedIn: true, ignition: ign, uid: ACCOUNT_A });
    await w.boot();
    await settle();
    expect(w.healthLane.status()).toBe('running');

    await w.authSession.clear();
    backend.requests.length = 0;
    await w.signIn(ACCOUNT_B);
    await settle();

    expect(w.healthLane.status()).toBe('idle');
    expect(keychainSlots.has(WATCH_SLOT)).toBe(false);
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
  });
});

// MB-330 (L1's composition-root half): both ignitions bind the health-read gate to the store they opened
// (C-P5-7), and the composition root is the single writer of the lane's push demand, from the interim
// condition of DEC-194 items 141, 155, 162 and 165.
describe.each(IGNITIONS)('prodBootstrap — the health-read gate and the interim push demand (MB-330) · %s', (_name, ign) => {
  const CURRENT = { granted: true, staleVersion: false };

  it('the boot binds the read gate to its store: an owed withdrawal on this phone means 0 health requests', async () => {
    const { owedWithdrawKey } = require('../health/healthReadGate');
    mockSecure = linkedDisk({ [U1]: 'on' });
    (mockSecure as any).setItem(owedWithdrawKey(U1), '{"requestId":"r","at":1}');
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    await w.boot();
    liveOn();
    await settle();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(w.syncMedicalProfile).not.toHaveBeenCalled();
  });

  it('all five conditions at once: the lane sends', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await w.boot();
    liveOn();
    await settle();
    expect(w.healthLane.pushDemand()).toBe(true);
    expect(hits('/api/integrations/watch/hr')).toBe(1);
  });

  it.each(CONDITIONS.map((c) => [c] as const))('item 165: with %s off and every other condition on, 0 sends; turned on, it sends', async (off) => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await w.boot();
    liveOn(off);
    await settle();
    expect(w.healthLane.status()).toBe('running'); // armed: the phone reads
    expect(w.healthLane.pushDemand()).toBe(false);
    expect(hits('/api/integrations/watch/token')).toBe(0);
    expect(hits('/api/integrations/watch/hr')).toBe(0);

    conditions[off](true); // control: this one condition was the only thing holding it back
    await settle();
    expect(w.healthLane.pushDemand()).toBe(true);
    expect(hits('/api/integrations/watch/hr')).toBe(1);
  });

  it('item 155: a Live preference left on by another account never sends for this one', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    (mockSecure as any).setItem('koko.liveMode', '1'); // the device-wide v1 preference, left on
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await w.boot();
    for (const c of CONDITIONS) if (c !== 'ownLive') conditions[c](true);
    await settle();
    expect(require('../experience/generate/liveModeStore').liveModeStore.getState().liveMode).toBe(true);
    expect(w.healthLane.pushDemand()).toBe(false);
    expect(HEALTH_PATHS.slice(1).map(hits)).toEqual([0, 0]);
  });

  // MB-332 (C-P2-4): a `closed` lane verdict drops the socket's pending heart request, so no reconnect or
  // building retry re-sends a heart rate after the grant is gone.
  it('a closed verdict drops the pending heart request; an open one does not', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    await w.boot();
    await settle();
    expect(w.healthLane.verdict()).toEqual({ state: 'open' });
    expect(mockEvents).not.toContain('abandonPendingHeart');
    backend.consent = { granted: false, staleVersion: false }; // withdrawn on another phone
    await w.services.recheckHealthOnForeground();
    await settle();
    expect(w.healthLane.verdict()).toEqual({ state: 'closed', reason: 'withdrawn' });
    expect(mockEvents.filter((e) => e === 'abandonPendingHeart')).toHaveLength(1);
  });

  // The boot never throws (H2, C2): a wiring step that throws (an AppState that cannot subscribe) leaves the
  // boot running and the demand off, since an unreadable foreground is not the foreground.
  // RA-2 (#340 /ship audit): a wiring step that throws never breaks the boot (H2, C2); the step is named by a fixed
  // code in one warning (no error text, no id), and while any step is unwired the demand is written off, never on.
  it('RA-2: a wiring step that throws never breaks the boot; it is reported by a fixed code and the demand stays off', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    // After load(): it resets the module registry, and with it the react-native mock.
    require('react-native').AppState.addEventListener.mockImplementationOnce(() => { throw new Error('no AppState U1'); });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await expect(w.boot()).resolves.toBeUndefined();
    await settle();
    expect(hits('/api/consent/status')).toBe(1); // the lane still started
    liveOn(); // every condition on
    await settle();
    expect(w.healthLane.pushDemand()).toBe(false);
    expect(hits('/api/integrations/watch/hr')).toBe(0);
    const wiring = warn.mock.calls.filter((c) => c[0] === '[koko] health wiring step failed');
    expect(wiring).toEqual([['[koko] health wiring step failed', 'appState']]);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(U1);
    warn.mockRestore();
  });

  it('RA-2: with the AppState subscription failed, a demand that was on never survives the background', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    require('react-native').AppState.addEventListener.mockImplementationOnce(() => { throw new Error('no AppState'); });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await w.boot();
    liveOn();
    await settle();
    mockAppState.current = 'background'; // no listener can see this: the subscription failed
    await settle();
    expect(w.healthLane.pushDemand()).toBe(false);
  });

  it('RA-1: a withdrawal made on this phone drops the pending heart request (stop publishes no closed verdict)', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    await w.boot();
    await settle();
    expect(w.healthLane.verdict()).toEqual({ state: 'open' });
    mockEvents.length = 0;
    await w.services.onConsentWithdrawn();
    await settle();
    expect(mockEvents.filter((e) => e === 'abandonPendingHeart')).toHaveLength(1);
  });

  it('RA-1: a live-HR Disconnect drops the pending heart request', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    await w.boot();
    await settle();
    mockEvents.length = 0;
    await w.services.onLiveHrDisconnected();
    await settle();
    expect(mockEvents.filter((e) => e === 'abandonPendingHeart')).toHaveLength(1);
  });

  // RA-8: the boot's hydrate is never recorded as the account's choice, whatever the call order.
  it('RA-8: binding the Live store again after the boot, with Live stored on, records no choice for the account', async () => {
    const { liveChoiceKey } = require('../health/healthLaneServices');
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    await w.boot();
    await settle();
    (mockSecure as any).setItem('koko.liveMode', '1');
    const { bindLiveModeKV, liveModeStore } = require('../experience/generate/liveModeStore');
    bindLiveModeKV({ getString: (k: string) => (mockSecure as any).getItem(k) ?? undefined, set: (k: string, v: string) => { (mockSecure as any).setItem(k, v); } });
    expect(liveModeStore.getState().liveMode).toBe(true); // the hydrate ran
    expect((mockSecure as any).getItem(liveChoiceKey(U1)) ?? null).toBeNull(); // absent (SecureStore answers null)
  });

  it('a condition dropping while sending stops the sends at once', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const { FALLBACK_INTERVAL_MS } = require('../health/restFallback');
    mockSecure = linkedDisk({ [U1]: 'on' });
    const w = load({ signedIn: true, ignition: ign, uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = CURRENT;
    await w.boot();
    liveOn();
    await settle();
    const before = hits('/api/integrations/watch/hr');
    conditions.playing(false); // paused
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
    await settle();
    expect(hits('/api/integrations/watch/hr')).toBe(before);
  });
});

// RA-5 (#340 /ship audit): in the local-first ignition the identity lands only after /me, so a Live toggle made
// before it is recorded under the session's own uid (the record's), and the demand still waits for the verified one.
describe('prodBootstrap — a Live toggle before /me counts as the session account\'s choice (RA-5)', () => {
  it('toggled while /me is offline: no demand yet; once /me lands for that account, the demand is on', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    backend.meAnswer = 'offline';
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = { granted: true, staleVersion: false };
    await w.boot();
    await settle();
    expect(w.currentUserStore.getState().user).toBeNull();
    liveOn(); // the toggle moves before the identity is known
    await settle();
    expect(w.healthLane.pushDemand()).toBe(false); // gated on the verified uid
    backend.meAnswer = 'ok';
    await w.ignition().retry();
    await settle();
    expect(w.currentUserStore.getState().user?.id).toBe(U1);
    expect(w.healthLane.pushDemand()).toBe(true);
  });
});

// RA-11 (the delta audit at bba0035): a session that dies without a logout leaves account A as the current user
// while B's session is installed before /me; a toggle in that window belongs to neither, and A's key stays unwritten.
describe("prodBootstrap — a toggle while the identity and the session disagree is nobody's choice (RA-11)", () => {
  it("A ends dead, B is installed before /me, a toggle: A's choice key stays unwritten, and no demand", async () => {
    const { liveChoiceKey } = require('../health/healthLaneServices');
    mockSecure = linkedDisk({ [U1]: 'on', [ACCOUNT_B]: 'on' });
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    expect(w.currentUserStore.getState().user?.id).toBe(U1);
    await w.authSession.clear(); // A's session dies: no logout, no teardown, A stays the current user
    await w.authSession.setSession({ v: 2, access: 'access-b', refresh: 'refresh-b', uid: ACCOUNT_B });
    expect(w.currentUserStore.getState().user?.id).toBe(U1);
    liveOn(); // the toggle moves in the window
    await settle();
    expect((mockSecure as any).getItem(liveChoiceKey(U1)) ?? null).toBeNull();
    expect((mockSecure as any).getItem(liveChoiceKey(ACCOUNT_B)) ?? null).toBeNull();
    expect(w.healthLane.pushDemand()).toBe(false);
  });
});

// RA-12 (the delta audit at bba0035): a wiring step that failed in one ignition is retried at the next, and the
// steps that already ran are not wired twice.
describe('prodBootstrap — a failed wiring step is retried once, and nothing is wired twice (RA-12)', () => {
  it('AppState fails in startApp, startAppLocalFirst wires it: two subscribe attempts, one Live listener, demand on', async () => {
    const { liveChoiceKey } = require('../health/healthLaneServices');
    const writes: string[] = [];
    const { liveHrLinkKey } = require('../health/liveHrSwitch');
    mockSecure = makeSecureStore({ [liveHrLinkKey(U1)]: 'on' }, writes);
    const w = load({ signedIn: true, ignition: 'v1', uid: U1 });
    const rn = require('react-native');
    rn.AppState.addEventListener.mockImplementationOnce(() => { throw new Error('no AppState'); });
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }];
    backend.consent = { granted: true, staleVersion: false };
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    await w.prod.startApp(); // first ignition: the AppState step fails
    await settle();
    const second = await w.prod.startAppLocalFirst(w.deps); // same module graph: the retry
    await second.network;
    await settle();
    warn.mockRestore();
    expect(rn.AppState.addEventListener).toHaveBeenCalledTimes(2);
    writes.length = 0;
    liveOn(); // one toggle among the five conditions
    await settle();
    expect(writes.filter((k) => k === liveChoiceKey(U1))).toHaveLength(1);
    expect(w.healthLane.pushDemand()).toBe(true);
  });
});

// C2 (B1 charter §6 item 2): the boot used to clear the stored session on ANY failed /me — an
// airplane-mode cold start or a 5xx signed the user out for good. Only a dead session is cleared
// now: a 401 whose refresh the server answers 401 (AuthSession ends it). Everything else keeps the
// session, so the next launch with a network recovers the user without a new sign-in.
// RA-3 (S2): a session that ends without a logout (a dead refresh: the teardown that wipes the cold
// writer never runs) left its ColdPersistence attached, and the next sign-in attached a second one beside
// it: every change was written twice, and a write still pending from the old account could land under
// the new account's key. makeColdPersistence detaches the previous writer first.
describe('prodBootstrap — one cold-persistence writer at a time (RA-3)', () => {
  it('a session that died without a logout, then a sign-in as B: one change is one write, under the key of B', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const writes: string[] = [];
    mockSecure = makeSecureStore({}, writes);
    const w = load({ signedIn: true });
    await w.prod.startApp(); // u1's boot attaches its writer
    await settle();
    await w.authSession.clear(); // u1's session dies: no logout, so no teardown
    await w.signIn('account-b');
    await settle();
    const { store } = require('../state/store');
    const { setTextPrompt } = require('../state/cold/emotionSlice');
    writes.length = 0;
    store.dispatch(setTextPrompt('after the switch'));
    jest.advanceTimersByTime(500);
    expect(writes.filter((k) => k.startsWith('cold.'))).toEqual(['cold.emotion.account-b']);
  });
});

// SA-V2NT-7 (MB-541): the account swap of the emotional state is the FIRST step of a sign-in and runs in its own
// try. It used to sit after orchestrator.resume() and ensureConnected() in one try, so a throw there left the previous
// account's writer attached and the new account's key received the old account's taps. With no encrypted store the
// state was never reset at all (RA-16).
describe('prodBootstrap — the cold swap on sign-in does not depend on the steps before it (SA-V2NT-7)', () => {
  it('(a) a step that throws before the swap: the next account starts clean and its key holds only its own taps', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const writes: string[] = [];
    mockSecure = makeSecureStore({}, writes);
    const w = load({ signedIn: true });
    await w.prod.startApp();
    await settle();
    const { store } = require('../state/store');
    const { addTap, setActivity } = require('../state/cold/emotionSlice');
    store.dispatch(addTap({ x: 0.1, y: 0.1 }));
    store.dispatch(setActivity('running'));
    jest.advanceTimersByTime(500);
    await w.authSession.clear(); // u1's session dies with no logout
    w.playbackSocket.ensureConnected.mockImplementationOnce(() => { throw new Error('socket step failed'); });
    await w.signIn('account-b');
    await settle();
    expect(store.getState().emotion.taps).toEqual([]);
    expect(store.getState().emotion.activity).toBeNull();
    writes.length = 0;
    store.dispatch(addTap({ x: 0.9, y: 0.9 }));
    jest.advanceTimersByTime(500);
    expect(writes.filter((k) => k.startsWith('cold.'))).toEqual(['cold.emotion.account-b']);
    const stored = JSON.parse((mockSecure as any).getItem('cold.emotion.account-b'));
    expect(stored.taps).toEqual([{ x: 0.9, y: 0.9 }]);
    expect(stored.activity ?? null).toBeNull();
  });

  it('(b) with no encrypted store the next account starts clean, in memory and in its first emotion_update', async () => {
    mockSecure = null; // the store could not be opened
    const w = load({ signedIn: true });
    await w.prod.startApp();
    await settle();
    const { store } = require('../state/store');
    const { addTap, setActivity } = require('../state/cold/emotionSlice');
    store.dispatch(addTap({ x: 0.4, y: 0.4 }));
    store.dispatch(setActivity('walking'));
    await w.authSession.clear();
    await w.signIn('account-b');
    await settle();
    expect(store.getState().emotion.taps).toEqual([]);
    expect(store.getState().emotion.activity).toBeNull();
  });
});

describe('prodBootstrap — identity recovery at boot (C2)', () => {
  const STORED = JSON.stringify({ access: 'access-1', refresh: 'refresh-1' });

  it.each([
    ['an offline cold start (the /me request throws)', 'offline' as Answer, 'ok' as Answer],
    ['a 5xx from /me', 503 as Answer, 'ok' as Answer],
    ['a 401 whose refresh cannot reach the server', 401 as Answer, 'offline' as Answer],
    ['a 401 whose refresh gets a 5xx', 401 as Answer, 503 as Answer],
    ['a 401 whose refresh hits the auth rate limit (429)', 401 as Answer, 429 as Answer],
  ])('%s keeps the session in memory and in the Keychain', async (_l, meAnswer, refreshAnswer) => {
    const { prod, authSession, currentUserStore } = load({ signedIn: true });
    backend.meAnswer = meAnswer;
    backend.refreshAnswer = refreshAnswer;
    await prod.startApp();
    await settle();
    expect(keychainSlots.get(SESSION_SLOT)).toBe(STORED);
    expect(authSession.getAccessToken()).toBe('access-1');
    expect(currentUserStore.getState().user).toBeNull(); // no identity recovered on this launch
  });

  // v1 routes on the recovered identity only (AppFlow), so a kept session with no user shows SignIn.
  // Nothing may run under that hidden session: a socket opened here would be the one a sign-in as
  // ANOTHER account inherits (onSignedIn's ensureConnected leaves a live socket alone).
  it('a kept session with no recovered identity starts nothing: no socket, no player, no health or integrations request', async () => {
    mockSecure = linkedDisk({ u1: 'on' });
    const { prod, player, syncMedicalProfile } = load({ signedIn: true });
    const { playbackSocket } = require('../experience/playback/playbackServices');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    backend.spotifyConnected = true;
    backend.meAnswer = 'offline';
    await prod.startApp();
    await settle();
    expect(playbackSocket.ensureConnected).not.toHaveBeenCalled();
    expect(player.connect).not.toHaveBeenCalled();
    expect(hits('/api/integrations/status')).toBe(0);
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(syncMedicalProfile).not.toHaveBeenCalled();
  });

  it('the next launch with a network recovers the same account from the kept session — no new sign-in', async () => {
    const first = load({ signedIn: true });
    backend.meAnswer = 'offline';
    await first.prod.startApp();
    await settle();

    backend.meAnswer = 'ok';
    const second = load({ signedIn: 'as-left' }); // a new process over the Keychain the first one left
    await second.prod.startApp();
    await settle();
    expect(second.currentUserStore.getState().user).toEqual(backend.me);
  });

  it('a 401 whose refresh the server refuses (401: the family is dead) ends the session: memory and Keychain cleared', async () => {
    const { prod, authSession, currentUserStore } = load({ signedIn: true });
    backend.meAnswer = 401;
    backend.refreshAnswer = 401;
    await prod.startApp();
    await settle();
    expect(keychainSlots.has(SESSION_SLOT)).toBe(false);
    expect(authSession.getAccessToken()).toBeNull();
    expect(currentUserStore.getState().user).toBeNull();
  });

  it('a 401 whose refresh rotates: /me is retried on the fresh token and the user is recovered', async () => {
    const { prod, authSession, currentUserStore } = load({ signedIn: true });
    backend.meAnswer = 401;
    await prod.startApp();
    await settle();
    expect(currentUserStore.getState().user).toEqual(backend.me);
    expect(authSession.getAccessToken()).toBe('access-2');
    expect(keychainSlots.get(SESSION_SLOT)).toBe(JSON.stringify({ access: 'access-2', refresh: 'refresh-2' }));
  });
});

// C2 (B1 P1 charter §2): the local-first ignition. Phase 1 reads only the device (the secure store, the
// session record with C1's generation guard, the per-account flags) and dispatches LOCAL_READ, so the route
// resolves with no network. Phase 2 runs v1's order behind it: /me (refreshing on a 401), the uid check, the
// socket, the player if linked, the health lane, the medical sync.
describe('prodBootstrap — startAppLocalFirst, phase 1 is local only (C2)', () => {
  it('a signed-in cold start: LOCAL_READ carries the record\'s uid and its own flags before any request, then phase 2 runs in v1\'s order', async () => {
    const { resolvedKey } = require('../experience/connect/connectStore');
    mockSecure = makeSecureStore({ [resolvedKey(U1)]: '1', [resolvedKey(ACCOUNT_A)]: '1' });
    backend.spotifyConnected = true;
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    w.machine.seen.add(U1);
    await w.boot();
    await settle();
    expect(w.machine.requestsAtLocalRead).toBe(0);
    expect(w.machine.events[0]).toEqual({
      type: 'LOCAL_READ', session: 'active', uid: U1, flags: { uid: U1, onboardingSeen: true, connectResolved: true },
    });
    expect(w.types()).toEqual(['LOCAL_READ', 'PROFILE']);
    expect(w.machine.events[1]).toEqual({ type: 'PROFILE', user: backend.me });
    expect(w.currentUserStore.getState().user).toEqual(backend.me);
    // /me, then the socket, then the player's link check: the charter's order.
    const order = ['dispatch LOCAL_READ', 'GET /api/auth/me', 'dispatch PROFILE', 'socket', 'GET /api/integrations/status'];
    expect(order.map((e) => mockEvents.indexOf(e))).toEqual([...order.map((e) => mockEvents.indexOf(e))].sort((a, b) => a - b));
    expect(order.every((e) => mockEvents.includes(e))).toBe(true);
    expect(w.player.connect).toHaveBeenCalledTimes(1);
  });

  it('the flags are this account\'s: another account\'s keys on the same phone are never read as its own', async () => {
    const { resolvedKey } = require('../experience/connect/connectStore');
    mockSecure = makeSecureStore({ [resolvedKey(ACCOUNT_A)]: '1' });
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    w.machine.seen.add(ACCOUNT_A);
    await w.boot();
    expect(w.machine.events[0]).toEqual({
      type: 'LOCAL_READ', session: 'active', uid: U1, flags: { uid: U1, onboardingSeen: false, connectResolved: false },
    });
  });

  it('signed out: LOCAL_READ with no session, and nothing leaves the device at all', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    await settle();
    expect(w.machine.events).toEqual([{ type: 'LOCAL_READ', session: 'none', uid: null, flags: null }]);
    expect(backend.requests).toEqual([]);
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
    expect(w.policyVersions).toEqual([]);
  });

  it('no encrypted store on this phone: LOCAL_READ still resolves, with no flags read', async () => {
    mockSecure = null; // createSecureStore throws
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    expect(w.machine.events[0]).toEqual({
      type: 'LOCAL_READ', session: 'active', uid: U1, flags: { uid: U1, onboardingSeen: false, connectResolved: false },
    });
  });

  it('a v1-era pair without a uid: LOCAL_READ names no uid, and phase 2 starts nothing under it', async () => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    const w = load({ signedIn: true, ignition: 'localFirst' }); // v1's bare pair
    await w.boot();
    await settle();
    expect(w.machine.events[0]).toEqual({ type: 'LOCAL_READ', session: 'active', uid: null, flags: null });
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
    expect(w.player.connect).not.toHaveBeenCalled();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(w.currentUserStore.getState().user).toBeNull();
  });
});

describe('prodBootstrap — startAppLocalFirst keeps the session on anything but dead (C2)', () => {
  const RECORD = recordFor(U1);

  it.each([
    ['an offline cold start (the /me request throws)', 'offline' as Answer, 'ok' as Answer],
    ['/me answering 5xx', 503 as Answer, 'ok' as Answer],
    ['/me answering 429', 429 as Answer, 'ok' as Answer],
    ['a 401 whose refresh cannot reach the server', 401 as Answer, 'offline' as Answer],
    ['a 401 whose refresh gets a 5xx', 401 as Answer, 503 as Answer],
    ['a 401 whose refresh hits the auth rate limit (429)', 401 as Answer, 429 as Answer],
  ])('%s: the route resolved locally, the session is kept, and nothing starts', async (_l, meAnswer, refreshAnswer) => {
    mockSecure = linkedDisk({ [U1]: 'on' });
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    backend.spotifyConnected = true;
    backend.meAnswer = meAnswer;
    backend.refreshAnswer = refreshAnswer;
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    expect(w.types()).toEqual(['LOCAL_READ']);
    expect(keychainSlots.get(SESSION_SLOT)).toBe(RECORD);
    expect(w.authSession.getSessionUid()).toBe(U1);
    expect(w.currentUserStore.getState().user).toBeNull();
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
    expect(w.player.connect).not.toHaveBeenCalled();
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(w.syncMedicalProfile).not.toHaveBeenCalled();
    expect(w.policyVersions).toEqual([]);
  });

  it('/me never settling: the ignition resolves on LOCAL_READ, the request ends at its deadline, and the session is kept', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    mockSecure = makeSecureStore();
    backend.meAnswer = 'hang';
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    const ignition = await w.prod.startAppLocalFirst(w.deps);
    expect(w.types()).toEqual(['LOCAL_READ']);
    let done = false;
    void ignition.network.then(() => { done = true; });
    await settle();
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(15_000);
    await settle();
    expect(done).toBe(true);
    expect(w.types()).toEqual(['LOCAL_READ']);
    expect(keychainSlots.get(SESSION_SLOT)).toBe(RECORD);
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
  });

  it('the shell retries a kept session: the next attempt with a network recovers it, with no new sign-in', async () => {
    mockSecure = makeSecureStore();
    backend.meAnswer = 'offline';
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    backend.meAnswer = 'ok';
    await w.ignition().retry();
    await settle();
    expect(w.types()).toEqual(['LOCAL_READ', 'PROFILE']);
    expect(w.currentUserStore.getState().user).toEqual(backend.me);
    expect(w.playbackSocket.ensureConnected).toHaveBeenCalledTimes(1);
    await w.ignition().retry(); // recovered: a retry does nothing more
    await settle();
    expect(hits('/api/auth/me')).toBe(2);
  });

  // #332 RA-6: the shell's retry never doubles /me.
  it('a retry while /me is still in flight sends no second /me', async () => {
    mockSecure = makeSecureStore();
    backend.meAnswer = 'hang';
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    const ignition = await w.prod.startAppLocalFirst(w.deps);
    await settle();
    void ignition.retry();
    void ignition.retry();
    await settle();
    expect(hits('/api/auth/me')).toBe(1);
  });

  it('a retry after a sign-in replaced the kept session sends no /me', async () => {
    mockSecure = makeSecureStore();
    backend.meAnswer = 'offline';
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    expect(hits('/api/auth/me')).toBe(1);
    await w.signIn(ACCOUNT_B);
    backend.meAnswer = 'ok';
    await w.ignition().retry();
    await settle();
    expect(hits('/api/auth/me')).toBe(1);
  });

  it('a 401 whose refresh the server refuses (the family is dead): one ENDED for that session, and nothing starts', async () => {
    mockSecure = makeSecureStore();
    backend.meAnswer = 401;
    backend.refreshAnswer = 401;
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    expect(w.types()).toEqual(['LOCAL_READ', 'ENDED']);
    expect(w.machine.events[1]).toEqual({ type: 'ENDED', reason: 'sessionEnded', epoch: w.machine.epochAtLocalRead });
    expect(keychainSlots.has(SESSION_SLOT)).toBe(false);
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
  });

  it('a 401 whose refresh rotates: /me is retried on the fresh token, and the rotation keeps the uid', async () => {
    mockSecure = makeSecureStore();
    backend.meAnswer = 401;
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    expect(w.types()).toEqual(['LOCAL_READ', 'PROFILE']);
    expect(keychainSlots.get(SESSION_SLOT)).toBe(recordFor(U1, '2'));
  });
});

// RA-1 (S0): the record says A, the server says the token is B's. Nothing may run as A or as B.
describe('prodBootstrap — startAppLocalFirst, a /me id that differs from the record\'s uid (RA-1)', () => {
  it('SESSION_DEAD for that session before any socket, health or emit work: never main as A, 0 health requests, 0 emits', async () => {
    mockSecure = linkedDisk({ [U1]: 'on', [ACCOUNT_B]: 'on' });
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    backend.spotifyConnected = true;
    backend.me = { id: ACCOUNT_B, displayName: 'B', email: 'b@x.io', policy: { version: 3 } };
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    const epoch = w.authSession.sessionEpoch();
    expect(w.types()).toEqual(['LOCAL_READ', 'SESSION_DEAD']);
    expect(w.machine.events[1]).toEqual({ type: 'SESSION_DEAD', reason: 'sessionEnded', epoch });
    expect(w.currentUserStore.getState().user).toBeNull();
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
    expect(w.player.connect).not.toHaveBeenCalled();
    expect(hits('/api/integrations/status')).toBe(0);
    expect(HEALTH_PATHS.map(hits)).toEqual([0, 0, 0]);
    expect(w.syncMedicalProfile).not.toHaveBeenCalled();
    expect(w.policyVersions).toEqual([]);
  });
});

// (R3, items 92 and 97) The policy version rides on /me: phase 2 step 1 hands it to the policy port, with no
// request of its own; phase 1 reads nothing from the network.
describe('prodBootstrap — startAppLocalFirst hands /me\'s policy.version to the policy port (C10)', () => {
  it.each([
    ['a version', { version: 3 }, 3],
    ['a malformed version, as the server sent it (the pure rule judges it)', { version: '3' }, '3'],
    ['no policy field', undefined, undefined],
  ])('%s', async (_l, policy, handed) => {
    mockSecure = makeSecureStore();
    backend.me = { id: U1, displayName: 'Dan', email: 'd@x.io', ...(policy === undefined ? {} : { policy }) };
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    await settle();
    expect(w.policyVersions).toEqual([handed]);
    // S is held by the policy port alone, in memory: never in the profile the shell keeps.
    expect(w.currentUserStore.getState().user).toEqual({ id: U1, displayName: 'Dan', email: 'd@x.io' });
    expect(w.machine.events[1]).toEqual({ type: 'PROFILE', user: { id: U1, displayName: 'Dan', email: 'd@x.io' } });
    expect(backend.requests.map((r) => r.path).filter((p) => p !== '/api/auth/me' && p !== '/api/integrations/status')).toEqual([]);
    expect(hits('/api/auth/me')).toBe(1);
  });
});

describe('prodBootstrap — one ignition per process, one subscription to authSession (C2, RA-117)', () => {
  it('a second startAppLocalFirst is the same ignition: one store open, one /me, one subscription', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    const { createSecureStore } = require('../storage/secureStoreFactory');
    const subscribe = jest.spyOn(w.authSession, 'subscribe');
    const first = await w.prod.startAppLocalFirst(w.deps);
    const second = await w.prod.startAppLocalFirst(w.deps);
    await first.network;
    await settle();
    expect(second).toBe(first);
    expect(createSecureStore).toHaveBeenCalledTimes(1);
    expect(hits('/api/auth/me')).toBe(1);
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(w.types()).toEqual(['LOCAL_READ', 'PROFILE']);
  });

  it('a dead end mid-session is one ENDED; the teardown\'s own clear never starts another; dispose stops delivery', async () => {
    mockSecure = makeSecureStore();
    backend.refreshAnswer = 401;
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    await w.boot();
    const held = w.authSession.sessionEpoch();
    await w.authSession.refresh(); // the server refuses the family: AuthSession ends the session as dead
    expect(w.machine.events.filter((e) => e.type === 'ENDED')).toEqual([{ type: 'ENDED', reason: 'sessionEnded', epoch: held }]);
    await w.authSession.setSession({ v: 2, access: 'a2', refresh: 'r2', uid: U1 });
    await w.authSession.clear(); // the teardown's own credential clear
    expect(w.types().filter((t) => t === 'ENDED')).toHaveLength(1);
    w.ignition().dispose();
    await w.authSession.setSession({ v: 2, access: 'a3', refresh: 'r3', uid: U1 });
    await w.authSession.refresh();
    expect(w.types().filter((t) => t === 'ENDED')).toHaveLength(1);
  });

  it('a sign-in while /me is in flight owns the session: the late /me sets no identity and starts nothing', async () => {
    mockSecure = makeSecureStore();
    let answer: (v: unknown) => void = () => {};
    const w = load({ signedIn: true, ignition: 'localFirst', uid: U1 });
    const realFetch = (global as any).fetch;
    (global as any).fetch = jest.fn((url: string, init?: any) => (String(url).endsWith('/api/auth/me')
      ? new Promise((r) => { answer = r; })
      : realFetch(url, init)));
    const ignition = await w.prod.startAppLocalFirst(w.deps);
    await settle();
    await w.signIn(ACCOUNT_B);
    (w.playbackSocket.ensureConnected as jest.Mock).mockClear();
    answer({ ok: true, status: 200, json: async () => ({ id: U1, displayName: 'Dan', email: 'd@x.io' }) });
    await ignition.network;
    await settle();
    expect(w.types()).toEqual(['LOCAL_READ', 'SIGNED_IN']);
    expect(w.currentUserStore.getState().user?.id).toBe(ACCOUNT_B);
    expect(w.playbackSocket.ensureConnected).not.toHaveBeenCalled();
  });
});

describe('prodBootstrap — completeSignIn (C2, SIGNED_IN)', () => {
  const exchanged = (uid: string, extra: Record<string, unknown> = {}) => ({
    record: { v: 2, access: `access-${uid}`, refresh: `refresh-${uid}`, uid },
    user: { id: uid, displayName: uid, email: `${uid}@x.io` },
    ...extra,
  });

  it('without a pass in this process: refused, with 0 requests, 0 Keychain writes and 0 dispatches', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    const Keychain = require('react-native-keychain');
    Keychain.setGenericPassword.mockClear();
    const before = w.machine.events.length;
    await expect(w.prod.completeSignIn({ ...exchanged(U1), passed: false })).resolves.toEqual({ ok: false, reason: 'noPass' });
    await settle();
    expect(backend.requests).toEqual([]);
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    expect(w.machine.events.length).toBe(before);
    expect(w.authSession.hasSession()).toBe(false);
  });

  it('a record whose uid is not the user\'s: refused, nothing installed', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    const input = { ...exchanged(U1), user: { id: ACCOUNT_B, displayName: 'B', email: 'b@x.io' }, passed: true };
    await expect(w.prod.completeSignIn(input)).resolves.toEqual({ ok: false, reason: 'invalid' });
    expect(keychainSlots.has(SESSION_SLOT)).toBe(false);
    expect(w.types()).toEqual(['LOCAL_READ']);
  });

  it('before the ignition: refused, nothing installed', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await expect(w.prod.completeSignIn({ ...exchanged(U1), passed: true })).resolves.toEqual({ ok: false, reason: 'notIgnited' });
    expect(keychainSlots.has(SESSION_SLOT)).toBe(false);
  });

  it('with a pass: one v2 record, the flags for that uid, replaceFor(epoch), the identity, then SIGNED_IN; the exchange\'s policy version goes to the port', async () => {
    const { resolvedKey } = require('../experience/connect/connectStore');
    mockSecure = makeSecureStore({ [resolvedKey(U1)]: '1' });
    const w = load({ signedIn: false, ignition: 'localFirst' });
    w.machine.seen.add(U1);
    await w.boot();
    const result = await w.prod.completeSignIn({ ...exchanged(U1, { policyVersion: 4 }), passed: true });
    await settle();
    const epoch = w.authSession.sessionEpoch();
    expect(result).toEqual({ ok: true, uid: U1, epoch });
    expect(keychainSlots.get(SESSION_SLOT)).toBe(JSON.stringify({ v: 2, access: `access-${U1}`, refresh: `refresh-${U1}`, uid: U1 }));
    expect(w.kokoSocket.replaceFor).toHaveBeenCalledWith(epoch);
    expect(w.currentUserStore.getState().user).toEqual({ id: U1, displayName: U1, email: `${U1}@x.io` });
    expect(w.types()).toEqual(['LOCAL_READ', 'SIGNED_IN']);
    expect(w.machine.events[1]).toEqual({ type: 'SIGNED_IN', uid: U1, epoch, flags: { uid: U1, onboardingSeen: true, connectResolved: true } });
    expect(mockEvents.indexOf(`replaceFor ${epoch}`)).toBeLessThan(mockEvents.indexOf('socket'));
    expect(mockEvents.indexOf('socket')).toBeLessThan(mockEvents.indexOf('dispatch SIGNED_IN'));
    expect(w.orchestrator.resume).toHaveBeenCalledTimes(1);
    expect(w.policyVersions).toEqual([4]);
  });

  // #332 RA-8: S rides on the exchange too, and is handed to the policy port alone, as in phase 2.
  it('a user that carries the exchange policy field: the identity is stored without it', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    const input = exchanged(U1);
    await w.prod.completeSignIn({ ...input, user: { ...input.user, policy: { version: 7 } }, passed: true });
    expect(w.currentUserStore.getState().user).toEqual({ id: U1, displayName: U1, email: `${U1}@x.io` });
    expect(w.machine.events.filter((e) => e.type === 'SIGNED_IN')).toHaveLength(1);
  });

  it('the age pass is written into the record only when the adapter hands it (AGE_ATTESTATION_RECORDING on)', async () => {
    mockSecure = makeSecureStore();
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    const age = { over16: true, on: '2026-12-01' };
    await w.prod.completeSignIn({ ...exchanged(U1), age, passed: true });
    expect(JSON.parse(keychainSlots.get(SESSION_SLOT)!)).toEqual({ v: 2, access: `access-${U1}`, refresh: `refresh-${U1}`, uid: U1, age });
  });

  it('a dead end after a sign-in is still one ENDED, for the signed-in session', async () => {
    mockSecure = makeSecureStore();
    backend.refreshAnswer = 401;
    const w = load({ signedIn: false, ignition: 'localFirst' });
    await w.boot();
    const r = await w.prod.completeSignIn({ ...exchanged(U1), passed: true });
    await w.authSession.refresh();
    expect(w.machine.events.filter((e) => e.type === 'ENDED')).toEqual([{ type: 'ENDED', reason: 'sessionEnded', epoch: r.epoch }]);
  });
});
