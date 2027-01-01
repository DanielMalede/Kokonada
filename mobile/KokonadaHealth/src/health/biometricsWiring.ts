import { startLiveHr, createLiveHrLane, type LiveHrSession, type StartLiveHrOptions, type LiveHrLaneDeps } from './liveHr';
import type { LiveHrCallbacks } from './bleHeartRate';
import { monotonicNow, type WarmStore } from '../state/warm/warmStore';
import { freshLiveHr } from './liveHrLimits';
import { publishStrapSample } from './hrSampleTap';

// Missing feeder for the warm lane. startLiveHr streams HR to the backend but never
// touched warmStore, so PulseScreen showed a value nothing set (QA4 Suspect #3). This
// bridges the stream → warm store. `start` is injected for tests; prod uses the real
// two-tier startLiveHr. Fail-soft: a stream that can't start degrades to null and
// leaves the biometric source at its resting default — never throws into bootstrap.
//
// C-P2-4 (item 124): the feed reads while the lane is armed and sends only while the lane's push
// demand is on; this wiring hands that demand, and the feed's two outcomes (a second 401, a 403
// consent_*), between the lane and the feed.

export interface BiometricsWiringDeps {
  warm: WarmStore;
  start?: (cb: LiveHrCallbacks, o: StartLiveHrOptions) => Promise<LiveHrSession>;
  // H2: the health lane's liveness check. Once it reads false (withdrawal, Disconnect, logout)
  // a late reading is dropped, and a start that only resolves afterwards is stopped at once.
  isActive?: () => boolean;
  /** The lane's push demand (default: off — nothing is sent). */
  pushDemand?: () => boolean;
  onPushRefused?: () => void;
  onConsentClosed?: () => void;
}

export async function startBiometrics(deps: BiometricsWiringDeps): Promise<LiveHrSession | null> {
  const start = deps.start ?? startLiveHr;
  const active = () => deps.isActive?.() ?? true;
  try {
    const session = await start(
      {
        onHr: (hr) => { if (active()) deps.warm.getState().setLiveHr(hr); }, // plausibility-gated in the store
        // MB-625: each strap reading as measured, for the v3 sender, only while the lane keeps this feed.
        onSample: (s) => { if (active()) publishStrapSample(s); },
        // RA-62: a feed error leaves no reading behind that could pass for a live one.
        onError: () => { if (active()) deps.warm.getState().clearLiveHr(); },
      },
      {
        pushDemand: deps.pushDemand ?? (() => false),
        onPushRefused: deps.onPushRefused,
        onConsentClosed: deps.onConsentClosed,
      },
    );
    if (!active()) {
      session.stop();
      return null;
    }
    deps.warm.getState().setBiometricSource(session.mode === 'ble' ? 'ble' : 'health-connect');
    return session;
  } catch {
    return null;
  }
}

// H2 teardown wipe: drop the live reading and its source. Deliberately NOT a warmStore action
// (the warm store's surface is S12-1 sacred) and deliberately blind to `connection` (the server
// socket) and `permissions` (the OS grants) — stopping the feed must not fake either.
export function clearBiometricFeed(warm: WarmStore): void {
  warm.setState({ liveHr: null, liveHrAt: null, biometricSource: 'none' });
}

/**
 * The heart press's one reading (C-P2-4, RA-62, RA-156): the warm lane's strap reading when it is
 * fresh, else one Health Connect read within the limit. Sends nothing.
 */
export function heartOneShot(
  warm: WarmStore,
  o: Omit<LiveHrLaneDeps, 'strap'> & { monotonic?: () => number } = {},
): Promise<number | null> {
  const monotonic = o.monotonic ?? monotonicNow;
  return createLiveHrLane({
    now: o.now,
    allowed: o.allowed,
    hc: o.hc,
    strap: { fresh: () => freshLiveHr(warm.getState(), monotonic()) },
  }).oneShot();
}
