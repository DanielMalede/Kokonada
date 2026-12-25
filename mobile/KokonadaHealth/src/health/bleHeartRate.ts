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
 * Native (react-native-ble-plx); the parsing/gating it relies on is the pure logic in
 * hrMeasurement.ts, which is unit-tested independently.
 */
export function startBleHeartRate(sender: LiveHrSender, cb: LiveHrCallbacks = {}, o: BleOptions = {}): BleController {
  const manager = new BleManager();
  const gate = newGateState();
  let device: Device | null = null;
  let stopped = false;
  let relink: ReturnType<typeof setTimeout> | null = null;

  const stop = () => {
    stopped = true;
    if (relink) clearTimeout(relink);
    try { manager.stopDeviceScan(); } catch { /* already stopped */ }
    if (device) device.cancelConnection().catch(() => {});
    try { manager.destroy(); } catch { /* already destroyed */ }
  };

  /** The link is gone: once per loss, the search for the same associated strap starts again. */
  const searchAgain = (allowed: Set<string>) => {
    if (stopped || relink) return;
    if (device) device.cancelConnection().catch(() => {});
    device = null;
    relink = setTimeout(() => { relink = null; if (!stopped) begin(allowed); }, RELINK_MS);
  };

  const begin = (allowed: Set<string>) => {
    cb.onStatus?.('Scanning for a heart-rate broadcast…');
    manager.startDeviceScan([HR_SERVICE_UUID], null, async (error, scanned) => {
      if (stopped) return;
      if (error) { cb.onError?.(error); return; }
      if (!scanned) return;
      // R-08: only the associated strap; a stranger's broadcast is skipped and the scan goes on.
      if (!allowed.has(String(scanned.id).toUpperCase())) return;

      manager.stopDeviceScan();
      try {
        cb.onStatus?.('Connecting…');
        // stop() can land while either await is pending, when `device` was not yet assigned and
        // so could not be cancelled there. Re-check after each one and cancel the link ourselves,
        // or a zombie connection is monitored and keeps streaming after logout / withdrawal.
        const connected = await scanned.connect();
        if (stopped) { connected.cancelConnection().catch(() => {}); return; }
        device = connected;
        await device.discoverAllServicesAndCharacteristics();
        if (stopped) { connected.cancelConnection().catch(() => {}); return; }
        cb.onStatus?.('Streaming live heart rate');
        const linkedAt = Date.now(); // P-03's warm-up counts from here; a relink starts it again

        device.monitorCharacteristicForService(
          HR_SERVICE_UUID,
          HR_MEASUREMENT_UUID,
          async (err, characteristic) => {
            if (stopped) return;
            if (err) { cb.onError?.(err); searchAgain(allowed); return; }
            if (!characteristic?.value) return;

            const hr = parseHeartRateMeasurement(base64ToBytes(characteristic.value));
            if (hr == null) return;
            cb.onHr?.(hr);

            const now = Date.now();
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
        cb.onError?.(e as Error);
        searchAgain(allowed);
      }
    });
  };

  (o.associated ?? defaultAssociated)()
    .then((addresses) => {
      if (stopped) return;
      const allowed = new Set(addresses.map((a) => a.toUpperCase()));
      if (allowed.size === 0) { cb.onStatus?.('no_strap'); return; }
      begin(allowed);
    })
    .catch((e) => { if (!stopped) cb.onError?.(e as Error); });

  return { stop };
}
