# Native bridge contract (track 5 → track 2)

**Status:** Proposed · 2026-12-17 · **ADR:** [0022](../adr/0022-android-background-runtime.md) · **Index:** [`README.md`](README.md)

What the Android layer (track 5) exposes to JavaScript (track 2), and the Android facts it guarantees. IDs are `N-nn`.
Track 5 owns `mobile/KokonadaHealth/android/**` (except the resources track 1 owns, README map) and the TypeScript
facades in `mobile/KokonadaHealth/src/native/` (new, seam SM-6). Track 2 imports only from `src/native/index.ts`.

Every facade has a JS fallback for tests and for a build without the module: `isSupported()` returns false and
every call resolves to a "not available" result, never throws. Jest mocks live beside each facade.

## N-01 · `Background` — the set's foreground service and ongoing notification · DEC-210, DEC-211

Kotlin: `com.kokonadahealth.background.SetService` (foreground service type `connectedDevice`) and
`BackgroundModule`. JS: `src/native/background.ts`.

```ts
type NotifTexts = {           // every visible string comes from the JS catalog (one key per offer, card = notification)
  idle: string;               // "סט פעיל · אפשר לעצור את ההצעות מכאן."
  locked: string;             // "סט פעיל."  (shown under Kokonada lock)
  stop: string;               // "לעצור את ההצעות"
  accept: string; keep: string;            // "לעבור" / "להשאיר כך"
  offer: { softer: string; livelier: string; slower_rise: string };
  lastOffer: string;          // "זו ההצעה האחרונה בסט הזה."
  afterAccept: { next: string; after_next: string };
  expired: string;            // the set continues as built
  title: string; continues: string; open: string;   // the notification's title, the line "the set continues", the open action
  acceptStart: string; keepStart: string;           // the two buttons of an offer
  matchBody?: string;         // the optional button that asks the app for the body line (never shown under Kokonada lock)
};
startSetService(cfg: { setId: string; offerToken: string | null; apiBase: string; texts: NotifTexts; appLockOn: boolean }): Promise<'started' | 'not_allowed' | 'no_strap'>;
updateSetService(p: { playing?: boolean; appLockOn?: boolean; texts?: NotifTexts; offerToken?: string }): Promise<void>;
postOffer(o: { offerId: string; dir: 'softer' | 'livelier' | 'slower_rise'; isLast: boolean }): Promise<{ posted: boolean }>;
clearOffer(offerId: string): Promise<void>;
stopSetService(): Promise<void>;
notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean; channels: Record<'bg_tuning' | 'reminder' | 'set_ready' | 'request_done', { present: boolean; blocked: boolean }> }>;
ensureChannels(names: { bg_tuning: string; reminder: string; set_ready: string; request_done: string }): Promise<void>;   // the four channels, named from the catalog; posts nothing
configureReminder(cfg: { enabled: boolean; forget?: boolean; slot?: 'morning' | 'midday' | 'evening'; appLockOn?: boolean;
                         texts?: { title: string; body: string; off: string } }): Promise<void>;
noteSet(active: boolean): Promise<void>;                 // a set started or ended: the reminder skips a set in progress and that whole day
configureRequestDone(cfg: { enabled: boolean; appLockOn?: boolean; texts?: { title: string; body: string } }): Promise<void>;
postSetReady(cfg: { texts: { title: string; body: string }; appLockOn: boolean }): Promise<{ posted: boolean }>;
clearSetReady(): Promise<void>;
takeReminderOff(): Promise<boolean>;                     // true once, after the notification's own "turn the reminder off" ran while the app was not listening
takeLaunchTarget(): Promise<'session' | 'playing' | 'genesis' | null>;   // which screen a notification tap asked for
// events on NativeEventEmitter('KokonadaBackground'):
//   offerShown { offerId, surface: 'notif' | 'lock' }            (after the native layer reported H-20)
//   offerAnswered { offerId, accept, surface, result: 'ok' | 'expired' | 'consent' | 'error', applied?: false, changed?: boolean }   (on 'ok', `accept` is the answer the server holds; `applied: false` only when the set did not take the change, S-11; `changed` (BE-869, MB-844) only when the server said whether the songs that follow are other songs, never with `applied: false`: the notification names a track, and the app draws a change, only on `true`)
//   offersStopped { setId }                                       (the "לעצור את ההצעות" button, or a swipe on Android 14+)
//   serviceStopped { reason: 'user' | 'system' | 'not_allowed' | 'strap_never_connected' }
//   matchBodyRequested { }                                        (the optional match-body button; never under Kokonada lock)
//   launchTarget { target }                                       (a notification tap while the app is running)
//   reminderOff { }                                               (the reminder's own "no more" action)
```

Where it is in the code (`android/app/src/main/java/com/kokonadahealth/background/`): the methods are
`BackgroundModule.kt` `startSetService` 53, `updateSetService` 87, `postOffer` 110, `clearOffer` 128,
`stopSetService` 139, `notificationsState` 148, `ensureChannels` 160, `configureReminder` 171, `noteSet` 192,
`configureRequestDone` 200, `postSetReady` 211, `clearSetReady` 220, `takeReminderOff` 227, `takeLaunchTarget` 231;
the events come from `SetService.kt` (`offerShown` 218; `serviceStopped` 133, 236, 258), `OfferActionReceiver.kt`
(`offersStopped` 25, `matchBodyRequested` 29, `reminderOff` 40, `offerAnswered` 62) and `BackgroundModule.kt:40`
(`launchTarget`). The action strings are in `OfferActions.kt` (`OFFER_ACCEPT`, `OFFER_KEEP`, `STOP_OFFERS`,
`MATCH_BODY`, `OPEN`, `REMINDER_OFF`).

Guarantees:
- **Start only while the app is visible** (set start, or connecting the strap from the app): Android 12+ forbids a
  background start. Requires `BLUETOOTH_CONNECT` granted at runtime (API 31+), the runtime prerequisite of type
  `connectedDevice` on Android 14, and a CompanionDeviceManager association (N-05) that binds the strap; the
  association grants no runtime permission and is not itself the prerequisite (compliance review of #381, C1).
- **Runs only while needed** (Play FGS policy): the service stops when the set pauses (`serviceStopped` reason
  `user`; JS starts it again on resume, from the visible app) or ends, and when the strap's link stays down for
  30 s after it drops (`StrapLink.GRACE_MS`, `StrapLink.kt:62`, reason `system`; a reconnect inside the grace keeps the set).
  After such a stop the phone starts the service again at the strap's first new reading, while the app is on screen (MB-729).
  A strap that never connects at all is given 60 s (`START_GRACE_MS`, `StrapLink.kt:65`) and then the service stops with
  reason `strap_never_connected`. The
  start answers only after `startForeground` really succeeded, or `not_allowed` within 5 s. `connectedDevice` is
  justified by the strap's heart-rate stream only, never by music control. The strap's link is heard through the two
  ACL broadcasts of `BluetoothDevice`, on a receiver registered `RECEIVER_EXPORTED`: the Bluetooth process is not the
  system uid, so an unexported receiver is refused them. Both actions are protected (only the system sends them), and
  the receiver drops any other action (MB-721).
- **JS timers run while the service runs** (MB-720): React Native fires `setTimeout` and `setInterval` only while the
  activity is resumed or a headless JS task is active. The service holds one task, `KokonadaSet` (`SetJsTask.kt`;
  registered by `src/native/background.ts` before every start), from the accepted start until it stops for any
  reason: a pause, the set's end, the strap lost, a teardown, or the JS instance going away (which also stops the
  service, `BackgroundModule.invalidate`). The task does no work, has no time limit of its own, takes no wake lock and
  is not a reason for the service: the strap's stream is. So the strap's relink, the socket's reconnect and the
  player's start check go on with the screen off. **With no service running, no JS timer runs with the screen off**: a
  paused set, a set with no strap, and a set whose strap was down past its grace. The task does not keep the CPU
  awake; while the phone is idle a timer can be late.
- **No Health Connect read in the background** (MB-724): with the app away, `readLatestHealthConnectSample` reads
  nothing, though the timers that call it now run.
- **Ongoing notification only with a strap** and while the set plays (spec r19). Channel `kokonada.bg_tuning`:
  `IMPORTANCE_DEFAULT`, `setSound(null)`, vibration off, `setOnlyAlertOnce(true)`, category `SERVICE`,
  visibility `PUBLIC` (OPEN-19); set in `SetService.kt:172-175`, notification id `0x5e7` (`SetService.kt:264`), service
  type `connectedDevice` at `SetService.kt:125`. Three more channels exist, all silent, and **all four are used in
  this build**: `kokonada.reminder` (the reminder, below), `kokonada.set_ready` (`postSetReady`: the set is ready; id
  `0x5ea`, only while the app's process is alive, no service, no wake lock, no permission) and `kokonada.request_done`
  (`configureRequestDone`: shown by `OutboxWorker` through `RequestDoneNotice.shouldPost` only once the server
  confirmed the request and the app is not visible; the setting is kept past a sign-out).
- **Quiet notices** (reminder, set ready, request done; `QuietNotice.kt`): visibility `PRIVATE`, with a public version
  that shows only the app's name; the notice's own words show only without Kokonada lock. No heart-rate value, track
  name or state word is in any notice. No sound, no vibration, no exact alarm.
- **The reminder** (`configureReminder`, `ReminderStore.kt`): an inexact WorkManager job at slot 09:00, 13:00 or 20:00
  local with a four-hour window. `{ enabled: false }` turns it off and removes its settings and words (`ReminderStore.disable`, `ReminderStore.kt:55`) but keeps the day facts (the last set's day, the last day it posted); **`{ enabled: false,
  forget: true }` also erases the day facts, so nothing of the account is left** (`ReminderStore.forgetAll`, over `ReminderKeys.ALL`).
  JS sends `forget: true` from the cleanup in `src/app/reminderSync.ts` (sign-out, account deletion, withdrawal; SP-7).
- **Actions:** `com.kokonadahealth.action.OFFER_ACCEPT`, `.OFFER_KEEP`, `.STOP_OFFERS` (and `.MATCH_BODY`, `.OPEN`,
  `.REMINDER_OFF`, see `OfferActions.kt`) → `OfferActionReceiver`
  (`exported="false"`), `PendingIntent.FLAG_IMMUTABLE`, extras `setId` and `offerId` only, **no
  `setAuthenticationRequired`** (owner ruling 17.12): answerable from the lock screen without unlocking.
- **Shown** (the native layer is the only reporter for `notif` and `lock`): the offer was posted on an enabled,
  unblocked channel while `PowerManager.isInteractive()`, with the service running, offers not stopped and
  Kokonada lock off. `surface = 'lock'` when the keyguard is locked, else `'notif'`. If the screen is off at post
  time, the offer is reported when the screen turns on while it is still posted. Reported over H-20 with the
  `offer` token; the answer goes over H-21 (the socket may be dead).
- **An answer that did not reach the server** (no network, a timeout, 408, 429 or 5xx) leaves the offer on the
  notification, so it can be tapped again; the same answer carries the same `Idempotency-Key` (MB-722). Any other
  refusal takes the offer down. Nothing is posted after the service stopped (MB-723).
- **Under Kokonada lock** the notification reads only `texts.locked`, with only the stop action; `postOffer`
  returns `{ posted: false }`, so the offer is never counted (security F1, ruling DEC-210).
- **Stop for this set** (`STOP_OFFERS`, or a swipe on Android 14+): `stopForeground(STOP_FOREGROUND_REMOVE)` +
  `stopSelf()`; screen-off offers stop for this set; in-app cards still work (developer F3).
- **Teardown:** consent withdrawn, sign-out, account deletion, another phone, a 401 or `set_ended` → the service
  stops and every Kokonada notification is cancelled (spec r10).

## N-02 · `Outbox` — queued withdrawal and deletions (WorkManager) · DEC-214

Kotlin: `com.kokonadahealth.outbox.OutboxWorker`, `OutboxStore`, `OutboxModule`. JS: `src/native/outbox.ts`.

```ts
type OutboxItem =
  | { kind: 'consent_withdraw'; id: string; accountId: string; grantId: string; clientAt: string; deviceId: string }
  | { kind: 'moment_delete'; id: string; accountId: string; momentId: string; forget: boolean; clientAt: string; deviceId: string }
  | { kind: 'account_delete'; id: string; accountId: string; clientAt: string; deviceId: string; tried?: boolean };
enqueue(item: OutboxItem): Promise<{ queued: true } | { queued: false; reason: 'not_allowed' }>;
setEraseToken(accountId: string, token: string, expiresAt: string): Promise<void>;
eraseTokenExpiry(accountId: string): Promise<string | null>; // when the held token ends; the token never comes back
list(accountId?: string): Promise<Array<OutboxItem & { state: 'queued' | 'sending' | 'needs_sign_in' }>>;
cancel(accountId: string, id: string): Promise<boolean>; // account_delete only; true = it still waited and never left the phone
deletionConfirmed(accountId: string, id: string): Promise<boolean>; // the server answered 2xx to this account_delete
// events: outboxSent { id, kind, result: 'done' | 'not_found' | 'needs_sign_in' }
```

Guarantees:
- `id` is the `Idempotency-Key`. The store is an AES-GCM file under `noBackupFilesDir`, key in AndroidKeyStore,
  **split per account**. Items of a previous account are sent without appearing in the next account, and are
  removed when sent (spec r19).
- Unique work `outbox-<accountId>`, constraint `NetworkType.CONNECTED`, exponential backoff from 30 s. Sends
  with that account's `erase` token: H-25, H-08, H-47. 2xx, or 404 for a deletion, is done; 401 on the erase
  token → `needs_sign_in` (the spec r7 screen). With no token, or an expired one, nothing is sent and each item that moves to
  `needs_sign_in` is told once by `outboxSent`, not again at later runs (MB-837). A start with nobody signed in asks `list` for the
  withdrawal the last session left (MB-854), so an answer given while the app was closed is known too. `list` rejects when the queue
  could not be read (MB-860): JS then knows nothing of it (`Outbox.read` is null, `Outbox.list` is `[]`), which is not "nothing waits".
- **Bound to the grant:** a `consent_withdraw` carries the `grantId` current when the user withdrew; the server
  revokes that grant only (D-08).
- **Order per account:** a `consent_withdraw` is sent before anything else of that account, and pending note
  moments (H-04) wait until the server confirmed it (spec r20).
- `account_delete` is refused (`not_allowed`) on a phone that is new (< 24 h) or signed out (spec r11, r12); JS
  also checks first.
- On sign-out by the user and on a remote sign-out, a queued `consent_withdraw` and the erase token stay (spec r19). Once
  nothing of the account waits and it is not the signed-in one, the worker deletes the token it used (MB-740).
- `consent_withdraw` is sent with `purpose: 'health_biometric_processing'`; a 404 with the code `GRANT_NOT_FOUND` is done, any
  other 404 is not (MB-741).
- **The account is gone (BE-483):** 404 with the code `ACCOUNT_GONE`, which only a validly signed erase token gets, to any request:
  everything of the account is settled at once and nothing more is sent. An `account_delete` is `done` and confirmed (below), a
  `consent_withdraw` is `done`, a `moment_delete` is `not_found`.

**Cancel (MB-716).** The server has no way to take a deletion back (H-47 deletes at once), so `cancel` answers true only while
the item is queued and no request of it can have reached the server. The worker claims an item and `cancel` removes it under one
lock: it is either sent or cancelled. A claimed item is `tried`; only a request that never connected, or one the server refused
(a 4xx), undoes that. No answer and a 5xx do not. JS queues a deletion again at each start with `tried: true`: an item still in
the queue is kept as it is, one that is gone may have been sent, so it can no longer be cancelled. False means "not known":
the screen says so (`delpend.unknown`), and the item keeps being sent.

**A confirmed deletion (MB-744).** On a 2xx to an `account_delete`, or a 404 `ACCOUNT_GONE` (BE-483), the store keeps the item's `id` (`d-<key>`, encrypted) until
`forgetAccount`. JS asks `deletionConfirmed` when it opens on a waiting deletion and after `outboxSent`, and then ends as after
any deletion. Any other 404 confirms nothing. H-50 answers 401 with no code to a deleted account's refresh, the same as an expired
sign-in, so a waiting deletion never raises "your sign-in expired".

**What is "unreadable" (RA-B5, RA-B13).** `AesGcm.open` returns null only for a wrong tag or a file too short to hold one;
any other failure (a key store that is busy or cannot give the key) is thrown, nothing is moved aside or reported, and the
worker retries. A file that is unreadable is moved aside intact and reported, the erase token's file too. Every write is
fsynced before the rename. A report belongs to its account (MB-432): `takeUnreadable()` and the event carry only the id of the
signed-in account, or `*` (the accounts index) while someone is signed in; signed out both are silent. Another account's report is
kept until that account signs in (`setSignedIn` then sends the event) or is forgotten. The reports are read by `takeUnreadable()`; who reads it (MB-428): the account services
(`src/app/accountServices.ts`, `outbox.onUnreadable`), when a store attaches and after each `outboxUnreadable` event. The
store then acts for the signed-in account only (MB-432): an account deletion that waits is queued again with the same
`id` (its `Idempotency-Key`, so the queue holds it once), after asking for a new erase token when the outbox refuses it; if
it is still refused the screen says it is not known whether the request arrived. The deletion's mark is kept per account on
the phone (`pebble.del.<account>.v1`) and is queued again at each start until the deletion is confirmed, so a report about
an account that is not signed in loses nothing. An owed consent withdrawal is the store's own
(`pebble.wd.<account>.v1`) and is sent again under its own session. One still owed when the person signs out is queued here too
(`id` = `wd-<grantId>`), and goes with no session (MB-740).

## N-03 · `Secure` — FLAG_SECURE and recents · security F3

JS: `src/native/secure.ts`. `setSecure(on: boolean): void` (window `FLAG_SECURE`; `SecureModule.kt:16`),
`setRecentsHidden(on: boolean): void` (`SecureModule.kt:22`; the window is changed at `SecureModule.kt:34-36`).
- Always secure while shown. A screen does not call `setSecure` itself: it calls the hook `useSecureScreen()`
  (`src/native/secureScreen.ts`, SP-2) as its first line. The hook **counts** its mounted users, because `setSecure` is a
  plain switch: the flag goes on with the first user and off only when the last one leaves, so a sheet over a screen
  cannot clear the other's flag. The screens that call it: the moment sheet (journal words) `src/pages/P8/v3/MomentSheet.tsx:298`,
  the body screen `src/pages/P7/v3/BodyScreen.tsx:181`, the vault `src/pages/P9/v3/VaultScreen.tsx:36`, the export
  `src/pages/P9/v3/ExportSheets.tsx:23`, the consent record `src/pages/P5/v3/ConsentScreen.tsx:31`, and the
  sheets of a code, a password, an address and the Google link (`src/pages/P9/v3/StepUpSheets.tsx`, `GoogleLinkSheets.tsx`, MB-846).
  A sheet is a view in the activity's own window, not a React Native `Modal`, so the window flag covers it. A new screen that
  shows the same kind of content must call it; the test `src/native/__tests__/secureScreen.test.tsx` pins the counting.
- With Kokonada lock on: API 33+ `setRecentsScreenshotEnabled(false)`; API 26–32 `FLAG_SECURE` for the whole
  session (minSdk is 26, `android/build.gradle:4`). JS sends it through `hideRecents` (`src/app/productionServices.ts:90`).

**Amendment to N-02, kept here for history (security review of #381 at `d841903`, fixed at `ede147e`).** `list()` without an account answers `[]`, never every account's items. The module adds `setSignedIn(accountId | null)` (an encrypted marker that sign-in and sign-out set; `account_delete` is queued only for the signed-in account, `consent_withdraw` always) and `forgetAccount(accountId)` (deletes the erase token and the marker, refused while anything is queued), and emits `outboxUnreadable { accountId }` when a queue file cannot be decrypted (the file is set aside, never overwritten). Unique work is named by a hashed account key, never the raw id. Track 2 calls `setSignedIn` on every sign-in and sign-out (MB-383).

## N-04 · `AppLock` — BiometricPrompt · spec r10, security F3, developer F20

JS: `src/native/appLock.ts`.
```ts
canAuthenticate(): Promise<'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported'>;
authenticate(texts: { title: string; cancel: string }): Promise<'ok' | 'cancel' | 'error'>;
elapsedRealtime(): number;   // the lock timer clock (immediately / 1 min / 5 min); a blocking call (AppLockModule.kt:116)
flagAtStart(): boolean | null;   // a CALL, not a property: what setFlag last stored; null = never written
setFlag(on: boolean): Promise<void>;
// event: deviceLockRemoved  → Kokonada lock turns off and the row says so (AppLockModule.kt:123)
```
- `flagAtStart()` reads the native constant of `AppLockModule.getConstants()` (`AppLockModule.kt:58`), which is fixed when
  the module starts, so the first frame knows whether the lock is on before the encrypted store is open. It does not
  follow a `setFlag` made in the same process; the next start does. `src/app/accountServices.ts` calls it and `setFlag`.
- `setFlag(on)` (`AppLockModule.kt:62`) stores that one boolean in the preferences file `kokonada.applock_flag`, key `on`
  (`security/AppLockFlag.kt`). It is the only thing the flag stores: no account, no time, no reason. The file is outside
  the encrypted store and excluded from backup and device transfer (`allowBackup="false"`, `data_extraction_rules.xml`).
- One question at a time (RA-B4): `authenticate` keeps its promise in `OneQuestion` (`security/OneQuestion.kt`). A prompt
  that never opened (the activity had saved its state, or the library's fragment is missing after `authenticate`; biometric
  1.1.0 then returns with no callback) is answered `error` at once, and a later call replaces a question that was never put
  on screen instead of being refused, so the lock cannot stay shut until the app is killed.
- `canAuthenticate` is at `AppLockModule.kt:72`, `authenticate` at `:77`. The note that the device has a lock
  (`DeviceLockWatch`) is kept in the preferences `kokonada.applock`, key `deviceSecure`, which is how
  `deviceLockRemoved` is told after a restart.
API 30+: `BIOMETRIC_STRONG | DEVICE_CREDENTIAL`. API 26–29: `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`, or
`KeyguardManager.createConfirmDeviceCredentialIntent` where the prompt rejects the pair.

## N-05 · `Strap` — CompanionDeviceManager picker · DEC-211, MB-020

JS: `src/native/strap.ts`.
```ts
associate(): Promise<{ associationId: number; address: string; name: string } | { cancelled: true }>;
associations(): Promise<Array<{ associationId: number; address: string; name: string }>>;
disassociate(associationId: number): Promise<boolean>;   // true: no longer associated; false: still is, or no module (RA-B11)
```
Kotlin: `strap/StrapModule.kt` (`invalidate` removes the activity listener and answers an open picker; `associate` 65, `associations` 98, `disassociate` 105; the filter is built at 70-73 from
`StrapRegistry.HR_SERVICE_UUID`).
`CompanionDeviceManager.associate` with a BLE filter on service `0x180D`. **Any** Bluetooth heart-rate device —
a chest strap, an arm band, a watch broadcasting heart rate — is a strap (DEC-211). JS connects only to the
associated address, never to the first device a scan returns (`src/health/bleHeartRate.ts:53` reads the addresses,
`:262` filters the scan by them; R-08). A strap that went away is asked for again at its known address with
`autoConnect`, so Android waits for it with no JavaScript timer; the scan is the fallback, tried after 5, 10, 20 and
then every 60 s, and both start again when Bluetooth comes back on (MB-630, MB-631). The
association is per account. Who owns the BLE link itself: OPEN-10.

## N-06 · Manifest and build (track 5) · DEC-210, DEC-212, DEC-214

`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`:
- add `POST_NOTIFICATIONS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_CONNECTED_DEVICE`, `USE_BIOMETRIC`;
  `<service android:name=".background.SetService" android:foregroundServiceType="connectedDevice" android:exported="false"/>`;
  `<receiver android:name=".background.OfferActionReceiver" android:exported="false"/>`;
- remove `READ_SLEEP` (`:15`); `READ_HEART_RATE_VARIABILITY` (`:14`) and `READ_HEALTH_DATA_HISTORY` (`:19`) per OPEN-11;
- `android:dataExtractionRules="@xml/data_extraction_rules"` excluding everything from device transfer (security F17);
- `MainActivity` `configChanges` adds `locale|layoutDirection`, and `android:localeConfig` (developer F6).
`android/app/build.gradle`: `androidx.work:work-runtime-ktx`, `androidx.biometric:biometric`. No new npm package
(mobile `package.json` belongs to track 1).

## N-07 · Health Connect in JS (track 5) · DEC-212, DEC-211

`src/health/config.ts:23` and `mobile/src/health/config.ts:15`: `HISTORY_DAYS = 30`. Permissions: heart rate only
(`RestingHeartRate` per OPEN-11). Records whose `metadata.dataOrigin` is Garmin Connect
(`com.garmin.android.apps.connectmobile`) are display-only: never sent as `biometric_push`, never a body word,
never an offer (DEC-211; R-09).

## N-08 · Notification permission flow (track 2 UI over track 5 facts) · spec r10

`POST_NOTIFICATIONS` is asked only in context (before the first screen-off offers), our sheet first, then the
system prompt. On Android 12 and lower there is no "not asked" state: `notificationsState()` reads
`areNotificationsEnabled()` and the channel importance.

## N-09 · `Share` — the picture of a moment

Kotlin: `com.kokonadahealth.share.ShareModule`. JS: `src/native/share.ts` (`canSave`, `saveImage`, `shareImage`, `clearShared`).
The module receives the PNG and nothing about the moment (`PngCleaner.fromBase64` keeps only the chunks an image needs and refuses anything that is not a sound PNG); nothing is logged and
nothing is sent by the app: the person picks the receiving app in the system's sheet.
- `saveImage(pngBase64)` (`ShareModule.kt:34`): `"ok"`, `"denied"` or `"failed"`. It writes to the phone's photos and
  needs Android 10 (API 29) or newer, where the app's own pictures need no permission; below that it answers `"failed"`
  (`:36`) and JS does not call it (`canSave`). The app asks for no storage permission.
- `shareImage(pngBase64, title)` (`ShareModule.kt:41`): `"ok"` once the sheet opened, else `"failed"` (the file is then
  removed). The file is written by `ShareFiles` into `cache/share/<random folder>/` and handed over by the
  `ShareFileProvider` (`<package>.share`, not exported). A new share removes the one before it; the next resume more than
  an hour later removes it too (`ShareFiles.wipeStale`, started by `ShareFileProvider.kt:28` on every activity resume, even if JS never calls the module); the receiving app may read it until then.
- `clearShared()` removes the shared picture (`ShareFiles.wipe`) and, for N-11, the waiting export and its shared files
  (`ExportFiles.wipe`): sign-out and account deletion.
- The Design Lab build does not declare the provider (`android/app/src/lab/AndroidManifest.xml`, `tools:node="remove"`, MB-560): the lab never shares.

## N-10 · `Installation` — this phone's id and signing key · http.md H-34, H-51; data-model.md D-11

Kotlin: `com.kokonadahealth.installation.InstallationModule`, `Installation`, `KeystoreVault`. JS: `src/native/installation.ts`.
```ts
sign(purpose: 'sign_in' | 'erase_token' | 'sign_out_others' | 'google_link', account: string, nonce: string): Promise<{ installationId; publicKey; model; nonce; sig } | null>;   // null: this phone cannot sign
installationId(): Promise<string | null>;                                                // null until the first signature
```
- An EC P-256 key made in AndroidKeyStore, not exportable; in StrongBox when the phone has one, else a normal key. It asks for
  no screen lock. `sig` = base64 of the DER ECDSA signature over SHA-256 of the four lines http.md H-31 lists, which Kotlin builds
  itself (`Installation.message`): the key signs nothing else. Another purpose, or a line break in a part, is refused (`null`).
  `publicKey` = base64 of the
  SPKI DER, sent with every sign-in (the server accepts the same one again and refuses another).
- The id is part of the key's alias, so both survive a sign-out and both are new after the app's data is cleared.
- `model` is `Build.MODEL`, trimmed and cut at 64 characters (`Installation.modelName`, `MAX_MODEL`, `Installation.kt:88,107`;
  docs/PRIVACY_DECLARATIONS.md states it). The nonce is 1 to 256 characters (`MAX_NONCE`, `Installation.kt:87`). Key
  alias prefix `kokonada.installation.v1.` + the UUID (`Installation.kt:84`); a StrongBox key that cannot sign falls back
  to a normal one at the first signature (`Installation.kt:56`).
- Every call runs on a worker thread, and any failure answers `null` (`InstallationModule.kt:23,35,40-43`).
- The key, the signature and the id are never logged.

## N-11 · `ExportFile` — saving and sharing the copy of the person's data · http.md H-49

Kotlin: `com.kokonadahealth.share.ExportModule`, `ExportFiles`, `ExportWipe`. JS: `src/native/exportFile.ts`; the page: `src/app/exportHtml.ts`.
```ts
keep(json: string, html: string): Promise<{ handle: string; size: number } | null>;   // size: the bytes of both files together
save(handle, journal, rows): Promise<'ok' | 'cancelled' | 'no_space' | 'gone' | 'failed' | 'left_behind' | 'unsupported'>;   // the system's folder picker
share(handle, journal, rows, title): Promise<'ok' | 'no_space' | 'gone' | 'failed' | 'unsupported'>;         // FileProvider, cache/export
```
- Two files. `Kokonada-export.json`: the server's answer unchanged, and `onThisPhoneOnly.journal` with the words that live on this
  phone only. `Kokonada-export.html`: a page to read in the app's language, made on the phone, that opens with no network (no script,
  link, picture or font); the same words are its last list, put at the mark `<!--on-this-phone-->`. The words are added at the
  moment of saving or sharing (`journal` for the data, `rows` for the page) and are never sent to our server.
- The waiting copy: no-backup storage (`export-kept`), AES-256-GCM with a random key that is part of the handle and is written
  nowhere beside it, for 24 hours. Removed by the next export, a sign-out, an account deletion, the first resume after its time, and
  a WorkManager job (about 24 hours after it was made) on a phone where the app is not opened. An older copy is refused even before that.
- Saving: `ACTION_OPEN_DOCUMENT_TREE`, no permission kept on the folder once the save ended. The picker makes no file. The free room is
  checked before the first byte; after any failure neither file is left in the folder. If its owner refuses to delete one, it is emptied
  and the answer is `left_behind`. A note in no-backup storage (the folder and the `Kokonada-export*` files it had, nothing of the
  export) is written before the first file, so a process killed on the way is cleaned up at the next resume.
- Sharing: `ACTION_SEND_MULTIPLE`, each file in a random folder of its own, removed after an hour.
- No storage permission. The provider serves cache/share and cache/export and nothing else (scripts/lab/assertManifests.mjs).

## N-12 · `Signals` — why the music is silent · MB-595, MB-596, MB-597, MB-600

Kotlin: `com.kokonadahealth.signals.SignalsModule` (`KokonadaSignals`), decisions in `PauseSignals` and `ExitCause`. JS: `src/native/signals.ts`.
```ts
watch(on: boolean): void;                                        // the player calls it: true while a set is on, false after it
sounding(): Promise<boolean | null>;                             // is any media player active on this phone; null: not known
soundAfter(): Promise<boolean | null>;                           // the same 2 s later, timed by the phone: the later reading decides; null also when one of several players went, or none was heard in this set
onSound(cb: (on: boolean) => void): () => void;                  // event `phoneSoundChanged`: at the start of a watch, then each change
onPlayers(cb: (ms: number, players: number) => void): () => void; // debug builds only: event `phonePlayers`, every 100 ms for 3 s after each soundAfter()
pauseCause(agoMs: number): Promise<'call' | 'ear' | 'app' | null>;  // what stopped the music that long ago; null: not known
lastExit(): Promise<'system' | 'user' | 'crash' | null>;         // how the last run ended with a set playing; answered once in a run
```
- No permission and no exported component. It listens only between `watch(true)` and `watch(false)`; what it heard is in memory,
  is never sent to the server, and the Kotlin side logs nothing. A debug build alone also hands JS one number, how many players are
  active and never whose, for 3 s after a link to Spotify ended; JS listens for it and prints it only where the development trace is on
  (`__DEV__`). A release build never sends it.
- `call` is the audio mode, `ear` the "becoming noisy" broadcast, `app` a rise in the number of active media players around the
  pause: up to 3 s before it (1 s for `app`) and 2 s after it, however late the question comes. The phone sends the pause's real age by the
  elapsed clock, since its timer stands still in the background (MB-745). Android gives that list without names, so whose player it is stays unknown, and no name is shown. Order: call, ear, app.
- `lastExit` reads `ApplicationExitInfo` (API 30 and later). While a set is on the module leaves one byte with Android
  (`setProcessStateSummary`), and only an exit that carries it is told. The song queue lives in JS, so after such an exit the
  set does not go on by itself: no words may say that it did.
- A link to Spotify that ended (MB-857, MB-596): `remoteDisconnected` (`modules/spotify-remote`) says that it ended, not why. The
  player asks `soundAfter` and opens the link again only when music still sounds: one try, and when it failed the same question
  again before a second and last one for that loss (`LOSS_TRIES`), at most six for one song (`LINK_TRIES`). A try is one `connect()`
  call, and the Kotlin module may ask Spotify up to four times for it (`MAX_CONNECT_RETRIES`, 0.7, 1.4 and 2.1 s after a
  `CONNECTION_FAILED`): two tries are up to eight connection attempts. Beyond these, continue, opening the app, and `stop` may open
  the link once more, a change of songs only while the phone sounds. `stop` on a set that stood paused or was told closed opens it only
  while the phone sounds; on a set still counted as playing, whatever the phone hears. Both only pause, and after opening it only what
  is then seen to play and may be the set's (MB-890): a song of the person's that began while ours was not over is left alone; once
  ours was due to end it cannot be told from Autoplay, and is paused. When Spotify answers neither the first pause nor that question,
  the second pause is sent only over a link that was heard before the press and has not ended since (MB-892). `stop` runs on "end
  set" and also with no press of the person,
  as when the server ends or no longer knows the set. Silent
  while a song of ours plays: Spotify was closed, the note appears and nothing of ours opens it; a phone silent for more than 2 s
  before the link ended gets no note. Silent in a pause or before a start is heard: nothing; `phoneSoundChanged` asks again. Not
  known: no try and no note. The phone does not say whose sound it is, so a Spotify closed while another app sounds may be opened.
  Its first report after a loss, when paused, starts no song: our song stands paused, another one is left alone (D-24).
- The link is kept for a set only (MB-889): when the set is over and no other one starts, the player calls `disconnect()`, after its
  pause was answered or failed and after shuffle and repeat were put back. That is no lost link, so nothing is told; the next start
  opens it again. A song asked for in vain keeps it 10 s more, so that a late start of it can still be paused.
  A link opened with no set on is closed too (MB-896): after shuffle and repeat were given back at the app's opening, and when a set is
  left before it played (`release()`). A failed set still on the screen keeps it. A link that opens after `connect()` was rejected for
  its 20 s limit is closed at once by the Kotlin module (MB-897), and so is the older of two links that open together (MB-1002). An
  account left while the link opens closes it once it is open, unless the next account's set has it (MB-1001).
- `canPlayOnDemand` is Spotify's word on Premium; with the link closed it is not known (MB-894).
  `switchToLocalDevice` moves the playback here. App Remote names neither the playing device nor the account: "another device" is
  concluded in `src/app/soundPlace.ts`, and "another account" (MB-598) is never told.
- `getPlayOrder` (MB-755) reads Spotify's shuffle and repeat (`PlayerState.playbackOptions`). `src/app/playOrder.ts` keeps them when a
  set's first song is asked for, turns both off, and puts them back when the set is over, unless the person changed them meanwhile.
  They wait in the encrypted store: if Android stopped Kokonada, or the link was gone, they come back when it is opened. With "keep the
  set's order" off nothing is touched.
- A pause at its limit (MB-754): the player is asked before the set is ended. Our music playing ends the pause; another music is left to
  play; with no answer nothing is ended and it is asked again after 30 s.
- Two at once (`src/state/v3/playNote.ts`): a song on its way, a song that did not start, Spotify closed, another device, the cause of
  the pause (call, headphones, another app, then "outside"), a lost strap. A pause of music that played on another device asks for no
  cause here. Spotify closed while the set was already paused claims nothing; "continue" then starts the set's song again.

## N-13 · `Clipboard` — plain text out · MB-787

Kotlin: `com.kokonadahealth.clipboard.ClipboardModule` (`KokonadaClipboard`). JS: `src/native/clipboard.ts`.
```ts
copyText(text: string): Promise<'copied' | 'shown' | null>;  // 'shown': Android 13 and up confirms it itself, so the app says nothing; null: not copied
```
- Write only: the app never reads the clipboard and never listens to it. No permission. An empty text is not written.
- Used by the no-mail sheet: the support address, and the details (version, phone model, Android version). Neither holds an
  identifier, so the clip is not marked sensitive; a text that could hold one must be marked, and a token or a health value is never copied.

## N-14 · `Mail` — the phone's inbox · MB-804

Kotlin: `com.kokonadahealth.mail.MailModule` (`KokonadaMail`). JS: `src/native/mail.ts`.
```ts
inboxAvailable(): Promise<boolean>;  // a mail app is on the phone
openInbox(): Promise<boolean>;       // false: nothing opened
```
- Opens the mail app as its icon does (`ACTION_MAIN` with `CATEGORY_APP_EMAIL`), not a draft. Nothing is handed to it.
- The manifest's `<queries>` holds that one intent (Android 11 and up answers "no mail app" without it). No permission, no
  `QUERY_ALL_PACKAGES`, no `mailto` scheme.
- Used by the e-mail code step (`EMAIL_ACCOUNTS_ENABLED`): the link is drawn only when `inboxAvailable()` is true.

## N-15 · `Frost` — the glass's copy of the window · MB-886

Kotlin: `com.kokonadahealth.glass.FrostModule` (`KokonadaFrost`). JS: `src/native/frostCopy.ts`.
```ts
// A box in dp on the React root and the frost's grid (one cell is 4 dp). Each cell an ARGB int, row by row; null on any failure.
copyWindow(x: number, y: number, width: number, height: number, cols: number, rows: number): Promise<number[] | null>;
```
- `PixelCopy.request(Window, Rect, Bitmap, …)` (API 26, our minSdk) of this app's own activity window, scaled into a bitmap of
  `cols × rows` on the GPU. The window and its size are read on the main thread; the request is made, and answered, on the module's
  own thread (on API 26 to 33 it waits for the readback in the calling thread). No permission, no manifest entry, no dependency.
- The box is measureInWindow's, which already counts from the window's corner: it is scaled to px and never moved again.
- The cells live only in memory: no file, no base64, nothing kept. The bitmap is recycled once read or on failure; nothing is logged
  (`NativeSourcesTest`, `FrostModuleSourceTest`).
- The box is checked first (`FrostGrid`): finite, inside the window (a turned phone answers null), at most 2^18 cells.
- A call may stay unanswered: a reload or a closed module drops the thread's queue. JS never waits on it for more than
  `FROST_COPY_WAIT_MS` (500 ms, the measurement included).
- On null or a refusal, or without the module, JS pictures the screen as before (`makeImageFromView`). A late answer is not a
  refusal: after the wait the layer keeps its solid fill and the answer is dropped. JS does not ask at all under reduced motion,
  while a layer is falling or has just left, while the app is locked or covered, or just after the lock or the account changed
  (`frostCopyPolicy.ts`). Additive: an older build without the module keeps the old way.
