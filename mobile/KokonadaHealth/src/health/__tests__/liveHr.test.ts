// Native modules are mocked so this suite runs under the RN app's jest without a real
// device. It covers the pure BLE parsing/gating, the strict 3-minute fallback cadence,
// the BLE→REST fallback SELECTION logic (the crux of Agent 3), and (C-P2-4, item 124)
// the lazy whr_ sender and the heart press's one-shot reading.

jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn().mockResolvedValue(true),
  readRecords: jest.fn().mockResolvedValue({ records: [] }),
}));
jest.mock('react-native-keychain', () => ({
  // Fake cached watch token so getWatchToken() short-circuits without a network call.
  // Only `.password` is read; no username field (avoids credential-pair scanners).
  getGenericPassword: jest.fn().mockResolvedValue({ password: 'fake-test-token' }),
  setGenericPassword: jest.fn().mockResolvedValue(undefined),
  resetGenericPassword: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native-ble-plx', () => ({
  BleManager: jest.fn().mockImplementation(() => ({
    startDeviceScan: jest.fn(),
    stopDeviceScan: jest.fn(),
    destroy: jest.fn(),
  })),
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 31 },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    // H2: the lane only READS the grant (check); requestMultiple stays mocked so a regression
    // that re-introduces the boot-time prompt is caught by the not.toHaveBeenCalled pins below.
    check: jest.fn(),
    requestMultiple: jest.fn(),
  },
}));

import { PermissionsAndroid } from 'react-native';
import { parseHeartRateMeasurement, shouldSend, newGateState, isPlausibleHr } from '../hrMeasurement';
import { FALLBACK_INTERVAL_MS } from '../restFallback';
import { startLiveHr, createWatchSender, createLiveHrLane } from '../liveHr';
import { LIVE_HR_MAX_AGE_MS } from '../liveHrLimits';

const readRecords = require('react-native-health-connect').readRecords as jest.Mock;
const requestMultiple = PermissionsAndroid.requestMultiple as unknown as jest.Mock;
const check = PermissionsAndroid.check as unknown as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  (global as any).fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
});

describe('parseHeartRateMeasurement (0x2A37)', () => {
  it('reads an 8-bit HR (flags bit0 = 0)', () => {
    expect(parseHeartRateMeasurement([0x00, 72])).toBe(72);
  });
  it('reads a 16-bit HR (flags bit0 = 1, little-endian)', () => {
    expect(parseHeartRateMeasurement([0x01, 0x2c, 0x01])).toBe(300); // 0x012C
  });
  it('returns null for a truncated buffer', () => {
    expect(parseHeartRateMeasurement([0x00])).toBeNull();
    expect(parseHeartRateMeasurement([])).toBeNull();
  });
});

describe('shouldSend gating', () => {
  it('sends the first plausible reading, then throttles by delta', () => {
    const s = newGateState();
    expect(shouldSend(70, s, 1000)).toBe(true);
    s.lastSent = 70; s.lastSentAt = 1000;
    expect(shouldSend(73, s, 2000)).toBe(false);        // < 8 bpm delta
    expect(shouldSend(80, s, 2000)).toBe(true);         // ≥ 8 bpm delta
  });
  it('sends a heartbeat once the liveness window elapses even if HR is flat', () => {
    const s = { lastSent: 70, lastSentAt: 0 };
    expect(shouldSend(70, s, 44_000)).toBe(false);
    expect(shouldSend(70, s, 46_000)).toBe(true);       // > LIVENESS_MS
  });
  it('rejects physiologically implausible values', () => {
    expect(isPlausibleHr(0)).toBe(false);
    expect(isPlausibleHr(260)).toBe(false);
    expect(shouldSend(0, newGateState(), 1000)).toBe(false);
  });
});

describe('REST fallback cadence', () => {
  it('uses a strict 3-minute cadence', () => {
    expect(FALLBACK_INTERVAL_MS).toBe(3 * 60 * 1000);
  });
});

// The gate for every case that is not about it: open for both kinds.
const open = () => true;
const off = { pushDemand: () => false, allowed: open };

describe('startLiveHr — strict BLE→REST selection', () => {
  // H2 (DT-H2-2 option 1): the selection reads the EXISTING grant and never prompts — the
  // "Nearby devices" prompt needs a disclosure right before it, which only P6 will provide.
  it('uses BLE when permission is granted', async () => {
    check.mockImplementation(async (p: string) => p === 'scan' || p === 'connect');
    const session = await startLiveHr({}, off);
    expect(session.mode).toBe('ble');
    expect(requestMultiple).not.toHaveBeenCalled();
    session.stop();
  });

  it('falls back to the 3-minute REST push when BLE permission is denied', async () => {
    check.mockImplementation(async (p: string) => p === 'connect'); // scan not granted
    const session = await startLiveHr({}, off);
    expect(session.mode).toBe('rest-fallback');
    expect(requestMultiple).not.toHaveBeenCalled();
    session.stop();
  });
});

describe('startLiveHr — item 124 and the read gate (C-P2-4, C-P5-7, C-P6-4)', () => {
  const keychain = require('react-native-keychain');

  it('starting the feed mints nothing and sends nothing while the push demand is off', async () => {
    check.mockImplementation(async (p: string) => p === 'scan' || p === 'connect');
    const session = await startLiveHr({}, off);
    expect(keychain.getGenericPassword).not.toHaveBeenCalled();
    expect((global as any).fetch).not.toHaveBeenCalled();
    session.stop();
  });

  it('the gate closed (an owed withdrawal): the start is refused before Bluetooth or Health Connect', async () => {
    check.mockImplementation(async () => true);
    await expect(startLiveHr({}, { pushDemand: () => true, allowed: () => false })).rejects.toThrow();
    expect(check).not.toHaveBeenCalled();
    expect(readRecords).not.toHaveBeenCalled();
  });

  it('the Health Connect read switch off: the fallback start is refused (a Health Connect read start)', async () => {
    check.mockImplementation(async () => false);
    await expect(startLiveHr({}, { pushDemand: () => true, allowed: (k) => k !== 'healthConnect' })).rejects.toThrow();
    expect(readRecords).not.toHaveBeenCalled();
  });
});

type Res = { ok: boolean; status: number; rateLimited: boolean };
const ok: Res = { ok: true, status: 202, rateLimited: false };
function harness(o: { demand?: boolean; allowed?: boolean } = {}) {
  const state = { demand: o.demand ?? true, allowed: o.allowed ?? true };
  let n = 0;
  const mint = jest.fn(async () => `whr_${(n += 1)}`);
  const forget = jest.fn(async () => {});
  const push = jest.fn(async (_hr: number, _token: string): Promise<Res> => ok);
  const onPushRefused = jest.fn();
  const onConsentClosed = jest.fn();
  const sender = createWatchSender({
    pushDemand: () => state.demand,
    allowed: () => state.allowed,
    mint, forget, push, onPushRefused, onConsentClosed,
  });
  return { state, mint, forget, push, onPushRefused, onConsentClosed, sender };
}

describe('createWatchSender — the whr_ mint is lazy and single-flight (C-P2-4)', () => {
  it('nothing is minted until a push is allowed', async () => {
    const h = harness({ demand: false });
    await expect(h.sender.push(70)).resolves.toBeNull();
    expect(h.mint).not.toHaveBeenCalled();
    expect(h.push).not.toHaveBeenCalled();
  });

  it('the first allowed push mints once; concurrent pushes share that one mint', async () => {
    const h = harness();
    await Promise.all([h.sender.push(70), h.sender.push(71)]);
    expect(h.mint).toHaveBeenCalledTimes(1);
    expect(h.push.mock.calls.map((c) => c[1])).toEqual(['whr_1', 'whr_1']);
  });

  it('the gate closed: no mint and no push (the mint and the push start are gated starts)', async () => {
    const h = harness({ allowed: false });
    expect(h.sender.canSend()).toBe(false);
    await h.sender.push(70);
    expect(h.mint).not.toHaveBeenCalled();
    expect(h.push).not.toHaveBeenCalled();
  });

  it('Live turned off while the mint was in flight: the push does not start', async () => {
    const h = harness();
    let release!: (t: string) => void;
    h.mint.mockImplementationOnce(() => new Promise<string>((r) => { release = r; }));
    const p = h.sender.push(70);
    h.state.demand = false;
    release('whr_late');
    await expect(p).resolves.toBeNull();
    expect(h.push).not.toHaveBeenCalled();
  });

  it('a failed mint sends nothing; the next allowed push mints again', async () => {
    const h = harness();
    h.mint.mockRejectedValueOnce(new Error('mint refused'));
    await expect(h.sender.push(70)).resolves.toBeNull();
    await h.sender.push(71);
    expect(h.mint).toHaveBeenCalledTimes(2);
    expect(h.push).toHaveBeenCalledTimes(1);
  });
});

describe('createWatchSender — a 401 re-mints once, a second shows refused; a 403 closes (C-P2-4)', () => {
  it('a 401 forgets the token and the next allowed push re-mints', async () => {
    const h = harness();
    h.push.mockResolvedValueOnce({ ok: false, status: 401, rateLimited: false });
    await h.sender.push(70);
    expect(h.forget).toHaveBeenCalledTimes(1);
    await h.sender.push(71);
    expect(h.mint).toHaveBeenCalledTimes(2);
    expect(h.push.mock.calls[1][1]).toBe('whr_2');
    expect(h.onPushRefused).not.toHaveBeenCalled();
  });

  it('a second 401 in a row shows refused and stops pushing until the demand turns off', async () => {
    const h = harness();
    h.push.mockResolvedValue({ ok: false, status: 401, rateLimited: false });
    await h.sender.push(70);
    await h.sender.push(71);
    expect(h.onPushRefused).toHaveBeenCalledTimes(1);
    expect(h.sender.refused()).toBe(true);
    expect(h.sender.canSend()).toBe(false);
    await h.sender.push(72);
    expect(h.push).toHaveBeenCalledTimes(2);
    h.state.demand = false;
    h.sender.demandChanged();
    expect(h.sender.refused()).toBe(false); // RA-166: refused clears when the push demand turns off
  });

  it('an accepted push between two 401s resets the count', async () => {
    const h = harness();
    h.push
      .mockResolvedValueOnce({ ok: false, status: 401, rateLimited: false })
      .mockResolvedValueOnce(ok)
      .mockResolvedValueOnce({ ok: false, status: 401, rateLimited: false });
    await h.sender.push(70);
    await h.sender.push(71);
    await h.sender.push(72);
    expect(h.onPushRefused).not.toHaveBeenCalled();
  });

  it('a 403 (consent_*) closes: the lane is told and no push starts again', async () => {
    const h = harness();
    h.push.mockResolvedValueOnce({ ok: false, status: 403, rateLimited: false });
    await h.sender.push(70);
    expect(h.onConsentClosed).toHaveBeenCalledTimes(1);
    expect(h.sender.canSend()).toBe(false);
    await h.sender.push(71);
    expect(h.push).toHaveBeenCalledTimes(1);
  });
});

describe('createLiveHrLane().oneShot() — a heart press (item 124, RA-156)', () => {
  const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);

  it("takes the strap's fresh on-phone reading and reads no Health Connect", async () => {
    const latestHeartRate = jest.fn();
    const lane = createLiveHrLane({ now: () => NOW, allowed: open, strap: { fresh: () => 77 }, hc: { latestHeartRate } });
    await expect(lane.oneShot()).resolves.toBe(77);
    expect(latestHeartRate).not.toHaveBeenCalled();
  });

  it('no fresh strap reading: one Health Connect read, kept only within the limit', async () => {
    const at = NOW - LIVE_HR_MAX_AGE_MS + 1;
    const latestHeartRate = jest.fn(async () => ({ bpm: 64, at }));
    const lane = createLiveHrLane({ now: () => NOW, allowed: open, strap: { fresh: () => null }, hc: { latestHeartRate } });
    await expect(lane.oneShot()).resolves.toBe(64);
    expect(latestHeartRate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['older than the limit', NOW - LIVE_HR_MAX_AGE_MS - 1],
    ['in the future', NOW + 60_000],
    ['not a time', Number.NaN],
  ])('a Health Connect sample %s is no value', async (_l, at) => {
    const lane = createLiveHrLane({ now: () => NOW, allowed: open, strap: null, hc: { latestHeartRate: async () => ({ bpm: 64, at }) } });
    await expect(lane.oneShot()).resolves.toBeNull();
  });

  it('the gate closed: null, with no strap read and no Health Connect read', async () => {
    const fresh = jest.fn(() => 70);
    const latestHeartRate = jest.fn();
    const lane = createLiveHrLane({ now: () => NOW, allowed: () => false, strap: { fresh }, hc: { latestHeartRate } });
    await expect(lane.oneShot()).resolves.toBeNull();
    expect(fresh).not.toHaveBeenCalled();
    expect(latestHeartRate).not.toHaveBeenCalled();
  });

  it('the read switch off: the strap still answers, Health Connect is never read', async () => {
    const latestHeartRate = jest.fn();
    const allowed = (k: string) => k !== 'healthConnect';
    await expect(createLiveHrLane({ now: () => NOW, allowed, strap: { fresh: () => 70 }, hc: { latestHeartRate } }).oneShot()).resolves.toBe(70);
    await expect(createLiveHrLane({ now: () => NOW, allowed, strap: { fresh: () => null }, hc: { latestHeartRate } }).oneShot()).resolves.toBeNull();
    expect(latestHeartRate).not.toHaveBeenCalled();
  });

  it('a heart press sends nothing to /watch: the value only goes back to the caller', async () => {
    const lane = createLiveHrLane({ now: () => NOW, allowed: open, strap: { fresh: () => 70 }, hc: { latestHeartRate: async () => null } });
    await lane.oneShot();
    expect((global as any).fetch).not.toHaveBeenCalled();
  });
});
