// H2 race gap in the BLE tier. stop() can land while the scanned device is still CONNECTING or
// DISCOVERING services. At that moment `device` is not yet assigned, so stop() had nothing to
// cancel — the connection then completed, got monitored, and kept streaming (a zombie link that
// outlives logout / withdrawal). The tier must re-check after each await and cancel the device.
//
// The fake below is stateful: the manager records the scan callback and every device it hands
// out; each device's connect()/discover step is a promise the test resolves by hand, and
// monitorCharacteristicForService records its listener so a reading can be delivered for real.

type Listener = (err: unknown, characteristic: { value: string } | null) => void;

class FakeDevice {
  id = 'AA:BB:CC:DD:EE:FF'; // the associated strap (R-08: the feed connects to nothing else)
  connectGate!: (d: FakeDevice) => void;
  discoverGate!: (d: FakeDevice) => void;
  monitored: Listener | null = null;
  cancelConnection = jest.fn(async () => this);
  connect = jest.fn(() => new Promise<FakeDevice>((r) => { this.connectGate = r; }));
  discoverAllServicesAndCharacteristics = jest.fn(() => new Promise<FakeDevice>((r) => { this.discoverGate = r; }));
  monitorCharacteristicForService = jest.fn((_s: string, _c: string, cb: Listener) => { this.monitored = cb; });
}

class FakeManager {
  scanCb: ((err: unknown, d: FakeDevice | null) => void) | null = null;
  startDeviceScan = jest.fn((_uuids: unknown, _opts: unknown, cb: (err: unknown, d: FakeDevice | null) => void) => { this.scanCb = cb; });
  stopDeviceScan = jest.fn();
  destroy = jest.fn();
}

let mockManager: FakeManager;
jest.mock('react-native-ble-plx', () => ({
  BleManager: jest.fn().mockImplementation(() => mockManager),
}));

import { RELINK_MS, startBleHeartRate } from '../bleHeartRate';

const settle = () => new Promise((r) => setImmediate(r));
// R-08: the feed connects only to the CompanionDeviceManager association.
const ASSOCIATED = { associated: async () => ['AA:BB:CC:DD:EE:FF'] };
// 0x2A37 payload: flags 0 (8-bit HR), 72 bpm → base64 of [0x00, 0x48].
const HR_72 = Buffer.from([0x00, 72]).toString('base64');

// C-P2-4 (item 124): the feed no longer holds a token; it pushes through the lane's sender, which says
// whether a push may start (the push demand and the read gate) and mints lazily.
const demand = { on: true };
const sender = {
  canSend: jest.fn(() => demand.on),
  push: jest.fn(async (_hr: number) => ({ ok: true, status: 202, rateLimited: false })),
};

beforeEach(() => {
  jest.clearAllMocks();
  demand.on = true;
  mockManager = new FakeManager();
});

async function monitored(onHr: (hr: number) => void = () => {}) {
  const ctrl = startBleHeartRate(sender, { onHr }, ASSOCIATED);
  await settle();
  const dev = new FakeDevice();
  mockManager.scanCb!(null, dev);
  dev.connectGate(dev);
  await settle();
  dev.discoverGate(dev);
  await settle();
  return { ctrl, beat: async (v: string) => { dev.monitored!(null, { value: v }); await settle(); } };
}

describe('MB-625: each reading as measured, for the v3 sender', () => {
  it('onSample carries the bpm, the wall-clock time of the notification and when this link began; a relink starts a new link', async () => {
    const samples: Array<{ bpm: number; at: number; linkedAt: number }> = [];
    const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      const ctrl = startBleHeartRate(sender, { onSample: (s) => samples.push(s) }, ASSOCIATED);
      await settle();
      const dev = new FakeDevice();
      mockManager.scanCb!(null, dev);
      dev.connectGate(dev);
      await settle();
      dev.discoverGate(dev);
      await settle();
      clock.mockReturnValue(1_045_000);
      dev.monitored!(null, { value: HR_72 });
      await settle();
      expect(samples).toEqual([{ bpm: 72, at: 1_045_000, linkedAt: 1_000_000 }]);
      ctrl.stop();
    } finally { clock.mockRestore(); }
  });
});

describe('startBleHeartRate — a stop() during connect/discover never leaves a live link', () => {
  it('control: an uninterrupted connect is monitored and a reading reaches onHr and the push', async () => {
    const onHr = jest.fn();
    const ctrl = startBleHeartRate(sender, { onHr }, ASSOCIATED);
    await settle();
    const dev = new FakeDevice();
    mockManager.scanCb!(null, dev);
    dev.connectGate(dev);
    await settle();
    dev.discoverGate(dev);
    await settle();
    expect(dev.monitorCharacteristicForService).toHaveBeenCalledTimes(1);
    dev.monitored!(null, { value: HR_72 });
    await settle();
    expect(onHr).toHaveBeenCalledWith(72);
    expect(sender.push).toHaveBeenCalledWith(72);
    ctrl.stop();
  });

  it('stop() while connect() is pending: the device is cancelled when it resolves and never monitored', async () => {
    const onHr = jest.fn();
    const ctrl = startBleHeartRate(sender, { onHr }, ASSOCIATED);
    await settle();
    const dev = new FakeDevice();
    mockManager.scanCb!(null, dev);
    expect(dev.connect).toHaveBeenCalledTimes(1);

    ctrl.stop();
    dev.connectGate(dev);
    await settle();

    expect(dev.cancelConnection).toHaveBeenCalledTimes(1);
    expect(dev.discoverAllServicesAndCharacteristics).not.toHaveBeenCalled();
    expect(dev.monitorCharacteristicForService).not.toHaveBeenCalled();
    expect(onHr).not.toHaveBeenCalled();
    expect(sender.push).not.toHaveBeenCalled();
  });

  it('stop() while services are being discovered: the device is cancelled and never monitored', async () => {
    const ctrl = startBleHeartRate(sender, {}, ASSOCIATED);
    await settle();
    const dev = new FakeDevice();
    mockManager.scanCb!(null, dev);
    dev.connectGate(dev);
    await settle();
    expect(dev.discoverAllServicesAndCharacteristics).toHaveBeenCalledTimes(1);

    ctrl.stop();
    dev.discoverGate(dev);
    await settle();

    expect(dev.cancelConnection).toHaveBeenCalled();
    expect(dev.monitorCharacteristicForService).not.toHaveBeenCalled();
  });
});

describe('startBleHeartRate — item 124: the phone reads, and pushes only while the sender allows', () => {
  const HR_90 = Buffer.from([0x00, 90]).toString('base64');

  it('demand off: every reading reaches the phone, none is pushed', async () => {
    demand.on = false;
    const onHr = jest.fn();
    const { ctrl, beat } = await monitored(onHr);
    await beat(HR_72);
    await beat(HR_90);
    expect(onHr.mock.calls.map((c) => c[0])).toEqual([72, 90]);
    expect(sender.push).not.toHaveBeenCalled();
    ctrl.stop();
  });

  it('demand off then on: the first reading after it turns on is pushed (the delta gate did not advance while off)', async () => {
    demand.on = false;
    const { ctrl, beat } = await monitored();
    await beat(HR_72);
    demand.on = true;
    await beat(HR_72);
    expect(sender.push).toHaveBeenCalledTimes(1);
    expect(sender.push).toHaveBeenCalledWith(72);
    ctrl.stop();
  });
});

describe('startBleHeartRate — the strap that went away is looked for again (MB-557)', () => {
  it('a lost link starts one new search after the wait, connects to the same strap, and its readings go on', async () => {
    const onHr = jest.fn();
    const onError = jest.fn();
    const ctrl = startBleHeartRate(sender, { onHr, onError }, ASSOCIATED);
    await settle();
    const dev = new FakeDevice();
    mockManager.scanCb!(null, dev);
    dev.connectGate(dev);
    await settle();
    dev.discoverGate(dev);
    await settle();
    const scans = mockManager.startDeviceScan.mock.calls.length;
    jest.useFakeTimers();
    try {
      dev.monitored!(new Error('device disconnected'), null);
      dev.monitored!(new Error('device disconnected'), null);
      expect(onError).toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(RELINK_MS);
      expect(mockManager.startDeviceScan.mock.calls.length).toBe(scans + 1);
      const back = new FakeDevice();
      mockManager.scanCb!(null, back);
      back.connectGate(back);
      await jest.advanceTimersByTimeAsync(0);
      back.discoverGate(back);
      await jest.advanceTimersByTimeAsync(0);
      back.monitored!(null, { value: HR_72 });
      expect(onHr).toHaveBeenLastCalledWith(72);
      back.monitored!(new Error('device disconnected'), null);
      ctrl.stop();
      await jest.advanceTimersByTimeAsync(RELINK_MS * 2);
      expect(mockManager.startDeviceScan.mock.calls.length).toBe(scans + 1); // stopped: no search is left behind
    } finally { jest.useRealTimers(); }
  });
});
