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
};
startSetService(cfg: { setId: string; offerToken: string | null; apiBase: string; texts: NotifTexts; appLockOn: boolean }): Promise<'started' | 'not_allowed' | 'no_strap'>;
updateSetService(p: { playing?: boolean; appLockOn?: boolean; texts?: NotifTexts; offerToken?: string }): Promise<void>;
postOffer(o: { offerId: string; dir: 'softer' | 'livelier' | 'slower_rise'; isLast: boolean }): Promise<{ posted: boolean }>;
clearOffer(offerId: string): Promise<void>;
stopSetService(): Promise<void>;
notificationsState(): Promise<{ enabled: boolean; channelBlocked: boolean }>;
// events on NativeEventEmitter('KokonadaBackground'):
//   offerShown { offerId, surface: 'notif' | 'lock' }            (after the native layer reported H-20)
//   offerAnswered { offerId, accept, surface, result: 'ok' | 'expired' | 'consent' | 'error' }
//   offersStopped { setId }                                       (the "לעצור את ההצעות" button, or a swipe on Android 14+)
//   serviceStopped { reason: 'user' | 'system' | 'not_allowed' }
```

Guarantees:
- **Start only while the app is visible** (set start, or connecting the strap from the app): Android 12+ forbids a
  background start. Requires `BLUETOOTH_CONNECT` granted at runtime (API 31+), the runtime prerequisite of type
  `connectedDevice` on Android 14, and a CompanionDeviceManager association (N-05) that binds the strap; the
  association grants no runtime permission and is not itself the prerequisite (compliance review of #381, C1).
- **Runs only while needed** (Play FGS policy): the service stops when the set pauses (`serviceStopped` reason
  `user`; JS starts it again on resume, from the visible app) or ends, and when the strap's link stays down for
  30 s after it drops (`StrapLink.GRACE_MS`, reason `system`; a reconnect inside the grace keeps the set). The
  start answers only after `startForeground` really succeeded, or `not_allowed` within 5 s. `connectedDevice` is
  justified by the strap's heart-rate stream only, never by music control.
- **Ongoing notification only with a strap** and while the set plays (spec r19). Channel `kokonada.bg_tuning`:
  `IMPORTANCE_DEFAULT`, `setSound(null)`, vibration off, `setOnlyAlertOnce(true)`, category `SERVICE`,
  visibility `PUBLIC` (OPEN-19). Three more channels exist (`kokonada.reminder`, `kokonada.set_ready`,
  `kokonada.request_done`), all silent; only `bg_tuning` and `request_done` are used in this build.
- **Actions:** `com.kokonadahealth.action.OFFER_ACCEPT`, `.OFFER_KEEP`, `.STOP_OFFERS` → `OfferActionReceiver`
  (`exported="false"`), `PendingIntent.FLAG_IMMUTABLE`, extras `setId` and `offerId` only, **no
  `setAuthenticationRequired`** (owner ruling 17.12): answerable from the lock screen without unlocking.
- **Shown** (the native layer is the only reporter for `notif` and `lock`): the offer was posted on an enabled,
  unblocked channel while `PowerManager.isInteractive()`, with the service running, offers not stopped and
  Kokonada lock off. `surface = 'lock'` when the keyguard is locked, else `'notif'`. If the screen is off at post
  time, the offer is reported when the screen turns on while it is still posted. Reported over H-20 with the
  `offer` token; the answer goes over H-21 (the socket may be dead).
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
  | { kind: 'account_delete'; id: string; accountId: string; clientAt: string; deviceId: string };
enqueue(item: OutboxItem): Promise<{ queued: true } | { queued: false; reason: 'not_allowed' }>;
setEraseToken(accountId: string, token: string, expiresAt: string): Promise<void>;
eraseTokenExpiry(accountId: string): Promise<string | null>; // when the held token ends; the token never comes back
list(accountId?: string): Promise<Array<OutboxItem & { state: 'queued' | 'sending' | 'needs_sign_in' }>>;
// events: outboxSent { id, kind, result: 'done' | 'not_found' | 'needs_sign_in' }
```

Guarantees:
- `id` is the `Idempotency-Key`. The store is an AES-GCM file under `noBackupFilesDir`, key in AndroidKeyStore,
  **split per account**. Items of a previous account are sent without appearing in the next account, and are
  removed when sent (spec r19).
- Unique work `outbox-<accountId>`, constraint `NetworkType.CONNECTED`, exponential backoff from 30 s. Sends
  with that account's `erase` token: H-25, H-08, H-47. 2xx, or 404 for a deletion, is done; 401 on the erase
  token → `needs_sign_in` (the spec r7 screen).
- **Bound to the grant:** a `consent_withdraw` carries the `grantId` current when the user withdrew; the server
  revokes that grant only (D-08).
- **Order per account:** a `consent_withdraw` is sent before anything else of that account, and pending note
  moments (H-04) wait until the server confirmed it (spec r20).
- `account_delete` is refused (`not_allowed`) on a phone that is new (< 24 h) or signed out (spec r11, r12); JS
  also checks first.
- On sign-out by the user and on a remote sign-out, a queued `consent_withdraw` and the erase token stay (spec r19).

## N-03 · `Secure` — FLAG_SECURE and recents · security F3

JS: `src/native/secure.ts`. `setSecure(on: boolean): void` (window `FLAG_SECURE`), `setRecentsHidden(on: boolean): void`.
- Always secure while shown: the moment sheet (journal words), the body screen, the vault, export, the consent
  record.
- With Kokonada lock on: API 33+ `setRecentsScreenshotEnabled(false)`; API 26–32 `FLAG_SECURE` for the whole
  session (minSdk is 26, `android/build.gradle:4`).

**Amendment (security review of #381 at `d841903`, fixed at `ede147e`).** `list()` without an account answers `[]`, never every account's items. The module adds `setSignedIn(accountId | null)` (an encrypted marker that sign-in and sign-out set; `account_delete` is queued only for the signed-in account, `consent_withdraw` always) and `forgetAccount(accountId)` (deletes the erase token and the marker, refused while anything is queued), and emits `outboxUnreadable { accountId }` when a queue file cannot be decrypted (the file is set aside, never overwritten). Unique work is named by a hashed account key, never the raw id. Track 2 calls `setSignedIn` on every sign-in and sign-out (MB-383).

## N-04 · `AppLock` — BiometricPrompt · spec r10, security F3, developer F20

JS: `src/native/appLock.ts`.
```ts
canAuthenticate(): Promise<'ok' | 'none_enrolled' | 'no_device_lock' | 'unsupported'>;
authenticate(texts: { title: string; cancel: string }): Promise<'ok' | 'cancel' | 'error'>;
elapsedRealtime(): number;   // the lock timer clock (immediately / 1 min / 5 min)
// event: deviceLockRemoved  → Kokonada lock turns off and the row says so
```
API 30+: `BIOMETRIC_STRONG | DEVICE_CREDENTIAL`. API 26–29: `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`, or
`KeyguardManager.createConfirmDeviceCredentialIntent` where the prompt rejects the pair.

## N-05 · `Strap` — CompanionDeviceManager picker · DEC-211, MB-020

JS: `src/native/strap.ts`.
```ts
associate(): Promise<{ associationId: number; address: string; name: string } | { cancelled: true }>;
associations(): Promise<Array<{ associationId: number; address: string; name: string }>>;
disassociate(associationId: number): Promise<void>;
```
`CompanionDeviceManager.associate` with a BLE filter on service `0x180D`. **Any** Bluetooth heart-rate device —
a chest strap, an arm band, a watch broadcasting heart rate — is a strap (DEC-211). JS connects only to the
associated address, never to the first device a scan returns (`bleHeartRate.ts:58-63` today; R-08). The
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
`clearShared()` removes the shared picture and both copies of the export (N-11): sign-out and account deletion.

## N-10 · `Installation` — this phone's id and signing key · http.md H-34, H-51; data-model.md D-11

Kotlin: `com.kokonadahealth.installation.InstallationModule`, `Installation`, `KeystoreVault`. JS: `src/native/installation.ts`.
```ts
sign(nonce: string): Promise<{ installationId; publicKey; model; nonce; sig } | null>;   // null: this phone cannot sign
installationId(): Promise<string | null>;                                                // null until the first signature
```
- An EC P-256 key made in AndroidKeyStore, not exportable; in StrongBox when the phone has one, else a normal key. It asks for
  no screen lock. `sig` = base64 of the DER ECDSA signature over SHA-256 of the nonce's UTF-8 text; `publicKey` = base64 of the
  SPKI DER, sent with every sign-in (the server accepts the same one again and refuses another).
- The id is part of the key's alias, so both survive a sign-out and both are new after the app's data is cleared.
- `model` is `Build.MODEL`, at most 64 characters (docs/PRIVACY_DECLARATIONS.md states it).
- The key, the signature and the id are never logged.

## N-11 · `ExportFile` — saving and sharing the copy of the person's data · http.md H-49

Kotlin: `com.kokonadahealth.share.ExportModule`, `ExportFiles`. JS: `src/native/exportFile.ts`.
```ts
keep(json: string): Promise<{ handle: string; size: number } | null>;       // the server's answer, in cache/export-kept
save(handle, journal): Promise<'ok' | 'cancelled' | 'no_space' | 'gone' | 'failed' | 'unsupported'>;   // the system's document picker
share(handle, journal, title): Promise<'ok' | 'no_space' | 'gone' | 'failed' | 'unsupported'>;         // FileProvider, cache/export
```
- One file, `Kokonada-export.json`: the server's answer unchanged, and `onThisPhoneOnly.journal` with the words that live on this
  phone only, added at the moment of saving or sharing. They are never sent to our server.
- Both copies are removed by the next export, an hour later (at the first resume), a sign-out and an account deletion.
- No storage permission. The provider serves cache/share and cache/export and nothing else (scripts/lab/assertManifests.mjs).
