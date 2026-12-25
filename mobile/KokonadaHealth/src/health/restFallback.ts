import { AppState } from 'react-native';
import { initialize, readRecords } from 'react-native-health-connect';
import { isPlausibleHr } from './hrMeasurement';
import { isGarminOrigin } from './mapToBackend';
import type { LiveHrCallbacks, LiveHrSender } from './bleHeartRate';
import { healthReadAllowed, subscribeHealthReadGate } from './healthReadGate';
import { getCurrentUserId } from '../auth/currentUser';

// STRICT fallback cadence when BLE is unavailable/denied: push exactly every 3 minutes.
export const FALLBACK_INTERVAL_MS = 3 * 60 * 1000;
const LONG_WINDOW_PAGE = 50;

// C-P6-4, C-P5-7: a Health Connect read start. The default gate is the signed-in account's.
const hcAllowed = (): boolean => healthReadAllowed(getCurrentUserId(), 'healthConnect');

export interface FallbackController {
  stop: () => void;
  /** The push demand turned on: tick now rather than at the next interval. */
  kick: () => void;
  stopped: () => boolean;
}

export interface FallbackOptions {
  /** The health-read gate, Health Connect kind (default: the signed-in account's). */
  allowed?: () => boolean;
  /** Told when the gate may have changed (default: the gate's own subscription). */
  subscribe?: (listener: () => void) => () => void;
}

/**
 * Read the single most-recent HeartRate sample Health Connect holds within the last couple of fallback
 * windows, of any origin but Garmin Connect (DEC-211, R-09): its BPM and its time (epoch ms, Health Connect's wall clock), or null if none. With the gate
 * closed it reads nothing and returns null. MB-724: nor does it with the app in the background. The app asks for no
 * background read, and a set's timers now run with the screen off (SetJsTask.kt), so the wait is explicit here.
 */
export async function readLatestHealthConnectSample(
  now: Date = new Date(),
  allowed: () => boolean = hcAllowed,
  windowMs: number = FALLBACK_INTERVAL_MS * 2,
): Promise<{ bpm: number; at: number } | null> {
  if (!allowed() || AppState?.currentState === 'background') return null;
  await initialize();
  const { records } = await readRecords('HeartRate', {
    timeRangeFilter: {
      operator: 'between',
      startTime: new Date(now.getTime() - windowMs).toISOString(),
      endTime: now.toISOString(),
    },
    // A long window is read from its newest end, one page: the latest sample is all that is wanted.
    ...(windowMs > FALLBACK_INTERVAL_MS * 2 ? { ascendingOrder: false, pageSize: LONG_WINDOW_PAGE } : {}),
  });

  let latest: { at: number; bpm: number } | null = null;
  for (const rec of (records as any[]) ?? []) {
    if (isGarminOrigin(rec)) continue; // R-09: Garmin Connect is display-only, never pushed live
    for (const s of rec.samples ?? []) {
      const at = new Date(s.time).getTime();
      const bpm = s.beatsPerMinute;
      if (isPlausibleHr(bpm) && Number.isFinite(at) && (!latest || at > latest.at)) latest = { at, bpm };
    }
  }
  return latest ? { bpm: latest.bpm, at: latest.at } : null;
}

/**
 * The strict fallback used when the user denies BLE permission or BLE is unavailable: every 3 minutes,
 * read the latest Health Connect HR and push it to /watch/hr. Item 124 (C-P2-4): it never ticks while the
 * push demand is false — no readRecords and no push. C-P6-4: once the Health Connect gate is found closed
 * (the read switch off, or an owed withdrawal) it stops for good; the lane starts a new one if it reopens.
 */
export function startRestFallback(
  sender: LiveHrSender,
  cb: LiveHrCallbacks = {},
  o: FallbackOptions = {},
): FallbackController {
  const allowed = o.allowed ?? hcAllowed;
  let stopped = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let unsubscribe: () => void = () => {};

  const stop = () => {
    stopped = true;
    if (timer) clearInterval(timer);
    timer = null;
    unsubscribe();
  };

  const tick = async () => {
    if (stopped) return;
    if (!allowed()) { stop(); return; }
    if (!sender.canSend()) return; // item 124: no demand, no read
    try {
      const s = await readLatestHealthConnectSample(new Date(), allowed);
      // stop() (logout / withdrawal), the switch or the demand may have changed while the read was in
      // flight: drop the reading.
      if (stopped || !sender.canSend()) return;
      if (s != null) {
        cb.onHr?.(s.bpm);
        await sender.push(s.bpm);
      }
    } catch (e) {
      cb.onError?.(e as Error);
    }
  };

  unsubscribe = (o.subscribe ?? subscribeHealthReadGate)(() => { if (!allowed()) stop(); });
  void tick();
  if (!stopped) timer = setInterval(() => { void tick(); }, FALLBACK_INTERVAL_MS);
  return { stop, kick: () => { void tick(); }, stopped: () => stopped };
}
