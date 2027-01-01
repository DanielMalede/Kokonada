# Removals and changes per ruling

**Status:** Proposed · 2026-12-17 · **Index:** [`README.md`](README.md)

The exact code each ruling removes or changes. Every line number was read at `22a0c66` (`origin/main`; the
worktree head `cda41b9` adds only the claim to `WORK_LEDGER.md`). Open PRs move some of these lines: #368, #371 and
#373 edit `biometricHandler.js`, so re-find each anchor by the quoted text, not the number, after they merge.
IDs are `R-nn`. "Proof" names the test that fails before the change and passes after (test first,
`docs/ORCHESTRATOR_FABLE.md` `<iron_law_tdd>`); new test files are named by the owning track's prefix
([`README.md` § Tests](README.md#tests)).

## DEC-208 · the set start comes only from taps, context, styles and direction

| ID | Where (verified) | What goes | Owner | Proof |
|---|---|---|---|---|
| R-01 | `backend/app/sockets/biometricHandler.js:1494-1507` — `const biometricContext = await resolveBiometricContext(userId, state.stableHR);` (1498), "BE-016 (R-A): stored vitals now pull this run's targets toward a physiological band." (1499), `profileShaped = !!biometricContext;` (1500), `biometricContext,` passed to `buildEmotionPlaylist` (1506) | the HR and stored-vitals pull on the emotion run; `resolveBiometricContext` (`:829`) leaves the generation path | track 3 | `backend/tests/set.hrNeverShapes.test.js`: two runs with identical taps, context, styles and direction, one with a live heart rate and stored vitals, one without → identical targets, identical prompt, identical `plan.line` |
| R-02 | `backend/app/sockets/biometricHandler.js:1812` `recalibrateForBand`, its callers `:2226` (live regime change), `:2250`, `:2308`, and the live trigger `:2212` (`liveStateOnlineUpdate(` → regime change) | every HR-driven re-serve of a set | track 3 | `set.hrNeverShapes.test.js`: a band crossing, a regime change and an activity change during a playing set emit no `playlist_*`, write no session playlist, call no provider |
| R-03 | `backend/app/sockets/biometricHandler.js:2497-2522` — `socket.on('request_heart_playlist', …)` ("Listen to your heart") and the heart-rate `else` branch of `generateAndEmitPlaylist` that begins at `:1509` ("The HR branch maps the CURRENT heart rate to a coarse band") | the event and the HR-built set | track 3 | `set.heartEventGone.test.js`: the event is not registered; the server answers no `playlist_*` to it |
| R-04 | `backend/app/services/generation/targetsBuilder.js:103` (`readNightHistory`), `:117` (`translate({ live, baselines, sleep, … })`), `:128-130` (`resolveAffect({ userId, live, baselines, state, sleep, taps, … })`), `:147` (`wellbeingRegulator.apply(targets, affect, …)`) | HR, baselines, sleep, the affect estimate and the regulator as inputs to the start targets. The energy-line planner and the feature store stay (architect F7); their only goal is the chosen line | track 3 | `backend/tests/set.targetsFromChoicesOnly.test.js`: `buildTargets` with live HR, baselines, nights and an affect stub returns the same targets as without them; `healthShaped === false` on every v3 set |
| R-05 | `backend/app/sockets/biometricHandler.js:2543-2566` — `track_skipped`: `_notePlaybackEvent(… { type: 'skip' … })` (2555) and the `skip_loop` regeneration (2559-2566) | skips feeding learning; a whole new set after two skips | track 3 | `backend/tests/learning.neverFromSkips.test.js`: N skips write no `LearningRow`, no `RewardEvent`, and emit no `playlist_*` |
| R-06 | `backend/app/models/PlaylistSession.js:59-60` (`skipCount`, `recalibrated`) and their writers | stored skip and auto-recalibration marks | track 3 | `moment.schema.test.js`: `Moment`/`MomentRow` have no skip field; the writers are gone (grep pin) |

## DEC-207 · before a tap, body data sets only the pebble colour and a body word labelled as an estimate

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-07 | `backend/app/agents/runtime/knowledge/stateTaxonomy.js:87` (`DOMAINS` includes `'stress'`, `'emotional'`), the stress states `:275-309` (`acute-stress` … `recovering-from-stress`), the emotional states `:455-482` (`energized-positive` … `neutral-baseline`); `backend/app/agents/runtime/physiology/affectEngine.js:458` (`stressAxis`) and its use `:641`; `backend/app/controllers/pulseController.js:95-130` (domain, band and state id on the wire) | the HR path no longer resolves any `stress` or `emotional` state, and no state id, domain or confidence reaches a wire or a store. The HR path's only output is `bodyState` (5 closed words) with `estimate: true` (S-15, H-26). Which other domains also leave: OPEN-05 | track 4 | `backend/tests/hrPath.noEmotion.test.js`: for a sweep of heart rates, activities and hours, the HR path never emits a `stress`/`emotional` state, and `/api/pulse/state` and `body_state` carry only the closed body words |

## DEC-211 · any Bluetooth HR device is a strap; Garmin Connect is resting HR only, display only

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-08 | `mobile/KokonadaHealth/src/health/bleHeartRate.ts:58-63` — `startDeviceScan([HR_SERVICE_UUID] …)` then `stopDeviceScan()` and connect to the first result | connect only to the CompanionDeviceManager association (N-05; MB-020) | track 5 | `src/health/__tests__/bleHeartRate.associatedOnly.test.ts`: a scan that sees a stranger's device first connects only to the associated address |
| R-09 | `mobile/KokonadaHealth/src/health/restFallback.ts` (no `dataOrigin` check anywhere in the file), `mapToBackend.ts`, `fetchHistory.ts` | drop Health Connect records whose data origin is Garmin Connect from `biometric_push`, the body word and offers; display only | track 5 | `src/health/__tests__/garminOriginDisplayOnly.test.ts` |
| R-10 | `backend/app/services/wearable/garmin.js:105` (`BACKFILL_TYPES = ['dailies', 'sleeps', 'hrv', 'stressDetails', 'respiration', 'pulseox']`), `:118-131` (`requestSixMonthBackfill`, `now - 182 * 24 * 60 * 60` at `:120`); caller `backend/app/controllers/integrationsController.js:536-538` | request `dailies` only, over 30 days (OPEN-12) | track 4 | `backend/tests/garminScope.restingOnly.test.js`: the backfill requests only `dailies`, window ≤ 30 days |
| R-11 | `backend/app/services/wearable/adapter.js:334-400` `normalizeGarminSummaries`: `sleeps`, `hrv`, `respiration`, `pulseox`, `stressDetails` cases, and in `dailies` the `timeOffsetHeartRateSamples` line (`fromOffsetMap(s.timeOffsetHeartRateSamples, …)`) | keep only `restingHeartRate` from `dailies`; the ADR-0018 fence stays closed (display only) | track 4 | same file: a full Garmin payload of every type normalises to resting HR records only |
| R-12 | `backend/app/models/BiometricLog.js:17` (`enum: ['garmin', 'apple_health', 'health_connect', 'suunto']`) | add `ble_strap` and write the strap as it (BE-031) | track 4 | `backend/tests/biometricLog.bleStrapSource.test.js` |

## DEC-212 · Health Connect: heart rate only, no READ_SLEEP, 30 days

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-13 | `mobile/KokonadaHealth/src/health/config.ts:23` `export const HISTORY_DAYS = 182;` · `mobile/src/health/config.ts:15` `export const HISTORY_DAYS = 182;` | `30` in both | track 5 | `src/health/__tests__/historyDays.test.ts` pins 30 in both trees (a jest test that reads both files) |
| R-14 | `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:15` `READ_SLEEP`; `:14` `READ_HEART_RATE_VARIABILITY`; `:17-19` the "~6-month backfill" comment and `READ_HEALTH_DATA_HISTORY` | remove `READ_SLEEP`; HRV and history per OPEN-11 | track 5 | `scripts/lab/assertManifests.mjs` (exists, J6) extended: the merged manifest has no `READ_SLEEP` |
| R-15 | `mobile/KokonadaHealth/src/health/permissions.ts:9-11,31` (`HeartRateVariabilityRmssd`, `SleepSession`, `RestingHeartRate`, `ReadHealthDataHistory`); `fetchHistory.ts:70-72`; `mapToBackend.ts:87` (sleep stages); `mobile/src/health/permissions.ts:13-16,34`; `mobile/src/health/fetchHistory.ts:45-46` | heart rate only (`RestingHeartRate` per OPEN-11) | track 5 | `src/health/__tests__/permissions.heartRateOnly.test.ts` |
| R-16 | `backend/app/services/wearable/metricStore.js:41-43` (sleep stage mapping) and `backend/app/models/MorningState.js` writers | no sleep is stored (stop writes; drop under an approved plan, owner (b)) | track 4 | `backend/tests/hrPath.noSleep.test.js` |

## DEC-213 · learning ledger; withdrawal keeps learning from taps, answers and steer

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-17 | `backend/app/sockets/biometricHandler.js:2533-2541` (`playback_event` → `_notePlaybackEvent`), `backend/app/agents/runtime/learning/feedbackLoop.js`, `backend/app/services/learning/rewardDispatch.js`, `backend/app/workers/rewardIngest.worker.js`, writers of `RewardEvent` and `PersonalWeights` | no write to the old stores; the ledger (D-05) replaces them (ADR-0019) | track 3 | `backend/tests/learning.ledgerOnly.test.js`: a full set with steer and answers writes `LearningRow`s and nothing to `rewardevents`/`personalweights` |
| R-18 | `backend/app/services/privacy/consent.js:173` (`purgeUserJobs`) and `:182` (`purgeLearnedPersonalization`) | narrowed: the withdrawal keeps erasing the **legacy** `RewardEvent`/`PersonalWeights` (HR-derived) until they are dropped (OPEN-04), and **never** touches `LearningRow` | track 4 | `backend/tests/withdraw.keepsLedger.test.js`: after a withdrawal, every `LearningRow` survives, every `src:'hr'` `MomentRow` in every moment is gone |
| R-19 | `docs/adr/0015-withdrawal-erases-learned-personalization.md` status line | superseded for the learning part by ADR-0019 | Phase 0 (this PR) | — |

## DEC-215 · Groq receives only taps, context and styles; journal words never leave the phone

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-20 | `backend/app/services/geminiEngine.js:182` `const intent = extractIntent(textPrompt);` and `:188-191` (`intentLine`, "Derived listener intent"); `:279-280` (same in the second builder) | no note-derived tags in any prompt | track 3 | `backend/tests/groqPrompt.inputsOnly.test.js` (track 3) and `backend/tests/groqEgress.guard.test.js` (track 4): the outbound body contains only taps, `contextKey`, `styles`, `excludeStyles` and fixed instructions |
| R-21 | `backend/app/services/geminiEngine.js:200-204` (`tempoBaseline`, `energy`, `valence`, `acousticness` from the Spotify-derived music profile), `:173-177` mood `allow_genres` as "Top genres" | not sent; the 15 style keys replace the genre list | track 3 | same |
| R-22 | `backend/app/services/geminiEngine.js:350-360` `_inferArtistGenresBatch` (artist names to the LLM), callers `backend/app/services/musicProfileService.js:587` and `backend/app/services/discovery/globalIngest.js:28` | no artist names to the LLM | track 3 | same, plus a structural pin that `inferArtistGenres` has no caller |
| R-23 | `mobile/KokonadaHealth/src/net/socketClient.ts:558-563` (`textPrompt: finalizePrompt(intent.textPrompt)` in `emotion_update`) | the phone sends no note; journal words stay in Keystore-backed local storage | track 2 | `src/net/__tests__/noNoteOnWire.test.ts` |
| R-24 | `backend/app/sockets/biometricHandler.js:1310` (`contextPrompt: keepNote ? note : ''`), `:1504` (`textPrompt: note || null`); `backend/app/controllers/sessionsController.js:69` | the server drops `textPrompt` unread and stores no note; purge of notes already stored: OPEN-22 (owner (b)) | track 3 | `groqPrompt.inputsOnly.test.js` + `moment.noJournalField.test.js` |
| R-25 | `backend/app/services/chipActivities.js:7` (`'winding down'`), `mobile/KokonadaHealth/src/experience/generate/activities.ts:16` | the context list is `resting, walking, running, workout, commuting` (spec r20 removed "לפני שינה"; OPEN-25) | track 3 (server) · track 2 (app) | `set.contextKeys.test.js` |

## DEC-210 · HR offers (counted when shown, one gate, lock screen, flag)

| ID | Where | What changes | Owner | Proof |
|---|---|---|---|---|
| R-26 | #373 (`fix/biometric-tap-to-change`, not on `main`): `mix_offer`, `BIOMETRIC_AUTO_SWAP` | not merged as is; superseded by S-09…S-13 and by R-02 (OPEN-14) | track 4 | — |
| R-27 | `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml` (no `POST_NOTIFICATIONS`, `FOREGROUND_SERVICE*`, `<service>`) | add per N-06 | track 5 | `assertManifests.mjs` extended |

## DEC-218 · design rules (no vibration, one primary, equal erase buttons, 48 dp)

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-28 | `mobile/KokonadaHealth/package.json:27` `"react-native-haptic-feedback": "^3.0.0"`; `mobile/KokonadaHealth/src/design/haptics.ts` and its importers under `src/design/**` | track 1 removes the dependency and turns `haptics.ts` into a no-op module with the same exports; track 2 removes the remaining call sites in `src/app/ports/onboarding.ts` and `src/app/ports/session.ts`; a later custodian batch deletes the shim | track 1, then track 2 | `src/design/__tests__/noVibration.test.ts`: no module imports `react-native-haptic-feedback`, no call reaches `Vibration` |

## Account and security (track 6; the DEC is OPEN-18)

| ID | Where (verified) | What changes | Owner | Proof |
|---|---|---|---|---|
| R-29 | `backend/app/middleware/auth.js:54-56` (Bearer `verified(token)` with no `typ` check); `backend/app/sockets/index.js:40-56` | accept only `typ:'access'` with `ep === User.authEpoch` (BE-124) | track 6 | `backend/tests/auth.typedTokens.test.js`: every token type is refused by every route not in its row (http.md § Tokens) and by the socket |
| R-30 | `backend/app/controllers/authController.js:99-104` (`signToken({ userId })`, 7-day legacy path; `backend/app/utils/jwt.js:10-15`) | removed; mobile sessions only | track 6 | `auth.noLegacySevenDay.test.js` |
| R-31 | `backend/app/controllers/authController.js:71-78` (`pushTokens`), `backend/app/models/User.js:79` | removed (no FCM) | track 6 | `auth.noPushTokens.test.js` |
| R-32 | `backend/app/routes/auth.js:22` (`DELETE /account`), `:24` (`GET /account/export`) | require step-up or the erase-token rules (H-47, H-49) | track 6 | `auth.sensitiveRoutes.test.js` |
| R-33 | `backend/app/services/auth/tokenService.js:60` `revokeAllForUser` (never called) | called by every epoch bump | track 6 | `auth.revokeOthers.test.js`: after H-42 the other device's refresh fails with `SESSION_REVOKED` and its socket gets `auth_revoked` |
| R-34 | `backend/app/routes/auth.js:12` `POST /apple` | removed (Android only) once the DEC exists (OPEN-18) | track 6 | `auth.noApple.test.js` |
