# Contracts for the one-day parallel build (wire v3)

**Status:** Proposed · 2026-12-17 · Phase 0 of [`docs/build-plan/build-plan.md`](../build-plan/build-plan.md)
**Base:** `origin/main` `22a0c66`. Paths below were checked against that tree; "new" means it does not exist there.

Six tracks build in parallel from these files. A track builds exactly what its rows say, in the paths the
ownership map gives it, and nothing else. Where these files and the prototype or the spec disagree, the rulings
(DEC-207 to DEC-218) win, then these files, then `docs/build-plan/dev-spec.md` rounds 15–20, then the prototype.
An open choice is an `OPEN-nn` item below: build the recommendation unless the owner rules otherwise.

| File | What it fixes |
|---|---|
| [`http.md`](http.md) | every new or changed HTTP route (`H-nn`) and the token types |
| [`socket.md`](socket.md) | every socket.io event (`S-nn`), ordering, idempotency, versioning against wire v2 |
| [`data-model.md`](data-model.md) | collections, fields, indexes, retention (`D-nn`), with the T4/T5 marks |
| [`native.md`](native.md) | what the Android layer exposes to JS (`N-nn`) |
| [`parameters.md`](parameters.md) | every number as a named constant (`P-nn`) |
| [`removals.md`](removals.md) | the code each ruling removes or changes (`R-nn`), with verified lines and the proving test |
| `tokens/` | the Pebble & Glass token file (written by another Phase 0 agent; input to track 1) |
| ADRs | [0019](../adr/0019-learning-ledger.md) learning ledger · [0020](../adr/0020-moment-split.md) moment split · [0021](../adr/0021-hr-offer-contract.md) HR offers · [0022](../adr/0022-android-background-runtime.md) Android background runtime |

## Versioning

- **Socket:** wire v2 is `main` since #362; these contracts are **wire v3**. Additive optional fields never bump;
  a removal, a rename, a changed meaning or a new required field bumps to v4, and the server keeps the previous
  handlers one release. Details: [`socket.md` § Versioning](socket.md#versioning-against-playlist-wire-v2-362).
- **HTTP:** the repo has no `/v1` prefix (`backend/app/index.js:109-115`); routes stay under `/api` (OPEN-30). The
  same additive rule applies to response bodies; a breaking change is a new route, and the old one stays one release.
- **Contracts:** a change to any `docs/contracts/*.md` after Phase 0 is a PR of its own, reviewed by `architect`,
  that names every track it affects. A track never edits these files.

## Vocabularies

Frozen in `backend/app/contracts/wire.js` and `mobile/KokonadaHealth/src/net/wire.ts` (seams SM-5, SM-7). A value
outside the list is refused, never coerced.

| Name | Values | Source |
|---|---|---|
| `planDir` | `auto` `stay` `down` `up` | prototype `DIRS` |
| `setLenMin` | `20` `40` `60` | prototype `[20,40,60]` |
| `variety` | `very_close` `close` `middle` `varied` `very_varied` | "כמה גיוון" (dev-spec round 20; prototype `ADV`, same order, left to right); default `middle` |
| `steerDir` | `softer` `livelier` | "רך יותר / חי יותר" |
| `offerDir` | `softer` `livelier` `slower_rise` | DEC-210; `slower_rise` = "לעלות לאט יותר" |
| `offerKind` | `mid` `start` | |
| `offerSurface` | `card` `notif` `lock` | |
| `contextKey` | `resting` `walking` `running` `workout` `commuting` | `chipActivities.js:7` minus `winding down` (OPEN-25) |
| `styleKey` | `pop` `rock` `indie` `elec` `hiphop` `rnb` `jazz` `class` `amb` `folk` `isr` `mizr` `latin` `metal` `world` | prototype style map; spec r16 (15 styles) |
| `fit` | `yes` `partial` `no` | |
| `reason` | `too_soft` `too_lively` `not_style` | "רך מדי / חי מדי / לא הסגנון" |
| `bodyState` | `quiet` `active` `slowed` `brisk` `steady` | prototype `BODYW` / `BODYM` (שקט, פעיל, מואט, זריז, יציב) |
| `hrSource` | `ble_strap` `health_connect` | DEC-211 (Garmin Connect never) |
| `baselineCompare` | `near` `slightly_above` `above` `below` | H-26 |
| `playback` | `playing` `paused` `ext_paused` | |
| `boundaryCause` | `natural` `skip` `previous` (never stored) | |
| `setEndReason` | `completed` `user_stopped` `pause_timeout` (phone) · `other_phone` `session_revoked` `account_deleted` (server) | |
| `momentRowKind` | `steer` (user) · `offer_accepted` `offer_declined` `offer_unanswered` `start_offer_accepted` `start_offer_declined` `source_lost` `strap_settled` `body_state` (hr) | |
| `outboxKind` | `consent_withdraw` `moment_delete` `account_delete` | |
| `tokenTyp` | `access` `connect` `oauth_state` `reset` `stepup` `offer` `erase` | |

## App rules for tracks 1 and 2 (`A-nn`)

| ID | Rule | DEC | Track |
|---|---|---|---|
| A-01 | AI notice. Onboarding: "שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות." The set screen: the same sentence, plus, only while `body_state` is non-null, "הצבע והמילה בחלוק הם הערכה אוטומטית של מצב הגוף לפי הדופק." English: OPEN-26 | DEC-216 | 2 |
| A-02 | Splash: shown until the app is ready, at least 600 ms, at most 1500 ms (P-19); 200 ms under reduced motion | DEC-217 | 2 |
| A-03 | Pebble & Glass tokens replace Abyss; one primary button per screen (ivory fill); selected = outline + translucent fill; every erasure dialog has equal cancel and delete buttons and "אי אפשר לשחזר"; every hit box 48 dp (a 40 dp pill is drawn inside a 48 dp `Pressable`, never `hitSlop`, developer F16); no vibration (R-28); legal screens never mood-tinted | DEC-218 | 1 (tokens, components), 2 (screens) |
| A-04 | Before a tap the pebble shows only the body colour and the body word with an estimate label (S-15); an emotion word appears only after the user's own tap | DEC-207 | 2 |
| A-05 | The phone keeps no plan state of its own: it renders `NextPlan` (H-01) and the frozen `plan` (S-02); "לנסות שוב" resends `set_start`; one-shot choices clear only from the `set_playing` ack | DEC-209 | 2 |
| A-06 | One string key per offer, used by the card and passed to the notification (`NotifTexts`, N-01); the card keeps "רך יותר / חי יותר" available under it (developer F10) | DEC-210 | 2 |
| A-07 | Journal words stay on the phone (Keystore-backed MMKV) and are never sent (R-23); FLAG_SECURE on the screens N-03 names | DEC-215 | 2 |
| A-08 | The withdrawal sheet and the consent notice stop promising that withdrawal "also erases what the app has learned about your taste" (the promise quoted at `backend/app/services/privacy/learningErasure.js:12-14`); they say heart-rate-derived learning is erased and learning from taps, answers and steer stays, with the reset in "מה Kokonada למדה". Legal copy: owner (c), OPEN-31 | DEC-213 | 2 (copy), 4 (comment and behaviour in `learningErasure.js`) |
| A-09 | "כמה גיוון" (`persistent.variety`, D-06): the phone renders the value H-01 returns and never keeps its own copy (A-05). **When GET has no `variety` (an older server) the control is hidden and the key is never sent**: an older server refuses an unknown key with 400 on every plan save. It is shown but disabled, with a note, when the server cannot be reached; nothing is queued. It acts on the next set only: the value is frozen into the plan at `set_start` (D-02) and a later edit never reaches a set that is pending or playing. The five steps are the shared stepped bar (a radiogroup of five 48 dp radios, as the prototype draws it); above 130% text they are five radio rows. Two quick presses keep the last one: the second save waits for the first and is sent with the fresh `planVersion`. A failed save returns to the saved step and says so. | owner 2026-12-23 (dev-spec line 211) | 2 |

## Seams (Phase 0.5, before the tracks branch) — OPEN-15

Tracks merge in the order 1, 3, 4, 6, 5, 2, but track 4 consumes track 6's typed tokens and track 6 consumes
track 5's outbox. To keep every track independent, one small PR lands these files on `main` before Phase 1, each
with the exact signature below and a minimal working body. After it merges, each file has one owner.

| ID | File (all new unless noted) | Signature | Owner after |
|---|---|---|---|
| SM-1 | `backend/app/routes/mounts.d/{set,offers,account}.js` + static requires of exactly those three files in `backend/app/index.js` (exists); no computed `require` (the YouTube seal guard, `backend/tests/youtubeTokenWriters.structural.test.js`, check (d)) | each of the three exports an array of `{ path, router }`, mounted in the order set, offers, account under `/api`; a track adds its routers to its own file, which may `require` further router files by literal path | the seams PR (loader); `set.js` track 3, `offers.js` track 4, `account.js` track 6 (each rescopes to its file after the seams merge) |
| SM-2 | `backend/app/sockets/handlers.d/{set,offers,account}.js` + static requires in `backend/app/sockets/index.js` (exists); the handshake reads `auth.wire` | each of the three exports an array of `register(socket, deps)` functions | the seams PR (loader); `set.js` track 3, `offers.js` track 4, `account.js` track 6 |
| SM-3 | `backend/app/services/set/setBus.js` | EventEmitter + event-name constants ([`socket.md` § setBus](socket.md#setbus-in-process-seam-not-on-the-wire--track-3-owns-track-4-subscribes)) | track 3 |
| SM-4 | `backend/app/services/auth/typedTokens.js` and `backend/app/middleware/requireToken.js` | `signTyped(typ, claims, ttlSec)`, `verifyTyped(token, allowedTyps)`, `requireToken(...typs)`; the seam accepts a legacy access JWT without `typ` until track 6 flips it | track 6 |
| SM-5 | `backend/app/config/features.js` (`HR_OFFERS_ENABLED`, `EMAIL_ACCOUNTS_ENABLED`, both default false); `backend/app/contracts/wire.js` (vocabularies); P-14 to P-16 in `backend/app/config/retention.js` (exists; T5, owner (b)); the two flags in `backend/.env.example` (exists) | frozen constants | features.js, retention.js: track 4 · wire.js: track 3 (changes only by a contract bump) |
| SM-6 | `mobile/KokonadaHealth/src/native/{index,background,outbox,secure,appLock,strap}.ts` | the N-01 to N-05 signatures with JS fallbacks (`isSupported() === false`) | track 5 |
| SM-7 | `mobile/KokonadaHealth/src/net/wire.ts` (S- and H-01…H-27 payload types) and `mobile/KokonadaHealth/src/auth/wire.ts` (H-30…H-53) | TypeScript types only | track 2 and track 6 |
| SM-8 | `backend/app/services/account/ageBand.js` | `isMinorAt(userId, date) → Promise<boolean>`; the seam returns `false` (OPEN-23) | track 6 |

Interfaces a track ships for another (merge order already puts the provider first):
- track 3 → track 4: `backend/app/repositories/momentRepo.js` exports `appendRow({ userId, momentId, src:'hr', kind, d, atTrack, bodyState, key? })` (one row per `key` in a moment),
  `dropHrRow({ userId, momentId, key })` → `{ deleted }`,
  `eraseHrRows({ userId, before })` → `{ deleted }`, `mirrorOffers(momentId, { shownCount, declinedDirs, lastShownAtTrack })`;
  `services/set/setEngine.js` subscribes to `setBus 'line_shift'` and exports `applyHrShift(shift)` → `{ ok: true, … }` or `{ ok: false, code }`.
- track 6 → track 2: `src/auth/authSession.ts` exports `handleRevoked(reason)` for `auth_revoked` (S-17).
- track 5 → track 2: the `src/native/*` facades (SM-6). Track 6 calls `Outbox.setEraseToken` through the same seam.

## Track ownership map

A track edits only its paths. A file not listed belongs to no track: a need to change it goes into
`docs/build-plan/progress/<track>.md` as "blocked: needs <file>" and the orchestrator decides (and `node
scripts/coord/coord.js rescope` records it). `TASKS.md` and `WORK_LEDGER.md` change only through
`scripts/coord/coord.js`. Each track writes its own `docs/build-plan/progress/<track>.md` (new).

### Track 1 · design tokens and components (mobile) — DEC-218 · A-03, R-28

| Owns | Exists? |
|---|---|
| `design-tokens/**` — adds `design-tokens/pebble.tokens.json`, built from `docs/contracts/tokens/` (read only) | dir exists; file new |
| `mobile/KokonadaHealth/src/design/**` (`v2/tokens/*.generated.ts`, `v2/components/**`, `lab/**`, `haptics.ts` → no-op shim, `tokens.ts`, `theme.ts`) | exists |
| `mobile/KokonadaHealth/scripts/brand/**`, `scripts/lint/**`, `tools/eslint-plugin-kokonada/**`, `eslint.design-system.js` | exist |
| `mobile/KokonadaHealth/assets/**` (fonts, brand, bootsplash images) | exists |
| `mobile/KokonadaHealth/android/app/src/main/res/**` except `values/strings.xml`, `xml/**` and `drawable/ic_notification*` (launcher, splash, colours, styles) | exists |
| `mobile/KokonadaHealth/package.json`, `package-lock.json` — **sole owner of mobile JS dependencies** | exist |

Must not touch: `src/pages`, `src/app`, `src/state`, `src/navigation`, `src/net`, `src/native`, `src/auth`,
`src/health`, `src/i18n`, `android/**` outside the resources above, `backend/**`.
Open PRs: **#370** (DEC-206 Pebble & Glass, docs only) — build **on** its content; it should merge before Phase 2.
**#359** (`test/v2-full`: 66 files in `src/design/v2`, 66 in `src/design/lab`, `design-tokens/base.tokens.json`,
launcher and splash resources) — build **around** it: start from `main`, read #359 for component logic worth
keeping, never merge the branch (it is a draft integration branch never meant for `main`). **#345, #352** (G8
captures on `src/design/lab`) — around; they will conflict and should be closed or redone after track 1.

### Track 2 · screens and state (mobile) — DEC-207, 209, 210, 213, 214, 215, 216, 217, 218 (UI) · A-01…A-07, R-23, R-25 (app)

| Owns | Exists? |
|---|---|
| `mobile/KokonadaHealth/src/pages/**` except `src/pages/account/**` | exists (only `P1/` on main) |
| `src/app/**`, `src/state/**`, `src/navigation/**`, `src/splash/**`, `src/onboarding/**`, `src/experience/**`, `src/legal/**` (copy changes are owner (c)) | exist |
| `src/i18n/**` — every string except the account pages' | exists |
| `src/net/socketClient.ts`, `playlistReady.ts`, `serverWait.ts`, `socketFactory.ts`; `src/net/wire.ts` (SM-7), new `src/net/{setClient,offerClient,momentsApi,learnedApi}.ts` | first four exist; rest new |
| `mobile/KokonadaHealth/App.tsx`, `index.js` | exist |
| `mobile/KokonadaHealth/modules/spotify-remote/**` (the player) | exists |
| `mobile/KokonadaHealth/e2e/maestro/**` — the Maestro ports of `docs/build-plan/tests/*.js` | new |

Must not touch: `src/design/**` (consume), `src/native/**` (consume), `src/auth/**`, `src/pages/account/**`,
`src/net/apiClient.ts`, `src/storage/**`, `src/health/**`, `android/**`, `package.json`, `backend/**`.
Open PRs: **#359** — around (read page logic from it; the v3 state machine replaces its adapters). **#374**
(`feat/spotify-premium-only`: `src/experience/player/spotifyController.ts`, `src/app/ports/playback.ts`,
`modules/spotify-remote`) — build **on** it: Premium is required from the start (spec r20); merge it before track 2
branches, or rebase onto it.

### Track 3 · set and learning (backend) — DEC-208, 209, 213, 215 · ADR-0019, ADR-0020 · S-01…S-08, S-14 handler, H-01…H-11, D-01…D-07 (set keys), R-01…R-06, R-17, R-20…R-22, R-24, R-25

| Owns | Exists? |
|---|---|
| `backend/app/sockets/biometricHandler.js` — **the only track that edits it** | exists |
| `backend/app/sockets/handlers.d/set.js` | new |
| `backend/app/services/set/**` (`setBus.js` from SM-3, `setEngine.js`, `planSnapshot.js`, `line.js`, `nextPlan.js`, `params.js`) | new |
| `backend/app/services/generation/**`, `backend/app/agents/runtime/translation/**`, `agents/runtime/delivery/**`, `agents/runtime/learning/**`, `backend/app/services/learning/**` (adds `ledger.js`, `fold.js`, `facets.js`) | exist (new files inside) |
| `backend/app/services/geminiEngine.js`, `moodDescriptors.js`, `chipActivities.js`, `musicProfileService.js` (the `inferArtistGenres` call only), `services/discovery/globalIngest.js` (same), `services/selection/**`, `playlistMixer.js` | exist |
| `backend/app/models/{Moment,MomentRow,MomentTracks,LearningRow,NextPlan}.js`; `PlaylistSession.js`, `RewardEvent.js`, `PersonalWeights.js` (stop writes) | new; last three exist |
| `backend/app/repositories/{momentRepo,learningRepo,nextPlanRepo}.js`; `rewardRepo.js`, `personalWeightsRepo.js` | new; last two exist |
| `backend/app/controllers/{setsController,momentsController,learnedController}.js`; `sessionsController.js` (legacy) | new; last exists |
| `backend/app/routes/mounts.d/{plan,sets,moments,learned}.js` | new |
| `backend/app/contracts/wire.js` (after SM-5) | new |
| `backend/app/workers/{rewardIngest,sessionTrim}.worker.js` | exist |

Must not touch: `services/privacy/**`, `services/wearable/**`, `services/offers/**`, `services/body/**`,
`agents/runtime/physiology/**`, `agents/runtime/knowledge/**`, `services/biosonic/**`, `services/auth/**`,
`services/spotify.js`, `spotifySessionPlaylist.js` (only through #371), `controllers/{consent,pulse,auth,integrations}Controller.js`,
`middleware/**`, `sockets/index.js`, `backend/app/index.js`, `models/{User,ConsentRecord,BiometricLog,VitalSample}.js`.
Open PRs: **#371** (`fix/spotify-feb2026-endpoints`: `spotify.js`, `spotifySessionPlaylist.js` to `/items`,
`biometricHandler.js`) — build **on** it: rewriting the provider playlist two tracks ahead needs `/items`; merge it
first. **#368** (`fix/be377-spotify-marked-disconnect`: `biometricHandler.js`, `sessionsController.js`,
`spotify.js`, `providerSelect.js`) — build **on** it (merge first), else track 3 conflicts on two owned files.
**#373** (`fix/biometric-tap-to-change`: `biometricHandler.js`, `mix_offer`, `BIOMETRIC_AUTO_SWAP`) — **around**:
do not merge it; R-02 removes the serve it switches off (OPEN-14). **#366** — around (no owned file).

### Track 4 · offers and privacy (backend) — DEC-207, 210, 211, 212, 213 (withdrawal side), 214, 215 (guard) · ADR-0021 · S-09…S-13, S-15, S-16, S-19, H-20…H-27, D-07 (offer keys), D-08, D-09, D-16 (sleep), D-17, R-07, R-10…R-12, R-16, R-18, R-26

| Owns | Exists? |
|---|---|
| `backend/app/services/offers/**` (`offerEngine.js`, `gate.js`, `hrTrigger.js`, `offerStore.js`, `params.js`) | new |
| `backend/app/services/body/bodyState.js` | new |
| `backend/app/sockets/handlers.d/offers.js`; `backend/app/routes/mounts.d/{offers,features}.js` | new |
| `backend/app/services/privacy/**` (consent, erasure, learningErasure, sessionHealth*, userDataExport, orphanSweep) | exists |
| `backend/app/services/wearable/**` (`garmin.js`, `adapter.js`, `garminIngest.js`, `metricStore.js`) | exists |
| `backend/app/agents/runtime/physiology/**`, `agents/runtime/knowledge/stateTaxonomy.js`, `knowledge/explain.js`, `backend/app/services/biosonic/**` | exist |
| `backend/app/controllers/{consentController,pulseController}.js`; `integrationsController.js` **lines 530-545 only** (the Garmin backfill call) | exist |
| `backend/app/routes/{consent,pulse}.js` | exist |
| `backend/app/models/{BiometricLog,VitalSample,ConsentRecord,MedicalProfile,MorningState}.js` | exist |
| `backend/app/queues/userJobPurge.js`, `workers/{stateVector,dailyAnalysis,biometricBuffer}.worker.js` | exist |
| `backend/app/config/features.js`, `backend/app/config/retention.js` (after SM-5; T5, owner (b)) | new / exists |

Must not touch: `biometricHandler.js` (subscribe to `setBus 'hr_sample'` instead), `services/generation/**`,
`geminiEngine.js` (own only the egress guard test, OPEN-16), the track 3 models (write through `momentRepo`),
`services/auth/**`, `middleware/**` (use `requireToken` from SM-4).
Open PRs: **#373** — around; `offer_candidate` replaces `mix_offer` (OPEN-14). **#366**
(`spotifyRevocation.js`, `integrationsController.js`, workers) and **#368** — merge first; track 4 touches
`integrationsController.js` only at the Garmin lines.

### Track 5 · Android native (Kotlin, health lane) — DEC-210, 211, 212, 214 · ADR-0022 · N-01…N-08, R-08, R-09, R-13…R-15, R-27

| Owns | Exists? |
|---|---|
| `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`, `android/app/build.gradle`, `android/app/proguard-rules.pro` | exist |
| `android/app/src/main/java/com/kokonadahealth/{background,outbox,security,strap}/**`; `MainActivity.kt`, `MainApplication.kt` (module registration, FLAG_SECURE hook, `configChanges`) | packages new; two files exist |
| `android/app/src/main/res/xml/**` (`data_extraction_rules.xml`), `res/drawable/ic_notification*.xml` | new |
| `mobile/KokonadaHealth/src/native/**` (after SM-6) | new |
| `mobile/KokonadaHealth/src/health/**` (`config.ts`, `permissions.ts`, `fetchHistory.ts`, `bleHeartRate.ts`, `restFallback.ts`, `mapToBackend.ts`, `healthConnect.ts`, `liveHr*.ts`) | exists |
| `mobile/src/health/**` (the legacy tree's `config.ts`, `permissions.ts`, `fetchHistory.ts`) | exists |
| `mobile/native-snippets/**`, `mobile/KokonadaHealth/scripts/lab/assertManifests.mjs` | exist |

Must not touch: `res/values/strings.xml` (J18, owner (c): notification strings come from JS), the rest of
`res/**` (track 1), `modules/spotify-remote/**` (track 2), `package.json`, `src/pages`, `src/app`, `src/state`.
Open PRs: **#359** edits `MainActivity.kt`, `android/app/build.gradle` and launcher/splash resources — around.
**#374** edits `modules/spotify-remote/**` only — no overlap.

### Track 6 · account and security (backend + mobile) — BE-124; the email-account ruling (OPEN-18) · H-30…H-53, S-17, S-18, handshake, D-10…D-15, R-29…R-34

| Owns | Exists? |
|---|---|
| `backend/app/services/auth/**` (`passwordAuth.js`, `tokenService.js`; new `typedTokens.js` after SM-4, `codes.js`, `stepUp.js`, `emailChange.js`, `devices.js`, `params.js`) | exists |
| `backend/app/services/mail/**`, `backend/app/services/account/**` (after SM-8) | new |
| `backend/app/controllers/authController.js`, `backend/app/routes/auth.js` | exist |
| `backend/app/middleware/{auth,rateLimiter,requireToken}.js` | first two exist |
| `backend/app/utils/{jwt,tokenDenylist,timingSafeEqual,redact}.js` | exist |
| `backend/app/models/{User,Identity,RefreshToken}.js`; new `Device`, `AuthCode`, `EmailChange`, `DeletionReceipt` | exist / new |
| `backend/app/index.js`, `backend/app/sockets/index.js` (loaders from SM-1, SM-2) | exist |
| `backend/package.json`, `backend/package-lock.json` — sole owner of backend dependencies | exist |
| `mobile/KokonadaHealth/src/auth/**`, `src/net/apiClient.ts`, `src/storage/**`, `src/pages/account/**` (sign-in, email, code, reset, change password, change email, step-up, sessions; strings in `src/pages/account/copy/`) | first three exist; pages new |

Must not touch: `services/privacy/**` (track 4 calls the erase-token rules through `requireToken`), the socket
handler files of tracks 3 and 4, `src/pages/**` outside `account/`, `src/navigation/**` (track 2 mounts the account
route table `src/pages/account/routes.ts`).
Open PRs: none of the listed PRs touch these files. #369 (`.claude/settings.json`) is unrelated.

### Shared files nobody owns during Phase 1

`backend/.env.example` (written once by SM-5) · `docs/contracts/**` (contract PRs only) · `docs/adr/**` ·
`docs/design-v2/**` (the DEC agent) · `docs/store/**`, `docs/PRIVACY_DECLARATIONS.md` (owner (c), after the build)
· `TASKS.md`, `WORK_LEDGER.md` (coord script) · `backend/scripts/**` (J17, owner (b)).

## Tests

New test files are named by the owning track's prefix, so two tracks never create the same file:
track 1 `mobile/KokonadaHealth/src/design/**/__tests__/` · track 2 `src/{pages,app,state,net,experience}/**/__tests__/` and
`e2e/maestro/` · track 3 `backend/tests/{set,plan,moment,learning,groqPrompt}.*.test.js` · track 4
`backend/tests/{offer,gate,bodyState,hrPath,withdraw,garminScope,groqEgress,biometricLog}.*.test.js` · track 5
`src/health/__tests__/`, `src/native/__tests__/`, `android/app/src/test/**` · track 6
`backend/tests/auth.*.test.js`, `src/auth/__tests__/`, `src/pages/account/**/__tests__/`. A track edits an
existing test only when its subject file is one the track owns. Never skip, disable or loosen a test.

## Traceability: every ruling → contract items → tracks

| Ruling | Contract items | Tracks |
|---|---|---|
| DEC-207 body data before a tap | S-14, S-15, H-26, D-03 (`body_state`), R-07, A-04 | 4, 2 |
| DEC-208 set start without HR | S-01, S-02, D-02, R-01…R-04 | 3, 2 |
| DEC-209 energy line, frozen snapshot, one-shot | D-02, D-06, D-07, S-01…S-08, H-01…H-03, P-06…P-09, P-29, A-05 | 3, 2 |
| DEC-210 HR offers | ADR-0021, S-09…S-13, S-16, H-20…H-22, H-46, N-01, D-01 `offers`, D-07, P-01…P-05, P-10, P-30, R-26, R-27, A-06 | 4, 5, 2, 6 (offer token) |
| DEC-211 strap / Garmin | N-05, N-07, D-09, R-08…R-12 | 5, 4 |
| DEC-212 Health Connect | N-06, N-07, D-08 (categories), P-20, R-13…R-16 | 5, 4 |
| DEC-213 learning ledger | ADR-0019, ADR-0020, D-01, D-03, D-05, H-05…H-11, R-05, R-06, R-17, R-18, A-08 | 3, 4, 2 |
| DEC-214 offline withdrawal and deletion | N-02, H-08, H-25, H-45, H-47, D-08, S-16 | 5, 4, 6, 2 |
| DEC-215 Groq inputs, journal words | S-01, R-20…R-25, A-07 | 3, 4 (guard), 2 |
| DEC-216 AI notice | A-01 | 2 |
| DEC-217 splash | A-02, P-19 | 2 |
| DEC-218 design rules | A-03, R-28, `tokens/` | 1, 2 |
| Account and security (no DEC yet, OPEN-18) | H-30…H-53, S-17, S-18, D-10…D-15, R-29…R-34 | 6 |

Every `H-`, `S-`, `D-`, `N-`, `P-`, `R-` and `A-` item names its owning track in its own file.

## OPEN

Each item names the sources that disagree, the options, and the recommendation to build unless the owner rules otherwise.

| ID | Question | Options | Recommendation |
|---|---|---|---|
| OPEN-01 | Learning retention clock. Spec :330 and :775 say "365/90 יום מהשימוש האחרון"; the ideas doc and architect F1 say each row expires on its own. | (i) per row from its moment; (ii) sliding from the last use; (iii) hybrid | (i): exact, explainable, a TTL does it. Copy: "כל שורה ש־Kokonada למדה נמחקת 365 יום אחרי הרגע שממנו נלמדה (90 יום עד גיל 18)." (owner (c)) |
| OPEN-02 | At 18, rows written at 16–17. Spec r19: "הלמידה נשמרת מעכשיו 365 יום". | keep their 90-day expiry; extend to 365 | keep 90 ("מעכשיו" = new rows only) |
| OPEN-03 | "לשכוח שורה" on an aggregated row. | delete that facet's rows in every moment; delete every moment's rows that fed it; a tombstone | delete the facet's rows (`deleteMany({ userId, facetKey })`): exact, no over-forgetting |
| OPEN-04 | Retiring `RewardEvent` / `PersonalWeights`. | stop writes and drop under an approved plan; migrate into the ledger | stop writes now (track 3); keep the withdrawal purge of them (track 4) until an owner (b) plan drops both collections; no migration (their rows are HR-keyed) |
| OPEN-05 | The body word: where it is computed, and which taxonomy domains leave the HR path. The ruling names stress and emotional. | server pure function vs on the phone; remove stress + emotional only vs also focus and rhythm | server (`services/body/bodyState.js`, from live HR vs the personal resting HR and the context); the HR path keeps only `rest` and `movement` mapped to the five body words, since focus and rhythm are mind or clock inferences |
| OPEN-06 | What the erase token may do. Spec r11 :682: after sign-out only the withdrawal is sent; architect F6: withdraw, delete moment, delete account. | withdraw only; all three | withdraw always; moment and account deletion only while the device is the active, signed-in device (so the native worker needs one token, and a signed-out or stolen phone can only withdraw) |
| OPEN-07 | A queued withdrawal of an older grant when a newer grant exists. Architect F6: erase body data with `createdAt ≤ clientAt`. | ≤ `clientAt`; before the newer grant's `grantedAt` | before the newer grant's `grantedAt`: also covers data taken under the old grant after `clientAt`; the newer grant stays (owner (b)/(c) to confirm) |
| OPEN-08 | Late-change cutoff before a track ends. Architect F8: 15 s; developer F12: 10 s. | 10; 15 | 15 s as `LATE_CHANGE_CUTOFF_S`, with a spike row to measure the App Remote buffer lead |
| OPEN-09 | Placeholder engine values (P-02, P-03, P-04, P-05, P-07, P-08, P-10, P-13, P-18, P-22, P-29). | — | build with the placeholders as named constants; `designer` and the owner confirm after the tester round |
| OPEN-10 | Who drives the Bluetooth link with the screen off. Architect F5: Kotlin owns BLE; developer F13: a headless task or native. | keep `react-native-ble-plx` in JS under the native service; move BLE to Kotlin | for the one-day build keep ble-plx in JS, with the native service keeping the process foreground and CDM picking the device; nothing timed in JS; move BLE to Kotlin in a follow-up row if the 30-minute screen-off check fails |
| OPEN-11 | Health Connect permissions besides `READ_HEART_RATE`. The manifest also asks HRV (`:14`), resting HR (`:16`) and history (`:19`); spec r12/r19 said 90 days and 0 for ages 16–17, the ruling says 30. | keep or drop each | keep `READ_RESTING_HEART_RATE` (heart rate; the body screen's resting tile); drop `READ_HEART_RATE_VARIABILITY` and `READ_HEALTH_DATA_HISTORY` (30 days needs no history permission); 30 days for every age |
| OPEN-12 | Garmin resting-HR backfill window. | 30 days; keep 182 | `dailies` only, 30 days |
| OPEN-13 | `BiometricLog` and `VitalSample` keep 90 days (`BiometricLog.js:48`, `VitalSample.js:150`); the app says heart rate 30 days. | 30; 90 | 30 for both (T5, owner (b)) |
| OPEN-14 | #373 (`mix_offer` behind `BIOMETRIC_AUTO_SWAP`). | merge as an interim; close | close it, or reduce it to nothing: R-02 removes the auto serve outright and S-09 replaces `mix_offer` |
| OPEN-15 | Merge order 1, 3, 4, 6, 5, 2 puts track 4 before track 6, whose typed tokens it needs, and track 6 before track 5, whose outbox it feeds. | a seams PR (SM-1…SM-8) before Phase 1; reorder to 1, 3, 6, 4, 5, 2 | the seams PR (one developer, before the tracks branch); the order then holds |
| OPEN-16 | `build-plan.md` puts "Groq receives only taps, context and styles" in track 4, but `geminiEngine.js` is the set builder's file. | track 4 edits it; track 3 edits it | track 3 makes the code change (R-20…R-22); track 4 owns the egress guard test, so no file has two editors |
| OPEN-17 | No mail provider exists (a new recipient: T3, owner (c), DPA). Email accounts cannot work without one. | pick one now; ship behind a flag | `EMAIL_ACCOUNTS_ENABLED=false`; Google sign-in stays the tester path; tests use an in-memory transport that is never wired in production |
| OPEN-18 | Rulings the contracts rely on that have no number in DEC-207…DEC-218: email and password accounts (2026-12-10, supersedes DEC-026; Apple removed); one active phone; notifications before launch (2026-12-11, supersedes DEC-028, DEC-203:21, DEC-206 item 11); Kokonada lock; learning 90 days for ages 16–17; no parent step. DEC-206 itself is #370, not on `main`. | — | the DEC agent reserves the next numbers (DEC-219 on) for them; until then track 6 cites the spec section "חשבון עם מייל וסיסמה (2026-12-10)" |
| OPEN-19 | Lock-screen text of an offer without Kokonada lock. Security F19: "לפי הדופק … רכים יותר" tells a bystander the heart rate rose. | (a) as ruled, `VISIBILITY_PUBLIC`; (b) a public version "Kokonada מציעה: …" with the same buttons | build (a), as the 17.12 ruling says; (b) is the owner's to choose |
| OPEN-20 | What the email-change undo does beyond restoring the address. | restore only; restore, sign out everywhere and send a reset code | restore, sign out everywhere, send a reset code to the restored address |
| OPEN-21 | Existing `PlaylistSession` documents. | migrate into `Moment`; leave them | leave them: `GET /api/sessions` keeps serving them to the legacy app; no backfill (no T6/T8 migration) |
| OPEN-22 | Notes already stored (`PlaylistSession.contextPrompt`) and sleep already stored (`MedicalProfile`, `MorningState`). | purge now; leave to TTLs | stop writes in the build; purge under an owner-approved plan, class (b) |
| OPEN-23 | Age fields on `User` (T4, owner (c)). | add now; stub | `ageBand.isMinorAt` returns false (all testers are adults); the teen retention path is built and tested by injection |
| OPEN-24 | Where "הסט הבא" lives. Spec r18 placed the fit draw "בטלפון"; architect F11/F13 place state on the server. | server; phone | server (`NextPlan`, and the fit draw at `set_start`), so a phone switch carries it |
| OPEN-25 | The `winding down` context. Spec r20 removed "לפני שינה"; the server enum still has it. | remove; keep | remove from the closed list; an old moment with it shows no context word |
| OPEN-26 | English copy: DEC-216's notice has no English; the softer offer has two English strings in the prototype. | — | owner (c) approves "An AI service suggests songs from what you marked. It can make mistakes." / "The colour and word on the pebble are an automatic estimate of your body's state from your heart rate." and one offer string "By heart rate: switch to softer songs from the next one?" |
| OPEN-27 | #359 (`test/v2-full`, 660 files). | merge parts; build around | around: start every mobile track from `main`; read #359 only for logic worth keeping |
| OPEN-28 | A steer while an offer is shown. No source rules it. | the offer stays; the offer is withdrawn | withdrawn (`reason:'steer'`): counted, direction not blocked |
| OPEN-29 | Encrypting `Moment.taps` and `howNow`. `PlaylistSession.emotionTaps` is plaintext today. | encrypt; plaintext as today | encrypt (ADR-0005 pattern); `security-auditor` to confirm |
| OPEN-30 | HTTP prefix. Architect F5 wrote `/v1/sets/...`; the repo has `/api` only. | `/api`; `/v1` | `/api` with the additive rule |
| OPEN-31 | The consent notice copy. DEC-213 keeps learning from taps, answers and steer after withdrawal, but the pinned first layer of the consent notice (per `learningErasure.js:12-14`; the string itself is not in `mobile/KokonadaHealth/src` at `22a0c66`) promises withdrawal erases what was learned. | change the copy (A-08) before the build ships; keep the old promise and erase everything | change the copy; it is legal copy under owner (c), and the version constant of the consent screen bumps with it (T11) |
| OPEN-32 | What "כמה גיוון" changes, and where. Only the final pick can be tuned without touching the mood, but with `k = 50` and at most 30 discovered tracks the final pick takes every track, so a lambda there changes nothing. | the final pick only; the discovery pick only; both; the biosonic band or the cosine floor | the **discovery pick** (`discoveryVectorService`, 30 of up to 180 candidates) is the lever, with the final pick receiving the same lambda for a pool larger than `k`. Lambda only: the band, the cosine floor, the hard filters and the LLM prompt never change. Per-step lambda: P-33. New field: T4 (a closed music preference, not health data), owner (c) |
