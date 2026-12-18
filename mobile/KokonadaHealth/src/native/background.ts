// N-01 Background — the set's foreground service and ongoing notification (docs/contracts/native.md N-01).
// Android: the Kotlin BackgroundModule (Android package `background`) ("KokonadaBackground"). Without it (iOS, jest, a
// build without the module) isSupported() is false; nothing starts, nothing is posted, nothing throws, and a
// module that rejects falls back to the same "not available" answers.
//
// Every visible string comes from the JS catalog through `texts`; the native side adds none (strings.xml is
// J18). Under Kokonada lock the module shows only `texts.locked` with the stop action and posts no offer.

import type { AppliesFrom, OfferDir } from '../net/wire';
import { call, listen, nativeModule } from './nativeModule';
import type { Subscription } from './subscription';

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
  /**
   * BE-414 "match my body now": the label of the notification's user-tapped action. Send it only while the
   * feature is on (behind HR_OFFERS_ENABLED, H-22); without it the action is never shown. Pending its contract
   * item (OPS-712); never shown under Kokonada lock or beside an offer.
   */
  matchBody?: string;
};

export type SetServiceConfig = { setId: string; offerToken: string | null; apiBase: string; texts: NotifTexts; appLockOn: boolean };
/**
 * `playing: false` stops the service (Play: a foreground service runs only while needed; compliance review of
 * #381, C2) and fires `serviceStopped` with reason 'user'; on resume, call startSetService again from the visible app.
 */
export type SetServiceUpdate = { playing?: boolean; appLockOn?: boolean; texts?: NotifTexts; offerToken?: string };
/**
 * 'started' only once the service is really in the foreground. 'not_allowed': the app is not visible, Bluetooth
 * (BLUETOOTH_CONNECT, API 31+) is not granted, or Android refused the start. 'no_strap': no associated strap (N-05).
 */
export type StartResult = 'started' | 'not_allowed' | 'no_strap';
export type NativeSurface = 'notif' | 'lock';

/** Events on NativeEventEmitter('KokonadaBackground'). */
export type BackgroundEvents = {
  offerShown: { offerId: string; surface: NativeSurface };
  offerAnswered: { offerId: string; accept: boolean; surface: NativeSurface; result: 'ok' | 'expired' | 'consent' | 'error' };
  offersStopped: { setId: string };
  /**
   * 'user': a pause or stop; 'system': the strap's link stayed down past the grace; 'not_allowed': refused or too late;
   * 'strap_never_connected': the service started and the strap did not connect within the start window (RA-18; not in
   * contract N-01 yet, a TASKS row amends it).
   */
  serviceStopped: { reason: 'user' | 'system' | 'not_allowed' | 'strap_never_connected' };
  /** BE-414: the user tapped "match my body now" on the notification (never fired under Kokonada lock). */
  matchBodyRequested: { setId: string };
};

type Native = {
  startSetService(cfg: SetServiceConfig): Promise<StartResult>;
  updateSetService(p: SetServiceUpdate): Promise<void>;
  postOffer(o: { offerId: string; dir: OfferDir; isLast: boolean }): Promise<{ posted: boolean }>;
  clearOffer(offerId: string): Promise<void>;
  stopSetService(): Promise<void>;
  notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean }>;
};

const NAME = 'KokonadaBackground';
const mod = () => nativeModule<Native>(NAME);
const START_RESULTS: readonly StartResult[] = ['started', 'not_allowed', 'no_strap'];

export function isSupported(): boolean {
  return mod() !== null;
}

export async function startSetService(cfg: SetServiceConfig): Promise<StartResult> {
  const m = mod();
  if (!m) return 'not_allowed';
  const r = await call(() => m.startSetService(cfg), 'not_allowed' as StartResult);
  return START_RESULTS.includes(r) ? r : 'not_allowed';
}

export async function updateSetService(p: SetServiceUpdate): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.updateSetService(p); }, undefined);
}

export async function postOffer(o: { offerId: string; dir: OfferDir; isLast: boolean }): Promise<{ posted: boolean }> {
  const m = mod();
  if (!m) return { posted: false };
  const r = await call(() => m.postOffer(o), { posted: false });
  return { posted: r?.posted === true };
}

export async function clearOffer(offerId: string): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.clearOffer(offerId); }, undefined);
}

export async function stopSetService(): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.stopSetService(); }, undefined);
}

export async function notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean }> {
  const off = { enabled: false, channelBlocked: false };
  const m = mod();
  if (!m) return off;
  const r = await call(() => m.notificationsState(), off);
  return { enabled: r?.enabled === true, channelBlocked: r?.channelBlocked === true };
}

export function addListener<E extends keyof BackgroundEvents>(
  event: E,
  listener: (payload: BackgroundEvents[E]) => void,
): Subscription {
  return listen(NAME, event, listener);
}
