# Track 5 · Android native (Kotlin, health lane) — progress

Branch `feat/bp-t5-android-native` · draft PR #381 · slot M08. Contracts: `docs/contracts/native.md` N-01…N-08,
`removals.md` R-08, R-09, R-13…R-15, R-27; ADR-0022.

## Done

- R-13 · `HISTORY_DAYS = 30` in `mobile/KokonadaHealth/src/health/config.ts` and `mobile/src/health/config.ts`
  (`src/health/__tests__/historyDays.test.ts`).
- R-14, R-15 · Health Connect is heart rate only: `HeartRate` + `RestingHeartRate` (OPEN-11). No sleep, no HRV, no
  `ReadHealthDataHistory`, in both trees, the manifest, the snippet and the lab manifest. `toBackendSamples` sends
  no sleep or HRV; `mapSleep`, `mapHrv`, `summarizeSleep` removed. The upload gate refuses the three removed
  permissions by name (`removed by DEC-212`).
- R-09 · records from any Garmin package (`metadata.dataOrigin` in the `com.garmin.` namespace, case-insensitive;
  compliance C6) are display-only: never uploaded, never pushed live by the Health Connect fallback.
- R-08 · the BLE feed connects only to a CompanionDeviceManager-associated address; with none it never scans
  (status `no_strap`).
- N-01 · `SetService` (foreground, `connectedDevice`), `OfferActionReceiver` (unexported, no filter), four silent
  channels (no sound, no vibration), the notification plan (Kokonada lock → `texts.locked` + stop only, no offer
  posted), actions accept / keep / stop with immutable PendingIntents (setId + offerId only, no
  `setAuthenticationRequired`), H-20 "shown" decided natively (screen-off offers reported when the screen turns on),
  H-21 answers over HTTP with the offer token, "match my body now" (BE-414) only when JS sends its label.
- N-01 start and lifetime (compliance review C1, C2): `startSetService` needs `BLUETOOTH_CONNECT` granted on API 31+
  (connectedDevice's runtime prerequisite; the association grants no permission) besides the association and a
  visible app (`SetStartGate`); it answers `started` only after `startForeground` succeeded in the service, else
  `not_allowed`, with a 5 s timeout, and a service that comes up after that answer stops itself (`StartLatch`).
  `updateSetService({ playing: false })` stops the service (`serviceStopped` 'user'; JS restarts it on resume from
  the visible app). The associated strap's ACL link dropping and its GATT state still down after a 30 s grace stops
  it (`StrapLink`, `serviceStopped` 'system'); other devices' links never count.
- N-02 · outbox: AES-256-GCM files per account under `noBackupFilesDir` (key in AndroidKeyStore), erase token
  stored natively, WorkManager unique work `outbox-<hashed key>` (network, exponential backoff 30 s; the key is a SHA-256 prefix of the account id, never the id), withdrawal
  first, 2xx / 404-on-deletion done, 401 → `needs_sign_in`, account deletion refused on a < 24 h install or with no
  erase token.
- N-03 · FLAG_SECURE / recents screenshot (`SecurePolicy`), re-applied in `MainActivity.onCreate`.
- N-04 · BiometricPrompt (`BIOMETRIC_STRONG | DEVICE_CREDENTIAL` on 30+, `WEAK | DEVICE_CREDENTIAL` or the keyguard
  intent on 26–29), `elapsedRealtime`, `deviceLockRemoved`.
- N-05 · CompanionDeviceManager picker on service 0x180D; stable ids below API 33.
- N-06 / R-27 · manifest: `POST_NOTIFICATIONS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_CONNECTED_DEVICE`,
  `USE_BIOMETRIC`, the service and receiver, `dataExtractionRules` (everything excluded), `localeConfig` (he, en),
  `configChanges` + `locale|layoutDirection`, `companion_device_setup` not required. `assertManifests.mjs` checks the
  service and receiver on every uploadable merged manifest; fixture `merged-release-manifest-t5.xml` is Gradle's.
- The five TS facades call their Kotlin modules on Android and keep the JS fallbacks (never throw).
- Security review of #381 (2026-12-18), each with its guard test:
  - F1: account_delete needs a native signed-in marker (`OutboxStore.setSignedIn`, `Outbox.setSignedIn` in JS) that
    every sign-out clears, besides the erase token, which outlives a sign-out (r19); `consent_withdraw` still queues.
    Until track 2 calls `setSignedIn` (MB-383) every account deletion is refused natively.
  - F2: a file that fails to decrypt is set aside (`<name>.unreadable-<n>`), never read as empty or overwritten;
    a queue found so emits `outboxUnreadable`; writes replace atomically (ATOMIC_MOVE + REPLACE_EXISTING).
  - F3: `list` needs an account (null → `[]`, natively and in the facade).
  - F4: the set service's `apiBase` follows `configure`'s rule (`ApiBasePolicy`: https, http in debug only).
  - F5: WorkManager's unique work name and input carry the store's hashed key; the worker maps it back through
    the encrypted index.
  - F6: an expired token with nothing queued is deleted after a run; `forgetAccount` deletes the token and the
    marker, refused while anything is queued (r19).
  - F7: test-only `org.json:json` 20240303 → 20260719 (first patched version of GHSA-ghc9-756g-vrcv, per the
    advisory).
  - Item 8 (strap MACs per account): not done; clearing the id map does not remove the system's associations
    (MB-384).
- Resilience audit of #381 (2026-12-18), each with its guard:
  - RA-1: `SetService` stops through `stopSelfResult(startId)` (`ServiceStopper`), never a bare `stopSelf()`, so a STOP followed
    at once by a START keeps the service (`SetServiceStopTest`, `shadow.nativeLifecycle.test.ts`). Proved on the JVM
    against a fake of Android's rule, not on a device (MB-427).
  - RA-2: CI does not run the Kotlin tests; the step is OPS-717 (owner class (a): `ci.yml`). The local run is recorded
    in the review.
  - RA-3: the four `isSupported` pins and `Outbox.setSignedIn`/`forgetAccount` are on QA-116's dead list (MB-382, MB-383), ceiling 299.
  - RA-4: no Kotlin package string remains in `src/native` (`shadow.authMigration`).
  - RA-6: the 30 s strap-loss grace is armed when the service starts (`StrapLink.armed`), so a strap that never
    connected ends the service; ACL_CONNECTED or a GATT link clears it. The ACL receiver on a real phone is MB-425.
  - RA-7: `OutboxWorker.doWork` catches any exception and retries (`OutboxRunner.runOrRetry`).
  - RA-8: `setEraseToken`, `setSignedIn`, `forgetAccount` and `list` resolve the facade's fallbacks on a store failure.
  - RA-9: the JS F1 test is a pass-through test; the rule is `OutboxSecurityTest`'s.
  - RA-10: the phone-lock state is kept in SharedPreferences (`DeviceLockWatch`), so a lock removed while the process was
    dead is reported at the next resume.
  - RA-11: an unreadable accounts index is reported as `outboxUnreadable { accountId: '*' }`; a work key with no account
    but an existing queue file is a retry, never a success (`OutboxWork.target`). JS half and the unbounded retry: MB-428.
  - RA-12: an unparseable token expiry is an expired token (`needs_sign_in`).
  - RA-14: a service destroyed while still running reports `serviceStopped` `system`.
  - RA-15 (for the contract, MB-426): the N-04 caller of `elapsedRealtime()` must treat `delta < 0`, or a stamp taken in
    another boot, as "lock now": the clock restarts at 0 on every boot. `docs/contracts` is not on this branch.
  - RA-16: real-phone ACL broadcasts, MB-425.
- Resilience audit round 3 (fbb83fe):
  - RA-17 (S1): an unreadable report is kept (encrypted, in the outbox dir, never backed up) until JS takes it with
    `OutboxModule.takeUnreadable` (`OutboxStore.takeUnreadable`: each report once, cleared only by the take); a report made
    with no React instance survives the process. The facade has `takeUnreadable()` (fallback `[]`), on the dead list under
    MB-428 (JS calls it on attach and after each event); the lost-answer residual is MB-431.
  - RA-18 (S2): the start window is `StrapLink.START_GRACE_MS` (60 s) with the reason `strap_never_connected`, apart from the
    30 s drop grace and `system`; N-01 does not have either yet: MB-429.
  - RA-19 (S3): a REFRESH or OFFER_POSTED reaching a stopped service stops it by its start id; `finish` reports
    `serviceStopped` and leaves the foreground only when the service was running.
  - RA-20 (S3): the dead list holds 298 + 1 (`takeUnreadable`) = 299, ceiling 299, the comment arithmetic corrected.
  - RA-21 (S3): `shadow.nativeLifecycleWiring.test.ts` pins the service wiring.
  - RA-22 (S3): the app lock reports a removal seen on the pause too (`observeDeviceLock`).
  - RA-23 (S3): the timers stop late in deep sleep, never early: MB-430.
- Verification (2026-12-18, round 3): Kotlin unit tests 144/144 in 19 suites (a mutation that stops `OutboxStore` keeping its reports
  fails 5); the new `shadow.nativeLifecycleWiring` guard was red on RA-19 (2 cases) and RA-17 before the fixes; the 20 seam
  pins of QA-116 stay red until the integration branch lists them (RA-5).
- Verification (2026-12-18): Kotlin unit tests 111/111 in 18 suites (a mutation of each fix fails 9 of them);
  `npx jest src/native seams.native` 46/46; `tsc` 38 (unchanged).
- Verification (2026-12-17, after the compliance fixes): Kotlin unit tests 94/94 in 16 suites (a mutation of the
  BLUETOOTH_CONNECT gate, the latch's LATE answer and the GATT check fails 5 of them); `compileDebugKotlin` green.
- Verification (2026-12-17, first round): Kotlin unit tests 68/68; `assembleDebug` (x86_64) compiles Kotlin, merges the manifest
  and resources, dexes and builds CMake, then stops at `validateSigningDebug` because the worktree has no untracked
  `debug.keystore` (keystores are out of bounds for this track); full mobile jest: the 5 suites red on
  base are still red, `prodBootstrap` timed out under build load (passes alone), and the live-HR shadow suite was a
  real R-08 regression, fixed in its fixture (062ac43); QA-116 lists 4 more uncalled pins (`isSupported`, MB-382);
  `tsc` 38 errors on both base and branch with the same `node_modules`.

## Blocked

- Device evidence (emulator logcat / Maestro: screen off, offer answered from the lock screen, 30-minute screen-off
  check, MB-097) — not this round.

## Next

- Track 2 wires the UI: the POST_NOTIFICATIONS sheet (N-08), the strap picker, the lock screen, `Secure` per screen.
- "match my body now" needs its contract item (OPS-712, BE-414) before the server side exists.

## Owner (b) at deploy

- None. (Play: the connectedDevice foreground-service declaration and the Health Connect declaration are owner
  work after the build day, ADR-0022.)

## Deviations from the contract

- `NotifTexts.matchBody?` and the `matchBodyRequested` event are additive (BE-414 has no contract item yet).
- `Outbox` native module has one more method, `configure(apiBase)`, called by the facade before the first write
  (BACKEND_URL), so the worker can send without JS. Public facade signatures are unchanged.
- `startSetService` answers `no_strap` without a CompanionDeviceManager association, even with `BLUETOOTH_CONNECT`
  (R-08 makes the association the only way the feed connects); with the association but without
  `BLUETOOTH_CONNECT` on API 31+ it answers `not_allowed` (C1).
- The strap-loss stop waits a 30 s grace for a reconnect before it stops the service (C2): a BLE hiccup is not the
  end of a set. The contract says "stops when the strap disconnects" with no grace; native.md may name it.
- Outbox (security review): the native module gains `setSignedIn(accountId | null)` and `forgetAccount(accountId)`,
  and emits `outboxUnreadable { accountId }`; `list()` without an account is `[]` (the contract had "every
  account"); unique work is `outbox-<hashed key>`, not `outbox-<accountId>`.
- `serviceStopped` reasons are the contract's three (a pause is 'user', the strap lost is 'system') plus 'strap_never_connected'
  (RA-18: the strap did not connect within the 60 s start window; MB-429 amends N-01).
- C7 (channel names from the catalog): `NotificationChannels.ensure(names)` accepts them, but the facade has no
  field for them (`NotifTexts` has none), so channels are still named by id; not done here (the coordinator files
  the row).
- With `DEVICE_CREDENTIAL` allowed, BiometricPrompt shows no negative button, so `texts.cancel` is not shown.
- Signed-out detection for `account_delete`: natively "no erase token for the account"; JS checks sign-in first.
