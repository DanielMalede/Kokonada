// MB-625: the heart-rate sender (hrSend.ts) bound to this phone: the one health lane, the strap tap its feed fills,
// the health-read gate of the account GET /me named, and the Health Connect reader that drops Garmin Connect's
// records (R-09). The v3 services (productionServices.ts) start it with their own socket, their player port and their
// own "this session is still mine" check, and stop it when they close. MB-629: `bodyScreen` is told when the Body
// screen opens and closes; with the app in the foreground and no set, Health Connect's sending runs for it.
import { createHrSend, playingFrom, type HrSend } from './hrSend';
import type { PlayerPort } from './ports/player';
import type { BiometricPushPayload } from '../net/wire';
import { healthLane } from '../health/healthLaneServices';
import { subscribeStrapSamples } from '../health/hrSampleTap';
import { healthReadAllowed } from '../health/healthReadGate';
import { readLatestHealthConnectSample } from '../health/restFallback';
import { getCurrentUserId } from '../auth/currentUser';

export type HrSendSocket = { emit(event: 'biometric_push', payload: BiometricPushPayload): void; connected(): boolean };

export type ProductionHrSend = HrSend & { bodyScreen(open: boolean): void };

export function startProductionHrSend(o: {
  socket: HrSendSocket; player: Pick<PlayerPort, 'subscribe'>; mine(): boolean;
  /** The app in front (true) or away (false); the screen opens in front, so it starts in front. */
  foreground?: (cb: (inFront: boolean) => void) => () => void;
}): ProductionHrSend {
  const playing = playingFrom(o.player);
  let screen = false;
  let front = true;
  const bodySubs = new Set<() => void>();
  const changed = () => { [...bodySubs].forEach((cb) => { try { cb(); } catch { /* one listener never stops the rest */ } }); };
  const unFront = o.foreground?.((inFront) => { if (front !== inFront) { front = inFront; changed(); } }) ?? (() => undefined);
  const allowed = (kind: 'other' | 'healthConnect') => healthReadAllowed(getCurrentUserId(), kind);
  const sender = createHrSend({
    socket: o.socket,
    armed: () => healthLane.verdict().state === 'open',
    subscribeArmed: (cb) => healthLane.subscribe(() => cb()),
    account: o.mine,
    readAllowed: allowed,
    playing,
    strap: { subscribe: subscribeStrapSamples },
    latestHc: () => readLatestHealthConnectSample(new Date(), () => allowed('healthConnect')),
    bodyOpen: { current: () => screen && front, subscribe: (cb) => { bodySubs.add(cb); return () => { bodySubs.delete(cb); }; } },
  });
  return {
    stop: () => { sender.stop(); playing.dispose(); unFront(); bodySubs.clear(); },
    bodyScreen: (open) => { if (screen !== open) { screen = open; changed(); } },
  };
}
