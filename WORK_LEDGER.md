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
- task: `own:v2-play-contracts` (own)
- title: Design v2 B2 G7 playback contracts C-P3-1, C-P3-2 (with E-P3-3), C-P3-3 and C-P4-2 (PR-PLAY)
- branch: `feat/v2-play-contracts`
- paths: `mobile/KokonadaHealth/src/experience/player/spotifyController.ts`, `mobile/KokonadaHealth/src/experience/player/spotifyRemoteAdapter.ts`, `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts`, `mobile/KokonadaHealth/src/experience/playback/nowPlayingStore.ts`, `mobile/KokonadaHealth/src/experience/playback/coverArtResolver.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackQueue.ts`, `mobile/KokonadaHealth/src/experience/playback/setAimsStore.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts`, `mobile/KokonadaHealth/src/experience/player/__tests__/**`, `mobile/KokonadaHealth/src/experience/playback/__tests__/**`, `mobile/KokonadaHealth/src/__tests__/shadow.playback.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.context.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.qa4.network.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.experience.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.p3MoreOutcome.test.ts`, `mobile/KokonadaHealth/src/testing/stores.ts`, `mobile/KokonadaHealth/src/testing/__tests__/spotify.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.p3MoreOutcomeTypes.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.coverStatusReset.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.positionWallClock.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M02
- task: `own:v2-onb-contract` (own)
- title: Design v2 B1 G7 onboarding contract C8 (PR-ONB)
- branch: `feat/v2-onb-contract`
- paths: `mobile/KokonadaHealth/src/onboarding/accountOnboarding.ts`, `mobile/KokonadaHealth/src/onboarding/__tests__/accountOnboarding.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.c8Onboarding.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M03
- task: `own:ra1-heart-discovery-cache` (own)
- title: BE-231 RA-1: a per-user discovery cache disc:bio:<userId>, refreshed only by user-driven events; the heart branch reads it only and sends no Spotify discovery request
- branch: `fix/ra1-heart-discovery-cache`
- paths: `backend/app/sockets/biometricHandler.js`, `backend/app/services/discovery/discoveryCache.js`, `backend/app/utils/userRedisPurge.js`, `backend/app/services/privacy/spotifyErasure.js`, `backend/tests/discoveryCache.test.js`, `backend/tests/discoveryHealthEgress.test.js`, `backend/tests/discoveryHealthEgress.structural.test.js`, `backend/tests/biometricHandler.pipeline.test.js`, `backend/tests/heartConsentGate.integration.test.js`, `backend/tests/userRedisPurge.test.js`, `backend/tests/spotifyDisconnectErasure.integration.test.js`, `backend/tests/sessionHealthDeclarations.test.js`, `backend/tests/consentWithdrawalSessionHealth.integration.test.js`, `backend/tests/shadow.generationFaultReply.test.js`, `backend/tests/youtubeEgressSeam.integration.test.js`, `docs/PRIVACY_DECLARATIONS.md`, `TASKS.md`, `backend/tests/shadow.discoveryRefreshStorm.test.js`
- resources: none
- state: claimed
- started: 2026-11-22

### M04
- task: `own:v2-f10-design-fixes` (own)
- title: Design v2 F10: the designer's rulings of 2026-12-01 on the built components: Button height and ui.label, ProgressText reserved line and inline mode, ReservedSlot lines2x, person.svg, ConnectionBanner action row, PagerDots crossfade, StatusMark kind, sheet.hairline, EmotionListSheet row focus, Sheet focus RA-11 to RA-14 (UI-430 to UI-433, UI-435 to UI-438)
- branch: `feat/v2-f10-design-fixes`
- paths: `mobile/KokonadaHealth/src/design/v2/components/Button/**`, `mobile/KokonadaHealth/src/design/v2/components/ProgressText/**`, `mobile/KokonadaHealth/src/design/v2/components/ReservedSlot/**`, `mobile/KokonadaHealth/src/design/v2/components/AiDisclosure/**`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/**`, `mobile/KokonadaHealth/src/design/v2/components/PagerDots/**`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/**`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/**`, `mobile/KokonadaHealth/src/design/v2/components/EmotionListSheet/**`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/**`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/**`, `mobile/KokonadaHealth/src/design/v2/components/Icon/**`, `mobile/KokonadaHealth/src/design/v2/components/Heading/**`, `design-tokens/icons/person.svg`, `design-tokens/direction.abyss.tokens.json`, `mobile/KokonadaHealth/src/design/v2/tokens/**`, `mobile/KokonadaHealth/src/__tests__/shadow.chromeSheetFocus.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/generate.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/scripts/tokens/__tests__/__fixtures__/direction.fixture-inner.tokens.json`, `mobile/KokonadaHealth/scripts/tokens/__tests__/__fixtures__/direction.fixture-outer.tokens.json`, `mobile/KokonadaHealth/scripts/field/bandEvidence.stamp.json`, `mobile/KokonadaHealth/src/design/lab/scenes/NoticeScene.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.f10DesignFixes.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/MedicalDisclaimer/**`, `mobile/KokonadaHealth/src/design/lab/f10/F10Scenes.tsx`
- resources: none
- state: claimed
- started: 2026-12-01

### M05
- task: `MB-277` (TASKS)
- title: The socket's pending request is stamped with its epoch and never re-sent on another account's socket (SA330-1)
- branch: `fix/mb277-socket-epoch`
- paths: `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/net/__tests__/socketClient.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.socketReplaceFor.test.ts`, `mobile/KokonadaHealth/src/testing/__tests__/socket.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.socketEpochResend.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.socketReconnectDuplicate.test.ts`, `TASKS.md`
- resources: none
- state: claimed
- started: 2026-12-01

### M06
- task: `own:v2-hl1` (own)
- title: Design v2 B2 G7 health lane L1: C-P2-4, the item-124 split, C-P6-4, C-P5-7, with the per-account Live condition of DEC-194 item 155 (PR-HL1)
- branch: `feat/v2-hl1`
- paths: `mobile/KokonadaHealth/src/health/healthLane.ts`, `mobile/KokonadaHealth/src/health/liveHr.ts`, `mobile/KokonadaHealth/src/health/restFallback.ts`, `mobile/KokonadaHealth/src/health/biometricsWiring.ts`, `mobile/KokonadaHealth/src/health/healthSync.ts`, `mobile/KokonadaHealth/src/health/fetchHistory.ts`, `mobile/KokonadaHealth/src/health/healthLaneServices.ts`, `mobile/KokonadaHealth/src/health/healthReadGate.ts`, `mobile/KokonadaHealth/src/health/__tests__/healthLane.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/liveHr.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/restFallback.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/biometricsWiring.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/healthSync.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/fetchHistory.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/healthLaneServices.test.ts`, `mobile/KokonadaHealth/src/health/__tests__/healthReadGate.test.ts`, `mobile/KokonadaHealth/src/state/warm/warmStore.ts`, `mobile/KokonadaHealth/src/state/warm/__tests__/warmStore.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.hcReadSwitch.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.healthReadGateCoverage.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.owedWithdraw.test.ts`, `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.c9Composition.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/health/bleHeartRate.ts`, `mobile/KokonadaHealth/src/health/__tests__/bleHeartRate.test.ts`, `mobile/KokonadaHealth/src/health/liveHrLimits.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.heartOneShotAge.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.liveHrSendsOnlyWhenLive.test.ts`, `mobile/KokonadaHealth/src/experience/profile/__tests__/profileServices.healthLane.test.ts`, `backend/tests/surfaceBoundaryGuard.test.js`, `mobile/KokonadaHealth/src/prodBootstrap.ts`, `mobile/KokonadaHealth/src/__tests__/prodBootstrap.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.pushDemandSingleWriter.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.bootLateIdentity.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.healthLane.test.ts`, `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/net/__tests__/socketClient.test.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts`, `mobile/KokonadaHealth/src/__contracts__/pins.ts`, `mobile/KokonadaHealth/src/__contracts__/retire.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.socketEpochResend.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.socketReconnectDuplicate.test.ts`, `mobile/KokonadaHealth/src/experience/generate/generateController.ts`, `mobile/KokonadaHealth/src/experience/generate/__tests__/generateController.test.ts`, `mobile/KokonadaHealth/src/experience/generate/liveModeStore.ts`, `mobile/KokonadaHealth/src/experience/generate/__tests__/liveModeStore.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.heartResendSampleAge.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.heartAbandonSignals.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M07
- task: `own:v2-g8-lab` (own)
- title: Design v2 PR-LAB and the G8 lab scenes for the F10 B1 components: LabRoot, the lab's launch-argument direction (RA-48), import-graph exclusion, one scene per control and chrome component, and the emulator capture set (UI-372, UI-411)
- branch: `feat/v2-g8-lab`
- paths: `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/src/design/lab/**`, `mobile/KokonadaHealth/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt`, `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/assertLabExcluded.test.ts`, `mobile/KokonadaHealth/scripts/lab/assertPagesBoundary.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/assertPagesBoundary.test.ts`, `mobile/KokonadaHealth/scripts/jest/__tests__/devPreviewExcluded.test.ts`, `mobile/KokonadaHealth/scripts/jest/__tests__/jestProjects.test.ts`, `mobile/KokonadaHealth/scripts/lab/capture-plans/**`, `mobile/KokonadaHealth/scripts/lab/README.md`, `TASKS.md`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/scripts/lab/lib/protocol.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/capture.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/harnessProtocol.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/captureSession.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.f10Plan.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M08
- task: `own:v2-foundations` (own)
- title: Design v2 foundations: tokens, fonts, typeface provider, copy port, hero components, Design Lab scenes
- branch: `feat/v2-foundations`
- paths: `TASKS.md`, `design-tokens/base.tokens.json`, `design-tokens/direction.abyss.tokens.json`, `mobile/KokonadaHealth/assets/fonts/Bellefair-Regular.ttf`, `mobile/KokonadaHealth/assets/fonts/Heebo-Light.ttf`, `mobile/KokonadaHealth/assets/fonts/Heebo-Medium.ttf`, `mobile/KokonadaHealth/assets/fonts/Heebo-Regular.ttf`, `mobile/KokonadaHealth/assets/fonts/Heebo-SemiBold.ttf`, `mobile/KokonadaHealth/assets/fonts/OFL-Bellefair.txt`, `mobile/KokonadaHealth/assets/fonts/OFL-Heebo.txt`, `mobile/KokonadaHealth/assets/fonts/README.md`, `mobile/KokonadaHealth/react-native.config.js`, `mobile/KokonadaHealth/scripts/field/bandEvidence.stamp.json`, `mobile/KokonadaHealth/scripts/lab/README.md`, `mobile/KokonadaHealth/scripts/lab/__tests__/bundleAndBuild.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/capture.test.ts`, `mobile/KokonadaHealth/scripts/lab/buildLabApk.mjs`, `mobile/KokonadaHealth/scripts/lab/bundleLab.mjs`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/scripts/tokens/__tests__/__fixtures__/direction.fixture-inner.tokens.json`, `mobile/KokonadaHealth/scripts/tokens/__tests__/__fixtures__/direction.fixture-outer.tokens.json`, `mobile/KokonadaHealth/scripts/tokens/__tests__/freshness.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/generate.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/schema.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/secretScanShape.test.ts`, `mobile/KokonadaHealth/scripts/tokens/generate.mjs`, `mobile/KokonadaHealth/scripts/tokens/lib/emit.mjs`, `mobile/KokonadaHealth/scripts/tokens/lib/schema.mjs`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/design/__tests__/fontLicence.test.ts`, `mobile/KokonadaHealth/src/design/__tests__/v2FaceSources.test.ts`, `mobile/KokonadaHealth/src/design/lab/FontProbes.tsx`, `mobile/KokonadaHealth/src/design/lab/LabRoot.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/FontsScene.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/HeroScene.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/HeroSceneRtl.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/LabRoot.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/PartsScenes.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/__fixtures__/drawnFaces.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/__fixtures__/skiaHeadless.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/__fixtures__/yogaRtl.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/capturePlans.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/fieldScenes.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/fonts.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/heroDriverMutants.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/labExclusion.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/labFontGate.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/labScenesRtl.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/labTypefaceGate.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/params.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/partsMutants.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/sceneGroups.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/scenes.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/yogaRtlModel.test.tsx`, `mobile/KokonadaHealth/src/design/lab/fieldScenes.ts`, `mobile/KokonadaHealth/src/design/lab/fonts.ts`, `mobile/KokonadaHealth/src/design/lab/params.ts`, `mobile/KokonadaHealth/src/design/lab/parts/partsIds.ts`, `mobile/KokonadaHealth/src/design/lab/parts/sampleLegalDoc.ts`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/fonts.ts`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/hero.ts`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/parts.ts`, `mobile/KokonadaHealth/src/design/lab/scenes.ts`, `mobile/KokonadaHealth/src/design/lab/scenes/FieldScene.tsx`, `mobile/KokonadaHealth/src/design/lab/scenes/FontsScene.tsx`, `mobile/KokonadaHealth/src/design/lab/scenes/HeroScene.tsx`, `mobile/KokonadaHealth/src/design/lab/scenes/NoticeScene.tsx`, `mobile/KokonadaHealth/src/design/lab/scenes/ReaderScene.tsx`, `mobile/KokonadaHealth/src/design/lab/scenes/WellHintScene.tsx`, `mobile/KokonadaHealth/src/design/v2/__tests__/isolation.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/**`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/InlineNotice.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/__tests__/InlineNotice.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/__tests__/actionLayout.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/__tests__/inlineNoticeClosure.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/actionLayout.ts`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/index.ts`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/LegalReader.tsx`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/__tests__/LegalReader.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/__tests__/legalDocument.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/__tests__/legalReaderClosure.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/index.ts`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/legalDocument.ts`, `mobile/KokonadaHealth/src/design/v2/components/LegalReader/readerSpace.ts`, `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Well/__tests__/Well.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/__tests__/__fixtures__/importClosure.ts`, `mobile/KokonadaHealth/src/design/v2/copy/**`, `mobile/KokonadaHealth/src/design/v2/field/FieldSurface.tsx`, `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx`, `mobile/KokonadaHealth/src/design/v2/field/__tests__/FieldView.test.tsx`, `mobile/KokonadaHealth/src/design/v2/field/__tests__/fieldLaw.test.ts`, `mobile/KokonadaHealth/src/design/v2/field/__tests__/placementLedger.test.ts`, `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`, `mobile/KokonadaHealth/src/design/v2/field/fieldLaw.ts`, `mobile/KokonadaHealth/src/design/v2/field/placementLedger.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/__tests__/extensionsBoundary.test.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/__tests__/neverRed.beadTwin.test.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/__tests__/neverRed.full.abyss.sweeps.test.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/__tests__/tokens.rules.test.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/neverRedSweeps.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/tokens.extensions.generated.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/tokens.generated.ts`, `mobile/KokonadaHealth/src/design/v2/tokens/tokens.statics.generated.ts`, `mobile/KokonadaHealth/src/design/v2/typeface/**`, `mobile/KokonadaHealth/src/design/v2FaceSources.ts`
- resources: none
- state: claimed
- started: 2026-11-28

### M09
- task: `own:v2-boot-contract` (own)
- title: Design v2 B1 G7 boot contract C2: the local-first ignition in prodBootstrap (PR-BOOT)
- branch: `feat/v2-boot-contract`
- paths: `mobile/KokonadaHealth/src/prodBootstrap.ts`, `mobile/KokonadaHealth/src/__tests__/prodBootstrap.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.sessionEndBridge.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.healthLane.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__tests__/shadow.completeSignInOwnership.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M10
- task: `own:v2-f10-b1-chrome` (own)
- title: Design v2 F10 for B1, chrome and legal lane: NavBar, NavItem, TopBar, Avatar, ConnectionBanner, StatusMark, ErrorState, LegalLinks, VoiceText, AiDisclosure, PagerDots, Sheet, EmotionListSheet, GoogleSignInButton, AppleSignInSlot (PR-F10-B1b)
- branch: `feat/v2-f10-b1-chrome`
- paths: `mobile/KokonadaHealth/src/design/v2/components/NavBar/**`, `mobile/KokonadaHealth/src/design/v2/components/NavItem/**`, `mobile/KokonadaHealth/src/design/v2/components/TopBar/**`, `mobile/KokonadaHealth/src/design/v2/components/Avatar/**`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/**`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/**`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/**`, `mobile/KokonadaHealth/src/design/v2/components/LegalLinks/**`, `mobile/KokonadaHealth/src/design/v2/components/VoiceText/**`, `mobile/KokonadaHealth/src/design/v2/components/AiDisclosure/**`, `mobile/KokonadaHealth/src/design/v2/components/PagerDots/**`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/**`, `mobile/KokonadaHealth/src/design/v2/components/EmotionListSheet/**`, `mobile/KokonadaHealth/src/design/v2/components/GoogleSignInButton/**`, `mobile/KokonadaHealth/src/design/v2/components/AppleSignInSlot/**`, `mobile/KokonadaHealth/src/design/v2/components/index.ts`, `mobile/KokonadaHealth/src/design/v2/components/Icon/iconSet.ts`, `mobile/KokonadaHealth/src/design/v2/components/Icon/__tests__/iconSet.test.ts`, `mobile/KokonadaHealth/assets/brand/google/**`, `design-tokens/icons/**`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/freshness.test.ts`, `mobile/KokonadaHealth/scripts/tokens/__tests__/generate.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__tests__/shadow.chromeSheet.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/__tests__/__fixtures__/importClosure.ts`
- resources: none
- state: claimed
- started: 2026-11-29

### M11
- task: `own:records-items-152-157` (own)
- title: Design v2 records: DEC-194 items 152 to 157 (the owner's rounds 41 to 44), DEC-204 (the B2 and B3 re-affirmation errata under DEC-142: P4 under item 143, P5 under item 157), and the re-affirmation rows
- branch: `docs/records-152-157`
- paths: `docs/design-v2/decisions/DEC-194.md`, `docs/design-v2/decisions/DEC-204.md`, `docs/design-v2/DECISIONS.md`, `TASKS.md`, `docs/design-v2/decisions/DEC-039.md`, `docs/design-v2/decisions/DEC-201.md`, `docs/design-v2/registry/CMP-018.md`
- resources: none
- state: claimed
- started: 2026-11-29

### M12
- task: `own:v2-f10-b2` (own)
- title: Design v2 F10 for B2: CoverArt, AttributionSlot, LinkBack, TrackMeta, TrackRow, Transport, ProgressTrack, SourceTag, NowPlayingStrip, MedicalDisclaimer, NumberText, EmptyState, Toggle, RadioGroup, ListRow, and C-P2-5's ctaState pin (PR-F10-B2)
- branch: `feat/v2-f10-b2`
- paths: `mobile/KokonadaHealth/src/design/v2/components/CoverArt/**`, `mobile/KokonadaHealth/src/design/v2/components/AttributionSlot/**`, `mobile/KokonadaHealth/src/design/v2/components/LinkBack/**`, `mobile/KokonadaHealth/src/design/v2/components/TrackMeta/**`, `mobile/KokonadaHealth/src/design/v2/components/TrackRow/**`, `mobile/KokonadaHealth/src/design/v2/components/Transport/**`, `mobile/KokonadaHealth/src/design/v2/components/ProgressTrack/**`, `mobile/KokonadaHealth/src/design/v2/components/SourceTag/**`, `mobile/KokonadaHealth/src/design/v2/components/NowPlayingStrip/**`, `mobile/KokonadaHealth/src/design/v2/components/MedicalDisclaimer/**`, `mobile/KokonadaHealth/src/design/v2/components/NumberText/**`, `mobile/KokonadaHealth/src/design/v2/components/EmptyState/**`, `mobile/KokonadaHealth/src/design/v2/components/Toggle/**`, `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/**`, `mobile/KokonadaHealth/src/design/v2/components/ListRow/**`, `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/**`, `mobile/KokonadaHealth/src/design/v2/components/index.ts`, `mobile/KokonadaHealth/assets/brand/spotify/**`, `mobile/KokonadaHealth/src/design/v2/components/Icon/iconSet.ts`, `mobile/KokonadaHealth/src/design/v2/components/Icon/__tests__/iconSet.test.ts`, `design-tokens/icons/**`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `TASKS.md`
- resources: none
- state: claimed
- started: 2026-12-01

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
