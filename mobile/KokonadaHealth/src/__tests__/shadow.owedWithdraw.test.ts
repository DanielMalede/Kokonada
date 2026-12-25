// QA-189 (proposed) · B3X-3 rules 2 and 3, items 112 and 119, RA-129 (S2), B3·RA-170 (MB-280). The gate's half
// of the owed withdrawal: while `koko.consent.<uid>.owedWithdraw` exists — whatever its value — no health read
// starts for that account, in this process or the next: 0 consent reads and 0 Health Connect reads from the
// lane, 0 whr_ mints, 0 /watch/hr pushes, no heart one-shot, no history sync; and a sync already uploading stops
// before its next chunk once the marker is written.
//
// The marker's writer, its compensating send and its removal (rules 1, 4 and 5; RA-128, RA-130, RA-145's
// client half) are `consentOwedWithdrawal.ts` and the consent adapter, on the held consent branch (J12, owner
// (c)); the round-2 co-sign's cases for them land with that branch. Here the marker is written straight into
// the device store, as that writer will. The store is a Map that outlives jest.resetModules, as device
// storage outlives the process.
export {};

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    check: jest.fn(async () => false),
    requestMultiple: jest.fn(),
  },
}));
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  getGrantedPermissions: jest.fn(async () => [{ accessType: 'read', recordType: 'HeartRate' }]),
  readRecords: jest.fn(async () => ({
    records: [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }],
  })),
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
  ACCESSIBLE: {},
}));

import { FakeApi } from '../testing/api';

const A = { id: 'a'.repeat(24), displayName: 'A', email: 'a@example.invalid' };
/** Both apps' own: the older one's marker, and the key the v3 store writes (SP-9, accountKeys.ts owedKey). */
const MARKERS = [`koko.consent.${A.id}.owedWithdraw`, `pebble.wd.${A.id}.v1`];
const device = new Map<string, string>();
const kv = {
  getString: (k: string) => device.get(k) ?? null,
  set: (k: string, v: string) => { device.set(k, v); },
  delete: (k: string) => { device.delete(k); },
};
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

async function launch() {
  jest.resetModules();
  mockSlots.clear();
  const api = new FakeApi();
  api.on('GET', '/api/consent/status').reply(200, { granted: true, currentVersion: 1, staleVersion: false });
  api.on('POST', '/api/integrations/watch/token').reply(201, { token: 'whr_owed' });
  api.on('POST', '/api/integrations/watch/hr').reply(202, {});
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  require('../auth/currentUser').currentUserStore.getState().setUser(A);
  const gate = require('../health/healthReadGate');
  gate.configureHealthReadGate({ kv });
  const { bindLiveHrSwitchKV, liveHrLinkKey } = require('../health/liveHrSwitch');
  device.set(liveHrLinkKey(A.id), 'on'); // A linked a wearable on this phone earlier
  bindLiveHrSwitchKV(kv);
  const hc = require('react-native-health-connect');
  hc.readRecords.mockClear();
  const svc = require('../health/healthLaneServices');
  lane = svc.healthLane;
  return { api, gate, hc, svc };
}

let lane: { stop: () => Promise<void> } | null = null;
beforeEach(() => { device.clear(); });
// A lane left running keeps the fallback's interval alive, which would hold the process open.
afterEach(async () => { if (lane) await lane.stop(); lane = null; });

describe.each(MARKERS)('shadow · B3X-3 · an owed withdrawal blocks every health read (%s)', (MARKER) => {
  it('RA-129: in the next process the marker stands and no health read may start', async () => {
    device.set(MARKER, '{"requestId":"req-1","at":1}');
    const w = await launch();
    expect(device.has(MARKER)).toBe(true);
    expect(w.gate.healthReadAllowed(A.id)).toBe(false);
    expect(w.gate.healthReadAllowed(A.id, 'other')).toBe(false);
  });

  it('a value that does not parse still blocks (presence, rule 2)', async () => {
    device.set(MARKER, '}{');
    const w = await launch();
    expect(w.gate.healthReadAllowed(A.id, 'other')).toBe(false);
  });

  it('the lane, the push demand, the heart press and the sync: 0 requests and 0 Health Connect reads', async () => {
    device.set(MARKER, '{"requestId":"req-1","at":1}');
    const w = await launch();
    w.svc.healthLane.setPushDemand(true); // even with Live on
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(false);
    await expect(w.svc.healthLane.oneShot()).resolves.toBeNull();
    const upload = jest.fn();
    await expect(require('../health/healthSync').syncMedicalProfile({ granted: async () => [{}], upload, minIntervalMs: 0 }))
      .resolves.toMatchObject({ synced: false, reason: 'gated' });
    await settle();
    expect(w.api.log).toEqual([]); // no consent read, no whr_ mint, no /watch/hr
    expect(w.hc.readRecords).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect(w.svc.healthLane.verdict()).toEqual({ state: 'closed', reason: 'withdrawn' });
  });

  it('control: with no marker the same world reads, mints and pushes (the fakes are live)', async () => {
    const w = await launch();
    w.svc.healthLane.setPushDemand(true);
    await expect(w.svc.healthLane.evaluate({ allowStart: true })).resolves.toBe(true);
    await settle();
    expect(w.api.log.map((r) => r.path.split('?')[0])).toEqual(expect.arrayContaining([
      '/api/consent/status', '/api/integrations/watch/token', '/api/integrations/watch/hr',
    ]));
    await w.svc.healthLane.stop();
  });

  it('the marker written while the lane runs: the next re-check stops the feed and forgets the credential', async () => {
    const w = await launch();
    w.svc.healthLane.setPushDemand(true);
    await w.svc.healthLane.evaluate({ allowStart: true });
    await settle();
    expect(w.svc.healthLane.status()).toBe('running');
    device.set(MARKER, '{"requestId":"req-2","at":2}');
    const before = w.api.log.length;
    await w.svc.recheckHealthOnForeground();
    expect(w.svc.healthLane.status()).toBe('idle');
    expect(mockSlots.has('com.kokonadahealth.watchToken')).toBe(false);
    expect(w.api.log.length).toBe(before); // the re-check itself made no request
  });

  it('B3·RA-170 (MB-280): the marker set between chunk 1 and chunk 2 gives 0 further uploads', async () => {
    await launch();
    const many = Array.from({ length: 4500 }, (_, i) => ({ time: `t${i}`, beatsPerMinute: 60 + (i % 40) }));
    const chunks: number[] = [];
    const upload = jest.fn(async (chunk: unknown[]) => {
      chunks.push(chunk.length);
      device.set(MARKER, '{"requestId":"req-3","at":3}'); // the withdrawal lands while chunk 1 uploads
      return { accepted: chunk.length, inserted: 0 };
    });
    const res = await require('../health/healthSync').syncMedicalProfile({
      granted: async () => [{}], minIntervalMs: 0, upload,
      fetch: async () => ({ heartRate: [{ samples: many }], hrv: [], sleep: [], restingHeartRate: [] }),
    });
    expect(chunks).toEqual([2000]);
    expect(res).toMatchObject({ synced: false, reason: 'gated' });
  });
});
