// A module, not a script: this suite only require()s at run time, and without a top-level import
// or export TypeScript would merge its helpers into the global scope of every other such suite.
export {};

// H2-4 — the PRODUCTION health lane: the real createHealthLane wired to the real consent client,
// the real startBiometrics → startLiveHr → getWatchToken chain, the real warm store and the real
// live-HR switch. What is faked is only the outside world, and every fake is STATEFUL:
//   • Health Connect — a grant list a test sets, initialise/read calls recorded;
//   • the OS Bluetooth grant table — `check` answers from it; `requestMultiple` must never run;
//   • the Keychain — a slot map keyed by service, so "the credential is forgotten" is a real absence;
//   • the backend — a fake fetch that answers by path from its own consent state, mints a whr_ only
//     for a current grant (like the S1 server gate), and logs every request that leaves the device.

const mockPlatform = { OS: 'android', Version: 31 as number | string };
const mockBleGrants = new Map<string, boolean>();
// R-08: the Bluetooth feed connects only to the strap associated through the CompanionDeviceManager
// picker, which the Strap facade reads from the KokonadaStrap module.
const MOCK_STRAP_ADDRESS = 'AA:BB:CC:DD:EE:01';
jest.mock('react-native', () => ({
  get Platform() { return mockPlatform; },
  NativeModules: {
    KokonadaStrap: { associations: async () => [{ associationId: 1, address: MOCK_STRAP_ADDRESS, name: 'HRM' }] },
  },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    check: jest.fn(async (p: string) => mockBleGrants.get(p) === true),
    requestMultiple: jest.fn(),
  },
}));

const mockHc = { initialized: true, initThrows: false, granted: [] as unknown[], grantsThrow: false, records: [] as unknown[] };
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => {
    if (mockHc.initThrows) throw new Error('health connect binder died');
    return mockHc.initialized;
  }),
  getGrantedPermissions: jest.fn(async () => {
    if (mockHc.grantsThrow) throw new Error('grant table unreadable');
    return mockHc.granted;
  }),
  requestPermission: jest.fn(),
  readRecords: jest.fn(async () => ({ records: mockHc.records })),
}));

const mockSlots = new Map<string, string>();
jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(async ({ service }: { service: string }) =>
    (mockSlots.has(service) ? { password: mockSlots.get(service) } : false)),
  setGenericPassword: jest.fn(async (_u: string, password: string, { service }: { service: string }) => {
    mockSlots.set(service, password);
    return true;
  }),
  resetGenericPassword: jest.fn(async ({ service }: { service: string }) => { mockSlots.delete(service); return true; }),
}));

const mockBleManagers: Array<{ destroy: jest.Mock }> = [];
jest.mock('react-native-ble-plx', () => ({
  BleManager: jest.fn().mockImplementation(() => {
    const m = { startDeviceScan: jest.fn(), stopDeviceScan: jest.fn(), destroy: jest.fn() };
    mockBleManagers.push(m);
    return m;
  }),
}));

const WATCH_SLOT = 'com.kokonadahealth.watchToken';
const HC_GRANT = { accessType: 'read', recordType: 'HeartRate' };

interface FakeBackend {
  consent: { granted: boolean; staleVersion: boolean };
  // How the consent read ANSWERS, independent of what is on file: a normal answer, a refused read
  // (401, and no refresh token to rotate), no network at all, or a 200 whose body lacks the shape.
  consentMode: 'ok' | '401' | 'offline' | 'malformed';
  mints: number;
  requests: Array<{ method: string; path: string }>;
}
let backend: FakeBackend;

function installFakeBackend(): void {
  backend = { consent: { granted: false, staleVersion: false }, consentMode: 'ok', mints: 0, requests: [] };
  (global as any).fetch = jest.fn(async (url: string, init: { method?: string } = {}) => {
    const method = init.method ?? 'GET';
    const path = String(url).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    backend.requests.push({ method, path });
    const json = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
    const current = backend.consent.granted && !backend.consent.staleVersion;
    if (method === 'GET' && path === '/api/consent/status') {
      if (backend.consentMode === 'offline') throw new TypeError('Network request failed');
      if (backend.consentMode === '401') return json(401, { error: 'unauthorized' });
      if (backend.consentMode === 'malformed') return json(200, { granted: true });
      return json(200, { ...backend.consent, currentVersion: 1 });
    }
    if (method === 'POST' && path === '/api/integrations/watch/token') {
      if (!current) return json(403, { error: 'consent_required' });
      backend.mints += 1;
      return json(201, { token: `whr_minted_${backend.mints}` });
    }
    if (method === 'POST' && path === '/api/integrations/watch/hr') return json(202, { ok: true });
    return json(404, { error: 'not found' });
  });
}

const hits = (method: string, path: string) =>
  backend.requests.filter((r) => r.method === method && r.path === path).length;

// The phone's encrypted KV (the real prod port is encrypted MMKV behind the same three methods). It
// outlives a test's module graph the way the disk outlives a process, so "linked in an earlier
// session" is a value an earlier process really wrote, not a flag poked into memory.
const mockDisk = new Map<string, string>();

// A fresh module graph per test: the lane, the switch and the stores are module singletons.
// `linkedHere` lists the accounts that made an explicit wearable link on THIS phone earlier.
function load(opts: { linkedHere?: string[]; gate?: boolean } = { linkedHere: ['user-1'] }) {
  jest.resetModules();
  const svc = require('../healthLaneServices');
  const { currentUserStore } = require('../../auth/currentUser');
  const { warmStore } = require('../../state/store');
  const { liveHrSwitch, bindLiveHrSwitchKV, liveHrLinkKey } = require('../liveHrSwitch');
  for (const uid of opts.linkedHere ?? []) mockDisk.set(liveHrLinkKey(uid), 'on');
  bindLiveHrSwitchKV({
    getString: (k: string) => mockDisk.get(k),
    set: (k: string, v: string) => { mockDisk.set(k, v); },
    delete: (k: string) => { mockDisk.delete(k); },
  });
  // C-P5-7: the health-read gate reads the same encrypted store (the boot binds it on a phone).
  if (opts.gate !== false) {
    require('../healthReadGate').configureHealthReadGate({
      kv: { getString: (k: string) => mockDisk.get(k), set: (k: string, v: string) => { mockDisk.set(k, v); } },
    });
  }
  const rn = require('react-native');
  const hc = require('react-native-health-connect');
  const { BleManager } = require('react-native-ble-plx');
  const signIn = (id: string) => currentUserStore.getState().setUser({ id, displayName: id, email: `${id}@x.io` });
  const signOut = () => currentUserStore.getState().clear();
  return { svc, warmStore, liveHrSwitch, signIn, signOut, requestMultiple: rn.PermissionsAndroid.requestMultiple as jest.Mock, hc, BleManager: BleManager as jest.Mock };
}

let running: { stop: () => Promise<void> } | null = null;

// C-P2-4 (item 124): the lane sends only on its push demand, and mints at the first push it allows.
// A case about a sending feed turns Live on first and gives the fallback a fresh sample to send.
const settleAll = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
function liveOn(w: { svc: any }): void {
  mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 72 }] }];
  w.svc.healthLane.setPushDemand(true);
}

beforeEach(() => {
  installFakeBackend();
  mockPlatform.OS = 'android';
  mockPlatform.Version = 31;
  mockBleGrants.clear();
  mockHc.initialized = true;
  mockHc.initThrows = false;
  mockHc.granted = [];
  mockHc.grantsThrow = false;
  mockHc.records = [];
  mockSlots.clear();
  mockBleManagers.length = 0;
  mockDisk.clear();
});

afterEach(async () => {
  // Stop whatever lane a test left running, so the fallback's 3-minute interval never outlives it.
  if (running) await running.stop();
  running = null;
});

describe('hasHealthConnectLink — the wearable opt-in signal, read without any UI', () => {
  it('true only when Health Connect initialises AND holds at least one grant for Kokonada', async () => {
    const { svc } = load();
    mockHc.granted = [HC_GRANT];
    await expect(svc.hasHealthConnectLink()).resolves.toBe(true);
  });

  it('no grant (a mood-only account) → false', async () => {
    const { svc } = load();
    await expect(svc.hasHealthConnectLink()).resolves.toBe(false);
  });

  it('Health Connect does not initialise → false, and the grant table is never read', async () => {
    const { svc, hc } = load();
    mockHc.initialized = false;
    mockHc.granted = [HC_GRANT];
    await expect(svc.hasHealthConnectLink()).resolves.toBe(false);
    expect(hc.getGrantedPermissions).not.toHaveBeenCalled();
  });

  it.each([
    ['initialise throws', () => { mockHc.initThrows = true; }],
    ['the grant read throws', () => { mockHc.grantsThrow = true; }],
  ])('%s → false, never throws', async (_label, arrange) => {
    const { svc } = load();
    mockHc.granted = [HC_GRANT];
    arrange();
    await expect(svc.hasHealthConnectLink()).resolves.toBe(false);
  });

  it('not Android → false, and Health Connect is never touched', async () => {
    const { svc, hc } = load();
    mockPlatform.OS = 'ios';
    mockHc.granted = [HC_GRANT];
    await expect(svc.hasHealthConnectLink()).resolves.toBe(false);
    expect(hc.initialize).not.toHaveBeenCalled();
  });

  it('never asks: the Health Connect permission sheet is never requested', async () => {
    const { svc, hc } = load();
    mockHc.granted = [HC_GRANT];
    await svc.hasHealthConnectLink();
    mockHc.granted = [];
    await svc.hasHealthConnectLink();
    expect(hc.requestPermission).not.toHaveBeenCalled();
  });
});

describe('stopLaneThenClearToken — the logout / delete teardown slot', () => {
  it('stops the lane BEFORE the credential is cleared', async () => {
    const { svc } = load();
    const order: string[] = [];
    await svc.stopLaneThenClearToken(
      { stop: async () => { order.push('stop'); } },
      async () => { order.push('clear'); },
    );
    expect(order).toEqual(['stop', 'clear']);
  });

  it('a throwing stop still clears the credential', async () => {
    const { svc } = load();
    const clear = jest.fn(async () => {});
    await svc.stopLaneThenClearToken({ stop: async () => { throw new Error('ble gone'); } }, clear);
    expect(clear).toHaveBeenCalledTimes(1);
  });
});

describe('the production lane, against a fake backend', () => {
  it('mood-only (never linked here, no Health Connect grant): nothing leaves the device, no Bluetooth manager, no prompt, no Health Connect read', async () => {
    const w = load({ linkedHere: [] });
    w.signIn('user-1');
    backend.consent = { granted: true, staleVersion: false }; // even a grant on the server must not matter
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(backend.requests).toEqual([]);
    expect(w.BleManager).not.toHaveBeenCalled();
    expect(w.requestMultiple).not.toHaveBeenCalled();
    expect(w.hc.readRecords).not.toHaveBeenCalled();
    // The cached whr_ is never even READ for a mood-only account (compliance E5).
    const keychain = require('react-native-keychain');
    expect(keychain.getGenericPassword.mock.calls.filter(([o]: any[]) => o?.service === WATCH_SLOT)).toEqual([]);
    expect(w.svc.healthLane.status()).toBe('idle');
  });

  it('linked + a current grant: ONE consent read, NO whr_ mint at the start (item 124), the Health Connect fallback runs, and no prompt', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    running = w.svc.healthLane;
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true);
    await settleAll();
    expect(hits('GET', '/api/consent/status')).toBe(1);
    expect(hits('POST', '/api/integrations/watch/token')).toBe(0);
    expect(mockSlots.has(WATCH_SLOT)).toBe(false);
    liveOn(w);
    await settleAll();
    expect(hits('POST', '/api/integrations/watch/token')).toBe(1); // at the first allowed push
    expect(mockSlots.get(WATCH_SLOT)).toBe('whr_minted_1');
    expect(w.svc.healthLane.status()).toBe('running');
    expect(w.warmStore.getState().biometricSource).toBe('health-connect');
    expect(w.BleManager).not.toHaveBeenCalled(); // no Bluetooth grant → no scan
    expect(w.requestMultiple).not.toHaveBeenCalled();
  });

  it('an ALREADY-granted Bluetooth permission streams over BLE — still without any prompt', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockBleGrants.set('scan', true);
    mockBleGrants.set('connect', true);
    backend.consent = { granted: true, staleVersion: false };
    running = w.svc.healthLane;
    await w.svc.healthLane.evaluate({ allowStart: true });
    expect(w.warmStore.getState().biometricSource).toBe('ble');
    expect(w.BleManager).toHaveBeenCalledTimes(1);
    expect(w.requestMultiple).not.toHaveBeenCalled();
    await w.svc.healthLane.stop();
    expect(mockBleManagers[0].destroy).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no grant on file', { granted: false, staleVersion: false }],
    ['a stale grant', { granted: true, staleVersion: true }],
  ])('linked but %s on the server: consent is read, nothing is minted, the lane stays idle', async (_l, consent) => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = consent;
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(hits('GET', '/api/consent/status')).toBe(1);
    expect(hits('POST', '/api/integrations/watch/token')).toBe(0);
    expect(w.svc.healthLane.status()).toBe('idle');
  });

  it('Disconnect: the feed stops, the reading clears, and it STAYS off — a later start-allowed check mints nothing', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    running = w.svc.healthLane;
    liveOn(w);
    await w.svc.healthLane.evaluate({ allowStart: true });
    await settleAll();
    w.warmStore.getState().setLiveHr(77);

    await w.svc.onLiveHrDisconnected();
    expect(w.svc.healthLane.status()).toBe('idle');
    expect(w.warmStore.getState().liveHr).toBeNull();
    expect(w.liveHrSwitch.isOff()).toBe(true);
    expect(mockSlots.has(WATCH_SLOT)).toBe(false);

    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true); // Art.9 still open
    expect(w.svc.healthLane.status()).toBe('idle');
    expect(hits('POST', '/api/integrations/watch/token')).toBe(1); // no second mint
  });

  it('an explicit wearable link switches live HR back on and starts it', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    running = w.svc.healthLane;
    w.liveHrSwitch.switchOff();
    await w.svc.healthLane.evaluate({ allowStart: true });
    expect(w.svc.healthLane.status()).toBe('idle');

    await expect(w.svc.onWearableLinked()).resolves.toBe(true);
    expect(w.liveHrSwitch.isOff()).toBe(false);
    expect(w.svc.healthLane.status()).toBe('running');
  });

  it('consent withdrawn: the feed stops and the credential is forgotten', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    running = w.svc.healthLane;
    liveOn(w);
    await w.svc.healthLane.evaluate({ allowStart: true });
    await settleAll();
    expect(mockSlots.has(WATCH_SLOT)).toBe(true);

    await w.svc.onConsentWithdrawn();
    expect(w.svc.healthLane.status()).toBe('idle');
    expect(mockSlots.has(WATCH_SLOT)).toBe(false);
  });

  it('the foreground re-check can only stop: it never starts an idle feed', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false };
    await expect(w.svc.recheckHealthOnForeground()).resolves.toBe(true);
    expect(w.svc.healthLane.status()).toBe('idle');
    expect(hits('POST', '/api/integrations/watch/token')).toBe(0);
  });
});

// Compliance B1 / E5 at the PRODUCTION binding. The lane's own suite proves every closed answer
// keeps a fake feed from starting; here the same matrix runs through the real chain (consent client
// → lane → startBiometrics → startLiveHr → getWatchToken → Bluetooth / Health Connect), and the
// assertion is the compliance one: with the gate closed, NOTHING behind it is touched. Where the
// consent read itself fails, the server still holds a current grant, so a gate that wrongly opened
// would mint for real and fail these assertions rather than hide behind a refused mint.
describe('compliance E5 — a closed gate touches nothing behind it (production binding)', () => {
  const CURRENT = { granted: true, staleVersion: false };
  it.each([
    ['mood-only: never linked here and no Health Connect grant, even with a current grant on file', () => { mockDisk.clear(); mockHc.granted = []; backend.consent = CURRENT; }],
    ['never linked here, though the PHONE holds a Health Connect grant (another account\'s) and a current grant is on file', () => { mockDisk.clear(); backend.consent = CURRENT; }],
    ['linked here, but Health Connect no longer holds a grant (revoked in Settings)', () => { mockHc.granted = []; backend.consent = CURRENT; }],
    ['linked, but no grant on file', () => { backend.consent = { granted: false, staleVersion: false }; }],
    ['linked, but a stale grant', () => { backend.consent = { granted: true, staleVersion: true }; }],
    ['linked, but the consent read is refused (401)', () => { backend.consent = CURRENT; backend.consentMode = '401'; }],
    ['linked, but offline', () => { backend.consent = CURRENT; backend.consentMode = 'offline'; }],
    ['linked, but a malformed consent answer', () => { backend.consent = CURRENT; backend.consentMode = 'malformed'; }],
  ])('%s: no mint, no push, no cached-credential read, no Bluetooth manager, grant read or prompt, no Health Connect data read', async (_l, arrange) => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockBleGrants.set('scan', true);
    mockBleGrants.set('connect', true); // a Bluetooth grant from an older build must not matter either
    arrange();

    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);

    expect(hits('POST', '/api/integrations/watch/token')).toBe(0);
    expect(hits('POST', '/api/integrations/watch/hr')).toBe(0);
    const keychain = require('react-native-keychain');
    expect(keychain.getGenericPassword.mock.calls.filter(([o]: any[]) => o?.service === WATCH_SLOT)).toEqual([]);
    expect(w.BleManager).not.toHaveBeenCalled();
    expect(require('react-native').PermissionsAndroid.check).not.toHaveBeenCalled();
    expect(w.requestMultiple).not.toHaveBeenCalled();
    expect(w.hc.readRecords).not.toHaveBeenCalled();
    expect(w.hc.requestPermission).not.toHaveBeenCalled();
    expect(w.warmStore.getState().liveHr).toBeNull();
    expect(w.svc.healthLane.status()).toBe('idle');
  });

  it('control: the same world with a current grant does mint and start (the fakes are live)', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    liveOn(w);
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true);
    await settleAll();
    expect(hits('POST', '/api/integrations/watch/token')).toBe(1);
    expect(w.svc.healthLane.status()).toBe('running');
  });
});

// Review H2-C1 at the PRODUCTION binding: the wearable opt-in belongs to the ACCOUNT on this phone.
// The Health Connect grant belongs to the phone and the Art.9 grant to the account (given on any
// phone), so neither — nor both together — may open the lane for an account that never made a
// wearable link HERE. Account A links this phone and logs out; account B, holding a current grant
// given on another phone, signs in. Every request, credential read and Health Connect call is
// counted from the moment B signs in.
describe('review H2-C1 — the opt-in is per account on this phone, never the phone\'s Health Connect grant', () => {
  const CURRENT = { granted: true, staleVersion: false };

  async function accountALinksThisPhoneThenLogsOut() {
    const w = load({ linkedHere: [] });
    w.signIn('account-a');
    mockHc.granted = [HC_GRANT]; // A's grant through the OS sheet — it stays on the PHONE
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 71 }] }];
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    await expect(w.svc.onWearableLinked()).resolves.toBe(true);
    expect(w.svc.healthLane.status()).toBe('running'); // the fakes are live for A
    await w.svc.stopLaneThenClearToken(w.svc.healthLane, require('../liveHrClient').clearWatchToken);
    w.signOut();
    return w;
  }

  function accountBSignsIn(w: ReturnType<typeof load>) {
    backend.requests.length = 0;
    const keychain = require('react-native-keychain');
    keychain.getGenericPassword.mockClear();
    w.hc.initialize.mockClear();
    w.hc.getGrantedPermissions.mockClear();
    w.hc.readRecords.mockClear();
    w.BleManager.mockClear();
    backend.consent = CURRENT; // B's current grant, given on ANOTHER phone
    w.signIn('account-b');
  }

  function expectNothingTouchedFor(w: ReturnType<typeof load>) {
    expect(backend.requests).toEqual([]); // no consent read, no mint, no /watch/hr
    const keychain = require('react-native-keychain');
    expect(keychain.getGenericPassword.mock.calls.filter(([o]: any[]) => o?.service === WATCH_SLOT)).toEqual([]);
    expect(w.hc.readRecords).not.toHaveBeenCalled();
    expect(w.hc.getGrantedPermissions).not.toHaveBeenCalled(); // not even the phone's grant table
    expect(w.BleManager).not.toHaveBeenCalled();
    expect(w.requestMultiple).not.toHaveBeenCalled();
    expect(w.warmStore.getState().liveHr).toBeNull();
    expect(w.svc.healthLane.status()).toBe('idle');
  }

  it('B signs in on the phone where A made the Health Connect grant: the gate stays shut at sign-in, on the next boot and on every foreground', async () => {
    const w = await accountALinksThisPhoneThenLogsOut();
    accountBSignsIn(w);

    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false); // sign-in
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false); // next boot: this answer gates the Health Connect sync
    await expect(w.svc.recheckHealthOnForeground()).resolves.toBe(false);

    expectNothingTouchedFor(w);
  });

  it('B taps mood-only on this phone: still nothing starts', async () => {
    const w = await accountALinksThisPhoneThenLogsOut();
    accountBSignsIn(w);
    require('../../experience/connect/connectStore').connectStore.getState().setMoodOnly();

    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    await expect(w.svc.recheckHealthOnForeground()).resolves.toBe(false);

    expectNothingTouchedFor(w);
  });

  it('B\'s OWN link on this phone (the explicit wearable action) opens it: B\'s grant is read and B\'s credential minted', async () => {
    const w = await accountALinksThisPhoneThenLogsOut();
    accountBSignsIn(w);

    liveOn(w);
    await expect(w.svc.onWearableLinked()).resolves.toBe(true);
    await settleAll();
    expect(hits('GET', '/api/consent/status')).toBe(1);
    expect(hits('POST', '/api/integrations/watch/token')).toBe(1);
    expect(w.svc.healthLane.status()).toBe('running');
  });

  it('A\'s link stays A\'s: after B leaves, A signs back in and the lane opens without a new link', async () => {
    const w = await accountALinksThisPhoneThenLogsOut();
    accountBSignsIn(w);
    await w.svc.healthLane.evaluate({ allowStart: true });
    w.signOut();

    w.signIn('account-a');
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true);
    expect(w.svc.healthLane.status()).toBe('running');
  });

  it('a withdrawal made on THIS phone ends the link: a later re-consent elsewhere does not reopen it, only a new link here does', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    await w.svc.healthLane.evaluate({ allowStart: true });
    expect(w.svc.healthLane.status()).toBe('running');

    backend.consent = { granted: false, staleVersion: false };
    await w.svc.onConsentWithdrawn();
    expect(w.liveHrSwitch.isLinkedHere()).toBe(false);

    backend.consent = CURRENT; // re-consented on another phone
    backend.requests.length = 0;
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(backend.requests).toEqual([]);

    await expect(w.svc.onWearableLinked()).resolves.toBe(true);
    expect(w.svc.healthLane.status()).toBe('running');
  });

  it('a withdrawal made on ANOTHER phone ends the link here at the first answer that says so', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: false, staleVersion: false }; // withdrawn elsewhere
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(w.liveHrSwitch.isLinkedHere()).toBe(false);

    backend.consent = CURRENT; // re-consented on that other phone
    backend.requests.length = 0;
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(backend.requests).toEqual([]);
  });

  it.each([
    ['a stale grant (a new consent version)', () => { backend.consent = { granted: true, staleVersion: true }; }],
    ['offline', () => { backend.consent = CURRENT; backend.consentMode = 'offline'; }],
    ['a refused read (401)', () => { backend.consent = CURRENT; backend.consentMode = '401'; }],
    ['a malformed answer', () => { backend.consent = CURRENT; backend.consentMode = 'malformed'; }],
  ])('%s is not a withdrawal: the gate stays shut but the link survives', async (_l, arrange) => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    arrange();
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(w.liveHrSwitch.isLinkedHere()).toBe(true);
  });
});

// Compliance B6 at the PRODUCTION binding: a withdrawal, a live-HR Disconnect and logout / account
// delete each end the feed FOR GOOD — "no further POST /watch/hr" asserted over time and against
// callbacks the OS had already queued, not only as "the lane reports idle". Each tier is first shown
// live (readings land and leave), so the silence afterwards is the teardown's doing.
describe('compliance B6 — withdraw, Disconnect and logout end the feed for good (production binding)', () => {
  const CURRENT = { granted: true, staleVersion: false };
  const TEARDOWNS: Array<[string, (svc: any) => Promise<void>]> = [
    ['a consent withdrawal', (svc) => svc.onConsentWithdrawn()],
    ['a live-HR Disconnect', (svc) => svc.onLiveHrDisconnected()],
    ['logout / account delete (the teardown slot)', (svc) =>
      svc.stopLaneThenClearToken(svc.healthLane, require('../liveHrClient').clearWatchToken)],
  ];
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
  const bpm = (hr: number) => Buffer.from([0x00, hr]).toString('base64'); // 0x2A37, 8-bit value

  afterEach(() => { jest.useRealTimers(); });

  it.each(TEARDOWNS)('%s, over the Health Connect fallback: no reading, no push and no Health Connect read in any later window', async (_l, teardown) => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    const { FALLBACK_INTERVAL_MS } = require('../restFallback');
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockHc.records = [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 72 }] }];
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    w.svc.healthLane.setPushDemand(true); // Live on: the feed sends
    await w.svc.healthLane.evaluate({ allowStart: true });
    await settle();
    expect(hits('POST', '/api/integrations/watch/hr')).toBe(1); // the immediate tick
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS);
    await settle();
    expect(hits('POST', '/api/integrations/watch/hr')).toBe(2); // and the 3-minute cadence
    expect(w.warmStore.getState().liveHr).toBe(72);

    await teardown(w.svc);
    const reads = w.hc.readRecords.mock.calls.length;
    await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 4);
    await settle();

    expect(hits('POST', '/api/integrations/watch/hr')).toBe(2);
    expect(w.hc.readRecords.mock.calls.length).toBe(reads);
    expect(w.warmStore.getState().liveHr).toBeNull();
    expect(w.svc.healthLane.status()).toBe('idle');
  });

  it.each(TEARDOWNS)('%s, over Bluetooth: a queued reading never lands or leaves, a late advertisement is never connected, the manager is destroyed', async (_l, teardown) => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockBleGrants.set('scan', true);
    mockBleGrants.set('connect', true);
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    w.svc.healthLane.setPushDemand(true); // Live on: the feed sends
    await w.svc.healthLane.evaluate({ allowStart: true });
    await settle(); // the association is read before the scan starts (R-08)
    const manager = mockBleManagers[0] as unknown as { startDeviceScan: jest.Mock; destroy: jest.Mock };
    const onScan = manager.startDeviceScan.mock.calls[0][2];

    let onReading: (err: unknown, ch: { value: string } | null) => Promise<void> = async () => {};
    interface FakeStrap {
      id: string;
      connect: jest.Mock; discoverAllServicesAndCharacteristics: jest.Mock;
      monitorCharacteristicForService: jest.Mock; cancelConnection: jest.Mock;
    }
    const makeStrap = (): FakeStrap => {
      const strap: FakeStrap = {
        id: MOCK_STRAP_ADDRESS,
        connect: jest.fn(async () => strap),
        discoverAllServicesAndCharacteristics: jest.fn(async () => strap),
        monitorCharacteristicForService: jest.fn((_s: string, _c: string, listener: typeof onReading) => {
          onReading = listener;
          return { remove: jest.fn() };
        }),
        cancelConnection: jest.fn(async () => strap),
      };
      return strap;
    };
    const strap = makeStrap();
    await onScan(null, strap);
    await onReading(null, { value: bpm(80) });
    expect(hits('POST', '/api/integrations/watch/hr')).toBe(1); // live over Bluetooth
    expect(w.warmStore.getState().liveHr).toBe(80);

    await teardown(w.svc);
    expect(manager.destroy).toHaveBeenCalledTimes(1);
    expect(strap.cancelConnection).toHaveBeenCalled();

    // Callbacks the OS had already queued still fire after the teardown.
    await onReading(null, { value: bpm(120) }); // a 40 bpm jump: the send gate would pass it
    const lateStrap = makeStrap();
    await onScan(null, lateStrap);
    await settle();

    expect(hits('POST', '/api/integrations/watch/hr')).toBe(1);
    expect(lateStrap.connect).not.toHaveBeenCalled();
    expect(w.warmStore.getState().liveHr).toBeNull();
    expect(w.svc.healthLane.status()).toBe('idle');
  });
});

// C-P2-4, C-P5-7 (PR #340): the production lane reads the health-read gate before anything, mints the
// whr_ only at the first push the demand and the gate allow, and hands the heart press a one-shot.
describe('the production lane — the read gate and the push demand (C-P2-4, C-P5-7)', () => {
  const CURRENT = { granted: true, staleVersion: false };
  const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
  const fresh = () => [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 72 }] }];

  it('no store bound for the gate: closed, with no request at all', async () => {
    const w = load({ linkedHere: ['user-1'], gate: false });
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(backend.requests).toEqual([]);
  });

  it('an owed withdrawal for this account: no request, closed{withdrawn}, and the link stays', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = CURRENT;
    mockDisk.set(require('../healthReadGate').owedWithdrawKey('user-1'), '{"requestId":"r","at":1}');
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    expect(backend.requests).toEqual([]);
    expect(w.svc.healthLane.verdict()).toEqual({ state: 'closed', reason: 'withdrawn' });
    expect(w.liveHrSwitch.isLinkedHere()).toBe(true);
  });

  it('armed with the demand off: the feed runs and nothing is minted or pushed, across fallback windows', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      const { FALLBACK_INTERVAL_MS } = require('../restFallback');
      const w = load();
      w.signIn('user-1');
      mockHc.granted = [HC_GRANT];
      mockHc.records = fresh();
      backend.consent = CURRENT;
      running = w.svc.healthLane;
      await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true);
      expect(w.svc.healthLane.verdict()).toEqual({ state: 'open' });
      await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
      await settle();
      expect(hits('POST', '/api/integrations/watch/token')).toBe(0);
      expect(hits('POST', '/api/integrations/watch/hr')).toBe(0);
      expect(w.hc.readRecords).not.toHaveBeenCalled();

      w.svc.healthLane.setPushDemand(true);
      await settle();
      expect(hits('POST', '/api/integrations/watch/token')).toBe(1); // lazy: at the first allowed push
      expect(hits('POST', '/api/integrations/watch/hr')).toBe(1);

      w.svc.healthLane.setPushDemand(false);
      await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
      await settle();
      expect(hits('POST', '/api/integrations/watch/hr')).toBe(1); // Live off: 0 pushes start
    } finally {
      jest.useRealTimers();
    }
  });

  it('a heart press while armed reads once and sends nothing', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockHc.records = fresh();
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    await w.svc.healthLane.evaluate({ allowStart: true });
    const before = backend.requests.length;
    await expect(w.svc.healthLane.oneShot()).resolves.toBe(72);
    expect(backend.requests.length).toBe(before);
  });

  it('the Health Connect read switch off: the heart press reads no Health Connect', async () => {
    const w = load();
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    mockHc.records = fresh();
    backend.consent = CURRENT;
    running = w.svc.healthLane;
    await w.svc.healthLane.evaluate({ allowStart: true });
    const gate = require('../healthReadGate');
    mockDisk.set(gate.hcReadKey('user-1'), '0'); // the switch off, as P6's writer stores it
    gate.notifyHealthReadGateChanged();
    await expect(w.svc.healthLane.oneShot()).resolves.toBeNull();
    expect(w.hc.readRecords).not.toHaveBeenCalled();
  });
});

// DEC-194 items 141 and 155 (FK-B2-1 A; MB-250): until C-P2-3, the push demand is v1's Live preference
// AND the foreground AND availability==='ready', and only under the signed-in ACCOUNT's own Live choice.
// v1's preference is one device-wide key, so account B would inherit account A's Live; the account's
// own choice is recorded per account, and B's demand stays off until B turns Live on itself.
// DEC-194 item 165 (it changes item 162): the interim send is allowed only while ALL hold at once — the
// foreground, the account's own Live choice (155), the player 'connected' (162), a track loaded and playback
// not paused. Each condition off on its own gives no demand.
describe('createInterimPushDemand — the interim condition, per account (items 141, 155)', () => {
  function world() {
    const disk = new Map<string, string>();
    const s = { live: false, active: true, ready: true, loaded: true, playing: true, uid: 'user-a' as string | null };
    const { createInterimPushDemand, liveChoiceKey } = require('../healthLaneServices');
    const demand = createInterimPushDemand({
      liveMode: () => s.live,
      appActive: () => s.active,
      availabilityReady: () => s.ready,
      trackLoaded: () => s.loaded,
      playing: () => s.playing,
      sessionUid: () => s.uid,
      kv: { getString: (k: string) => disk.get(k) ?? null, set: (k: string, v: string) => { disk.set(k, v); } },
    });
    // The Live toggle as the composition root sees it: the preference moves, and the choice is recorded.
    const toggle = (on: boolean) => { s.live = on; demand.recordLiveChoice(on); };
    return { s, disk, demand, toggle, liveChoiceKey };
  }

  it('names the choice under the account live-HR family', () => {
    const { liveChoiceKey } = world();
    expect(liveChoiceKey('user-a')).toBe('koko.liveHr.user-a.live');
  });

  it('Live on, foreground, connected, a track loaded and playing, by this account: on (items 155, 162, 165)', () => {
    const w = world();
    w.toggle(true);
    expect(w.demand.current()).toBe(true);
  });

  it.each([
    ['Live off', (w: any) => { w.toggle(false); }],
    ['in the background', (w: any) => { w.s.active = false; }],
    ['the player not connected (item 162)', (w: any) => { w.s.ready = false; }],
    ['no track loaded (item 165)', (w: any) => { w.s.loaded = false; }],
    ['playback paused (item 165)', (w: any) => { w.s.playing = false; }],
    ['no account', (w: any) => { w.s.uid = null; }],
  ])('%s: off', (_l, change) => {
    const w = world();
    w.toggle(true);
    change(w);
    expect(w.demand.current()).toBe(false);
  });

  it('A turns Live on, the session ends without a logout, B signs in: B is off until B chooses (item 155)', () => {
    const w = world();
    w.toggle(true);
    w.s.uid = 'user-b'; // the device-wide preference still reads on
    expect(w.s.live).toBe(true);
    expect(w.demand.current()).toBe(false);
    w.toggle(false);
    w.toggle(true); // B's own choice
    expect(w.demand.current()).toBe(true);
    w.s.uid = 'user-a';
    expect(w.demand.current()).toBe(true); // A's own choice was on
  });

  it('a preference set before any choice was recorded (an upgrade) reads as off', () => {
    const w = world();
    w.s.live = true;
    expect(w.demand.current()).toBe(false);
  });

  it('a store that throws reads as off, and recording never throws', () => {
    const { createInterimPushDemand } = require('../healthLaneServices');
    const d = createInterimPushDemand({
      liveMode: () => true, appActive: () => true, availabilityReady: () => true, trackLoaded: () => true, playing: () => true, sessionUid: () => 'user-a',
      kv: { getString: () => { throw new Error('locked'); }, set: () => { throw new Error('locked'); } },
    });
    expect(() => d.recordLiveChoice(true)).not.toThrow();
    expect(d.current()).toBe(false);
  });
});

// RA-5 (#340 audit): the choice is recorded under the session's own uid while no verified identity is held yet
// (the local-first ignition before /me), and the demand still reads only the verified uid.
describe('createInterimPushDemand — the uid a choice is recorded under (RA-5)', () => {
  it('no verified uid yet: the toggle is recorded under the session uid; the demand waits for the verified one', () => {
    const disk = new Map<string, string>();
    const s = { verified: null as string | null };
    const { createInterimPushDemand, liveChoiceKey } = require('../healthLaneServices');
    const d = createInterimPushDemand({
      liveMode: () => true, appActive: () => true, availabilityReady: () => true, trackLoaded: () => true, playing: () => true,
      sessionUid: () => s.verified,
      choiceUid: () => s.verified ?? 'session-uid',
      kv: { getString: (k: string) => disk.get(k) ?? null, set: (k: string, v: string) => { disk.set(k, v); } },
    });
    d.recordLiveChoice(true);
    expect(disk.get(liveChoiceKey('session-uid'))).toBe('1');
    expect(d.current()).toBe(false);
    s.verified = 'session-uid';
    expect(d.current()).toBe(true);
  });
});

// MB-789: the mark of a half-finished history upload belongs to the grant the server named, for this account only.
describe('currentGrantId', () => {
  it('is the grant of the last answer; an answer that did not come changes nothing; a withdrawal ends it', async () => {
    const w = load();
    running = w.svc.healthLane;
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false, grantId: 'g1' } as FakeBackend['consent'];
    expect(w.svc.currentGrantId('user-1')).toBeNull();
    await w.svc.healthLane.evaluate();
    expect([w.svc.currentGrantId('user-1'), w.svc.currentGrantId('user-2')]).toEqual(['g1', null]);
    backend.consentMode = 'offline';
    await w.svc.healthLane.evaluate();
    expect(w.svc.currentGrantId('user-1')).toBe('g1');
    backend.consentMode = 'ok';
    backend.consent = { granted: false, staleVersion: false, grantId: null } as FakeBackend['consent'];
    await w.svc.healthLane.evaluate();
    expect(w.svc.currentGrantId('user-1')).toBeNull();
  });

  it('a withdrawal made here ends it at once', async () => {
    const w = load();
    running = w.svc.healthLane;
    w.signIn('user-1');
    mockHc.granted = [HC_GRANT];
    backend.consent = { granted: true, staleVersion: false, grantId: 'g1' } as FakeBackend['consent'];
    await w.svc.healthLane.evaluate();
    await w.svc.onConsentWithdrawn();
    expect(w.svc.currentGrantId('user-1')).toBeNull();
  });
});
