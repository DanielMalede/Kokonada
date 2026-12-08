import { createIntegrationsAdapter, strapDeviceKey, type IntegrationsAdapterDeps, type ScanResult } from '../integrationsAdapter.ts';

// The integrations adapter over stateful fakes with real behaviour: a KV that stores, a Health Connect that keeps its
// grant table, a radio that answers a scan, a server that answers the status read.

type Kv = Map<string, string>;
function makeDeps(over: Partial<IntegrationsAdapterDeps> = {}) {
  const kv: Kv = new Map();
  let uid: string | null = 'u1';
  let granted: string[] = [];
  let liveHrAt: number | null = null;
  const warmListeners = new Set<() => void>();
  const log: string[] = [];
  let now = 1_000_000;
  const deps: IntegrationsAdapterDeps = {
    apiGet: async (path) => {
      log.push(`GET ${path}`);
      return { ok: true, data: { spotifyConnected: true, youtubeConnected: false, biometricProvider: 'garmin' } } as never;
    },
    spotifyConnectToken: async () => 'ct_secret',
    disconnectSpotify: async () => ({ ok: true }),
    openUrl: async (url) => { log.push(`OPEN ${url.replace(/ct=[^&]+/, 'ct=<ct>')}`); },
    openOsSettings: () => { log.push('OS SETTINGS'); },
    backendUrl: 'https://api.example',
    os: 'android',
    hc: {
      sdkStatus: async () => 3,
      granted: async () => granted.map((recordType) => ({ accessType: 'read', recordType })),
      request: async () => { granted = ['HeartRate', 'HeartRateVariabilityRmssd', 'SleepSession', 'RestingHeartRate', 'ReadHealthDataHistory']; log.push('HC SHEET'); return deps.hc.granted(); },
      openSettings: () => { log.push('HC SETTINGS'); },
      openStore: () => { log.push('HC STORE'); },
    },
    requestedRecordTypes: ['HeartRate', 'HeartRateVariabilityRmssd', 'SleepSession', 'RestingHeartRate', 'ReadHealthDataHistory'],
    afterHcGrant: () => { log.push('LINKED'); },
    kv: { getString: (k) => kv.get(k), set: (k, v) => { kv.set(k, v); }, delete: (k) => { kv.delete(k); } },
    uid: () => uid,
    notifyReadGate: () => { log.push('GATE'); },
    ble: {
      requestPermission: async () => true,
      scanFirst: async (): Promise<ScanResult> => ({ kind: 'found', id: 'AA:BB', name: 'Polar\u202E H10' }),
    },
    afterStrapChosen: () => { log.push('ARM'); },
    afterStrapForgotten: async () => { log.push('DISARM'); },
    liveHrAt: () => liveHrAt,
    subscribeLiveHr: (cb) => { warmListeners.add(cb); return () => warmListeners.delete(cb); },
    now: () => now,
    maxAgeMs: 30_000,
    ...over,
  };
  return {
    deps, kv, log,
    setUid: (u: string | null) => { uid = u; },
    setGranted: (g: string[]) => { granted = g; },
    reading: (at: number) => { liveHrAt = at; warmListeners.forEach((l) => l()); },
    setNow: (n: number) => { now = n; },
  };
}

describe('status', () => {
  it('reads /api/integrations/status; garmin linked comes only from lanes (C-P6-1), never biometricProvider', async () => {
    const h = makeDeps();
    const { port } = createIntegrationsAdapter(h.deps);
    await expect(port.status()).resolves.toEqual({ garmin: { linked: false }, spotifyConnected: true, youtubeConnected: false });
  });

  it('a failed read throws, so the page shows Status unavailable, never Not linked', async () => {
    const h = makeDeps({ apiGet: async () => ({ ok: false, status: 0, error: 'network' }) as never });
    await expect(createIntegrationsAdapter(h.deps).port.status()).rejects.toThrow();
  });
});

describe('Health Connect lane', () => {
  it.each([[3, 'available'], [2, 'needsUpdate'], [1, 'notInstalled']])('sdk status %s -> %s', async (code, out) => {
    const h = makeDeps();
    h.deps.hc.sdkStatus = async () => code;
    await expect(createIntegrationsAdapter(h.deps).port.healthConnect.availability()).resolves.toBe(out);
  });

  it('not Android: unsupported, and no SDK call', async () => {
    const h = makeDeps({ os: 'ios' });
    h.deps.hc.sdkStatus = async () => { throw new Error('called'); };
    await expect(createIntegrationsAdapter(h.deps).port.healthConnect.availability()).resolves.toBe('unsupported');
  });

  it('granted against the requested set: none, partial (a strict subset), all', async () => {
    const h = makeDeps();
    const hc = createIntegrationsAdapter(h.deps).port.healthConnect;
    await expect(hc.granted()).resolves.toBe('none');
    h.setGranted(['HeartRate']);
    await expect(hc.granted()).resolves.toBe('partial');
    h.setGranted(['HeartRate', 'HeartRateVariabilityRmssd', 'SleepSession', 'RestingHeartRate', 'ReadHealthDataHistory']);
    await expect(hc.granted()).resolves.toBe('all');
  });

  it('request shows the sheet once and links the wearable on a grant', async () => {
    const h = makeDeps();
    await expect(createIntegrationsAdapter(h.deps).port.healthConnect.request()).resolves.toBe('all');
    expect(h.log.filter((l) => l === 'HC SHEET')).toHaveLength(1);
    expect(h.log).toContain('LINKED');
  });

  it('an empty answer links nothing', async () => {
    const h = makeDeps();
    h.deps.hc.request = async () => [];
    await expect(createIntegrationsAdapter(h.deps).port.healthConnect.request()).resolves.toBe('none');
    expect(h.log).not.toContain('LINKED');
  });

  it('the read switch: default on; off writes koko.prefs.<uid>.hcRead=0 and tells the gate (C-P6-4)', async () => {
    const h = makeDeps();
    const hc = createIntegrationsAdapter(h.deps).port.healthConnect;
    expect(hc.readSwitch()).toBe(true);
    await expect(hc.setReadSwitch(false)).resolves.toEqual({ ok: true });
    expect(h.kv.get('koko.prefs.u1.hcRead')).toBe('0');
    expect(h.log).toContain('GATE');
    expect(hc.readSwitch()).toBe(false);
    await hc.setReadSwitch(true);
    expect(h.kv.get('koko.prefs.u1.hcRead')).toBe('1');
  });

  it('per account: B does not see A\'s switch; no account fails the write', async () => {
    const h = makeDeps();
    const hc = createIntegrationsAdapter(h.deps).port.healthConnect;
    await hc.setReadSwitch(false);
    h.setUid('u2');
    expect(hc.readSwitch()).toBe(true);
    h.setUid(null);
    await expect(hc.setReadSwitch(false)).resolves.toEqual({ ok: false });
  });
});

describe('the strap (local only)', () => {
  it('no chosen device: none', () => {
    const h = makeDeps();
    expect(createIntegrationsAdapter(h.deps).port.heartRateDevice.view()).toEqual({ state: 'none', label: null, lastSignalAt: null });
  });

  it('choose: the permission, a scan, the device stored per uid with a sanitised label, the lane armed', async () => {
    const h = makeDeps();
    const strap = createIntegrationsAdapter(h.deps).port.heartRateDevice;
    await expect(strap.choose()).resolves.toEqual({ kind: 'chosen' });
    expect(JSON.parse(h.kv.get(strapDeviceKey('u1'))!)).toEqual({ id: 'AA:BB', name: 'Polar H10' });
    expect(h.log).toContain('ARM');
    expect(strap.view()).toEqual({ state: 'connecting', label: 'Polar H10', lastSignalAt: null });
  });

  it('a fresh on-phone reading is receiving; past the limit it is lost', async () => {
    const h = makeDeps();
    const strap = createIntegrationsAdapter(h.deps).port.heartRateDevice;
    await strap.choose();
    const seen = jest.fn();
    const off = strap.subscribe(seen);
    h.reading(1_000_000);
    expect(seen).toHaveBeenCalled();
    expect(strap.view().state).toBe('receiving');
    expect(strap.view()).toBe(strap.view());
    h.setNow(1_000_000 + 30_001);
    expect(strap.view().state).toBe('lost');
    off();
  });

  it('no reading in the connect window after choosing: lost', async () => {
    const h = makeDeps();
    const strap = createIntegrationsAdapter(h.deps).port.heartRateDevice;
    await strap.choose();
    h.setNow(1_000_000 + 60_000);
    expect(strap.view().state).toBe('lost');
  });

  it.each<[string, Partial<NonNullable<IntegrationsAdapterDeps['ble']>>, string]>([
    ['permission denied', { requestPermission: async () => false }, 'permissionDenied'],
    ['nothing found', { scanFirst: async () => ({ kind: 'none' }) }, 'noneFound'],
    ['Bluetooth off', { scanFirst: async () => ({ kind: 'btOff' }) }, 'btOff'],
    ['unsupported', { scanFirst: async () => ({ kind: 'btUnsupported' }) }, 'btUnsupported'],
  ])('%s: failed with its code, nothing stored, nothing armed', async (_n, ble, code) => {
    const h = makeDeps();
    h.deps.ble = { ...h.deps.ble!, ...ble };
    await expect(createIntegrationsAdapter(h.deps).port.heartRateDevice.choose()).resolves.toEqual({ kind: 'failed', code });
    expect(h.kv.has(strapDeviceKey('u1'))).toBe(false);
    expect(h.log).not.toContain('ARM');
  });

  it('no radio bound (no chooser yet, C-P6-3): the strap is unavailable and choose asks nothing', async () => {
    const h = makeDeps({ ble: null });
    const { port, extras } = createIntegrationsAdapter(h.deps);
    expect(extras.strapAvailable).toBe(false);
    await expect(port.heartRateDevice.choose()).resolves.toEqual({ kind: 'failed', code: 'unavailable' });
    expect(h.log).not.toContain('ARM');
  });

  it('forget removes the device key and disarms', async () => {
    const h = makeDeps();
    const strap = createIntegrationsAdapter(h.deps).port.heartRateDevice;
    await strap.choose();
    await expect(strap.forget()).resolves.toEqual({ ok: true });
    expect(h.kv.has(strapDeviceKey('u1'))).toBe(false);
    expect(h.log).toContain('DISARM');
    expect(strap.view().state).toBe('none');
  });

  it('another account sees no device', async () => {
    const h = makeDeps();
    const strap = createIntegrationsAdapter(h.deps).port.heartRateDevice;
    await strap.choose();
    h.setUid('u2');
    expect(strap.view().state).toBe('none');
  });
});

describe('Spotify (test-build connect) and Garmin (off)', () => {
  it('connect mints a ct and opens the backend connect URL with returnTo=app', async () => {
    const h = makeDeps();
    await expect(createIntegrationsAdapter(h.deps).extras.spotifyConnect()).resolves.toEqual({ ok: true });
    expect(h.log).toContain('OPEN https://api.example/api/integrations/spotify/connect?ct=<ct>&returnTo=app');
  });

  it('no ct: failed, no browser', async () => {
    const h = makeDeps({ spotifyConnectToken: async () => null });
    await expect(createIntegrationsAdapter(h.deps).extras.spotifyConnect()).resolves.toEqual({ ok: false, code: 'spotify_ct' });
    expect(h.log.some((l) => l.startsWith('OPEN'))).toBe(false);
  });

  it('disconnect follows the server', async () => {
    const h = makeDeps({ disconnectSpotify: async () => ({ ok: false }) });
    await expect(createIntegrationsAdapter(h.deps).port.disconnectSpotify()).resolves.toEqual({ ok: false, code: 'spotify_disconnect' });
  });

  it('Garmin is unconfigured in this build: no ct, no browser', async () => {
    const h = makeDeps();
    await expect(createIntegrationsAdapter(h.deps).port.connectGarmin()).resolves.toEqual({ ok: false, code: 'garmin_unconfigured' });
    expect(h.log.some((l) => l.startsWith('OPEN'))).toBe(false);
  });

  it('the epoch moves when the account changes', () => {
    const h = makeDeps();
    const { extras } = createIntegrationsAdapter(h.deps);
    const e1 = extras.epoch();
    expect(extras.epoch()).toBe(e1);
    h.setUid('u2');
    expect(extras.epoch()).toBe(e1 + 1);
  });
});
