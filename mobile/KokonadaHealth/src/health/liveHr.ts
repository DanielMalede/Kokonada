import { checkBlePermissions } from './blePermissions';
import { startBleHeartRate, type LiveHrCallbacks, type LiveHrSender } from './bleHeartRate';
import { startRestFallback, readLatestHealthConnectSample } from './restFallback';
import { getWatchToken, clearWatchToken, pushLiveHr, type PushResult } from './liveHrClient';
import { healthReadAllowed, type HealthReadKind } from './healthReadGate';
import { LIVE_HR_MAX_AGE_MS } from './liveHrLimits';
import { getCurrentUserId } from '../auth/currentUser';

// C-P2-4 (item 124; DEC-201, DEC-203 AG4-B3-11 A): reading is split from sending.
//   • While the lane is armed the feed READS: the strap's readings reach the phone (Body's number,
//     a heart press). Nothing leaves the phone for that.
//   • It SENDS to /watch/hr only while the push demand is true. The demand is the lane's, set by the
//     composition root (lane.setPushDemand). After it turns false no push starts; one already in
//     flight may finish.
//   • The whr_ mint is lazy and single-flight: at the first push the gate allows, never at boot or
//     at the feed's start. A 401 forgets the token and re-mints once at the next allowed push; a
//     second 401 in a row shows refused. A 403 (the route's only 403 is consent_*) closes the lane.
//   • A heart press reads once (oneShot) and sends nothing here: its value goes back to the caller,
//     which puts it only in the request_heart_playlist payload (C-P2-3).
// Every start passes the health-read gate (C-P5-7): the feed start, the mint, each push start and the
// one-shot; the Health Connect paths (the fallback, the one-shot's Health Connect read) also pass its
// read switch (C-P6-4).

export type LiveHrMode = 'ble' | 'rest-fallback';

export interface LiveHrSession {
  mode: LiveHrMode;
  stop: () => void;
  /** The push demand may have changed: the sender clears refused on off, the fallback ticks on on. */
  demandChanged: () => void;
  /** A second 401 in a row: pushes stopped until the demand turns off. */
  pushRefused: () => boolean;
}

type Allowed = (kind: HealthReadKind) => boolean;
const defaultAllowed: Allowed = (kind) => healthReadAllowed(getCurrentUserId(), kind);

export class HealthReadNotAllowedError extends Error {
  constructor() {
    super('health read not allowed');
    this.name = 'HealthReadNotAllowedError';
  }
}

export interface WatchSenderDeps {
  pushDemand: () => boolean;
  /** The health-read gate, `other` kind (the mint and the push start). */
  allowed: () => boolean;
  mint: () => Promise<string>;
  forget: () => Promise<void>;
  push: (hr: number, token: string) => Promise<PushResult>;
  onPushRefused?: () => void;
  onConsentClosed?: () => void;
}

export interface WatchSender extends LiveHrSender {
  demandChanged(): void;
  refused(): boolean;
}

export function createWatchSender(d: WatchSenderDeps): WatchSender {
  let token: string | null = null;
  let minting: Promise<string | null> | null = null;
  let unauthorized = 0; // 401s in a row since the last accepted push
  let refused = false;
  let closed = false;

  const canSend = (): boolean => {
    if (closed || refused) return false;
    try { return d.pushDemand() === true && d.allowed() === true; } catch { return false; }
  };

  // Single-flight: concurrent pushes share one mint.
  const ensureToken = (): Promise<string | null> => {
    if (token) return Promise.resolve(token);
    if (!minting) {
      minting = d.mint()
        .then((t) => { token = t; return t; })
        .catch(() => null)
        .finally(() => { minting = null; });
    }
    return minting;
  };

  async function push(hr: number): Promise<PushResult | null> {
    if (!canSend()) return null;
    const t = await ensureToken();
    // The demand, the gate or the lane may have changed during the mint: no push starts after that.
    if (!t || !canSend()) return null;
    const res = await d.push(hr, t);
    if (res.status === 401) {
      token = null;
      try { await d.forget(); } catch { /* forgotten in memory anyway */ }
      unauthorized += 1;
      if (unauthorized >= 2 && !refused) {
        refused = true;
        d.onPushRefused?.();
      }
    } else if (res.status === 403) {
      if (!closed) {
        closed = true;
        d.onConsentClosed?.();
      }
    } else if (res.ok) {
      unauthorized = 0;
    }
    return res;
  }

  return {
    canSend,
    push,
    refused: () => refused,
    demandChanged: () => {
      let on = false;
      try { on = d.pushDemand() === true; } catch { on = false; }
      if (!on) { refused = false; unauthorized = 0; } // RA-166: refused clears when the demand turns off
    },
  };
}

export interface StartLiveHrOptions {
  pushDemand: () => boolean;
  /** The health-read gate (default: the signed-in account's). */
  allowed?: Allowed;
  onPushRefused?: () => void;
  onConsentClosed?: () => void;
}

/**
 * Start live heart-rate streaming with a STRICT two-tier strategy:
 *   1. Prefer BLE — real-time readings from a Garmin "Broadcast Heart Rate" stream — but ONLY
 *      when the BLE permission is ALREADY granted. This never shows the OS "Nearby devices"
 *      prompt (H2): that prompt needs a disclosure immediately before it, owned by P6.
 *   2. Otherwise fall back to a fixed 3-minute REST push sourced from Health Connect, which
 *      ticks only while the push demand is on.
 * Both tiers send through the same lazy watch sender to /watch/hr. Throws (no start at all) when the
 * health-read gate is closed.
 */
export async function startLiveHr(
  cb: LiveHrCallbacks = {},
  o: StartLiveHrOptions = { pushDemand: () => false },
): Promise<LiveHrSession> {
  const allowed = o.allowed ?? defaultAllowed;
  if (!allowed('other')) throw new HealthReadNotAllowedError();

  const sender = createWatchSender({
    pushDemand: o.pushDemand,
    allowed: () => allowed('other'),
    mint: getWatchToken,
    forget: clearWatchToken,
    push: (hr, t) => pushLiveHr(hr, t),
    onPushRefused: o.onPushRefused,
    onConsentClosed: o.onConsentClosed,
  });

  const bleGranted = await checkBlePermissions();
  if (bleGranted) {
    const ctrl = startBleHeartRate(sender, cb);
    return { mode: 'ble', stop: ctrl.stop, demandChanged: sender.demandChanged, pushRefused: sender.refused };
  }

  // The lane start on the fallback path is a Health Connect read start (C-P6-4).
  if (!allowed('healthConnect')) throw new HealthReadNotAllowedError();
  cb.onStatus?.('Bluetooth unavailable — using 3-minute Health Connect updates');
  const ctrl = startRestFallback(sender, cb, { allowed: () => allowed('healthConnect') });
  return {
    mode: 'rest-fallback',
    stop: ctrl.stop,
    demandChanged: () => {
      sender.demandChanged();
      if (sender.canSend()) ctrl.kick();
    },
    pushRefused: sender.refused,
  };
}

export interface LiveHrLaneDeps {
  /** The wall clock Health Connect stamps its samples with (default Date.now). */
  now?: () => number;
  allowed?: Allowed;
  /** The strap's on-phone reading when it is fresh (within the limit), else null. */
  strap?: { fresh(): number | null } | null;
  hc?: { latestHeartRate(): Promise<{ bpm: number; at: number } | null> };
}

/**
 * The heart press (C-P2-4, item 124; RA-156): one reading, taken on the phone and handed back to the
 * caller; nothing is sent here. The strap's fresh reading first, else one Health Connect read whose
 * sample is kept only within LIVE_HR_MAX_AGE_MS (never older, never in the future). Null otherwise.
 */
export function createLiveHrLane(d: LiveHrLaneDeps = {}): { oneShot(): Promise<number | null> } {
  const now = d.now ?? Date.now;
  const allowed = d.allowed ?? defaultAllowed;
  const hc = d.hc ?? { latestHeartRate: () => readLatestHealthConnectSample(new Date(now()), () => allowed('healthConnect')) };
  return {
    async oneShot() {
      try {
        if (!allowed('other')) return null;
        const strap = d.strap?.fresh() ?? null;
        if (strap != null) return strap;
        if (!allowed('healthConnect')) return null;
        const s = await hc.latestHeartRate();
        if (!s || !Number.isFinite(s.at)) return null;
        const age = now() - s.at;
        return age >= 0 && age <= LIVE_HR_MAX_AGE_MS ? s.bpm : null;
      } catch {
        return null;
      }
    },
  };
}
