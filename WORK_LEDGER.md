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
- task: `own:v2-f5a-edge-to-edge` (own)
- title: Design v2 F5a: edge to edge on every supported API (UI-528, DEC-173 ruling 5, CMP-110): inset port, SystemInsetsRoot, native bar styles, live-v1 inset mitigation
- branch: `feat/v2-f5a-edge-to-edge`
- paths: `mobile/KokonadaHealth/android/gradle.properties`, `mobile/KokonadaHealth/android/app/src/main/res/values/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-night/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-v27/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/res/values-night-v27/styles.xml`, `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt`, `mobile/KokonadaHealth/App.tsx`, `mobile/KokonadaHealth/__tests__/App.test.tsx`, `mobile/KokonadaHealth/src/design/v2/insets/**`, `mobile/KokonadaHealth/src/app/SystemInsetsRoot.tsx`, `mobile/KokonadaHealth/src/app/__tests__/SystemInsetsRoot.test.tsx`, `mobile/KokonadaHealth/src/experience/profile/ProfileScreen.tsx`, `mobile/KokonadaHealth/src/experience/profile/__tests__/ProfileScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/profile/__tests__/ProfileScreenGrantProvenance.test.tsx`, `mobile/KokonadaHealth/src/experience/connect/ConnectServicesScreen.tsx`, `mobile/KokonadaHealth/src/experience/connect/__tests__/ConnectServicesScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/connect/__tests__/ConnectServicesGrantProvenance.test.tsx`, `mobile/KokonadaHealth/src/experience/connect/__tests__/ConnectServicesLaneWiring.test.tsx`, `mobile/KokonadaHealth/src/experience/connect/__tests__/ConnectServicesWearable.test.tsx`, `mobile/KokonadaHealth/src/experience/generate/GenerateScreen.tsx`, `mobile/KokonadaHealth/src/experience/generate/__tests__/GenerateScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/playback/UpNextSheet.tsx`, `mobile/KokonadaHealth/src/experience/playback/__tests__/UpNextSheet.test.tsx`, `mobile/KokonadaHealth/src/experience/playback/__tests__/UpNextSheet.render.test.tsx`, `mobile/KokonadaHealth/src/experience/playback/__tests__/UpNextSheet.gate.test.tsx`, `mobile/KokonadaHealth/src/__tests__/edgeToEdge.config.test.ts`, `mobile/KokonadaHealth/scripts/tsc/tsc-baseline.json`, `mobile/KokonadaHealth/scripts/lint/design-system-baseline.json`, `mobile/KokonadaHealth/src/__contracts__/testFloor.baseline.ts`, `TASKS.md`, `mobile/KokonadaHealth/src/__tests__/shadow.experience.test.tsx`, `mobile/KokonadaHealth/src/navigation/EmotionTabBar.tsx`, `mobile/KokonadaHealth/src/navigation/__tests__/EmotionTabBar.test.tsx`, `mobile/KokonadaHealth/src/experience/pulse/PulseScreen.tsx`, `mobile/KokonadaHealth/src/experience/pulse/__tests__/PulseScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/history/HistoryScreen.tsx`, `mobile/KokonadaHealth/src/experience/history/__tests__/HistoryScreen.test.tsx`, `mobile/KokonadaHealth/src/auth/SignInScreen.tsx`, `mobile/KokonadaHealth/src/auth/__tests__/SignInScreen.test.tsx`, `mobile/KokonadaHealth/src/auth/__tests__/SignInScreen.privacyLink.test.tsx`, `mobile/KokonadaHealth/src/experience/playback/NowPlayingScreen.tsx`, `mobile/KokonadaHealth/src/experience/playback/__tests__/NowPlayingScreen.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.edgeToEdge.keyboard.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.edgeToEdge.mainActivity.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.edgeToEdge.sourceSets.test.ts`, `mobile/KokonadaHealth/src/onboarding/OnboardingScreen.tsx`, `mobile/KokonadaHealth/src/onboarding/__tests__/OnboardingScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/connect/MoodOnlyBar.tsx`, `mobile/KokonadaHealth/src/experience/connect/__tests__/MoodOnlyBar.test.tsx`, `mobile/KokonadaHealth/src/navigation/SystemStateDock.tsx`, `mobile/KokonadaHealth/src/navigation/__tests__/SystemStateDock.test.tsx`, `mobile/KokonadaHealth/src/navigation/__tests__/RootNavigator.test.tsx`, `mobile/KokonadaHealth/src/testing/__tests__/stores.test.tsx`, `mobile/KokonadaHealth/src/testing/__tests__/teardown.test.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.edgeToEdge.logicalSides.test.ts`, `mobile/KokonadaHealth/src/navigation/RootNavigator.tsx`, `mobile/KokonadaHealth/src/__tests__/shadow.edgeToEdge.safeAreaSides.test.ts`
- resources: none
- state: claimed
- started: 2026-12-03

### M06
- task: `own:spotify-connect-failure-msg` (own)
- title: Show the Spotify connect failure in the app (OPS-681): the OAuth callback's ?error=spotify_* deep link back into the app is surfaced on the Profile screen instead of returning silently
- branch: `fix/spotify-connect-failure-msg`
- paths: `mobile/KokonadaHealth/src/experience/profile/ProfileScreen.tsx`, `mobile/KokonadaHealth/src/experience/profile/spotifyConnectReturn.ts`, `mobile/KokonadaHealth/src/experience/profile/__tests__/spotifyConnectReturn.test.ts`, `mobile/KokonadaHealth/src/experience/profile/__tests__/ProfileScreen.test.tsx`, `mobile/KokonadaHealth/src/experience/profile/__tests__/ProfileScreenGrantProvenance.test.tsx`, `TASKS.md`
- resources: none
- state: in-review · PR #355
- started: 2026-12-04

### M07
- task: `own:v2-g8-lab` (own)
- title: Design v2 PR-LAB and the G8 lab scenes for the F10 B1 components: LabRoot, the lab's launch-argument direction (RA-48), import-graph exclusion, one scene per control and chrome component, and the emulator capture set (UI-372, UI-411)
- branch: `feat/v2-g8-lab`
- paths: `mobile/KokonadaHealth/scripts/lab/importGraph.mjs`, `mobile/KokonadaHealth/src/design/lab/**`, `mobile/KokonadaHealth/android/app/src/lab/java/com/kokonadahealth/lab/DesignLabActivity.kt`, `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/assertLabExcluded.test.ts`, `mobile/KokonadaHealth/scripts/lab/assertPagesBoundary.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/assertPagesBoundary.test.ts`, `mobile/KokonadaHealth/scripts/jest/__tests__/devPreviewExcluded.test.ts`, `mobile/KokonadaHealth/scripts/jest/__tests__/jestProjects.test.ts`, `mobile/KokonadaHealth/scripts/lab/capture-plans/**`, `mobile/KokonadaHealth/scripts/lab/README.md`, `TASKS.md`, `mobile/KokonadaHealth/scripts/lab/capture.mjs`, `mobile/KokonadaHealth/scripts/lab/lib/protocol.mjs`, `mobile/KokonadaHealth/scripts/lab/__tests__/capture.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/harnessProtocol.test.ts`, `mobile/KokonadaHealth/scripts/lab/__tests__/captureSession.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.f10Plan.test.ts`
- resources: none
- state: claimed
- started: 2026-12-01

### M08
- task: `own:spotify-taste-off` (own)
- title: The Spotify taste model off (DEC-194 item 137, Spotify Developer Policy §III.13): no Spotify input builds the profile, no reader uses Spotify-derived fields, scopes trimmed, receipt.basis.favorites and receipt.kind.familiar not emitted (OPS-587)
- branch: `feat/spotify-taste-off`
- paths: `backend/app/services/musicProfileService.js`, `backend/app/models/MusicProfile.js`, `backend/app/workers/youtubeRetention.worker.js`, `backend/app/services/discovery/discoveryQuery.js`, `backend/app/services/moodDescriptors.js`, `backend/app/services/spotify.js`, `backend/app/sockets/biometricHandler.js`, `backend/app/services/playlistMixer.js`, `backend/app/workers/reclassify.worker.js`, `backend/tests/spotifyTasteOff.test.js`, `backend/tests/musicProfile.test.js`, `backend/tests/spotifyService.test.js`, `backend/tests/discoveryQuery.test.js`, `backend/tests/moodDescriptors.test.js`, `backend/tests/wave4.tasteProfileV2.test.js`, `backend/tests/biometricHandler.pipeline.test.js`, `backend/tests/youtubeEgressSeam.integration.test.js`, `backend/tests/reclassify.worker.test.js`, `backend/tests/youtubeRetention.worker.test.js`, `backend/tests/profileBackfillYoutube.test.js`, `TASKS.md`, `backend/app/workers/biometricBuffer.worker.js`, `backend/tests/biometricBufferWorker.test.js`, `backend/tests/buildProfileDisconnectRace.integration.test.js`, `backend/tests/discoveryHealthEgress.test.js`, `backend/tests/shadow.discoveryRefreshStorm.test.js`, `backend/tests/captionPipeline.test.js`, `backend/app/utils/spotifyContent.js`, `backend/app/services/musicProfileView.js`, `backend/tests/withoutSpotifyTaste.test.js`, `backend/app/services/selection/candidatePool.js`, `backend/tests/shadow.poolCacheSpotifyTaste.test.js`, `backend/tests/candidatePool.test.js`, `backend/tests/shadow.selection.test.js`, `backend/tests/playlistReady.contract.test.js`, `backend/app/repositories/shadowBufferRepo.js`, `backend/tests/shadowBufferRepo.test.js`, `backend/app/services/generation/deterministicFallback.js`, `backend/tests/deterministicFallback.test.js`, `backend/tests/wave4.explainReceipt.test.js`, `backend/tests/sessionHealthRace.integration.test.js`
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
