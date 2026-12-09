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
- task: `own:v2-g8-b1-captures` (own)
- title: Design v2 G8 for F10 B1: refresh the Design Lab scenes to main after #334 (UI-482, D335-1, D335-4) and capture f10-b1.json on the emulator (UI-480, UI-481, UI-484)
- branch: `feat/v2-g8-b1-captures`
- paths: `mobile/KokonadaHealth/src/design/lab/**`, `mobile/KokonadaHealth/scripts/lab/capture-plans/**`, `mobile/KokonadaHealth/src/__tests__/shadow.f10Plan.test.ts`, `TASKS.md`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/scripts/lab/lib/**`, `mobile/KokonadaHealth/scripts/lab/__tests__/**`, `mobile/KokonadaHealth/scripts/lab/__fixtures__/**`, `mobile/KokonadaHealth/scripts/lab/reports/**`, `mobile/KokonadaHealth/src/__tests__/shadow.f10PlanStates.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.f10StageInsetDeadline.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.captureFittedWindow.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerTarget.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.f10PlusInsets.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/Button/**`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/**`, `mobile/KokonadaHealth/src/design/v2/components/Link/**`, `mobile/KokonadaHealth/src/design/v2/components/TextField/**`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/**`, `mobile/KokonadaHealth/src/design/v2/components/EmotionListSheet/**`, `mobile/KokonadaHealth/src/design/v2/components/IconButton/**`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/**`, `mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerScales.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/**`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/**`, `mobile/KokonadaHealth/src/design/v2/components/Checkbox/**`, `mobile/KokonadaHealth/src/design/v2/components/ReservedSlot/**`, `mobile/KokonadaHealth/src/design/v2/components/TrackMeta/**`, `mobile/KokonadaHealth/src/design/v2/components/ConsentDocument/**`, `mobile/KokonadaHealth/src/design/v2/components/LineStrut/**`, `mobile/KokonadaHealth/src/design/v2/components/AiDisclosure/__tests__/**`, `mobile/KokonadaHealth/src/design/v2/components/MedicalDisclaimer/__tests__/**`, `mobile/KokonadaHealth/src/design/v2/components/index.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.lineHeightPlatform.test.ts`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`
- resources: none
- state: claimed
- started: 2026-12-03

### M02
- task: `own:arch011-halt-reissue` (own)
- title: ARCH-011 records: re-issue CMP-021, CMP-038, CMP-046 and CMP-138 on merged fixes and recorded evidence; correct the 2026-12-08 Spotify effective-date lines in CMP-018 and CMP-008 (Terms V11 and Policy effective 2027-01-07); INDEX HALT table cross-references; owed TASKS rows
- branch: `docs/arch011-halt-reissue`
- paths: `docs/design-v2/registry/CMP-008.md`, `docs/design-v2/registry/CMP-018.md`, `docs/design-v2/registry/CMP-021.md`, `docs/design-v2/registry/CMP-022.md`, `docs/design-v2/registry/CMP-038.md`, `docs/design-v2/registry/CMP-046.md`, `docs/design-v2/registry/CMP-138.md`, `docs/design-v2/registry/INDEX.md`, `TASKS.md`
- resources: none
- state: in-review · PR #360
- started: 2026-12-08

### M03
- task: `own:v2-test-build` (own)
- title: Design v2 full test build: all 13 pages (P1-P14, P13 store assets) integrated against production on test/v2-full; never merged to main as-is
- branch: `test/v2-full`
- paths: `mobile/KokonadaHealth/src/pages/**`, `mobile/KokonadaHealth/src/app/**`, `mobile/KokonadaHealth/src/i18n/**`, `mobile/KokonadaHealth/src/design/v2/**`, `mobile/KokonadaHealth/src/design/lab/**`, `mobile/KokonadaHealth/src/navigation/**`, `mobile/KokonadaHealth/App.tsx`, `mobile/KokonadaHealth/src/__tests__/**`, `mobile/KokonadaHealth/scripts/brand/**`, `mobile/KokonadaHealth/scripts/lab/**`, `mobile/KokonadaHealth/package.json`, `mobile/KokonadaHealth/package-lock.json`, `design-tokens/base.tokens.json`, `design-tokens/direction.abyss.tokens.json`, `design-tokens/icons/**`, `docs/design-v2/pages/**`, `docs/store/**`, `mobile/KokonadaHealth/assets/**`, `TASKS.md`, `mobile/KokonadaHealth/src/__contracts__/**`, `mobile/KokonadaHealth/index.js`, `mobile/KokonadaHealth/app.json`, `mobile/KokonadaHealth/jest.config.js`, `mobile/KokonadaHealth/android/app/src/main/res/**`, `mobile/KokonadaHealth/android/app/src/main/java/**`, `mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml`, `mobile/KokonadaHealth/src/playback/**`, `mobile/KokonadaHealth/src/net/**`, `mobile/KokonadaHealth/src/legal/**`, `mobile/KokonadaHealth/src/health/**`, `mobile/KokonadaHealth/src/auth/**`, `mobile/KokonadaHealth/src/onboarding/**`, `mobile/KokonadaHealth/src/state/**`, `mobile/KokonadaHealth/src/experience/**`, `mobile/KokonadaHealth/scripts/licences/**`
- resources: none
- state: claimed
- started: 2026-12-08

### M04
- task: `own:v2-g8-b23-captures` (own)
- title: Design v2 G8 for F10 B2 and B3: fix D348-1 to D348-4 on the lab scenes (UI-620 to UI-623) and capture f10-b2.json and f10-b3.json on the API 35 emulator (UI-451, UI-516)
- branch: `feat/v2-g8-b23-captures`
- paths: `mobile/KokonadaHealth/src/design/lab/f10batch/**`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/f10b2.ts`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/f10b3.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/**`, `mobile/KokonadaHealth/scripts/lab/capture-plans/f10-b2.json`, `mobile/KokonadaHealth/scripts/lab/capture-plans/f10-b3*.json`, `mobile/KokonadaHealth/scripts/lab/capture-plans/g8-b2.json`, `mobile/KokonadaHealth/scripts/lab/capture-plans/g8-b3*.json`, `TASKS.md`, `mobile/KokonadaHealth/scripts/lab/__tests__/capture.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/manifestBuilders.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/manifestSkiaBackend.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/reportsRowLayout.test.ts`, `mobile/KokonadaHealth/scripts/lab/capture-plans/f10-b1-plus.json`, `mobile/KokonadaHealth/scripts/lab/capture-plans/f10-b1.json`, `mobile/KokonadaHealth/scripts/lab/capture-plans/g8-b1-plus.json`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/scripts/lab/lib/manifest.mjs`, `mobile/KokonadaHealth/scripts/lab/reports/rowLayout.mjs`, `mobile/KokonadaHealth/src/__tests__/shadow.captureFittedWindow.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerTarget.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.f10Plan.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.f10PlanStates.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.f10PlusInsets.test.ts`, `mobile/KokonadaHealth/src/design/lab/LabRoot.tsx`, `mobile/KokonadaHealth/src/design/lab/f10/F10Scenes.tsx`, `mobile/KokonadaHealth/src/design/lab/f10/F10Stage.tsx`, `mobile/KokonadaHealth/src/design/lab/f10/f10Ids.ts`, `mobile/KokonadaHealth/src/design/lab/f10/stageInsets.tsx`, `mobile/KokonadaHealth/src/design/lab/sceneGroups/f10.ts`, `mobile/KokonadaHealth/src/design/lab/scenes/FieldScene.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Button/Button.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Button/__tests__/Button.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/ConnectionBanner.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ConnectionBanner/__tests__/ConnectionBanner.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/ErrorState.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ErrorState/__tests__/ErrorState.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/IconButton/IconButton.tsx`, `mobile/KokonadaHealth/src/design/v2/components/IconButton/__tests__/IconButton.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/Sheet.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Sheet/__tests__/Sheet.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/TextField/TextField.tsx`, `mobile/KokonadaHealth/src/design/v2/components/TextField/__tests__/TextField.test.tsx`, `mobile/KokonadaHealth/src/__contracts__/__tests__/pinnedCallers.test.ts`, `mobile/KokonadaHealth/src/__contracts__/deadList.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.connectionBannerScales.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.lineHeightPlatform.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/__fixtures__/stageInsets.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/capturePlans.test.ts`, `mobile/KokonadaHealth/src/design/lab/__tests__/f10Scenes.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/f10StageInset.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/labScenesRtl.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/partsMutants.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/scenes.test.tsx`, `mobile/KokonadaHealth/src/design/lab/__tests__/shadow.f10StageInsetDeadline.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/AiDisclosure/__tests__/AiDisclosure.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Checkbox/Checkbox.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Checkbox/__tests__/Checkbox.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ConsentDocument/ConsentDocument.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ConsentDocument/__tests__/ConsentDocument.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/InlineNotice.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/__tests__/InlineNotice.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/__tests__/actionLayout.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/actionLayout.ts`, `mobile/KokonadaHealth/src/design/v2/components/InlineNotice/index.ts`, `mobile/KokonadaHealth/src/design/v2/components/LineStrut/LineStrut.tsx`, `mobile/KokonadaHealth/src/design/v2/components/LineStrut/__tests__/LineStrut.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/MedicalDisclaimer/__tests__/MedicalDisclaimer.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/MedicalDisclaimer/__tests__/shadow.medicalDisclaimerNoWords.test.ts`, `mobile/KokonadaHealth/src/design/v2/components/ReservedSlot/ReservedSlot.tsx`, `mobile/KokonadaHealth/src/design/v2/components/ReservedSlot/__tests__/ReservedSlot.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/StatusMark.tsx`, `mobile/KokonadaHealth/src/design/v2/components/StatusMark/__tests__/StatusMark.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/TrackMeta/TrackMeta.tsx`, `mobile/KokonadaHealth/src/design/v2/components/TrackMeta/__tests__/TrackMeta.test.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Dialog/**`, `mobile/KokonadaHealth/src/design/v2/components/ListRow/**`, `mobile/KokonadaHealth/src/design/v2/components/ConsentChoicePair/**`, `mobile/KokonadaHealth/src/__tests__/shadow.f10BatchPlanSuffixes.test.ts`, `mobile/KokonadaHealth/scripts/lab/__fixtures__/fakeDevice.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/focusProblem.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/reportsHarness.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/sessionHarness.test.ts`, `mobile/KokonadaHealth/scripts/lab/lib/device.mjs`, `mobile/KokonadaHealth/scripts/lab/capture-plans/f10-b3-ls.json`
- resources: none
- state: claimed
- started: 2026-12-04

### M05
- task: `own:c-p8-1-sessions-taps` (own)
- title: Server: GET /api/sessions DTO carries the session's real manual taps (C-P8-1, design-v2 P8 begin-again) and an explicit erased flag
- branch: `feat/c-p8-1-sessions-taps`
- paths: `backend/app/controllers/sessionsController.js`, `backend/app/routes/sessions.js`, `backend/tests/sessionsDtoTaps.test.js`, `backend/tests/sessions.test.js`, `backend/tests/shadow.a11.test.js`, `backend/tests/sessions.retentionGuard.integration.test.js`, `backend/tests/consentWithdrawalSessionHealth.integration.test.js`, `TASKS.md`
- resources: none
- state: in-review · PR #361
- started: 2026-12-08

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
- task: `own:be053-spotify-revocation-v2` (own)
- title: BE-053 (CMP-139): erase Spotify data after a refusal on Spotify's side (marker, day-3 re-check, breaker bounded at day 4, daily spotify-token-health job), settle before relink (BE-064 server half), erasedAfterRefusal status field, privacy declarations. Replaces #364.
- branch: `fix/be053-spotify-revocation-v2`
- paths: `backend/app/services/spotify.js`, `backend/app/models/User.js`, `backend/app/services/privacy/spotifyErasure.js`, `backend/app/services/privacy/spotifyRevocation.js`, `backend/app/controllers/integrationsController.js`, `backend/app/queues/definitions.js`, `backend/app/workers/index.js`, `backend/app/workers/spotifyTokenHealth.worker.js`, `backend/app/index.js`, `backend/.env.example`, `docs/PRIVACY_DECLARATIONS.md`, `backend/tests/spotifyRevocation*.test.js`, `backend/tests/spotifyTokenHealth.worker.test.js`, `backend/tests/spotifyReconnectSettle.integration.test.js`, `backend/tests/spotifyRefreshNoPurge.integration.test.js`, `backend/tests/spotifyService.test.js`, `backend/tests/queues.test.js`, `backend/tests/spotifyRefreshAfterDisconnect.integration.test.js`, `backend/tests/spotifyStatus*.test.js`, `backend/tests/integrationsController.test.js`, `backend/tests/youtubeDeclarations.test.js`, `TASKS.md`
- resources: none
- state: in-review · PR #365
- started: 2026-12-09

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
