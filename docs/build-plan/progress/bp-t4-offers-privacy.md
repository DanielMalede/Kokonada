# Track 4 · offers and privacy (backend) — progress

Branch `feat/bp-t4-offers-privacy` · draft PR #380 · slot M05. Everything new is behind `HR_OFFERS_ENABLED`
(`config/features.js` `hrOffersEnabled`, default **off**): with the flag off no offer is issued, no offer or
body-match door answers anything but `FEATURE_OFF`, and `GET /api/features` reports `{ hrOffers: false }`.

## Done

- **Offers (ADR-0021, DEC-210, S-09…S-13, H-20…H-22, D-07).** `services/offers/`: `params.js` (P-01…P-10 as
  named constants), `hrTrigger.js` (one-sided CUSUM on the rolling median, P-10), `gate.js` (the server half of
  the one gate, one reason per ADR-0021 row), `offerStore.js` (D-07 `offer:set:<userId>:<setId>` with a per-set lock;
  Redis and in-memory with the same contract), `instanceBus.js`, `offerEngine.js`, `wiring.js` (setBus, one
  ordered chain per user), `index.js` (runtime: Redis ports when Redis is up, wire-3 local delivery),
  `momentPort.js` (track 3's `momentRepo`, absent-port until it lands), `restingHr.js`, `consentChannel.js`.
  - At most 2 offers per set, counted only on SHOWN (the server counts; a duplicate shown is idempotent).
  - No repeat of a declined (or unanswered) direction; a declined slower rise also blocks softer.
  - One gate: consent current and equal to the plan's grant, a live source (strap ≤ 10 s, Health Connect ≤ 120 s,
    any Bluetooth HR device is `ble_strap`), the set playing and the player playing, server up; the phone owns
    "notifications allowed for screen-off" (H-20 refuses a `notif`/`lock` shown it could not have shown).
  - First answer wins across the card, the notification and the lock screen; `offer_answered` reaches every
    other surface; a late answer after a boundary is `OFFER_EXPIRED`.
  - The source loss sweep withdraws a pending offer (`offer_withdrawn {reason:'source_lost'}`).
- **Body word (DEC-207, S-15, OPEN-05).** `services/body/bodyState.js`: five closed words from live HR against the
  personal resting HR (Health Connect only, never Garmin) and the context; always `estimate: true`; no number.
- **"Match my body now" (BE-414, owner decision 2026-12-17).** Engine `matchBodyNow`, socket `body_match` and
  `POST /api/sets/:setId/body-match` (addenda below). Reads the current sample, maps the body word to a
  direction and applies it through the same `line_shift` an accepted offer uses (`src:'hr'`, `kind:'body_match'`).
  Does not count toward the cap; heart rate never changes the set without this tap; no crossfade field exists on
  the path; nothing reaches Groq (`groqEgress.guard`).
- **Withdrawal (DEC-213, DEC-214, H-23…H-25, D-08, S-16, R-18).** `grantId` on grant and status; withdrawal
  bound to `grantId`, accepted with an access or an erase token, idempotent by the unique `withdrawsGrantId`
  (and `Idempotency-Key`), returns `{status:'withdrawn', grantId, newerGrantKept, erasure}`. A withdrawal of an
  older grant while a newer one stands erases body data before the newer grant's `grantedAt` and keeps the
  newer grant (OPEN-07). Every instance drops its held vitals and live offers at once (`kokonada:consent`);
  every `src:'hr'` row in every moment is erased; the learning ledger is never touched; the legacy
  `RewardEvent`/`PersonalWeights` purge stays until OPEN-04's plan.
- **Garmin (DEC-211, R-10, R-11).** Backfill asks `dailies` only, 30 days; the normaliser keeps only the
  resting heart rate; sleep, HRV, stress and per-minute HR are dropped. **R-12:** `ble_strap` is a BiometricLog
  source and is erased with every other source.
- **R-07, H-26.** The HR path resolves only `rest` and `movement` states (`HR_PATH_STATES`) and withholds the
  stress axis (`affectEngine` `withhold`, `HR_PATH_WITHHELD_AXES`); `GET /api/pulse/state` is now exactly
  `{ body: {bodyState, estimate, source, sampleAt}, restingHr: {bpm, source: garmin_connect|health_connect, at} | null }`.
- **R-16.** Sleep stages are dropped at the adapter and at the store; the nightly worker writes no MorningState.

Tests (all `backend/tests/`): `offer.hrTrigger`, `offer.store` (+ the Redis lane, skipped here), `offer.engine`,
`offer.wiring`, `offer.runtime`, `offer.socketHandlers`, `offer.http`, `gate.server`, `bodyState.word`,
`bodyState.restingSource`, `withdraw.grantBinding`, `withdraw.keepsLedger`, `withdraw.otherPhone`,
`biometricLog.bleStrapSource`, `garminScope.restingOnly`, `hrPath.noEmotion`, `hrPath.noSleep`, `groqEgress.guard`.

## Contract addenda (track 4 defines; track 2 and track 5 build against them)

- **S-19 `body_match`** (phone → server, acked, wire 3): `{ v:3, setId, surface:'card'|'notif'|'lock', idemKey, msToTrackEnd? }`
  → `{ ok:true, applied, dir:'softer'|'livelier'|null, bodyState, appliesFrom:'next'|'after_next'|null, duplicate }`
  or `{ ok:false, code }` with `BAD_PAYLOAD`, `UNSUPPORTED_VERSION`, `FEATURE_OFF`, `SET_NOT_FOUND`, `RATE_LIMITED`,
  `SET_NOT_PLAYING`, `NOT_PLAYING`, `CONSENT_WITHDRAWN`, `NO_LIVE_SOURCE`, `SERVER_ERROR`. `steady` → `applied:false`. An applied match withdraws a pending offer (`offer_withdrawn {reason:'steer'}`).
- **H-27 `POST /api/sets/:setId/body-match`** (offer token scoped to the set, or access): body as S-19 without `v`;
  200 with the S-19 result; 400 `BAD_REQUEST`, 403 `WRONG_TOKEN_TYPE`, 404 `SET_NOT_FOUND`/`FEATURE_OFF`,
  409 `SET_NOT_PLAYING`/`NOT_PLAYING`/`CONSENT_WITHDRAWN`/`NO_LIVE_SOURCE`.
- **S-20 `body_matched`** (server → every wire-3 socket of the user, on every instance): `{ v:3, setId, dir, appliesFrom }`.
- **H-21/H-20 refusal map:** `OFFER_EXPIRED` → 410; `OFFER_UNKNOWN` → 404; an offer token whose `sid` is another set → 403.
- **H-25:** an unknown or foreign `grantId` → 404 `{ code:'GRANT_NOT_FOUND' }`.
- **D-07 keys (round 2, SEC-380-2: every key under its user):** `offer:set:<userId>:<setId>`, `offer:user:<userId>`
  (the user's live set), `offer:hr:<userId>:<setId>` (the latest live sample's `{source, sampleAt, settled,
  bodyState}`, never a heart rate or a reference rate (SEC-380-1); TTL = the source's freshness window),
  `offer:lock:<userId>:<setId>`; channel `kokonada:offers` (fan-out of offer events across instances).
- **`kokonada:consent` message** carries `scope: 'current'|'older'|'erase'`; `older` only tells the sockets; `erase`
  (account erasure) drops the user's held state on every instance and every offer key of the user, telling nobody.
- **S-10, S-11, S-19 refusals (round 2):** `RATE_LIMITED` past the per-socket budget (`OFFER_SOCKET_RATE`, 10 requests
  per 10 s for the three doors together); another user's set is `SET_NOT_FOUND` on the socket as over HTTP, never
  `NOT_OWNER` (SEC-380-6). With the flag off every one of H-20, H-21, H-27, S-10, S-11 and S-19 answers
  `FEATURE_OFF` before any other check (SEC-380-7).
- **H-25 (round 2, SEC-380-8):** an `erase` token withdraws `health_biometric_processing` only; any other purpose →
  403 `{ code:'WRONG_TOKEN_TYPE' }`.
- **D-08 addition:** `ConsentRecord.supersededTarget` (a withdrawal of a grant that a newer grant superseded is not
  the latest state); `latestFor` skips such rows.
- **D-03 row kind for a body match:** written as `offer_accepted` (`BODY_MATCH_ROW_KIND`) because `contracts/wire.js`
  has no `body_match` kind; the line shift carries `kind:'body_match'`. A wire bump adding the kind is track 3's.
- **OPEN-T4-1, direction mapping (placeholder, designer and owner to confirm):** CUSUM rise → `livelier`, fall →
  `softer`; body match quiet/slowed → `softer`, brisk/active → `livelier`, steady → none. OPEN-19 suggests the
  designers may read "HR rose" as softer; one constant each (`TRIGGER_DIR`, `BODY_MATCH_DIR`).

## Owner (b) items

- New unique partial index `ConsentRecord { withdrawsGrantId: 1 }` (T5): built by Mongoose on production at deploy.
- New production deletions (T6): `eraseBefore` in `services/privacy/consent.js` (BiometricLog, VitalSample,
  HealthSample by time, before the newer grant) and the `src:'hr'` moment-row erase on every withdrawal.
- OPEN-13 retention: the 90-day BiometricLog/VitalSample TTL is **unchanged**. Moving it to 30 days needs a
  `collMod` on the existing TTL indexes (Mongoose cannot change an existing index's options), a runbook step.
- R-16: existing MorningState rows and MedicalProfile `sleepStages`/`lastNightSleep` values stay until a plan
  erases them and drops the collection; no writer remains.
- Round 2: account erasure (`services/privacy/erasure.js`) now also deletes the user's offer keys in Redis
  (`consentChannel.publishAccountErased` → `purgeOfferKeys`, a SCAN + DEL under `offer:*:<userId>`); best-effort,
  like the existing Redis purge. A deletion in a privacy path, listed for the owner's (b) review with T6.

## Round 2 · security-auditor BLOCK at `b09ab81`, fixed test first

- **SEC-380-1** the shared live sample keeps `{source, sampleAt, settled, bodyState}`; the word is computed when the
  sample is stored, `matchBodyNow` and `bodyNow` read it, `refBpm` is gone, and the store itself drops any other
  field it is handed (`SAMPLE_FIELDS`). The sample is still written while the flag is off: H-26's body word
  reads it across instances, and it holds no number. Guards: `offer.privacy` (a recording Redis over the real
  Redis store, the real-Redis lane, and a structural case over every `store.setSample(` call), `offer.store`.
- **SEC-380-2** every key under its user (above); `purgeUser`/`purgeOfferKeys`; account erasure publishes `erase`
  on `kokonada:consent`; the sweep evicts a user's held state after `LOCAL_IDLE_EVICT_S` (600 s, in memory only)
  and expired grant reads. Registering the keys in `USER_KEY_NAMESPACES` is **not done**: the declarations test
  then requires a row in `docs/PRIVACY_DECLARATIONS.md` (owner (c), held by #368) — row `BE-450`. Guards:
  `offer.store`, `offer.privacy`, `offer.engine` (erasure, eviction), `withdraw.accountErasure`.
- **SEC-380-3** a per-user withdrawal epoch, raised by every `current`/`erase` message; the sample path re-checks it
  after every await, a raced grant read is not cached, and `issue` re-checks it inside the locked update. Guard:
  `offer.engine` (the resting read and the grant read paused across a withdrawal).
- **SEC-380-4** a per-socket budget on S-10, S-11, S-19; `answer` checks FEATURE_OFF, then the set and its owner, and
  only then reads the grant. Guards: `offer.socketHandlers` (N+1 burst, one budget for three doors), `offer.engine`
  (a foreign or missing set never calls `consent.currentGrantId`).
- **SEC-380-5** `logBiometricAccess(userId, 'offers.restingBpm' | 'pulse.restingDisplay', { count })` once per resting
  read, never the value. Guard: `bodyState.restingSource`.
- **SEC-380-6** the socket maps `NOT_OWNER` to `SET_NOT_FOUND`. Guard: `offer.socketHandlers`.
- **SEC-380-7** `shown` and `answer` refuse `FEATURE_OFF` first. Before round 2 the top of this file said every
  door answered only `FEATURE_OFF` with the flag off; that was false for `shown` and `answer` (they answered a
  pending offer issued while the flag was on). It is true now. Guards: `offer.engine`, `offer.socketHandlers`,
  `offer.http`.
- **SEC-380-8** the erase-token purpose guard in `routes/consent.js`. Guard: `withdraw.grantBinding`.

## Not finished (all behind the disabled flag or recorded as rows)

- R-07 store half: `medicalProfileService.upsertStateVector` still stores the nine-rule legacy label
  (`stateVector.status`, e.g. a stress label) and the state id, encrypted; not on any wire any more. Outside this
  claim's paths (`TASKS.md` row).
- The Redis lanes of `offer.store` and `offer.privacy` skip without Redis here; CI's Redis job must run them.
- `BE-450`: the offer keys in `USER_KEY_NAMESPACES` and the declaration row (owner (c)).
- `momentRepo` is track 3's; until it lands HR rows are not written (`appendRow` refuses; the engine reports and
  continues) and the HR-row erase is a no-op. Integration once track 3 merges.
- `metricStore.js` still carries the Garmin-HRV night identity (`isGarminNightlyHrv`); no Garmin HRV reaches it
  since R-11, so it is dead but harmless; left for a hygiene pass.

## Rescope and the suites that pinned removed behaviour

One `coord.js rescope` (CLEAR; it pushed the branch, as rescope always does) added `services/body/restingDisplay.js`,
`agents/runtime/_shared/dto/telemetry.js`, `sim/generator.js` and the suites below. Each failing case pinned a
behaviour a ruling removed; each was turned into a pin of the new behaviour, never skipped or loosened:

- R-10/R-11 (Garmin resting HR only): `garminAdapter` (rewritten), `garminBackfill`, `garminIngest`,
  `garminConsentVersionGate`, `garminFutureCap.integration`, `garminRetentionFilter.integration`,
  `garminIngestConsentGate.integration`, `garminLocationExclusion`, `garminWebhook.integration`,
  `shadow.garminWebhookSeam.integration`, `garminVitalSample.integration`, `shadow.garminHrvIdentity.integration`,
  `garminMusicFence.integration`, `wave4.vitalIngest` (D16). **Deleted** with the code they pinned:
  `shadow.garminNightEndBounds.test.js` and `shadow.garminHrvNightIdentity.integration.test.js` (the Garmin
  night-end helpers and the Garmin HRV night identity; `garminNightEndSec` and friends removed from `adapter.js`).
- R-16 (no sleep): `healthStore`, `healthStoreAdapter`, `metricStore`, `sleepSemantics`, `dailyAnalysis.worker`,
  `sim.generator` (the simulator no longer emits sleep), `sim.replay.integration`,
  `medicalProfileEncryptionRoundTrip.integration`, `morningState.integration`.
- H-26/R-07 (pulse wire): `pulse` (rewritten), `shadow.a11`, `wave4.stateSeam`, `wave4.aadUpdateBinding`,
  `wave4.affectSeam`. **Deleted:** `wave4.pulseSuperset.test.js` (every case pinned the removed affect and
  morning blocks; `hrPath.noEmotion`, `pulse` and `shadow.a11` pin the new shape).
- Seams and consent: `seams.handlers`, `seams.mounts` (the track files are filled now; **conflict risk with
  track 3**, which also needs these two), `consentController`, `consentGrantBuildLocale.integration`,
  `wearableErasure` (five providers), `garminMusicFence.structural` (allow-list entry for the display-only
  resting reader; the body word's resting read is now fenced).

Defects found and fixed on the way (each with a failing test first):
- `pulseController` checked the body word against the band thresholds' keys, so every word was nulled; the
  first H-26 test accepted `null` and passed falsely. Now the wire vocabulary; the test pins each word.
- The body word's resting read was an unfenced VitalSample reader (`garminMusicFence.structural` R1); it now
  applies `generationVitalQuery()`, and the display-only tile reads in its own file.
- `consentChannel` required the offer runtime, which reaches the socket layer, so the Garmin ingest closure held
  `sockets/` (R4). The runtime now binds itself into the channel.
- `telemetry.js` SOURCES lacked `ble_strap` (drift guard in `anomalyFilter`).
- On a degraded run a movement state claiming exertion spoke its explain line from an activity prior alone;
  `explain.js` now withholds any line claiming a heart-rate axis on a degraded run (`hrPath.explainDegraded`).

## Round 3: the resilience audit (RA-1 to RA-16, at 2720e83)

Each fix has a test that failed first. Closed: RA-1 (H-26 below wire 3 also carries the legacy keys, empty;
`X-Wire: 3` gets exactly `{ body, restingHr }`), RA-2 (the Garmin callback mocks name `requestRestingHrBackfill`;
the consent gate was proved by deleting the `if`), RA-3 and RA-4 (an HR row needs the current grant before and
after the append; the fake momentRepo refuses nothing), RA-5 (a grant that lands during a bound withdrawal stays
current), RA-6 and RA-11 (`bodyNow` degrades on a store error, honours a withdrawal, holds no state), RA-7
(a boundary moves forward only), RA-8 and RA-9 (pins), RA-10 (a withdrawal or an erasure acts locally before it
publishes), RA-13 (a sample not newer than the held one is dropped), RA-14 (the HTTP doors refuse a setId that is
not an id), RA-16 (the trigger comment). Rows: BE-451 (RA-1's follow-up in track 2), BE-452 (RA-12), BE-453
(RA-15), BE-454, BE-455, BE-456 (RA-10's other instances), BE-457 (RA-3's coarse erase), BE-458 (RA-5's window).

## Round 4: the resilience audit at bb1d9bd (RA-17 to RA-24), the last round

Each fix has a test that failed first (RA-22 excepted, see below).
- RA-17 (S1): `onBoundary` ignores only `toIndex === st.trackIndex` (a replay) and applies any other index: a
  backward one is S-05's `cause: previous`, expires a shown offer and moves `trackIndex` back
  (`offerEngine.js` `onBoundary`; `shadow.offerBoundaryPrevious`; the RA-7 test in `shadow.offerEngineBounds` now
  pins the replay only, and its old backward assertion was wrong).
- RA-18 (S2): a sample stamped past `FRESH_S_BY_SOURCE[source]` ahead of the clock, or one whose stamp cannot be
  parsed, is dropped before the RA-13 guard and never held (`onHrSample`; `shadow.offerSampleClock`). Residual: BE-531.
- RA-19 (S2): `publishConsentWithdrawn` runs the local half in a try, always publishes, then rethrows the local
  error (`shadow.offerPublishAfterLocalFailure`, two engines on one bus).
- RA-20 (S2): the raced-in grant query is bounded by `readAt` (taken before the state read) and excludes grants a
  withdrawal row names (`consent.js` `withdrawBoundGrant`; case added to `shadow.withdrawGrantRace`). Residual: BE-460.
- RA-21 (S2): option (a). `pulseController` serves the legacy superset unconditionally; `requestWire` and the
  `X-Wire` header are gone. `pulse.legacyWire` pins that `x-wire: 3` (or any header) gets the same answer;
  `pulse.test.js` and `morningState.integration` no longer send the header. BE-451's text now removes the legacy
  keys one release after the new parser has shipped (the contracts README rule).
- RA-22 (S2): `score.v2.golden.test.js` interleaves v1 and v2 iterations and takes the min of each side; the 1.6
  bound is unchanged. NOT PROVEN red: the old back-to-back ratio varied 0.73 to 1.54 over seven runs on this box (a toggling
  16-process CPU load included) and never crossed 1.6; the interleaved one stayed within 1.14 to 1.42 over seven. The
  mechanism is argued, not reproduced.
- RA-23 (S3): the applied-message ids are forgotten by age (10 minutes, oldest first), never by count
  (`shadow.offerHandledAge`: 300 messages, then the first echo, no second `deliverLocal`).
- RA-24 (S3): the Garmin ingest retention comment names `requestRestingHrBackfill` and `GARMIN_BACKFILL_DAYS`.
- The `Cannot log after tests are done` line at `biometricHandler.js:2013` is BE-120's (open); no new row.
