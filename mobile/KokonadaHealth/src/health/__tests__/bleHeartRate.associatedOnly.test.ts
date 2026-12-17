// R-08 (DEC-211, MB-020, native.md N-05): the BLE feed connects only to the device the user associated
// through the CompanionDeviceManager picker, never to the first heart-rate broadcast a scan returns. Any
// Bluetooth heart-rate device is a strap, so the filter is the association, not a brand.
//
// Stateful fake: the manager records the scan listener; each device records connect() and the scan keeps
// running until the associated one is seen.

class FakeDevice {
  constructor(public id: string) {}
  connect = jest.fn(async () => this);
  discoverAllServicesAndCharacteristics = jest.fn(async () => this);
  monitorCharacteristicForService = jest.fn();
  cancelConnection = jest.fn(async () => this);
}

class FakeManager {
  scanCb: ((err: unknown, d: FakeDevice | null) => void) | null = null;
  scanning = false;
  startDeviceScan = jest.fn((_u: unknown, _o: unknown, cb: (err: unknown, d: FakeDevice | null) => void) => { this.scanCb = cb; this.scanning = true; });
  stopDeviceScan = jest.fn(() => { this.scanning = false; });
  destroy = jest.fn();
}

let mockManager: FakeManager;
jest.mock('react-native-ble-plx', () => ({ BleManager: jest.fn().mockImplementation(() => mockManager) }));

import { startBleHeartRate } from '../bleHeartRate';

const settle = () => new Promise((r) => setImmediate(r));
const sender = { canSend: () => true, push: jest.fn(async () => null) };

beforeEach(() => { mockManager = new FakeManager(); });

describe('startBleHeartRate connects only to the associated strap', () => {
  it('a stranger seen first is skipped; the scan goes on and connects to the associated address', async () => {
    const statuses: string[] = [];
    startBleHeartRate(sender, { onStatus: (s) => statuses.push(s) }, { associated: async () => ['AA:BB:CC:DD:EE:01'] });
    await settle();
    const stranger = new FakeDevice('11:22:33:44:55:66');
    mockManager.scanCb!(null, stranger);
    await settle();
    expect(stranger.connect).not.toHaveBeenCalled();
    expect(mockManager.scanning).toBe(true);

    const mine = new FakeDevice('aa:bb:cc:dd:ee:01'); // the platform may report either case
    mockManager.scanCb!(null, mine);
    await settle();
    expect(mine.connect).toHaveBeenCalledTimes(1);
    expect(mockManager.scanning).toBe(false);
  });

  it('with no association it never scans and never connects, and says so', async () => {
    const statuses: string[] = [];
    startBleHeartRate(sender, { onStatus: (s) => statuses.push(s) }, { associated: async () => [] });
    await settle();
    expect(mockManager.startDeviceScan).not.toHaveBeenCalled();
    expect(statuses).toContain('no_strap');
  });

  it('stop() before the association answered: no scan starts', async () => {
    let answer!: (a: string[]) => void;
    const ctrl = startBleHeartRate(sender, {}, { associated: () => new Promise((r) => { answer = r; }) });
    ctrl.stop();
    answer(['AA:BB:CC:DD:EE:01']);
    await settle();
    expect(mockManager.startDeviceScan).not.toHaveBeenCalled();
  });

  it('by default the association comes from the Strap facade (none without the native module)', async () => {
    startBleHeartRate(sender, {});
    await settle();
    expect(mockManager.startDeviceScan).not.toHaveBeenCalled();
  });
});
