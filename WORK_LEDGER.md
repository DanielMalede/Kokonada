# Work ledger

Two people change this repository in parallel: Daniel Malede, the owner, and Daniel Bedrack. Before either of them touches a file, he claims it here, so neither overwrites the other's work.

**The copy on `main` is history.** A claim is written on its own task branch and reaches `main` only when that PR merges. For the live picture run `node scripts/coord/coord.js status`, which reads this file as it stands on every branch on `origin`.

## Rules

1. Start every task with `node scripts/coord/coord.js start`. Malede runs it through the `coordinator` agent or `/claim`; Bedrack runs it through `$coordinate`. It checks the other partner's live work, claims a slot, marks the TASKS row and opens a draft PR.
2. Never push to `main`: a merge to `main` deploys the backend to production. Merge only your own PRs, one at a time, after CI is green on the head commit.
3. Edit only your own section, only on your own task branch, and only through the script.
4. A claim is live while its branch exists on `origin` and its slot has not landed on `main`. To drop a task, close its PR and delete its branch.
5. A collision stops whoever runs the check: the same file, a file inside a claimed folder, an exclusive file or a file it is coupled to, the same resource, the same TASKS row, or a recent branch of the other partner that carries no claim (or whose author maps to nobody here). Between two claims the earlier one holds. The two partners decide what happens next — wait, split the work, or agree in writing. The script never decides.
6. Elsewhere in this repository, "Daniel" means Daniel Malede, the owner. `DAN-` rows and the owner-only paths below are his alone.
7. New TASKS IDs: Malede takes them from the "Next free IDs" header of `TASKS.md`; Bedrack takes them only from his own block below.

## People

| login | name | role | section | git author | TASKS ids |
|---|---|---|---|---|---|
| `DanielMalede` | Malede | owner | `M` | `Full Stack Developer`, `Daniel <danielmalede@gmail.com>` | the "Next free IDs" header |
| `DanielBedrack` | Bedrack | partner | `B` | `DanielBedrack` | `900` to `999` in every prefix |

## Exclusive files

Only one live claim may hold a row at a time. Claiming any path in a row claims the whole row.

| path | also claims |
|---|---|
| `.github/workflows/**` | `backend/tests/ciWorkflowPermissions.test.js`, `backend/tests/secretScanGates.test.js`, `backend/tests/nodeRuntimePin.test.js` |
| `backend/Dockerfile` | `backend/tests/nodeRuntimePin.test.js` |
| `backend/package.json`, `backend/package-lock.json` | |
| `mobile/KokonadaHealth/package.json`, `mobile/KokonadaHealth/package-lock.json` | |
| `mobile/KokonadaHealth/src/navigation/**` | |
| `mobile/KokonadaHealth/src/design/tokens.ts` | `mobile/KokonadaHealth/src/design/__tests__/tokens.test.ts` |
| `backend/app/index.js` | |
| `backend/app/models/User.js` | |
| `backend/app/sockets/biometricHandler.js` | `backend/tests/biometricHandler.pipeline.test.js`, `backend/tests/biometricHandler.contextUri.test.js` |
| `backend/app/controllers/integrationsController.js` | `backend/tests/integrationsController.test.js`, `backend/tests/integrations.test.js` |
| `docs/PRIVACY_DECLARATIONS.md` | `backend/tests/sessionHealthDeclarations.test.js`, `backend/tests/wave4.retentionDocs.test.js`, `backend/tests/youtubeDeclarations.test.js`, `backend/tests/garminDisconnectErasure.integration.test.js`, `backend/tests/userJobPurge.guards.test.js`, `backend/tests/geminiEngine.cacheKey.test.js`, `mobile/KokonadaHealth/scripts/lab/__tests__/uploadGate.test.ts` |
| `CLAUDE.md` | |
| `AGENTS.md` | |
| `.claude/settings.json` | |

## Shared files

Both partners may edit these at the same time; each edits only his own rows or his own section.

`TASKS.md` · `WORK_LEDGER.md` · `docs/SCREENS.md` · `docs/design-v2/DECISIONS.md`

## Owner-only paths

Only Malede changes these.

`.claude/**` · `docs/design-v2/pages/**` · `docs/plans/WAVE4_STATE.md`

On 2026-10-08 the owner opened `.claude/agents/merge-guard.md`, `.claude/commands/merge.md` and `.claude/commands/review-pr.md` to Bedrack for the rows `OPS-178` and `OPS-182`–`OPS-186`, in his own words ("ולגביי OPS-178, OPS-182 עד 186 תן לבדרק לעשות אותם"). Bedrack stopped working on the repository on 2026-10-17: `OPS-187` closed as no longer needed, those rows are the owner's again, and the two-partner machinery stays dormant (`DEC-185`). The list above still says `.claude/**`.

## Resources

Things that are not files. Claim one in a slot's `resources:` line, and it collides like a file.

`res:atlas-prod` · `res:railway-vars` · `res:store-android` · `res:store-ios` · `res:secrets` · `res:prod-deploy`

Hold `res:prod-deploy` while production must not change (a recount, a migration, an incident): claim it on the branch doing that work; while anyone holds it, `check --merge` refuses every merge to `main`, since a merge deploys.

## Malede

### M01
- task: `own:bp-t1-tokens-components` (own)
- title: Build plan track 1: design tokens + components (mobile) (docs/contracts on #375)
- branch: `feat/bp-t1-tokens-components`
- paths: `design-tokens/base.tokens.json`, `design-tokens/direction.abyss.tokens.json`, `design-tokens/pebble.tokens.json`, `design-tokens/icons/**`, `mobile/KokonadaHealth/src/design/**`, `mobile/KokonadaHealth/scripts/brand/**`, `mobile/KokonadaHealth/scripts/lint/**`, `mobile/KokonadaHealth/tools/eslint-plugin-kokonada/**`, `mobile/KokonadaHealth/eslint.design-system.js`, `mobile/KokonadaHealth/assets/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_background.xml`, `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_launcher_monochrome.xml`, `mobile/KokonadaHealth/android/app/src/main/res/drawable/rn_edit_text_material.xml`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-hdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-mdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-xhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable-xxxhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-anydpi-v26/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-hdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-mdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-xhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-xxhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/mipmap-xxxhdpi/**`, `mobile/KokonadaHealth/android/app/src/main/res/values/colors.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-night/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-night-v27/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-v27/styles.xml`, `mobile/KokonadaHealth/package.json`, `mobile/KokonadaHealth/package-lock.json`, `docs/build-plan/progress/bp-t1-tokens-components.md`, `TASKS.md`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/scripts/tokens/lib/sources.mjs`, `mobile/KokonadaHealth/scripts/tokens/__tests__/sources.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/labStampTokens.test.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/jest.setup.js`, `mobile/KokonadaHealth/jest.config.js`, `mobile/KokonadaHealth/android/app/src/main/res/values-night/colors.xml`, `mobile/KokonadaHealth/src/experience/playback/__tests__/shadow.noHapticOnPush.test.ts`, `mobile/KokonadaHealth/android/app/src/main/res/values-notnight/colors.xml`
- resources: none
- state: claimed
- started: 2026-12-17

### M02
- task: `own:arch011-halt-reissue` (own)
- title: ARCH-011 records: re-issue CMP-021, CMP-038, CMP-046 and CMP-138 on merged fixes and recorded evidence; correct the 2026-12-08 Spotify effective-date lines in CMP-018 and CMP-008 (Terms V11 and Policy effective 2027-01-07); INDEX HALT table cross-references; owed TASKS rows
- branch: `docs/arch011-halt-reissue`
- paths: `docs/design-v2/registry/CMP-008.md`, `docs/design-v2/registry/CMP-018.md`, `docs/design-v2/registry/CMP-021.md`, `docs/design-v2/registry/CMP-022.md`, `docs/design-v2/registry/CMP-038.md`, `docs/design-v2/registry/CMP-046.md`, `docs/design-v2/registry/CMP-138.md`, `docs/design-v2/registry/INDEX.md`, `TASKS.md`
- resources: none
- state: in-review · PR #360
- started: 2026-12-08

### M03
- task: `own:bp-t2-screens-state` (own)
- title: Build plan track 2: screens + state (mobile) (docs/contracts on #375)
- branch: `feat/bp-t2-screens-state`
- paths: `mobile/KokonadaHealth/src/pages/P1/**`, `mobile/KokonadaHealth/src/pages/P2/**`, `mobile/KokonadaHealth/src/pages/P3/**`, `mobile/KokonadaHealth/src/pages/P4/**`, `mobile/KokonadaHealth/src/pages/P5/**`, `mobile/KokonadaHealth/src/pages/P6/**`, `mobile/KokonadaHealth/src/pages/P7/**`, `mobile/KokonadaHealth/src/pages/P8/**`, `mobile/KokonadaHealth/src/pages/P9/**`, `mobile/KokonadaHealth/src/pages/P10/**`, `mobile/KokonadaHealth/src/pages/P11/**`, `mobile/KokonadaHealth/src/pages/P12/**`, `mobile/KokonadaHealth/src/pages/P13/**`, `mobile/KokonadaHealth/src/pages/P14/**`, `mobile/KokonadaHealth/src/app/**`, `mobile/KokonadaHealth/src/state/**`, `mobile/KokonadaHealth/src/navigation/**`, `mobile/KokonadaHealth/src/splash/**`, `mobile/KokonadaHealth/src/onboarding/**`, `mobile/KokonadaHealth/src/experience/**`, `mobile/KokonadaHealth/src/legal/**`, `mobile/KokonadaHealth/src/i18n/**`, `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/net/playlistReady.ts`, `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/net/socketFactory.ts`, `mobile/KokonadaHealth/src/net/wire.ts`, `mobile/KokonadaHealth/src/net/setClient.ts`, `mobile/KokonadaHealth/src/net/offerClient.ts`, `mobile/KokonadaHealth/src/net/momentsApi.ts`, `mobile/KokonadaHealth/src/net/learnedApi.ts`, `mobile/KokonadaHealth/App.tsx`, `mobile/KokonadaHealth/index.js`, `mobile/KokonadaHealth/modules/spotify-remote/**`, `mobile/KokonadaHealth/e2e/maestro/**`, `docs/build-plan/progress/bp-t2-screens-state.md`, `TASKS.md`, `mobile/KokonadaHealth/src/testing/stores.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`
- resources: none
- state: claimed
- started: 2026-12-17

### M04
- task: `own:bp-t3-set-learning` (own)
- title: Build plan track 3: set + learning backend (docs/contracts on #375)
- branch: `feat/bp-t3-set-learning`
- paths: `backend/app/sockets/biometricHandler.js`, `backend/app/sockets/handlers.d/set.js`, `backend/app/services/set/**`, `backend/app/services/generation/**`, `backend/app/agents/runtime/translation/**`, `backend/app/agents/runtime/delivery/**`, `backend/app/agents/runtime/learning/**`, `backend/app/services/learning/**`, `backend/app/services/geminiEngine.js`, `backend/app/services/moodDescriptors.js`, `backend/app/services/chipActivities.js`, `backend/app/services/musicProfileService.js`, `backend/app/services/discovery/globalIngest.js`, `backend/app/services/selection/**`, `backend/app/services/playlistMixer.js`, `backend/app/models/Moment.js`, `backend/app/models/MomentRow.js`, `backend/app/models/MomentTracks.js`, `backend/app/models/LearningRow.js`, `backend/app/models/NextPlan.js`, `backend/app/models/PlaylistSession.js`, `backend/app/models/RewardEvent.js`, `backend/app/models/PersonalWeights.js`, `backend/app/repositories/momentRepo.js`, `backend/app/repositories/learningRepo.js`, `backend/app/repositories/nextPlanRepo.js`, `backend/app/repositories/rewardRepo.js`, `backend/app/repositories/personalWeightsRepo.js`, `backend/app/controllers/setsController.js`, `backend/app/controllers/momentsController.js`, `backend/app/controllers/learnedController.js`, `backend/app/controllers/sessionsController.js`, `backend/app/routes/mounts.d/plan.js`, `backend/app/routes/mounts.d/sets.js`, `backend/app/routes/mounts.d/moments.js`, `backend/app/routes/mounts.d/learned.js`, `backend/app/contracts/wire.js`, `backend/app/workers/rewardIngest.worker.js`, `backend/app/workers/sessionTrim.worker.js`, `backend/tests/set.*.test.js`, `backend/tests/plan.*.test.js`, `backend/tests/moment.*.test.js`, `backend/tests/learning.*.test.js`, `backend/tests/groqPrompt.*.test.js`, `docs/build-plan/progress/bp-t3-set-learning.md`, `TASKS.md`, `backend/app/routes/mounts.d/set.js`, `backend/tests/helpers/setTrackHarness.js`, `backend/app/routes/set/**`, `backend/app/services/privacy/erasure.js`, `backend/app/services/privacy/userDataExport.js`, `backend/scripts/gdpr-delete.js`, `backend/sim/replay.js`, `backend/sim/soak.js`, `backend/sim/stateCoverage.js`, `backend/tests/seams.handlers.test.js`, `backend/tests/seams.mounts.test.js`, `backend/tests/biometricHandler.pipeline.test.js`, `backend/tests/websocket.test.js`, `backend/tests/wave4.bugfix.test.js`, `backend/tests/wave4.bandHysteresis.test.js`, `backend/tests/wave4.liveWiring.test.js`, `backend/tests/wave4.liveLogZeroKnowledge.test.js`, `backend/tests/wave4.openHandleGuard.test.js`, `backend/tests/sim.replay.integration.test.js`, `backend/tests/sim.stateCoverage.soak.test.js`, `backend/tests/sim.fullStackSoak.test.js`, `backend/tests/playlistWireV2.test.js`, `backend/tests/shadow.playlistWireV2Gaps.test.js`, `backend/tests/shadow.generationFaultReply.test.js`, `backend/tests/heartConsentGate.integration.test.js`, `backend/tests/consentWithdrawalLiveState.integration.test.js`, `backend/tests/sessionHealthRace.integration.test.js`, `backend/tests/youtubeEgressSeam.integration.test.js`, `backend/tests/garminMusicFence.integration.test.js`, `backend/tests/discoveryHealthEgress.test.js`, `backend/tests/discoveryHealthEgress.structural.test.js`, `backend/tests/shadow.discoveryRefreshStorm.test.js`, `backend/tests/captionPipeline.test.js`, `backend/tests/shadow.captionHealthShapedTargets.test.js`, `backend/tests/shadow.healthShapedTerms.test.js`, `backend/tests/wave4.affectSeam.test.js`, `backend/tests/wave4.sleepHistory.test.js`, `backend/tests/orchestrator.test.js`, `backend/tests/art9GateClass.structural.test.js`, `backend/tests/wave4.killSwitchSpelling.test.js`, `backend/tests/socket.payloadDoor.test.js`, `backend/tests/emotionUpdatePayloadDoor.integration.test.js`, `backend/tests/noteConsentStorage.integration.test.js`, `backend/tests/llmHealthEgress.test.js`, `backend/tests/llmHealthEgress.structural.test.js`, `backend/tests/geminiEngine.test.js`, `backend/tests/geminiEngine.llm.test.js`, `backend/tests/geminiEngine.egress.test.js`, `backend/tests/rewardDispatch.test.js`, `backend/tests/personalWeights.wiring.test.js`, `backend/tests/noveltyBandit.wiring.test.js`, `backend/tests/sessionHealthPolicy.test.js`, `backend/tests/emotionUpdateRetiredActivity.integration.test.js`, `backend/tests/globalIngest.test.js`, `backend/tests/wave4.aadUpdateBinding.test.js`, `backend/app/services/privacy/orphanSweep.js`, `backend/app/utils/userRedisPurge.js`, `backend/tests/orphanSweep.integration.test.js`, `backend/tests/orphanSweepNightly.integration.test.js`, `backend/tests/accountDeletionConsentMark.integration.test.js`, `backend/tests/accountDeletion.test.js`, `backend/tests/userDataExport.test.js`, `backend/tests/shadow.auth.test.js`, `backend/tests/userRedisPurge.test.js`, `backend/tests/consentWithdrawalSessionHealth.integration.test.js`, `backend/app/services/privacy/sessionHealthErasure.js`, `backend/app/services/privacy/spotifyErasure.js`, `backend/tests/shadow.set*.test.js`, `backend/tests/shadow.liveStore*.test.js`, `backend/tests/shadow.spotifyDisconnectEndsSet.test.js`, `backend/tests/spotifyDisconnectErasure.integration.test.js`, `backend/tests/accountDeletionJobs.redis.test.js`, `backend/tests/spotifyRevocation.service.integration.test.js`, `backend/tests/buildProfileDisconnectRace.integration.test.js`, `backend/tests/integrations.test.js`, `backend/tests/integrationsController.test.js`, `backend/tests/rewardJobRetention.redis.test.js`, `backend/tests/stateVectorAcceptance.redis.test.js`, `backend/app/services/privacy/providerContentErasure.js`, `backend/tests/providerContentClock.structural.test.js`, `backend/tests/rewardEvent.integration.test.js`, `backend/tests/personalWeights.integration.test.js`, `backend/scripts/verifyProdRunbooks.js`, `backend/tests/shadow.learnedTtlRunbook.test.js`, `backend/tests/shadow.learningLedgerClock.test.js`, `backend/tests/shadow.momentTracksOldShape.test.js`, `mobile/KokonadaHealth/src/net/wire.ts`, `mobile/KokonadaHealth/src/__tests__/seams.wire.test.ts`, `backend/tests/shadow.setHrShiftConsent.test.js`, `backend/app/config/features.js`, `backend/tests/seams.features.test.js`, `backend/.env.example`, `mobile/KokonadaHealth/src/i18n/catalog.en.ts`, `mobile/KokonadaHealth/src/i18n/catalog.he.ts`, `mobile/KokonadaHealth/src/i18n/__tests__/catalogs.test.ts`, `backend/tests/shadow.hrSetEndWithdrawalRace.test.js`, `backend/tests/shadow.hrLearnTapOrphanWindow.test.js`, `backend/tests/shadow.lineTrajectoryDirection.test.js`, `backend/tests/shadow.hrLearnTapLateBatch.test.js`, `backend/tests/shadow.lineKeepsCadence.test.js`, `backend/tests/trajectoryPlanner.test.js`
- resources: none
- state: claimed
- started: 2026-12-17

### M05
- task: `own:bp-t4-offers-privacy` (own)
- title: Build plan track 4: offers + privacy backend (docs/contracts on #375)
- branch: `feat/bp-t4-offers-privacy`
- paths: `backend/app/services/offers/**`, `backend/app/services/body/bodyState.js`, `backend/app/sockets/handlers.d/offers.js`, `backend/app/routes/mounts.d/offers.js`, `backend/app/routes/mounts.d/features.js`, `backend/app/services/privacy/**`, `backend/app/services/wearable/**`, `backend/app/agents/runtime/physiology/**`, `backend/app/agents/runtime/knowledge/stateTaxonomy.js`, `backend/app/agents/runtime/knowledge/explain.js`, `backend/app/services/biosonic/**`, `backend/app/controllers/consentController.js`, `backend/app/controllers/pulseController.js`, `backend/app/controllers/integrationsController.js`, `backend/app/routes/consent.js`, `backend/app/routes/pulse.js`, `backend/app/models/BiometricLog.js`, `backend/app/models/VitalSample.js`, `backend/app/models/ConsentRecord.js`, `backend/app/models/MedicalProfile.js`, `backend/app/models/MorningState.js`, `backend/app/queues/userJobPurge.js`, `backend/app/workers/stateVector.worker.js`, `backend/app/workers/dailyAnalysis.worker.js`, `backend/app/workers/biometricBuffer.worker.js`, `backend/app/config/features.js`, `backend/app/config/retention.js`, `backend/tests/offer.*.test.js`, `backend/tests/gate.*.test.js`, `backend/tests/bodyState.*.test.js`, `backend/tests/hrPath.*.test.js`, `backend/tests/withdraw.*.test.js`, `backend/tests/garminScope.*.test.js`, `backend/tests/groqEgress.*.test.js`, `backend/tests/biometricLog.*.test.js`, `docs/build-plan/progress/bp-t4-offers-privacy.md`, `TASKS.md`, `backend/app/services/body/restingDisplay.js`, `backend/app/agents/runtime/_shared/dto/telemetry.js`, `backend/sim/generator.js`, `backend/tests/anomalyFilter.test.js`, `backend/tests/consentController.test.js`, `backend/tests/consentGrantBuildLocale.integration.test.js`, `backend/tests/dailyAnalysis.worker.test.js`, `backend/tests/garmin*.test.js`, `backend/tests/healthStore.test.js`, `backend/tests/healthStoreAdapter.test.js`, `backend/tests/medicalProfileEncryptionRoundTrip.integration.test.js`, `backend/tests/metricStore.test.js`, `backend/tests/morningState.integration.test.js`, `backend/tests/pulse.test.js`, `backend/tests/seams.handlers.test.js`, `backend/tests/seams.mounts.test.js`, `backend/tests/shadow.a11.test.js`, `backend/tests/shadow.garmin*.test.js`, `backend/tests/sim.generator.test.js`, `backend/tests/sim.replay.integration.test.js`, `backend/tests/sleepSemantics.test.js`, `backend/tests/wave4.aadUpdateBinding.test.js`, `backend/tests/wave4.affectSeam.test.js`, `backend/tests/wave4.pulseSuperset.test.js`, `backend/tests/wave4.stateSeam.test.js`, `backend/tests/wave4.vitalIngest.test.js`, `backend/tests/wearableErasure.test.js`, `backend/tests/pulse.legacyWire.test.js`, `backend/tests/integrationsController.test.js`, `backend/tests/integrations.test.js`, `backend/tests/shadow.offerRowAfterWithdrawal.test.js`, `backend/tests/shadow.withdrawGrantRace.test.js`, `backend/tests/shadow.pulseRedisDown.test.js`, `backend/tests/shadow.offerBodyNow.test.js`, `backend/tests/shadow.offerEngineBounds.test.js`, `backend/tests/shadow.offerSocketWindow.test.js`, `backend/tests/shadow.offerBoundaryPrevious.test.js`, `backend/tests/shadow.offerSampleClock.test.js`, `backend/tests/shadow.offerPublishAfterLocalFailure.test.js`, `backend/tests/shadow.offerHandledAge.test.js`, `backend/tests/score.v2.golden.test.js`, `backend/tests/consentWithdrawalSessionHealth.integration.test.js`, `backend/tests/sessionHealthPolicy.test.js`, `backend/tests/sessionHealthSweep.integration.test.js`, `backend/tests/sessionHealthCount.integration.test.js`, `backend/tests/sessionHealthRace.integration.test.js`, `backend/scripts/sessionHealthCount.js`, `backend/tests/withdraw.hrCaches.test.js`, `backend/tests/consentWithdrawalErasure.integration.test.js`, `backend/tests/shadow.logIdFallback.test.js`
- resources: none
- state: claimed
- started: 2026-12-17

### M06
- task: `own:c-p2-2-c-p4-1-playlist-wire` (own)
- title: Server: playlist wire v2 — closed reason on playlist_error and a code on progress (C-P2-2), per-track receipt codes and per-set aims on playlist_ready (C-P4-1), for design-v2 P2 and P4
- branch: `feat/playlist-wire-v2`
- paths: `backend/app/sockets/biometricHandler.js`, `backend/app/services/generation/orchestrator.js`, `backend/app/services/generation/deterministicFallback.js`, `backend/app/services/generation/targetsBuilder.js`, `backend/app/agents/runtime/knowledge/stateTaxonomy.js`, `backend/app/agents/runtime/knowledge/explain.js`, `backend/tests/playlistWireV2.test.js`, `backend/tests/fixtures/playlistReady.v2.json`, `backend/tests/playlistReady.contract.test.js`, `backend/tests/biometricHandler.pipeline.test.js`, `backend/tests/biometricHandler.contextUri.test.js`, `backend/tests/shadow.generationFaultReply.test.js`, `backend/tests/socket.payloadDoor.test.js`, `backend/tests/websocket.test.js`, `backend/tests/wave4.explainReceipt.test.js`, `backend/tests/captionPipeline.test.js`, `backend/tests/playlistNormalization.test.js`, `backend/tests/stateTaxonomy.test.js`, `backend/tests/shadow.aimsNoVital.test.js`, `backend/tests/wave4.affectSeam.test.js`, `TASKS.md`, `backend/tests/shadow.playlistWireV2Gaps.test.js`, `backend/tests/shadow.healthShapedTerms.test.js`
- resources: none
- state: in-review · PR #362
- started: 2026-12-08

### M07
- task: `own:models-per-dispatch` (own)
- title: CLAUDE.md § Models: the orchestrator chooses each dispatch's model and effort by task (owner ruling 2026-12-08), class (a)
- branch: `chore/models-per-dispatch`
- paths: `CLAUDE.md`, `AGENTS.md`, `docs/ORCHESTRATOR_FABLE.md`, `docs/design-v2/decisions/DEC-205.md`, `docs/design-v2/decisions/DEC-199.md`, `docs/design-v2/DECISIONS.md`, `backend/tests/instructionLayerWaiver.test.js`, `backend/tests/shadow.instructionLayerWaiver.test.js`, `backend/tests/claudeSettings.policy.test.js`, `TASKS.md`, `.claude/agents/architect.md`, `.claude/agents/compliance-auditor.md`, `.claude/agents/coordinator.md`, `.claude/agents/custodian.md`, `.claude/agents/designer.md`, `.claude/agents/developer.md`, `.claude/agents/regulatory-researcher.md`, `.claude/agents/resilience-auditor.md`, `.claude/agents/security-auditor.md`, `.claude/agents/sentinel.md`, `backend/tests/shadow.dispatchModelPins.test.js`
- resources: none
- state: in-review · PR #363
- started: 2026-12-08

### M08
- task: `own:bp-t5-android-native` (own)
- title: Build plan track 5: Android native (Kotlin) (docs/contracts on #375)
- branch: `feat/bp-t5-android-native`
- paths: `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`, `mobile/KokonadaHealth/android/app/build.gradle`, `mobile/KokonadaHealth/android/app/proguard-rules.pro`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/background/**`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/outbox/**`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/security/**`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/strap/**`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainApplication.kt`, `mobile/KokonadaHealth/android/app/src/main/res/xml/**`, `mobile/KokonadaHealth/android/app/src/main/res/drawable/ic_notification*.xml`, `mobile/KokonadaHealth/src/native/**`, `mobile/KokonadaHealth/src/health/**`, `mobile/src/health/**`, `mobile/native-snippets/**`, `mobile/KokonadaHealth/scripts/lab/assertManifests.mjs`, `mobile/KokonadaHealth/android/app/src/test/**`, `docs/build-plan/progress/bp-t5-android-native.md`, `TASKS.md`, `mobile/KokonadaHealth/scripts/lab/uploadPermissions.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/uploadPermissions.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/assertManifests.test.ts`, `mobile/KokonadaHealth/scripts/lab/__fixtures__/merged-release-manifest-t5.xml`, `mobile/KokonadaHealth/src/testing/__tests__/permissions.test.ts`, `mobile/KokonadaHealth/android/app/src/lab/AndroidManifest.xml`, `mobile/KokonadaHealth/src/health/__tests__/**`, `mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.nativeLifecycle.test.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.nativeLifecycleWiring.test.ts`, `.github/workflows/ci.yml`, `backend/tests/ciKotlinUnitTests.test.js`, `backend/tests/helpers/ciKotlinUnitTests.js`, `backend/tests/shadow.ciKotlinUnitTestsMutations.test.js`
- resources: none
- state: claimed
- started: 2026-12-17

### M09
- task: `own:bp-t6-account-security` (own)
- title: Build plan track 6: account + security (docs/contracts on #375)
- branch: `feat/bp-t6-account-security`
- paths: `backend/app/services/auth/**`, `backend/app/services/mail/**`, `backend/app/services/account/**`, `backend/app/controllers/authController.js`, `backend/app/routes/auth.js`, `backend/app/middleware/auth.js`, `backend/app/middleware/rateLimiter.js`, `backend/app/middleware/requireToken.js`, `backend/app/utils/jwt.js`, `backend/app/utils/tokenDenylist.js`, `backend/app/utils/timingSafeEqual.js`, `backend/app/utils/redact.js`, `backend/app/models/User.js`, `backend/app/models/Identity.js`, `backend/app/models/RefreshToken.js`, `backend/app/models/Device.js`, `backend/app/models/AuthCode.js`, `backend/app/models/EmailChange.js`, `backend/app/models/DeletionReceipt.js`, `backend/app/index.js`, `backend/app/sockets/index.js`, `backend/package.json`, `backend/package-lock.json`, `mobile/KokonadaHealth/src/auth/**`, `mobile/KokonadaHealth/src/net/apiClient.ts`, `mobile/KokonadaHealth/src/storage/**`, `mobile/KokonadaHealth/src/pages/account/**`, `backend/tests/auth.*.test.js`, `docs/build-plan/progress/bp-t6-account-security.md`, `TASKS.md`, `backend/app/routes/mounts.d/account.js`, `backend/app/sockets/handlers.d/account.js`, `backend/tests/accountDeletion.test.js`, `backend/tests/seams.handlers.test.js`, `backend/tests/seams.requireToken.test.js`, `backend/tests/shadow.auth.test.js`, `backend/tests/wave4.aadUpdateBinding.test.js`, `backend/tests/sentryWire.integration.test.js`, `backend/app/services/privacy/erasure.js`, `backend/app/config/sentry.js`, `backend/tests/sentryScrub.test.js`, `backend/scripts/gdpr-delete.js`, `backend/app/services/privacy/userDataExport.js`, `backend/app/services/privacy/orphanSweep.js`, `backend/tests/orphanSweep.integration.test.js`, `backend/tests/accountDeletionConsentMark.integration.test.js`, `backend/tests/shadow.t6*.test.js`, `backend/tests/helpers/redisHashFake.js`, `backend/tests/userDataExport.test.js`, `backend/tests/userJobPurge.guards.test.js`
- resources: none
- state: claimed
- started: 2026-12-17

### M10
- task: `own:v2-f10-b1-chrome` (own)
- title: Design v2 F10 for B1, chrome and legal lane: NavBar, NavItem, TopBar, Avatar, ConnectionBanner, StatusMark, ErrorState, LegalLinks, VoiceText, AiDisclosure, PagerDots, Sheet, EmotionListSheet, GoogleSignInButton, AppleSignInSlot (PR-F10-B1b)
- branch: `feat/v2-f10-b1-chrome`
- paths: `mobile/KokonadaHealth/src/design/v2/components/NavBar/**`, `mobile/KokonadaHealth/src/design/v2/components/NavItem/**`, `mobile/KokonadaHealth/src/design/v2/components/TopBar/**`, `mobile/KokonadaHealth/src/design/v2/components/Avatar/**`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/**`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/**`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/**`, `mobile/KokonadaHealth/src/design/v2/components/LegalLinks/**`, `mobile/KokonadaHealth/src/design/v2/components/VoiceText/**`, `mobile/KokonadaHealth/src/design/v2/components/AiDisclosure/**`, `mobile/KokonadaHealth/src/design/v2/components/PagerDots/**`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/**`, `mobile/KokonadaHealth/src/design/v2/components/EmotionListSheet/**`, `mobile/KokonadaHealth/src/design/v2/components/GoogleSignInButton/**`, `mobile/KokonadaHealth/src/design/v2/components/AppleSignInSlot/**`, `mobile/KokonadaHealth/src/design/v2/components/index.ts`, `mobile/KokonadaHealth/src/design/v2/components/Icon/iconSet.ts`, `mobile/KokonadaHealth/src/design/v2/components/Icon/__tests__/iconSet.test.ts`, `mobile/KokonadaHealth/assets/brand/google/**`, `design-tokens/icons/**`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/freshness.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/generate.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__tests__/shadow.chromeSheet.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/__tests__/__fixtures__/importClosure.ts`
- resources: none
- state: claimed
- started: 2026-11-29

### M11
- task: `own:build-plan-phase0` (own)
- title: Build plan Phase 0 (contracts): DEC-207 on, ADRs from 0019, API and socket contracts, Pebble and Glass tokens, prototype digest, build-plan sources (docs only)
- branch: `docs/build-plan-phase0`
- paths: `docs/build-plan/**`, `docs/design-v2/DECISIONS.md`, `docs/design-v2/decisions/DEC-2*.md`, `docs/adr/**`, `docs/contracts/**`, `TASKS.md`
- resources: none
- state: claimed
- started: 2026-12-17

### M12
- task: `own:build-plan-seams` (own)
- title: Build plan seams SM-1 to SM-8: shared interfaces for the parallel tracks (flags off, stubs)
- branch: `feat/build-plan-seams`
- paths: `backend/app/routes/mounts.d/**`, `backend/app/index.js`, `backend/app/sockets/handlers.d/**`, `backend/app/sockets/index.js`, `backend/app/services/set/setBus.js`, `backend/app/services/auth/typedTokens.js`, `backend/app/middleware/requireToken.js`, `backend/app/config/features.js`, `backend/app/contracts/wire.js`, `backend/app/services/account/ageBand.js`, `backend/.env.example`, `backend/tests/seams.*.test.js`, `mobile/KokonadaHealth/src/native/**`, `mobile/KokonadaHealth/src/net/wire.ts`, `mobile/KokonadaHealth/src/auth/wire.ts`, `mobile/KokonadaHealth/src/__tests__/seams.*.test.ts`, `TASKS.md`, `backend/app/middleware/auth.js`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`
- resources: none
- state: claimed
- started: 2026-12-17

## Bedrack

### B01
- task: `own:coord-ci-pr-metadata` (own)
- title: Use GitHub PR state in coordination CI
- branch: `codex/coord-ci-pr-metadata`
- paths: `scripts/coord/coord.js`, `scripts/coord/lib/gh.js`, `scripts/coord/lib/render.js`, `scripts/coord/lib/collide.js`, `backend/tests/coord.e2e.test.js`, `backend/tests/coord.collide.test.js`, `.github/workflows/coordination.yml`, `backend/tests/ciWorkflowPermissions.test.js`, `TASKS.md`
- resources: none
- state: in-review · PR #239
- started: 2026-10-08

### B02
_free_

### B03
_free_

### B04
_free_

### B05
_free_

### B06
_free_
