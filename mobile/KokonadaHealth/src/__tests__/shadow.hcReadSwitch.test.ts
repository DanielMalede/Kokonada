// C-P6-4 (W1, RA-105, RA-109, B3D-03, CMP-072; QA-183 proposed): the Health Connect read switch
// `koko.prefs.<uid>.hcRead`, one per account, default on. It is checked at every place a Health Connect
// read starts — healthSync.ts, fetchHistory.ts, restFallback.ts and the lane start in liveHr.ts — and off
// means no readRecords call, with the running fallback stopped at once.
//
// Real healthReadGate, healthSync, fetchHistory, restFallback and liveHr over a Health Connect fake that
// counts readRecords; the device store is a Map, as the encrypted store is a key-value file on a phone.
export {};

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 34 },
  PermissionsAndroid: {
    PERMISSIONS: { BLUETOOTH_SCAN: 'scan', BLUETOOTH_CONNECT: 'connect', ACCESS_FINE_LOCATION: 'loc' },
    RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
    check: jest.fn(async () => false), // no Bluetooth: the lane would start the Health Connect fallback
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

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const settle = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setImmediate(r)); };

function boot(uid: string) {
  jest.resetModules();
  const disk = new Map<string, string>();
  const gate = require('../health/healthReadGate');
  gate.configureHealthReadGate({ kv: { getString: (k: string) => disk.get(k), set: (k: string, v: string) => { disk.set(k, v); } } });
  const user = require('../auth/currentUser').currentUserStore;
  user.getState().setUser({ id: uid, displayName: uid, email: 'x@example.invalid' });
  const hc = require('react-native-health-connect');
  hc.readRecords.mockClear();
  // P6's switch writer (not built yet): the stored value, then the gate's notice.
  const setSwitch = (id: string, on: boolean) => { disk.set(gate.hcReadKey(id), on ? '1' : '0'); gate.notifyHealthReadGateChanged(); };
  return {
    gate, disk, hc, setSwitch,
    signIn: (id: string) => user.getState().setUser({ id, displayName: id, email: 'x@example.invalid' }),
    reads: () => hc.readRecords.mock.calls.length,
  };
}

describe('shadow · C-P6-4 · the Health Connect read switch', () => {
  it('default on: the history fetch reads Health Connect (control)', async () => {
    const w = boot(A);
    await require('../health/fetchHistory').fetchSixMonthHistory();
    expect(w.reads()).toBeGreaterThan(0);
  });

  it('off: the sync, the history fetch, the latest-sample read and the lane start make 0 readRecords', async () => {
    const w = boot(A);
    w.setSwitch(A, false);
    expect(w.disk.get(w.gate.hcReadKey(A))).toBe('0');

    const upload = jest.fn();
    await expect(require('../health/healthSync').syncMedicalProfile({ granted: async () => [{}], upload, minIntervalMs: 0 }))
      .resolves.toMatchObject({ synced: false, reason: 'gated' });
    await expect(require('../health/fetchHistory').fetchSixMonthHistory()).rejects.toThrow();
    await expect(require('../health/restFallback').readLatestHealthConnectSample()).resolves.toBeNull();
    await expect(require('../health/liveHr').startLiveHr({}, { pushDemand: () => true })).rejects.toThrow();

    expect(w.reads()).toBe(0);
    expect(upload).not.toHaveBeenCalled();
  });

  it('switched off while the fallback runs: it stops at once, and no later window reads', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    try {
      const w = boot(A);
      const { startRestFallback, FALLBACK_INTERVAL_MS } = require('../health/restFallback');
      const sender = { canSend: () => true, push: jest.fn(async () => null) };
      const ctrl = startRestFallback(sender, {});
      await settle();
      expect(w.reads()).toBe(1); // control: it reads while the switch is on
      w.setSwitch(A, false);
      expect(ctrl.stopped()).toBe(true); // at once, not at the next tick
      await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 4);
      await settle();
      expect(w.reads()).toBe(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it("per account: A's switch off never stops B's reads", async () => {
    const w = boot(A);
    w.setSwitch(A, false);
    w.signIn(B);
    await require('../health/fetchHistory').fetchSixMonthHistory();
    expect(w.reads()).toBeGreaterThan(0);
  });

  it('on again: reads resume', async () => {
    const w = boot(A);
    w.setSwitch(A, false);
    w.setSwitch(A, true);
    await expect(require('../health/restFallback').readLatestHealthConnectSample()).resolves.toMatchObject({ bpm: 70 });
    expect(w.reads()).toBe(1);
  });
});
