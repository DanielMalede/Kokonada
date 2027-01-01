# ADR-0022 — Android background runtime: a connectedDevice foreground service, an ongoing notification with actions, a WorkManager outbox bound to the consent grant, FLAG_SECURE and an app lock

**Status:** Proposed · 2026-12-17
**Implements:** `DEC-210` (screen-off offers, lock-screen answer, Kokonada lock text) · `DEC-211` (any Bluetooth heart-rate device is a strap) · `DEC-212` (Health Connect: heart rate only, 30 days, no READ_SLEEP) · `DEC-214` (offline withdrawal and deletion queued and sent in the background, bound to the grant)
**Related:** `MB-097` (raised to a P1 build row), `MB-020`, `BE-031`, `DEC-028`, `DEC-203:21` and `DEC-206` item 11 (notifications after launch; superseded by the 2026-12-11 ruling, OPEN-18), architect round-20 findings 5, 6 and 11; developer findings 2, 3, 11, 13, 19, 20, 21; security findings 1, 3, 17
**Contracts:** [`native.md`](../contracts/native.md) N-01 to N-08; [`http.md`](../contracts/http.md) H-20, H-21, H-25, H-45, H-47; [`removals.md`](../contracts/removals.md) R-08, R-09, R-13 to R-15, R-27

## Context

`mobile/KokonadaHealth/package.json` has no notification, foreground-service or background-work library, and
`android/app/src/main/AndroidManifest.xml` declares no `POST_NOTIFICATIONS`, `FOREGROUND_SERVICE` or
`FOREGROUND_SERVICE_CONNECTED_DEVICE` (its comment at `:17-18` says every read happens in the foreground). Six
behaviours of the approved prototype therefore have nothing underneath them: the ongoing notification with
actions, answering an offer from the lock screen, offers with the screen off, a queued withdrawal or deletion
"sent in the background", the strap link surviving a JS reload, and the Kokonada lock. React Native also pauses
JS timers when the host pauses (developer F13), so nothing timed may live in JS while the screen is off. The
manifest still asks for sleep, HRV and more-than-30-days history (`:14-19`), and `HISTORY_DAYS = 182` in both
health trees.

## Decision

**Kotlin in the app module, no new npm package** (architect F5 option A). Native code lives under
`mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/{background,outbox,security,strap}/`, with thin
TypeScript facades in `mobile/KokonadaHealth/src/native/` (N-01 to N-05). Gradle adds `androidx.work` and
`androidx.biometric`.

1. **Foreground service, type `connectedDevice`** (`SetService`, N-01). Started only while the app is visible (at
   set start or when the strap connects from the app; Android 12+ forbids a background start), and only with a
   strap — any Bluetooth heart-rate device, associated through CompanionDeviceManager (N-05), which is also the
   type's runtime prerequisite on Android 14. It keeps the process in the foreground for the set, owns the ongoing
   notification and its actions, and answers offers over HTTP. Health Connect never runs it: with Health Connect as
   the source, offers wait until the app is back (spec r11, no `READ_HEALTH_DATA_IN_BACKGROUND`).
2. **Ongoing notification.** Channel `kokonada.bg_tuning`: `IMPORTANCE_DEFAULT` with no sound, no vibration and
   `setOnlyAlertOnce` (a "silent" `IMPORTANCE_LOW` channel is hidden from many lock screens and collapses its
   actions, developer F11), category `SERVICE`. Actions "לעבור", "להשאיר כך" and "לעצור את ההצעות" go to a
   non-exported `BroadcastReceiver` with `FLAG_IMMUTABLE` intents that carry only `setId` and `offerId`, with no
   `setAuthenticationRequired`. Under Kokonada lock: the text is only "סט פעיל.", only the stop action, and no
   offer is posted. Every visible string comes from the JS catalog through `startSetService({ texts })`; nothing
   is added to `res/values/strings.xml` (row J18). The stop action ends screen-off offers for this set with
   `stopForeground(REMOVE)` + `stopSelf`; a swipe does the same from Android 14 (on 8–13 an FGS notification
   cannot be swiped, so the copy says so, developer F11).
3. **"Shown" is decided natively for the notification and the lock screen** (N-01): posted on an enabled,
   unblocked channel while the screen is interactive, the service running, offers not stopped and the lock off.
   The native layer is the only reporter for those two surfaces (H-20); JS reports only the in-app card (S-10).
4. **Outbox on WorkManager** (`OutboxWorker`, N-02). Items: `consent_withdraw` (bound to the `grantId` current
   when the user withdrew), `moment_delete` (with the forget flag) and `account_delete`. The store is an AES-GCM
   file in `noBackupFilesDir` with its key in AndroidKeyStore, split per account; the worker runs under a network
   constraint with backoff and sends with that account's `erase` token (H-45). The withdrawal goes first, and
   pending moments wait until the server confirmed it. A remote sign-out keeps a pending withdrawal and its
   token; a new or signed-out phone never queues an account deletion (spec r11, r12, r19; OPEN-06).
5. **FLAG_SECURE** (N-03): always on the moment sheet (journal words), the body screen, the vault, export and the
   consent record. With Kokonada lock on: `setRecentsScreenshotEnabled(false)` on API 33+, and `FLAG_SECURE` for
   the whole session on API 26–32 (minSdk 26), which closes the recents-thumbnail bypass (security F3).
6. **Kokonada lock** (N-04): BiometricPrompt with `BIOMETRIC_STRONG | DEVICE_CREDENTIAL` on API 30+, and
   `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` or the keyguard confirm intent on API 26–29 (developer F20); the timer runs
   on `elapsedRealtime`; every entry point (notification, deep link) passes through it; removing the phone's
   screen lock turns it off.
7. **Health Connect: heart rate only, 30 days, no sleep** (N-06, N-07). `HISTORY_DAYS = 30` in both health
   trees; `READ_SLEEP` leaves the manifest and the permission lists. Thirty days is what Health Connect grants
   without `READ_HEALTH_DATA_HISTORY`, so that permission can leave too (OPEN-11, with HRV and resting HR).
   Records whose data origin is Garmin Connect are display-only (DEC-211).
8. **Backup and language** (N-06): `dataExtractionRules` exclude everything from device transfer (security F17);
   `configChanges` gains `locale|layoutDirection` and the manifest gets a `localeConfig` (developer F6).

Who drives the Bluetooth link itself (React Native's BLE library in JS under the service, or Kotlin) is OPEN-10.
Either way no offer timing lives in a JS timer: expiry and gaps are counted in track boundaries on the server
(ADR-0021).

## Consequences

- Google Play needs a foreground-service declaration with a video for `connectedDevice`, and a new Health Connect
  declaration (heart rate only, 30 days, no sleep): owner work after the build day, not in any track
  (`docs/store/play-health-connect-declaration.md` is J18, owner (c)).
- `MB-097` becomes a P1 build row with a 30-minute screen-off emulator check (developer F13).
- The manifest and `build.gradle` changes are rows J6 and J7: `security-auditor` and `compliance-auditor` review
  them.
- Proofs (test first): Kotlin unit tests for the visibility rule (each condition off → not shown), the receiver
  (exported false, immutable, only two extras), the outbox order and per-account split; a Maestro flow on an
  emulator: screen off, an offer posted, answered from the lock screen, counted once; an emulator manifest check
  that no `READ_SLEEP` remains; the screen-off check above with its AVD, API level and GPU renderer recorded.
