// MB-630, MB-631 (RA-B1, RA-B2): the strap comes back by itself, with Bluetooth switched off and on, a scan Android
// refuses, and the phone in a pocket with the screen off, when React Native runs no JavaScript timer.
//
// The radio below is stateful and follows react-native-ble-plx 3.5.1 on Android (BleModule.java, RxAndroidBle 1.17.2):
//   - a scan or a connection with Bluetooth off fails at once, and a failed scan is over;
//   - every startDeviceScan adds a listener, and only stopDeviceScan takes the last one away;
//   - connectToDevice with autoConnect stays pending until the strap is near, Bluetooth goes off or it is cancelled;
//   - a second connection to an address that already has one (even pending) is refused (BleAlreadyConnectedException);
//   - destroy ends every scan, wait and link.
type Beat = (err: unknown, c: { value: string } | null) => void;
type Scan = (err: unknown, d: Dev | null) => void;

const STRAP = 'AA:BB:CC:DD:EE:FF';
const value = (bpm: number) => Buffer.from([0x00, bpm]).toString('base64');

class Dev {
  constructor(public id: string, private radio: Radio) {}
  connect = () => this.radio.connectToDevice(this.id);
  cancelConnection = () => this.radio.cancelDeviceConnection(this.id);
  discoverAllServicesAndCharacteristics = async () => {
    if (this.radio.failDiscovery || !this.radio.link) throw new Error('discovery failed');
    return this;
  };
  monitorCharacteristicForService = (_s: string, _c: string, cb: Beat) => { this.radio.link!.beat = cb; };
}

class Radio {
  on = true;
  near = true;
  refuseScan = false;
  failDiscovery = false;
  destroyed = false;
  scans: Scan[] = [];
  scanning = false;
  scanStarts = 0;
  asks: Array<{ id: string; auto: boolean }> = [];
  wait: { id: string; ok: (d: Dev) => void; no: (e: Error) => void } | null = null;
  link: { id: string; beat: Beat | null } | null = null;
  links = 0;
  refusedAsSecond = 0;
  states: Array<(s: string) => void> = [];

  startDeviceScan = async (_u: unknown, _o: unknown, cb: Scan) => {
    this.scanStarts += 1;
    this.scans.push(cb);
    this.scanning = true;
    if (!this.on || this.refuseScan) this.endScan();
  };
  stopDeviceScan = async () => { this.scans.pop(); this.scanning = false; };
  connectToDevice = async (id: string, o?: { autoConnect?: boolean }): Promise<Dev> => {
    const auto = o?.autoConnect === true;
    this.asks.push({ id, auto });
    if (this.link || this.wait) { this.refusedAsSecond += 1; throw new Error('already connected'); }
    if (!this.on) throw new Error('BluetoothLE is powered off');
    if (this.near && !auto) return this.up(id);
    if (!auto) throw new Error('timed out');
    return new Promise<Dev>((ok, no) => { this.wait = { id, ok, no }; });
  };
  cancelDeviceConnection = async (id: string) => {
    const w = this.wait;
    if (w?.id === id) { this.wait = null; w.no(new Error('cancelled')); return new Dev(id, this); }
    if (this.link?.id === id) { this.link = null; return new Dev(id, this); }
    throw new Error('not connected');
  };
  onStateChange = (cb: (s: string) => void) => {
    this.states.push(cb);
    return { remove: () => { this.states = this.states.filter((x) => x !== cb); } };
  };
  destroy = async () => {
    this.destroyed = true;
    this.scans = [];
    this.scanning = false;
    this.states = [];
    this.link = null;
    const w = this.wait;
    this.wait = null;
    w?.no(new Error('destroyed'));
  };

  private up(id: string): Dev { this.links += 1; this.link = { id, beat: null }; return new Dev(id, this); }
  private endScan() { this.scanning = false; [...this.scans].forEach((cb) => cb(new Error('scan failed'), null)); }
  private endLink() {
    const l = this.link;
    this.link = null;
    l?.beat?.(new Error('device disconnected'), null);
  }
  /** The scan hears an advertisement. */
  hear(id = STRAP) { if (this.scanning) [...this.scans].forEach((cb) => cb(null, new Dev(id, this))); }
  away() { this.near = false; this.endLink(); }
  /** The strap is near again: Android's own wait answers; a scan hears it only through hear(). */
  back() {
    this.near = true;
    const w = this.wait;
    if (w && this.on) { this.wait = null; w.ok(this.up(w.id)); }
  }
  bluetooth(on: boolean) {
    this.on = on;
    if (!on) {
      this.endLink();
      const w = this.wait;
      this.wait = null;
      w?.no(new Error('BluetoothLE is powered off'));
      if (this.scanning) this.endScan();
    }
    [...this.states].forEach((cb) => cb(on ? 'PoweredOn' : 'PoweredOff'));
  }
  speak(bpm: number) { this.link?.beat?.(null, { value: value(bpm) }); }
}

let mockRadio: Radio;
jest.mock('react-native-ble-plx', () => ({ BleManager: jest.fn().mockImplementation(() => mockRadio) }));

import { RELINK_MS, startBleHeartRate, type BleController } from '../bleHeartRate';

const sender = { canSend: () => false, push: jest.fn(async () => null) };
/** Lets every answer arrive while no timer moves: the phone with its screen off. */
const answers = () => jest.advanceTimersByTimeAsync(0);

let ctrl: BleController | null = null;
beforeEach(() => { jest.useFakeTimers({ now: 1_000_000 }); mockRadio = new Radio(); });
afterEach(() => { ctrl?.stop(); ctrl = null; jest.useRealTimers(); });

async function start() {
  const heard: Array<{ bpm: number; at: number; linkedAt: number }> = [];
  ctrl = startBleHeartRate(sender, { onSample: (s) => heard.push(s) }, { associated: async () => [STRAP] });
  await answers();
  return heard;
}
async function streaming() {
  const heard = await start();
  mockRadio.hear();
  await answers();
  mockRadio.speak(70);
  expect(heard.map((s) => s.bpm)).toEqual([70]);
  return heard;
}

describe('MB-631 (RA-B2): the screen is off and no JavaScript timer runs', () => {
  it('a lost strap is asked for at its known address with autoConnect, at once; when it is back its readings go on', async () => {
    const heard = await streaming();
    mockRadio.away();
    await answers();
    expect(mockRadio.asks[mockRadio.asks.length - 1]).toEqual({ id: STRAP, auto: true });
    expect(mockRadio.wait).not.toBeNull();
    mockRadio.back();
    await answers();
    mockRadio.speak(71);
    expect(heard.map((s) => s.bpm)).toEqual([70, 71]);
  });

  it('Bluetooth off and on again: the strap is asked for again when Android says Bluetooth is on', async () => {
    const heard = await streaming();
    mockRadio.bluetooth(false);
    await answers();
    expect(mockRadio.wait).toBeNull();
    mockRadio.bluetooth(true);
    await answers();
    expect(mockRadio.wait).not.toBeNull();
    expect(mockRadio.scanning).toBe(true); // Android may have forgotten the address: the scan looks too
    mockRadio.back();
    await answers();
    mockRadio.speak(72);
    expect(heard.map((s) => s.bpm)).toEqual([70, 72]);
    expect(mockRadio.scanning).toBe(false);
  });

  it('a wait that Android refuses falls back to the scan without a timer', async () => {
    await streaming();
    mockRadio.connectToDevice = async () => { throw new Error('refused'); };
    mockRadio.away();
    await answers();
    expect(mockRadio.scanning).toBe(true);
  });
});

describe('the 30 s the Android service lives after a loss (StrapLink.GRACE_MS)', () => {
  it('everything refused: the address is asked for at 0, 5 and 15 s, each time with a scan', async () => {
    await streaming();
    const asked: number[] = [];
    const scanned: number[] = [];
    const from = Date.now();
    mockRadio.refuseScan = true;
    const scan = mockRadio.startDeviceScan;
    mockRadio.startDeviceScan = (...a) => { scanned.push(Date.now() - from); return scan(...a); };
    mockRadio.connectToDevice = async () => { asked.push(Date.now() - from); throw new Error('refused'); };
    mockRadio.away();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(asked).toEqual([0, 5_000, 15_000]);
    expect(scanned).toEqual([0, 5_000, 15_000]);
  });

  it('a scan that hears nothing in the background (Android 10 and 11 without location): the one wait stays open past the 30 s and answers', async () => {
    const heard = await streaming();
    mockRadio.away();
    await jest.advanceTimersByTimeAsync(40_000);
    expect([mockRadio.scanning, mockRadio.wait?.id]).toEqual([true, STRAP]);
    mockRadio.back(); // no hear(): only Android's own wait answers
    await answers();
    mockRadio.speak(78);
    expect(heard.map((s) => s.bpm)).toEqual([70, 78]);
  });
});

describe('MB-630 (RA-B1): a scan that fails is not the end of the strap', () => {
  it('the app opened with Bluetooth off: the search starts when Bluetooth comes on', async () => {
    mockRadio.on = false;
    const heard = await start();
    expect(mockRadio.scanning).toBe(false);
    mockRadio.bluetooth(true);
    await answers();
    mockRadio.hear();
    await answers();
    mockRadio.speak(66);
    expect(heard.map((s) => s.bpm)).toEqual([66]);
  });

  it('a refused scan is tried again after 5, 10, 20 and then every 60 s, never in a spin', async () => {
    mockRadio.refuseScan = true;
    await start();
    const at: number[] = [];
    for (let s = 1; s <= 220; s++) {
      const before = mockRadio.scanStarts;
      await jest.advanceTimersByTimeAsync(1_000);
      if (mockRadio.scanStarts > before) at.push(s);
    }
    expect(at).toEqual([5, 15, 35, 95, 155, 215]);
    expect(mockRadio.scanStarts).toBe(7);
  });

  it('Bluetooth off for an hour costs a few tries a minute at most, and one reading starts the waits again', async () => {
    const heard = await streaming();
    mockRadio.bluetooth(false);
    await answers();
    const before = mockRadio.scanStarts;
    await jest.advanceTimersByTimeAsync(3_600_000);
    expect(mockRadio.scanStarts - before).toBeLessThanOrEqual(64);
    mockRadio.bluetooth(true);
    await answers();
    mockRadio.back();
    await answers();
    mockRadio.speak(73);
    expect(heard.map((s) => s.bpm)).toEqual([70, 73]);
    const scans = mockRadio.scanStarts;
    mockRadio.away();
    await jest.advanceTimersByTimeAsync(RELINK_MS);
    expect(mockRadio.scanStarts).toBe(scans + 1);
  });

  it('a failed scan leaves no listener behind: one strap heard is one link', async () => {
    mockRadio.refuseScan = true;
    await start();
    await jest.advanceTimersByTimeAsync(RELINK_MS);
    mockRadio.refuseScan = false;
    await jest.advanceTimersByTimeAsync(RELINK_MS * 2);
    expect(mockRadio.scans).toHaveLength(1);
    mockRadio.hear();
    await answers();
    expect([mockRadio.links, mockRadio.refusedAsSecond]).toEqual([1, 0]);
  });
});

describe('one link at a time, and none after the end', () => {
  it('the scan hears the strap while Android still waits for it: the wait is given up first, one link, no second reading', async () => {
    const heard = await streaming();
    mockRadio.away();
    await jest.advanceTimersByTimeAsync(RELINK_MS);
    expect([mockRadio.wait !== null, mockRadio.scanning]).toEqual([true, true]);
    mockRadio.near = true;
    mockRadio.hear();
    mockRadio.hear(); // the same strap heard twice before the scan stops
    await answers();
    expect([mockRadio.refusedAsSecond, mockRadio.wait, mockRadio.links]).toEqual([0, null, 2]);
    mockRadio.speak(74);
    expect(heard.map((s) => s.bpm)).toEqual([70, 74]);
  });

  it('a stranger the scan hears during the wait is skipped and the wait goes on', async () => {
    await streaming();
    mockRadio.away();
    await jest.advanceTimersByTimeAsync(RELINK_MS);
    mockRadio.hear('11:22:33:44:55:66');
    await answers();
    expect([mockRadio.links, mockRadio.wait?.id]).toEqual([1, STRAP]);
  });

  it('stop() while Android waits (the strap removed, a sign-out, a withdrawal): the wait ends and nothing links or is tried again', async () => {
    const heard = await streaming();
    mockRadio.away();
    await answers();
    expect(mockRadio.wait).not.toBeNull();
    ctrl!.stop();
    await answers();
    expect([mockRadio.wait, mockRadio.destroyed]).toEqual([null, true]);
    const { scanStarts, asks } = mockRadio;
    const asked = asks.length;
    mockRadio.back();
    mockRadio.bluetooth(false);
    mockRadio.bluetooth(true);
    await jest.advanceTimersByTimeAsync(600_000);
    expect([mockRadio.scanStarts, mockRadio.asks.length, mockRadio.link]).toEqual([scanStarts, asked, null]);
    expect(heard).toHaveLength(1);
  });

  it('a strap that links and fails before any reading is not asked for in a spin', async () => {
    await streaming();
    mockRadio.failDiscovery = true;
    const wait = mockRadio.connectToDevice;
    // Near all the time: Android's wait answers at once.
    mockRadio.connectToDevice = (id, o) => { const p = wait(id, o); if (mockRadio.wait) mockRadio.back(); return p; };
    const before = mockRadio.asks.length;
    mockRadio.away();
    await answers();
    expect(mockRadio.asks.length - before).toBeLessThanOrEqual(4);
    await jest.advanceTimersByTimeAsync(600_000);
    expect(mockRadio.asks.length - before).toBeLessThanOrEqual(20);
  });
});

it('a relink is a new link: linkedAt starts again, so the warm-up is counted from it', async () => {
  const heard = await streaming();
  await jest.advanceTimersByTimeAsync(90_000);
  mockRadio.away();
  await answers();
  mockRadio.back();
  await answers();
  mockRadio.speak(75);
  expect(heard.map((s) => s.linkedAt)).toEqual([1_000_000, 1_090_000]);
});

it('a phone clock set back does not make a settled strap new again (MB-632)', async () => {
  const heard = await streaming();
  await jest.advanceTimersByTimeAsync(90_000);
  mockRadio.speak(75);
  jest.setSystemTime(Date.now() - 20 * 60_000);
  mockRadio.speak(76);
  await jest.advanceTimersByTimeAsync(1_000);
  mockRadio.speak(77);
  expect(heard.slice(1).map((s) => s.at - s.linkedAt)).toEqual([90_000, 90_000, 91_000]);
});
