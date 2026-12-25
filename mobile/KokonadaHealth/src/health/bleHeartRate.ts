import { BleManager, type Device } from 'react-native-ble-plx';
import {
  HR_SERVICE_UUID,
  HR_MEASUREMENT_UUID,
  parseHeartRateMeasurement,
  base64ToBytes,
  shouldSend,
  newGateState,
} from './hrMeasurement';
import type { PushResult } from './liveHrClient';
import * as Strap from '../native/strap';

export interface LiveHrCallbacks {
  onHr?: (hr: number) => void;
  /** MB-625: the reading as measured: the notification's wall-clock time and when the strap's current link began. */
  onSample?: (s: { bpm: number; at: number; linkedAt: number }) => void;
  onStatus?: (status: string) => void;
  onError?: (err: Error) => void;
}

/**
 * C-P2-4 (item 124): how a feed sends. A feed never holds the whr_ token; it asks the lane's sender,
 * which allows a push only while the push demand is on and the health-read gate is open, and mints the
 * token lazily at the first push it allows (liveHr.ts, createWatchSender).
 */
export interface LiveHrSender {
  /** May a push start now? */
  canSend(): boolean;
  /** Push one reading. Resolves null when no request left the phone. */
  push(hr: number): Promise<PushResult | null>;
}

export interface BleController {
  stop: () => void;
}

/** After the strap's link drops (out of range, a dead contact) the search starts again this much later. */
export const RELINK_MS = 5_000;
/** MB-630: tries that go on failing wait longer each time; the last wait repeats. A reading, or Bluetooth coming back
 *  on, starts from the first again. */
export const RELINK_WAITS_MS: readonly number[] = [RELINK_MS, 10_000, 20_000, 60_000];
/** Links in a row that gave no reading and are still asked for again at once; past these, only after a wait. */
const QUICK_RELINKS = 3;

export interface BleOptions {
  /**
   * The addresses of the straps the user associated through the CompanionDeviceManager picker (N-05).
   * Default: the Strap facade's associations (none without the native module).
   */
  associated?: () => Promise<string[]>;
}

const defaultAssociated = async (): Promise<string[]> => (await Strap.associations()).map((a) => a.address);

/**
 * Stream heart rate in real time from the user's associated strap: any device advertising the standard
 * BLE Heart Rate Service (0x180D) — a chest strap, an arm band, a watch broadcasting heart rate (DEC-211).
 * R-08: it connects only to an address the user associated through the CompanionDeviceManager picker;
 * a stranger's broadcast seen first is skipped and the scan goes on. With no association it never scans
 * and reports the status 'no_strap'. Every reading reaches the phone (onHr); item 124: it is pushed to
 * /watch/hr only while the sender allows, and then gated (delta + liveness). Returns a controller whose
 * stop() tears the whole thing down.
 *
 * MB-630, MB-631: the strap that went away comes back by itself. React Native runs no JavaScript timer while the
 * screen is off, so on a loss the known address is asked for at once with autoConnect: Android itself waits for the
 * strap and answers when it is near. The scan is the fallback: after a wait, when Android refuses the autoConnect, and
 * when Bluetooth comes back on (Android may then have forgotten the address). One link at a time: the native side
 * refuses a second connection to an address that already has one, even a pending one.
 *
 * Native (react-native-ble-plx); the parsing/gating it relies on is the pure logic in
 * hrMeasurement.ts, which is unit-tested independently.
 */
export function startBleHeartRate(sender: LiveHrSender, cb: LiveHrCallbacks = {}, o: BleOptions = {}): BleController {
  const manager = new BleManager();
  const gate = newGateState();
  let stopped = false;
  /** The associated addresses, once read (R-08). */
  let allowed: Set<string> | null = null;
  /** The strap last seen, as the platform names it. */
  let known: string | null = null;
  let device: Device | null = null;
  /** A link is being made or is up. */
  let busy = false;
  /** Android is waiting for the known strap (autoConnect). */
  let waiting = false;
  /** Moves with every wait, link and end of one: an answer to an older one is ignored. */
  let gen = 0;
  let scanning = false;
  let scanGen = 0;
  /** A scan already started since the last loss, wait or return of Bluetooth. */
  let scannedNow = false;
  /** This link gave a reading. */
  let heard = false;
  let quick = 0;
  /** Waits gone by since the last reading. */
  let waits = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let states: { remove(): void } | null = null;

  /** Teardown calls: one that throws or rejects (nothing to cancel, already destroyed) stops nothing. */
  const quietly = (f: () => unknown) => {
    try { Promise.resolve(f()).catch(() => undefined); } catch { /* as above */ }
  };
  const clearTimer = () => { if (timer) clearTimeout(timer); timer = null; };
  /** ble-plx keeps the listener of a scan that failed until stopDeviceScan, so a failed scan is stopped too. */
  const endScan = () => {
    scanGen += 1;
    scanning = false;
    quietly(() => manager.stopDeviceScan());
  };
  /** Ends the link or the wait there is, made or pending. */
  const letGo = () => {
    gen += 1;
    const d = device;
    const pending = !d && (busy || waiting) ? known : null;
    device = null;
    busy = false;
    waiting = false;
    if (d) quietly(() => d.cancelConnection());
    if (pending) quietly(() => manager.cancelDeviceConnection(pending));
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimer();
    quietly(() => states?.remove());
    endScan();
    letGo();
    quietly(() => manager.destroy());
  };

  const retryLater = () => {
    if (stopped || timer) return;
    const wait = RELINK_WAITS_MS[Math.min(waits, RELINK_WAITS_MS.length - 1)];
    timer = setTimeout(() => { timer = null; waits += 1; scannedNow = false; look(); }, wait);
  };

  /** Every way back to the strap that is not under way is started. */
  const look = () => {
    askAndroid();
    scan();
  };

  /** Android waits for the known strap by itself; no JavaScript timer is needed for its answer. */
  const askAndroid = () => {
    if (stopped || busy || waiting || !known) return;
    const id = known;
    waiting = true;
    gen += 1;
    const mine = gen;
    (async () => manager.connectToDevice(id, { autoConnect: false }))().then(
      (d) => {
        if (stopped) { quietly(() => d.cancelConnection()); return; }
        if (mine !== gen) return; // given up, and cancelled where it was given up
        waiting = false;
        void link(async () => d);
      },
      (e) => {
        if (stopped || mine !== gen) return;
        waiting = false;
        cb.onError?.(e as Error);
        if (!scannedNow) scan();
        retryLater();
      },
    );
  };

  /** The link failed or is gone: once per link, the strap is asked for again. */
  const lost = (e: Error) => {
    const good = heard;
    letGo();
    cb.onError?.(e);
    scannedNow = false;
    retryLater();
    if (!good && quick >= QUICK_RELINKS) return;
    quick = good ? 0 : quick + 1;
    askAndroid();
  };

  const link = async (open: () => Promise<Device>) => {
    gen += 1;
    const mine = gen;
    busy = true;
    heard = false;
    clearTimer();
    endScan();
    try {
      cb.onStatus?.('Connecting…');
      // stop() can land while either await is pending, when `device` was not yet assigned and
      // so could not be cancelled there. Re-check after each one and cancel the link ourselves,
      // or a zombie connection is monitored and keeps streaming after logout / withdrawal.
      const connected = await open();
      if (stopped) { quietly(() => connected.cancelConnection()); return; }
      if (mine !== gen) return;
      device = connected;
      await connected.discoverAllServicesAndCharacteristics();
      if (stopped) { quietly(() => connected.cancelConnection()); return; }
      if (mine !== gen) return;
      cb.onStatus?.('Streaming live heart rate');
      let linkedAt = Date.now(); // P-03's warm-up counts from here; a relink starts it again
      let lastAt = linkedAt;

      connected.monitorCharacteristicForService(
        HR_SERVICE_UUID,
        HR_MEASUREMENT_UUID,
        async (err, characteristic) => {
          if (stopped || mine !== gen) return;
          if (err) { lost(err); return; }
          if (!characteristic?.value) return;

          const hr = parseHeartRateMeasurement(base64ToBytes(characteristic.value));
          if (hr == null) return;
          heard = true;
          waits = 0;
          cb.onHr?.(hr);

          const now = Date.now();
          if (now < lastAt) linkedAt -= lastAt - now; // the phone's clock was set back: the link is as old as it was (MB-632)
          lastAt = now;
          cb.onSample?.({ bpm: hr, at: now, linkedAt });
          // The delta gate advances only on a push that may start, so the first reading after
          // the demand turns on is sent.
          if (sender.canSend() && shouldSend(hr, gate, now)) {
            gate.lastSent = hr;
            gate.lastSentAt = now;
            try {
              const res = await sender.push(hr);
              // On rate-limit, hold the gate open a bit by resetting lastSentAt back so
              // we don't hammer; the next qualifying reading naturally retries.
              if (res?.rateLimited) gate.lastSentAt = now - 20_000;
            } catch (e) {
              cb.onError?.(e as Error);
            }
          }
        },
      );
    } catch (e) {
      if (!stopped && mine === gen) lost(e as Error);
    }
  };

  const scan = () => {
    if (stopped || busy || scanning || !allowed) return;
    const mine = scanGen + 1;
    scanGen = mine;
    scanning = true;
    scannedNow = true;
    const failed = (e: Error) => {
      if (stopped || mine !== scanGen) return;
      endScan();
      cb.onError?.(e);
      retryLater();
    };
    cb.onStatus?.('Scanning for a heart-rate broadcast…');
    try {
      Promise.resolve(manager.startDeviceScan([HR_SERVICE_UUID], null, async (error, scanned) => {
        if (stopped || mine !== scanGen) return;
        if (error) { failed(error); return; }
        if (!scanned) return;
        // R-08: only the associated strap; a stranger's broadcast is skipped and the scan goes on.
        if (!allowed?.has(String(scanned.id).toUpperCase())) return;
        const strap = scanned;
        letGo(); // Android's own wait for it, if there is one: the native side runs the calls in order
        known = strap.id;
        await link(() => strap.connect()); // the listener's promise ends once the strap is monitored, or the link failed
      })).catch(failed);
    } catch (e) {
      failed(e as Error);
    }
  };

  // Bluetooth came back on: no link, wait or scan from before is alive, and no timer is needed to look again.
  const bluetoothOn = () => {
    if (stopped || !allowed) return;
    letGo();
    endScan();
    clearTimer();
    waits = 0;
    quick = 0;
    look();
  };
  try {
    states = manager.onStateChange((s) => { if (String(s) === 'Resetting') bluetoothOn(); });
  } catch { /* without the state listener the waits above still try again */ }

  (o.associated ?? defaultAssociated)()
    .then((addresses) => {
      if (stopped) return;
      const all = new Set(addresses.map((a) => a.toUpperCase()));
      if (all.size === 0) { cb.onStatus?.('no_strap'); return; }
      allowed = all;
      scan();
    })
    .catch((e) => { if (!stopped) cb.onError?.(e as Error); });

  return { stop };
}
