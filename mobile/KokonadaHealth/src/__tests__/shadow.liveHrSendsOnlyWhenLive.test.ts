// RA-146 (S1) · item 124 (DEC-201, DEC-203 AG4-B3-11 A), C-P2-4's pin: the phone sends heart rate only
// while Live is on. A strap's readings reach the phone whatever Live says; with Live off no request carries
// them (no /watch/hr push and no whr_ mint); Live on sends; Live off again stops at once. A heart press with
// Live off reads once and sends nothing to /watch (r3, RA-115: the number rides only request_heart_playlist,
// C-P2-3; this file pins the /watch half).
//
// Adapted from the resilience co-sign's proposed file (B3 verdict 0012, round 2) to L1: the strap is still
// the first broadcaster found by a scan (the chosen-device connect is C-P6-2, lane PR L2), the demand is the
// lane's getter (`pushDemand`, told through `demandChanged`, as `lane.setPushDemand` does), and the heart
// press is `createLiveHrLane().oneShot()`. Since R-08 (build-plan track 5) the scan connects only to the
// strap associated through the CompanionDeviceManager picker, read from the KokonadaStrap module, so the
// fake strap carries that associated address. Real liveHr, bleHeartRate, liveHrClient, apiClient and AuthSession
// over FakeApi; the Keychain is a slot map; the read gate is the real one over a Map.
export {};

const MOCK_STRAP_ADDRESS = 'AA:BB:CC:DD:EE:01';
jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  NativeModules: {
    KokonadaStrap: { associations: async () => [{ associationId: 1, address: MOCK_STRAP_ADDRESS, name: 'HRM' }] },
  },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    check: jest.fn(async () => true), // Bluetooth already granted: no prompt is ever shown
    requestMultiple: jest.fn(),
  },
}));
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn(async () => true),
  readRecords: jest.fn(async () => ({ records: [] })),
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

type Listener = (error: unknown, characteristic: { value: string } | null) => void;
let mockListener: Listener | null = null;
let mockScan: ((error: unknown, device: unknown) => void) | null = null;
class MockManager {
  startDeviceScan = jest.fn((_u: unknown, _o: unknown, cb: (error: unknown, device: unknown) => void) => { mockScan = cb; });
  stopDeviceScan = jest.fn();
  destroy = jest.fn();
}
jest.mock('react-native-ble-plx', () => ({ BleManager: jest.fn().mockImplementation(() => new MockManager()) }));

import { FakeApi } from '../testing/api';

const UID = 'a'.repeat(24);
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };
const outbound = (api: FakeApi) => api.log.filter((r) => /\/watch\/(hr|token)/.test(r.path)).length;
const pushes = (api: FakeApi) => api.log.filter((r) => /\/watch\/hr/.test(r.path)).length;
const bpm = (v: number) => Buffer.from([0x00, v]).toString('base64'); // 0x2A37, 8-bit value
const beat = async (v: number) => { await mockListener?.(null, { value: bpm(v) }); await settle(); };

async function start() {
  jest.resetModules();
  mockSlots.clear();
  mockListener = null;
  mockScan = null;
  const api = new FakeApi();
  api.on('POST', '/api/integrations/watch/token').reply(201, { token: 'whr_test' });
  api.on('POST', '/api/integrations/watch/hr').reply(202, {});
  (global as any).fetch = api.fetch;
  const { authSession } = require('../auth/session');
  await authSession.setSession({ access: 'access-A', refresh: 'krt-A' });
  require('../auth/currentUser').currentUserStore.getState().setUser({ id: UID, displayName: 'A', email: 'a@example.invalid' });
  const disk = new Map<string, string>();
  require('../health/healthReadGate').configureHealthReadGate({
    kv: { getString: (k: string) => disk.get(k), set: (k: string, v: string) => { disk.set(k, v); } },
  });
  const { startLiveHr, createLiveHrLane } = require('../health/liveHr');
  const seen: number[] = [];
  const live = { on: false };
  const s = await startLiveHr({ onHr: (v: number) => { seen.push(v); } }, { pushDemand: () => live.on });
  const setLive = (on: boolean) => { live.on = on; s.demandChanged(); };
  // The strap is found and connected; its notifications are what the phone reads.
  const strap: any = {
    id: MOCK_STRAP_ADDRESS,
    connect: jest.fn(async () => strap),
    discoverAllServicesAndCharacteristics: jest.fn(async () => strap),
    monitorCharacteristicForService: jest.fn((_s: string, _c: string, l: Listener) => { mockListener = l; return { remove: jest.fn() }; }),
    cancelConnection: jest.fn(async () => strap),
  };
  await settle(); // the association is read before the scan starts (R-08)
  await mockScan!(null, strap);
  await settle();
  return { api, s, seen, setLive, lastReading: () => seen[seen.length - 1] ?? null, createLiveHrLane };
}

describe('shadow · item 124 · heart rate leaves the phone only while Live is on', () => {
  it('Live off: nothing leaves; Live on: it is sent; Live off again: sending stops at once', async () => {
    const { api, s, seen, setLive } = await start();
    for (const v of [72, 73, 74]) await beat(v);
    expect(seen).toEqual([72, 73, 74]); // control: the phone has every reading
    expect(outbound(api)).toBe(0);      // no mint, no push

    setLive(true);
    await beat(75);
    expect(pushes(api)).toBeGreaterThan(0); // control: the lane does send when allowed

    setLive(false);
    const before = outbound(api);
    for (const v of [96, 120]) await beat(v); // jumps the send gate would pass
    expect(outbound(api)).toBe(before);
    expect(seen).toEqual([72, 73, 74, 75, 96, 120]);
    s.stop();
  });

  it('a heart press with Live off reads once and sends nothing to /watch', async () => {
    const { api, s, lastReading, createLiveHrLane } = await start();
    await beat(72);
    const lane = createLiveHrLane({ strap: { fresh: lastReading }, allowed: () => true });
    await expect(lane.oneShot()).resolves.toBe(72);
    await settle();
    expect(outbound(api)).toBe(0);
    for (const v of [73, 90]) await beat(v);
    expect(outbound(api)).toBe(0);
    s.stop();
  });
});
