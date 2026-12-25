# Engine parameters (named constants)

**Status:** Proposed · 2026-12-17 · **Index:** [`README.md`](README.md)

Every number the contracts depend on, as a named constant with a unit, an owner and where it lives. Tests read the
constant, never a literal (developer F14). **Fixed** = a ruling or an existing constant; **placeholder** = a value
to build and test with until the owner or `designer` confirms it (OPEN-09). Retention constants are T5: owner (b)
at deploy.

| ID | Name | Value | Unit | Status | Lives in | Owner |
|---|---|---|---|---|---|---|
| P-01 | `OFFER_MAX_PER_SET` | 2 | offers shown | fixed (DEC-210) | `backend/app/services/offers/params.js` | track 4 |
| P-02 | `OFFER_MIN_GAP_TRACKS` | 2 | track boundaries between two shown offers | placeholder (spec r18) | same | track 4 |
| P-03 | `STRAP_WARMUP_S` | 60 | s after connect before `settled` | placeholder (copy "אחרי דקה") | `mobile/KokonadaHealth/src/health/liveHrLimits.ts` | track 5 |
| P-04 | `STRAP_FRESH_S` | 10 | s since `sampleAt` | placeholder (architect F9) | offers `params.js` | track 4 |
| P-05 | `HC_FRESH_S` | 120 | s since `sampleAt` | placeholder (architect F9) | offers `params.js` | track 4 |
| P-06 | `LATE_CHANGE_CUTOFF_S` | 15 | s before the end of the track | placeholder (OPEN-08) | `backend/app/services/set/params.js` | track 3 |
| P-07 | `STEER_STEP` | 0.08 | song energy (0–1) per press, applied to the rest of the line | placeholder | set `params.js` | track 3 |
| P-08 | `STEER_MAX_CUM` | 0.24 | max total shift from the planned line, either way | placeholder | set `params.js` | track 3 |
| P-09 | `OFFER_STEP` | = `STEER_STEP` | an accepted offer moves the line like one press | placeholder | set `params.js` | track 3 |
| P-10 | `HR_TRIGGER` | CUSUM on bpm vs the set's own rolling median from `settled`: `k = 3 bpm`, `h = 25 bpm·samples`, one-sided each way | — | placeholder (ideas doc) | offers `params.js` | track 4 |
| P-11 | `PAUSE_END_MIN` | 15 | min paused before the set ends | placeholder (spec "[15]") | `mobile/.../src/app/params.ts` | track 2 |
| P-12 | `FIT_ASK_RATE_STABLE` | 1/3 | probability "התאים?" is asked once stable; 1 before | fixed (owner 2026-12-16) | set `params.js` | track 3 |
| P-13 | `FIT_STABLE` | ≥ 6 asked answers, Brier ≤ 0.2 over the last 10 asked | — | placeholder | set `params.js` | track 3 |
| P-14 | `LEARN_RETENTION_DAYS_ADULT` | 365 | days from the moment (OPEN-01) | fixed value, clock OPEN | `backend/app/config/retention.js` (T5) | seam SM-5, then track 3 |
| P-15 | `LEARN_RETENTION_DAYS_MINOR` | 90 | days, ages 16–17 | fixed (owner 2026-12-15) | `retention.js` (T5) | seam SM-5, then track 3 |
| P-16 | `HR_ROW_RETENTION_DAYS` | 30 | days for `MomentRow src:'hr'` | fixed (owner 17.12) | `retention.js` (T5) | seam SM-5, then track 3 |
| P-17 | `PROVIDER_CONTENT_MAX_DAYS` | 29 | days for `MomentTracks` | existing (`retention.js:8`) | — | — |
| P-18 | `LEARN_MIN_N` · weights | 3 moments to show a facet · weights `plan 0.5`, `steer 1`, `answer` asked 1 / volunteered 0.5 | — | placeholder | set `params.js` | track 3 |
| P-19 | `SPLASH_MIN_MS` / `SPLASH_MAX_MS` | 600 / 1500 | ms; shown until the app is ready | fixed (DEC-217) | `mobile/.../src/splash/` | track 2 |
| P-20 | `HISTORY_DAYS` | 30 | days of Health Connect heart rate | fixed (DEC-212) | `src/health/config.ts`, `mobile/src/health/config.ts` | track 5 |
| P-21 | `ERASE_TOKEN_TTL_DAYS` | 30 | days | fixed (architect F6) | `backend/app/services/auth/params.js` | track 6 |
| P-22 | `OFFER_TOKEN_TTL` | `setLenMin + 30` | min | placeholder | auth `params.js` | track 6 |
| P-23 | `STEPUP_TTL_S` | 300 | s, one action | fixed (spec r12) | auth `params.js` | track 6 |
| P-24 | `RESET_TOKEN_TTL_S` | 600 | s, single use | fixed (spec 2026-12-10) | auth `params.js` | track 6 |
| P-25 | codes | 6 digits · 10 min · 5 tries per code · 5 codes/h and 10 wrong/h per (email, purpose) · 30 s resend · step-up 5/h, 10/day per account | — | fixed (spec 2026-12-10, r12) | auth `params.js` | track 6 |
| P-26 | `EMAIL_UNDO_DAYS` | 7 | days | fixed (spec r20) | auth `params.js` | track 6 |
| P-27 | `NEW_PHONE_KNOWN_AFTER_H` | 24 | h as the active phone | fixed (spec r12) | auth `params.js` | track 6 |
| P-28 | `EPOCH_SWEEP_S` | 60 | s, socket epoch re-check fallback | fixed (security F14) | auth `params.js` | track 6 |
| P-29 | `PENDING_SET_TTL_S` | 900 | s between `set_start` and `set_playing` | placeholder | set `params.js` | track 3 |
| P-30 | `HR_OFFERS_ENABLED` | `false` | env flag; offers exist only when `"true"` | fixed default OFF (DEC-210; Spotify III.3 from 2027-01-07) | `backend/app/config/features.js` (seam SM-5) | track 4 |
| P-31 | `EMAIL_ACCOUNTS_ENABLED` | `false` | env flag; email signup and login only when `"true"` | default OFF until a mail provider exists (OPEN-17) | `features.js` (seam SM-5) | track 6 |
| P-32 | `BIOMETRIC_AUTO_SWAP` | — | not added: #373's switch is not needed once the HR serve path is removed (OPEN-14) | — | — | — |
| P-33 | `VARIETY_LAMBDA` | `very_close` 0.95 · `close` 0.85 · `middle` 0.70 · `varied` 0.50 · `very_varied` 0.30 | MMR lambda, `value = λ·score − (1−λ)·maxSimilarity`; lower = more varied | placeholder (calibrated by `variety.golden.test.js`, see README OPEN-32); `middle` is today's fixed 0.7, and no variety (a `request_playlist` without a set) is exactly 0.7 | `backend/app/services/selection/variety.js` | track 3 |
| P-34 | `MIN_APP_BUILD` | unset | env; a whole number 1 to 2100000000 (Google Play's versionCode ceiling): the oldest app build the server works with, answered by `GET /health` as `minBuild` (H-60); a phone below it shows the update screen | fixed; empty or malformed = off, with one boot warning that carries no value (fail open, UI-820) | `backend/app/config/minVersion.js` | version gate |
| P-35 | `MIN_APP_VERSION_NAME` | unset | env; digits and dots, such as `1.1.0`: what the update screen names as the version to get, answered as `minVersionName`; used only with `MIN_APP_BUILD` | fixed; without it the screen names build numbers (UI-820) | `backend/app/config/minVersion.js` | version gate |
| P-36 | `VARIETY_DISCOVERY_PLAN` | `very_close` 1 query, 1 read, 1 genre · `close` 1 query, 1 read, 2 genres · `middle` today · `varied` 2 queries, 2 reads in turn, ≤3 per artist, 4 genres · `very_varied` 2 queries, 3 reads in turn, ≤2 per artist, 5 genres | A `down` or `up` set with a next mood on that side (BE-815) asks instead, at every step, 1 query and 1 read of its own mood and 1 query and 1 read of the next (`very_varied`: 2 reads of its own), at most 5 requests; the cap and the genres of the step stay. The Spotify path (`VECTOR_DISCOVERY` off, no audio features): which playlist searches and reads are made, how the answers are ordered (in turn, the per-artist cap moves the extras to the tail) and which seed genres a genre top-up uses. Inside today's budget: searches + reads ≤ queries + 1, a genre top-up is six search pages of ten (≤ 9 with fallbacks) at any number of genres, no new endpoint, nothing about the person (only the mood's allow list, or, when styles are locked, only those styles; an excluded style is never sent) | measured by `variety.spotifyPath.test.js`; `middle` and a `request_playlist` are exactly today; a build whose model failed (BE-669, emotion trigger) makes these same requests from the mood's own words, measured by `set.modelDown.test.js`; that build is bounded by its own time (`GENERATION_MOOD_BUDGET_MS`, 18 s from its start) and by the generation's wall clock less 3 s, whichever ends first, never by the model's budget or a warming-up profile's 180 s ceiling | `backend/app/services/discovery/varietyPlan.js`, `backend/app/services/spotify.js` (`fetchVibeDiscovery`) | track 3 |
| P-37 | the health upload's budget | 300 requests in 15 min · 1,500 in 24 h, for one account · 1,000 in 15 min for one address (BE-874, PROPOSED) | requests of at most 2,000 samples | PROPOSED: a month of one sample every 5 s is 260 requests, every second 1,296 (BE-857) | `backend/app/services/wearable/healthBatchBudget.js` | track 5 (server) |
| P-38 | the general limit of a signed-in call | 300 requests in 15 min for one account · 1,000 in 15 min for one address over all its signed-in calls | a call with no valid access token, and `/api/auth/*` but `GET /api/auth/me`: 100 in 15 min for one address, as before | PROPOSED: a busy quarter of an hour of one phone is about 75 requests, so two phones at one address passed the 100 they shared (BE-859) | `backend/app/services/limits/signedInBudget.js` | track 5 (server) |
| P-39 | `STEER_LEVEL_MAX_PRESSES` | 2 | presses that act on one side, on songs without audio features: the first moves two of every three songs, the second all; a later one answers `changed:false` | PROPOSED (BE-417, BE-817): what is heard is a side, so a third press has nothing more to move | `backend/app/services/set/params.js` | track 3 |
| P-40 | `TAIL_RESERVE_PER_SIDE` | 25 | songs held for each side of a playing set | PROPOSED (BE-417, BE-817): more than a 60-minute set can play (18); one read brings up to 60; known limit (BE-898): a reserve song carries no artist genres (tagging it would add `/artists` requests), so an excluded style filters only by the words of its search, and a reserve song of an excluded style can pass | `backend/app/services/set/params.js` | track 3 |
| P-41 | `TAIL_RESERVE_BUDGET_MS` | 20000 | ms for the reserve's whole fetch (at most 2 searches and 2 reads) after a set starts | PROPOSED (BE-417, BE-817): nobody waits for it; what arrived by then is kept | `backend/app/services/set/params.js` | track 3 |
| P-42 | `TAIL_HEAD` | 12 | songs right after a press that are chosen by score and variety, on songs with audio features; the rest go by distance from the line | PROPOSED (BE-417, BE-817): about 40 minutes of songs | `backend/app/services/set/params.js` | track 3 |
| P-43 | `LINE_SONG_MIN` | 3.5 | minutes a song takes when the line of a `down` or `up` set is laid over its songs without audio features: `ceil(setLenMin / 3.5)`, so 6, 12 and 18 songs at 20, 40 and 60 minutes. The first third is the set's mood, the middle third alternates, the last is the next mood on that side; fewer songs than that and the thirds are of the songs there are | PROPOSED (BE-815, RULING-2) | `backend/app/services/set/params.js` | track 3 |
| P-44 | `SENTENCE_REPORT_DAYS` | 90 | days a sentence report (H-13, D-18) is kept from the report | fixed at first shipping (T5, owner (b) at deploy; BE-843, BE-887) | `backend/app/config/retention.js` | track 4 |
| P-45 | what a person must always be able to do (withdrawal, every erasure, unlinking a service) | 100 requests in 15 min for one account at one address · 1,000 in 15 min for one address | apart from P-38; the withdrawal also keeps 20 in 15 min, for the account at its address | PROPOSED: a stolen access token could spend the account's 300 and the owner's withdrawal got 429 (BE-874) | `backend/app/services/limits/signedInBudget.js` | track 5 (server) |
| P-46 | `SEARCH_BUILD_RATE` | 10 at once, then 1 a minute | builds that may search Spotify, for one account over all its sockets | PROPOSED (BE-624): a person who starts, dislikes and starts again seldom makes ten in a few minutes, and the phone's own two retries (15 s, 45 s) fall inside the minute that gives the next one. Counted in the server process, so it needs no Redis; two servers allow it each | `backend/app/services/set/params.js` | track 3 |

`HR_OFFERS_ENABLED` is a T8 env var (`architect`) and is listed in `backend/.env.example` by seam SM-5. `MIN_APP_BUILD` and `MIN_APP_VERSION_NAME` are T8 env vars too, listed in `backend/.env.example` with no value.
