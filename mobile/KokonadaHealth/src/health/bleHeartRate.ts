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

export interface LiveHrCallbacks {
  onHr?: (hr: number) => void;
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

/**
 * Stream heart rate in real time from the first device advertising the standard BLE
 * Heart Rate Service (0x180D) — e.g. a Garmin watch with "Broadcast Heart Rate"
 * enabled. Every reading reaches the phone (onHr); item 124: it is pushed to /watch/hr
 * only while the sender allows, and then gated (delta + liveness). Returns a
 * controller whose stop() tears the whole thing down.
 *
 * Native (react-native-ble-plx); the parsing/gating it relies on is the pure logic in
 * hrMeasurement.ts, which is unit-tested independently.
 */
export function startBleHeartRate(sender: LiveHrSender, cb: LiveHrCallbacks = {}): BleController {
  const manager = new BleManager();
  const gate = newGateState();
  let device: Device | null = null;
  let stopped = false;

  const stop = () => {
    stopped = true;
    try { manager.stopDeviceScan(); } catch { /* already stopped */ }
    if (device) device.cancelConnection().catch(() => {});
    try { manager.destroy(); } catch { /* already destroyed */ }
  };

  cb.onStatus?.('Scanning for a heart-rate broadcast…');
  manager.startDeviceScan([HR_SERVICE_UUID], null, async (error, scanned) => {
    if (stopped) return;
    if (error) { cb.onError?.(error); return; }
    if (!scanned) return;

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

      device.monitorCharacteristicForService(
        HR_SERVICE_UUID,
        HR_MEASUREMENT_UUID,
        async (err, characteristic) => {
          if (stopped) return;
          if (err) { cb.onError?.(err); return; }
          if (!characteristic?.value) return;

          const hr = parseHeartRateMeasurement(base64ToBytes(characteristic.value));
          if (hr == null) return;
          cb.onHr?.(hr);

          const now = Date.now();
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
    }
  });

  return { stop };
}
