// N-01 Background — the set's foreground service and ongoing notification (docs/contracts/native.md N-01).
// Android: the Kotlin BackgroundModule (Android package `background`) ("KokonadaBackground"). Without it (iOS, jest, a
// build without the module) isSupported() is false; nothing starts, nothing is posted, nothing throws, and a
// module that rejects falls back to the same "not available" answers.
//
// Every visible string comes from the JS catalog through `texts`; the native side adds none (strings.xml is
// J18). Under Kokonada lock the module shows only `texts.locked` with the stop action and posts no offer.

import { AppRegistry } from 'react-native';
import type { AppliesFrom, OfferDir } from '../net/wire';
import { call, listen, nativeModule } from './nativeModule';
import type { Subscription } from './subscription';

/** Every visible string comes from the JS catalog: one key per offer, the card and the notification alike. */
export type NotifTexts = {
  /** The notification's title (prototype :1035). */
  title: string;
  idle: string;
  locked: string;
  stop: string;
  accept: string;
  keep: string;
  offer: Record<OfferDir, string>;
  lastOffer: string;
  afterAccept: Record<AppliesFrom, string>;
  expired: string;
  /** The line while the strap's link is down inside its grace: the set goes on as it was built (:1020). */
  continues: string;
  /** "לפתוח": the button that opens the app on the set. */
  open: string;
  /** The start offer's own button words ("לאט יותר" / "כמו שבחרתי", :1258); the plain ones when left out. */
  acceptStart?: string;
  keepStart?: string;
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
/** The channels' short keys: `kokonada.<key>` natively. */
export type ChannelKey = 'bg_tuning' | 'reminder' | 'set_ready' | 'request_done';
/** The reminder's configuration (native WorkManager job; docs/contracts/native.md N-01). */
export type ReminderSlot = 'morning' | 'midday' | 'evening';
export type ReminderConfig = {
  enabled: boolean;
  slot: ReminderSlot;
  appLockOn: boolean;
  texts: { title: string; body: string; off: string };
};
/**
 * Off. `forget: true` is a sign-out, a deletion or another phone (SP-7): native also forgets the last set's day, the
 * last day it posted and a pending turn-off, which belong to one account and must not shift the next one's reminder.
 * A plain switch-off or a withdrawn grant keeps them (the same account's day).
 */
export type ReminderOff = { enabled: false; forget?: true };
/** "A request that waited for a connection is complete" (the outbox worker posts it after the server confirmed). */
export type RequestDoneConfig = { enabled: boolean; appLockOn: boolean; texts: { title: string; body: string } };
/** "הסט מוכן": the catalog's two lines; the name alone shows under the Kokonada lock (native decides, as for the others). */
export type SetReadyConfig = { appLockOn: boolean; texts: { title: string; body: string } };
/** Where a notification tap wanted to land: the board, the set that is playing, or genesis (where a ready set waits for its press). */
export type LaunchTarget = 'session' | 'playing' | 'genesis';
export type NotificationsState = { enabled: boolean; channelBlocked: boolean; channels: Record<ChannelKey, boolean> };

/** Events on NativeEventEmitter('KokonadaBackground'). */
export type BackgroundEvents = {
  offerShown: { offerId: string; surface: NativeSurface };
  /** `applied: false` only when the set did not take the accepted change (H-21); absent otherwise. */
  offerAnswered: { offerId: string; accept: boolean; surface: NativeSurface; result: 'ok' | 'expired' | 'consent' | 'error'; applied?: false; /** BE-869: whether the songs that follow are other songs; absent when the server did not say. */ changed?: boolean };
  offersStopped: { setId: string };
  /**
   * 'user': a pause or stop; 'system': the strap's link stayed down past the grace; 'not_allowed': refused or too late;
   * 'strap_never_connected': the service started and the strap did not connect within the start window (RA-18; not in
   * contract N-01 yet, a TASKS row amends it).
   */
  serviceStopped: { reason: 'user' | 'system' | 'not_allowed' | 'strap_never_connected' };
  /** BE-414: the user tapped "match my body now" on the notification (never fired under Kokonada lock). */
  matchBodyRequested: { setId: string };
  /** A notification tap reached the running app (a cold start is read with takeLaunchTarget). */
  launchTarget: { target: LaunchTarget };
  /** "לכבות את התזכורת" was pressed on the reminder's own notification: the setting is off natively already. */
  reminderOff: Record<string, never>;
};

type Native = {
  startSetService(cfg: SetServiceConfig): Promise<StartResult>;
  updateSetService(p: SetServiceUpdate): Promise<void>;
  postOffer(o: { offerId: string; dir: OfferDir; isLast: boolean }): Promise<{ posted: boolean }>;
  clearOffer(offerId: string): Promise<void>;
  stopSetService(): Promise<void>;
  notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean; channels?: Partial<Record<ChannelKey, boolean>> }>;
  ensureChannels(names: Partial<Record<ChannelKey, string>>): Promise<void>;
  takeLaunchTarget(): Promise<string | null>;
  configureReminder(cfg: ReminderConfig | ReminderOff): Promise<void>;
  noteSet(active: boolean): Promise<void>;
  configureRequestDone(cfg: RequestDoneConfig): Promise<void>;
  takeReminderOff(): Promise<boolean>;
  postSetReady(cfg: SetReadyConfig): Promise<{ posted: boolean }>;
  clearSetReady(): Promise<void>;
};

const NAME = 'KokonadaBackground';
const mod = () => nativeModule<Native>(NAME);
const START_RESULTS: readonly StartResult[] = ['started', 'not_allowed', 'no_strap'];

export function isSupported(): boolean {
  return mod() !== null;
}

/**
 * MB-720: the set's headless task (SetJsTask.kt starts and ends it). React Native stops JS timers once the screen is
 * off unless such a task is active. It does nothing here: it stays open until the native service ends it.
 */
const SET_TASK = 'KokonadaSet';
let taskKnown = false;
function registerSetTask(): void {
  if (taskKnown) return;
  taskKnown = true;
  AppRegistry.registerHeadlessTask(SET_TASK, () => () => new Promise<void>(() => undefined));
}

export async function startSetService(cfg: SetServiceConfig): Promise<StartResult> {
  const m = mod();
  if (!m) return 'not_allowed';
  registerSetTask(); // before the service comes up: a key nobody registered ends the task at once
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

const CHANNELS: readonly ChannelKey[] = ['bg_tuning', 'reminder', 'set_ready', 'request_done'];
const noneBlocked = (): Record<ChannelKey, boolean> => ({ bg_tuning: false, reminder: false, set_ready: false, request_done: false });

/** Whether notifications are on at all, and, per channel, whether the person turned that channel off in the phone's settings. */
export async function notificationsState(): Promise<NotificationsState> {
  const off: NotificationsState = { enabled: false, channelBlocked: false, channels: noneBlocked() };
  const m = mod();
  if (!m) return off;
  const r = await call(() => m.notificationsState(), null);
  if (!r) return off;
  const channels = noneBlocked();
  for (const k of CHANNELS) channels[k] = r.channels?.[k] === true;
  return { enabled: r.enabled === true, channelBlocked: r.channelBlocked === true, channels };
}

/** Names the four channels in the phone's settings with the catalog's words (prototype :1040). */
export async function ensureChannels(names: Partial<Record<ChannelKey, string>>): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.ensureChannels(names); }, undefined);
}

/** Where the last notification tap wanted to land; handed over once. */
export async function takeLaunchTarget(): Promise<LaunchTarget | null> {
  const m = mod();
  if (!m) return null;
  const r = await call(() => m.takeLaunchTarget(), null);
  return r === 'session' || r === 'playing' || r === 'genesis' ? r : null;
}

/**
 * The reminder "רגע לעצור?": one inexact WorkManager job (no exact alarm, no new permission), re-planned from the
 * phone's current time zone at every call. Disabled, it cancels the job and forgets the words (and, with `forget`, the day facts).
 */
export async function configureReminder(cfg: ReminderConfig | ReminderOff): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.configureReminder(cfg); }, undefined);
}

/** The finished-request notification: on or off, with the catalog's words; native keeps it past a sign-out. */
export async function configureRequestDone(cfg: RequestDoneConfig): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.configureRequestDone(cfg); }, undefined);
}

/**
 * "הסט מוכן": posts the quiet notification of a set that is built while the app is away. Best effort, from the live
 * process only (no foreground service, no wake lock, no new permission): native posts only while the app is not on
 * screen, with notifications allowed and the channel on; `posted` says whether it did. A tap opens genesis.
 */
export async function postSetReady(cfg: SetReadyConfig): Promise<{ posted: boolean }> {
  const m = mod();
  if (!m) return { posted: false };
  const r = await call(() => m.postSetReady(cfg), { posted: false });
  return { posted: r?.posted === true };
}

/** Takes "הסט מוכן" down: the app came forward, the set plays or is gone, or the switch went off. */
export async function clearSetReady(): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.clearSetReady(); }, undefined);
}

/** A set started (true) or ended (false) on this phone: the reminder skips a set in progress and the day that had one. */
export async function noteSet(active: boolean): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.noteSet(active); }, undefined);
}

/** True once, after the notification's own button turned the reminder off while the app was not listening. */
export async function takeReminderOff(): Promise<boolean> {
  const m = mod();
  if (!m) return false;
  return (await call(() => m.takeReminderOff(), false)) === true;
}

export function addListener<E extends keyof BackgroundEvents>(
  event: E,
  listener: (payload: BackgroundEvents[E]) => void,
): Subscription {
  return listen(NAME, event, listener);
}
