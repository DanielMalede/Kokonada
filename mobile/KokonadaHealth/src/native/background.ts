// N-01 Background — the set's foreground service and ongoing notification (docs/contracts/native.md N-01).
// Seam SM-6: the JS fallback. isSupported() is false; nothing starts, nothing is posted, nothing throws. Track 5
// wires the Kotlin BackgroundModule (Android package `background`) behind these signatures.

import type { AppliesFrom, OfferDir } from '../net/wire';
import { inertSubscription, type Subscription } from './subscription';

/** Every visible string comes from the JS catalog: one key per offer, the card and the notification alike. */
export type NotifTexts = {
  idle: string;
  locked: string;
  stop: string;
  accept: string;
  keep: string;
  offer: Record<OfferDir, string>;
  lastOffer: string;
  afterAccept: Record<AppliesFrom, string>;
  expired: string;
};

export type SetServiceConfig = { setId: string; offerToken: string | null; apiBase: string; texts: NotifTexts; appLockOn: boolean };
export type SetServiceUpdate = { playing?: boolean; appLockOn?: boolean; texts?: NotifTexts; offerToken?: string };
export type StartResult = 'started' | 'not_allowed' | 'no_strap';
export type NativeSurface = 'notif' | 'lock';

/** Events on NativeEventEmitter('KokonadaBackground'). */
export type BackgroundEvents = {
  offerShown: { offerId: string; surface: NativeSurface };
  offerAnswered: { offerId: string; accept: boolean; surface: NativeSurface; result: 'ok' | 'expired' | 'consent' | 'error' };
  offersStopped: { setId: string };
  serviceStopped: { reason: 'user' | 'system' | 'not_allowed' };
};

export function isSupported(): boolean {
  return false;
}

export async function startSetService(_cfg: SetServiceConfig): Promise<StartResult> {
  return 'not_allowed';
}

export async function updateSetService(_p: SetServiceUpdate): Promise<void> {}

export async function postOffer(_o: { offerId: string; dir: OfferDir; isLast: boolean }): Promise<{ posted: boolean }> {
  return { posted: false };
}

export async function clearOffer(_offerId: string): Promise<void> {}

export async function stopSetService(): Promise<void> {}

export async function notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean }> {
  return { enabled: false, channelBlocked: false };
}

export function addListener<E extends keyof BackgroundEvents>(
  _event: E,
  _listener: (payload: BackgroundEvents[E]) => void,
): Subscription {
  return inertSubscription();
}
