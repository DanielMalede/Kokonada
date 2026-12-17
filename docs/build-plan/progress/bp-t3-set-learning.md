# Track 3 · set and learning (backend) — progress

Branch `feat/bp-t3-set-learning` · draft PR #379 · slot M04. Not pushed beyond the rescope commit.

## Done

- D-02 set params (`services/set/params.js`), energy line (`line.js`), frozen plan snapshot (`planSnapshot.js`).
- D-01, D-03, D-04 `Moment`, `MomentRow`, `MomentTracks`; D-05 `LearningRow`; D-06 `NextPlan` (H-01, H-02, If-Match,
  one-shot compare-and-clear consumed only at `set_playing`).
- ADR-0019 ledger: fold on read, exact forgetting per moment, per facet and reset; answers, skips, "not my style" and
  "how now" never learned; `noLearn` sets write nothing.
- D-07 live store over Redis with an in-process fallback; idempotency on every acked event and every mutating route.
- Set engine S-01..S-08 and the socket doors (`sockets/handlers.d/set.js`): set_start, set_playing, set_playback
  (wire_error), set_boundary, steer_set, set_end; `startSetGeneration` builds from the frozen plan and answers
  `playlist_ready` with `setId` + public plan; no PlaylistSession for a v3 set.
- HTTP H-03..H-11 (plan, sets, moments, learned) via `routes/mounts.d/set.js`.
- DEC-208: heart rate never shapes a set — R-01 (no HR, vitals, baselines or nights in any generation or target),
  R-02 (recalibrateForBand, the regime trigger, the debounce and recalibration events gone), R-03
  (request_heart_playlist gone; live_mode accepted and ignored), R-04 (targets from choices only).
- S-14: a strap or Health Connect sample goes to `setBus hr_sample` only, after the consent gate.
- DEC-213: R-05 (skips and playback events no-ops), R-06 (no skip or recalibration writer; grep pin), R-17 (reward
  worker drains queued jobs without writing).
- DEC-215: R-20, R-21 (Groq prompt from taps, context, styles only), R-24 (no note held or stored; no free-text path
  in any v3 store), R-25 (context list = v3 vocabulary; "winding down" dropped server-side).

## In progress

Full backend suite (one run, 2026-12-17): 82 suites failed, 331 passed, 9 skipped. Re-run of the infrastructure
failures with 3 workers: 30 of 35 pass; 2 still fail on MongoMemoryServer start (healthSampleProjection,
shadow.dbNameBootGuard). The rest are outside this claim's paths and need a rescope plus a pin inversion each:

- Pins of the removed heart-rate path (DEC-208, R-01..R-04): biometricHandler.pipeline, websocket, wave4.bugfix,
  wave4.bandHysteresis, wave4.liveWiring, wave4.liveLogZeroKnowledge, wave4.openHandleGuard, sim.replay.integration
  (Live), sim.stateCoverage.soak, sim.fullStackSoak, playlistWireV2 (NO_HEART_RATE, ASSEMBLING),
  shadow.playlistWireV2Gaps, shadow.generationFaultReply (heart door), heartConsentGate.integration,
  consentWithdrawalLiveState.integration, sessionHealthRace.integration, youtubeEgressSeam.integration (heart
  branch), garminMusicFence.integration, discoveryHealthEgress (+ .structural), shadow.discoveryRefreshStorm,
  captionPipeline, shadow.captionHealthShapedTargets, shadow.healthShapedTerms, wave4.affectSeam,
  wave4.sleepHistory, orchestrator, art9GateClass.structural (handler count), wave4.killSwitchSpelling (site floor).
- Pins of the note (R-24): socket.payloadDoor, emotionUpdatePayloadDoor.integration, noteConsentStorage.integration,
  llmHealthEgress (+ .structural), geminiEngine, geminiEngine.llm, geminiEngine.egress.
- Pins of the reward lane (R-05, R-17): rewardDispatch, personalWeights.wiring, noveltyBandit.wiring.
- "winding down" (R-25): sessionHealthPolicy, emotionUpdateRetiredActivity.integration; mobile activities.drift.
- R-22: globalIngest (default genre path no longer calls the LLM).
- Owner (c) declarations: sessionHealthDeclarations (cites the bio:affect: writes the targets no longer make).
- Registries that must list the five new models (real gaps, other tracks' files): shadow.qa4.crypto (erasure
  cascade services/privacy/erasure.js and scripts/gdpr-delete.js), consentPrivacyLockstep (export registry),
  wave4.retentionDocs (retention table), wave4.aadUpdateBinding (add Moment.js to the encrypted-leaf list).
- Seams (M12): seams.handlers and seams.mounts pin empty arrays; seams.mounts also pins exactly three files in
  mounts.d, and this track's four router files sit there (move them to routes/set/, rescope needed).

## Blocked

- Provider-side rewrite of the remaining queue at a boundary (a steer applied to tracks already queued on Spotify):
  needs the playlist items endpoint of #371. Today the shift is applied to the live line and the next build.
- R-22 full removal of `inferArtistGenres`: its one sealed caller (musicProfileService backfill) is cited by
  `docs/PRIVACY_DECLARATIONS.md` (owner (c)); kept, sealed, re-pinned. `globalIngest` no longer calls it.
- Erase-token device-active check on DELETE /api/moments/:id: track 6.
- `SPOTIFY_NOT_PREMIUM` on set_start: needs #374 (App Remote capabilities); not emitted yet.
- Mobile drift test `activities.drift.test.ts` holds the app chip list equal to `chipActivities.js`: track 2 must
  drop "winding down" from `activities.ts` (R-25 app half) for it to pass.

## Next

- Invert the legacy pins (rescope first, the files are outside this claim), full suite green, eslint.

## Owner (b) at deploy

- New indexes and TTLs: `moments` {userId, createdAt:-1}, {userId, clientId} unique partial; `momentrows`
  {userId, momentId}, TTL on `expiresAt` partial `src:'hr'`; `momenttracks` unique {momentId}, TTL `expiresAt`;
  `learningrows` {userId, facetKey}, {userId, momentId}, TTL `expiresAt`; `nextplans` unique {userId}.
- New retention constants P-14..P-16 in `services/set/params.js`: LEARN_RETENTION_DAYS_ADULT 365,
  LEARN_RETENTION_DAYS_MINOR 90, HR_ROW_RETENTION_DAYS 30 (not in `config/retention.js`, which is track 4's).
- OPEN-22: notes already stored in `PlaylistSession.contextPrompt` stay until an approved purge plan.

## Deviations from the contract

- P-14..P-16 live in `services/set/params.js`, not `config/retention.js` (SM-5 did not add them; that file is not
  this track's).
- Deleting a moment that is playing stops it with no `set_ended` to the phone: no S-08 server reason fits; the
  bus carries `user_stopped`. Needs a contract reason (e.g. `moment_deleted`).
- Time-of-day facets use the server's offset; the contract has no client time zone field yet.
- `GET /api/sessions` and the `PlaylistSession` schema are unchanged (data-model.md OPEN-21); R-06 is met by having
  no writer, not by dropping the two schema paths.
