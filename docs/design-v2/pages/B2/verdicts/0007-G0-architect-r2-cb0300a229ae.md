## Covering note (outside the markers)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Main is at `5d36d02` and holds DEC-194 to DEC-198 and DEC-200. I work read-only with no shell. Each code claim marked "(4bc06ef)" below is one I re-read in the batch worktree for this round. Lines not marked that way are carried from round 1 under its rule.

### Owner questions
All four round-1 questions are now closed by rulings, and no new legal fork came up in B2. So there is no owner question this round.
- OQ-1 is closed by item 108.
- OQ-2: (a) and (c) are closed by item 109, with (c)'s timing set by item 121. (b) is closed by items 109 and 116.
- OQ-3 is closed by items 110 and 117, with the policy side set by item 122.
- OQ-4 is closed by item 111.

### What I verified for this round, at 4bc06ef
- **RA-93 holds.** `handleConnect` calls `emitEmotion()` on every connect (`mobile/KokonadaHealth/src/net/socketClient.ts:187-192`). It reads `getEmotionIntent`, which returns the cold store's `textPrompt` with no grant check (`mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:65-68`).
- **RA-96 holds.** `handleConnect` calls `syncLiveMode()` (`socketClient.ts:196`), which emits the stored preference (`:422-424`). `getLiveMode` is the stored value (`playbackServices.ts:79`).
- **RA-95 holds.** `clearLocal` (`mobile/KokonadaHealth/src/experience/profile/profileServices.ts:26-44`) never calls `orchestrator.clear()` and never clears the cover pair. Only `clearSpotifyPlayback` does both (`:50`, `:53`).
- **RA-101 holds.** `openSpotifyStoreListing` returns early without a linkable item (`mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts:73-74`).
- **RA-105 holds.** `reconnect_failed` is already handled (`socketClient.ts:155`, `:226-230`).
- **RA-66 holds.** A newer request that lands mid-run is answered with the run that is already going, built from the older intent. The run takes the newest reqId as its own (`backend/app/sockets/biometricHandler.js:848-863`, `:887-889`).
- **RA-100 holds.**
  - The server sends `biometric_ack {normalized}` (`biometricHandler.js:1920`) and `recalibration_pending {delta, …}` (`:2094`); `delta` is a heart-rate difference. `recalibration_cancelled` carries only a `reason` (`:2051`, `:2086`, `:2089`).
  - No file under `mobile/KokonadaHealth/src` names any of these three events: a grep returns 0 matches.
- **RA-91 holds.** The `[gen.targets]` log is still live at `biometricHandler.js:1448`.
- **RA-106 holds.** The server sends `bodyBattery` and `dailyReadiness` (`backend/app/controllers/pulseController.js:203-204`). Drift is still sent (`:105`, `:171`), and the route still has no consent gate (`backend/app/routes/pulse.js:7`).
- **The server already gates heart rate on consent, which supports item 116.**
  - `request_heart_playlist` drops the heart rate unread without a current grant (`biometricHandler.js:2278-2285`).
  - The `/watch/hr` ingest has its own consent gate (`backend/app/controllers/integrationsController.js:28-32`).
- **Listening events, RB2-P3-2.** No client file emits `playback_event` or `track_skipped`: a grep of `mobile/KokonadaHealth/src` returns 0 matches. The reward lane runs only from those two listeners (`biometricHandler.js:2100-2107`, `:2308-2329`). So under items 117 and 122 the lane gets no input from any v1 build, and the H-B2-1 guard keeps it that way.

### How each round-1 finding that names a charter is handled
Each one is marked "(R2, <ID>)" in the text.
- **Compliance:**
  - CA-B2-01 is absorbed (P3-B revised, C-P3-4).
  - CA-B2-02 is closed by item 116 (§0.4, §0.8).
  - CA-B2-03 is absorbed on the charter side (P2 §3 and §4). The spec carries the rest.
  - CA-B2-04 is absorbed (the strip rows stand).
  - CA-B2-05 is absorbed (P3 captures and G11e).
  - CA-B2-06 is absorbed (P3 §4 and G11P).
  - CA-B2-09 is absorbed (G9 lines). The J11 widening is a TASKS row for the owner, class (a); a charter cannot widen J11.
  - CA-B2-10 is spec-side. The charter already requires the closed table, and I added a static pin.
  - CA-B2-11 is spec-side; the charter already drops Readiness.
  - CA-B2-12 is absorbed (P7 §7).
  - CA-B2-13 is absorbed (§0.7).
  - CA-B2-14 is closed by item 120 (§0.3).
- **Regulatory:**
  - RB2-1, RB2-3, RB2-P4-1 and RB2-P7-1 are absorbed.
  - RB2-2 is closed by item 116.
  - RB2-4 is closed by item 120.
  - RB2-5 is noted (§0.8).
  - RB2-P2-1 is absorbed on the charter side (§7). The spec owns the wording.
  - RB2-P2-2 and RB2-P4-2 are spec and G5 matters.
  - RB2-P3-1 is closed by item 122.
  - RB2-P3-2 is answered with the evidence above. No v1 input reaches the lane, and it stays a TASKS row for the future provider.
  - RB2-P3-3 goes to G5: the `provider.beta` wording must be true of policy v1.
- **Resilience:**
  - The blocking IDs are all absorbed: RA-93, RA-95, RA-96 and RA-98. RA-94 is closed by item 116.
  - Also absorbed: RA-56 (routed to G5), RA-58, RA-59 (a pin), RA-66, RA-91 (split out as C-P4-0), RA-100 (C-P2-6), RA-101, RA-102, RA-103, RA-104, RA-105, RA-106 and RA-109.
  - RA-97 is a fork (P2-I).
  - RA-107 is closed by item 120.
  - RA-99 is spec-side, with a charter pin added.

### Remaining forks
None of them is legal. The orchestrator rules them under DEC-142, and each has its table in its charter.
- **P2:** P2-A to P2-G stand. The new ones:
  - P2-H, where the item-119 session gate lives: recommend A, one gate in the session wiring;
  - P2-I, haptics (RA-97): recommend A, a commit haptic on the press only and no haptic on any server event;
  - P2-J, item 109(c) (RA-100): recommend B, removing the three unused events.
- **P3:**
  - P3-B is revised: recommend C, building no listening-event model or emitter in v1.
  - New: P3-G, who pauses on a cover failure (RA-98), recommend A, one pure decision in the adapter; P3-H, the store listing with no item (RA-101), recommend A, a new item-free export.
- **P4:** new forks P4-E (`activitySource`, recommend A) and P4-F (RA-91 in its own PR first, recommend A).
- **P7:** new fork P7-G (the Garmin fields, recommend C, both the server and the client).
- **Close to a legal question, but sent to G5:** whether `tempoBand` on a heart set is allowed (RA-56). The security-auditor and the regulatory-researcher check it at G5. If they find it shows health data back in a way the rulings do not cover, it becomes owner (c) at M4.

### Dependencies across batches
- P2's C-P2-3 depends on B3's C-P5-5 owed-withdrawal marker (`koko.consent.<uid>.owedWithdraw`, fork P5-F, answered by item 112) landing first.
- C-B2-T must keep that marker through logout (item 112).

### What I could not verify
- Whether `wipeColdPersistence` (`mobile/KokonadaHealth/src/state/cold/coldPersistenceHolder.ts:12-14`) clears keys outside the cold namespace. C-B2-T's test pins that the marker survives.
- Whether any payload in production holds Garmin values today (RA-106). That needs a read-only count by the owner.
- The other round-1 "could not verify" items still stand: the copy port on 4bc06ef, the F10 components, D0 native-stack, the PlayerRestrictions field names, and B1 RA-13.
- Items 108–123 are not yet in DEC-194. T9-style presumption applies until the scribe records them.

Private inputs:
- `Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`
- `Kokonada-private/design-v2/B2_round1/compliance_G1_at_4bc06ef.txt`
- `Kokonada-private/design-v2/B2_round1/regulatory_G1_at_4bc06ef.txt`
- `Kokonada-private/design-v2/B2_round1/resilience_G1_at_4bc06ef.txt`
- `Kokonada-private/design-v2/B3_round1/architect_G0_at_4bc06ef.txt` (P5-F, C-P5-5)
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` (Rounds 25–28)

Repository paths cited: `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts`, `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, `mobile/KokonadaHealth/src/experience/profile/sessionTeardown.ts`, `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts`, `mobile/KokonadaHealth/src/experience/generate/generationStatusStore.ts`, `mobile/KokonadaHealth/src/state/cold/coldPersistenceHolder.ts`, `backend/app/sockets/biometricHandler.js`, `backend/app/controllers/integrationsController.js`, `backend/app/controllers/pulseController.js`, `backend/app/routes/pulse.js`, `backend/app/services/learning/rewardDispatch.js`.

=== BEGIN P2 charter ===
# P2 charter: Session (selection and Genesis) (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Also read:
- main at `97549f6` (RN 0.88.1, #308; DEC-130 and ADR-0017, #312);
- `wip/v2-hero-lab` at `8bf78e9d684dc708b7a226cc2a565fd7870cace9`.
- (R2) main is now at `5d36d02`: DEC-194 items 1–107, DEC-195 to DEC-198 and DEC-200 (OPEN). The batch branch merges it.

Line references are at 4bc06ef where marked "(4bc06ef)", otherwise at 306b746 and re-checked at G9. "(planned)" marks a path that does not exist at 4bc06ef. Per-page D: `docs/design-v2/pages/B2/P2/`. Batch record: `docs/design-v2/pages/B2/gates.json`.

## 0. B2 common rules (P3, P4 and P7 incorporate this section by reference)

### 0.1 Inherited
B1 §0 (`docs/design-v2/pages/B1/P1/charter.md` §0.1–§0.4), unchanged:
- the seam rule: no `legalCopy.ts`, no adapters, no `playbackServices.ts`; only P1 imports `@react-navigation/*`;
- lab-only, X1-B, and the OPS-506 release proof;
- copy N and R, the held branch, `reservedPlace` against `heldCopy`, the derived `regulatedKeys` gate;
- the always-list.

DEC-195 to DEC-198 are reused where they apply and not reopened:
- P2 uses FY-4, FY-6, the CTA wiring, P1-P B, P10-E A, the InlineNotice actions and the notice-slot arbiter.
- F-EXIT A, F-WAIT B and FY-1 to FY-3 govern pre-sign-in routes only. No B2 page is on one.
- No B2 page opens a legal document. If one ever does, it calls `ShellPorts.links.openLegalDoc` (LegalReader).

### 0.2 Ports, adapters and the three lanes
- **Ports** (type-only):
  - (planned) `mobile/KokonadaHealth/src/app/ports/session.ts`
  - (planned) `mobile/KokonadaHealth/src/app/ports/healthState.ts` (presence and grant, never a number; (R2, items 112 and 119) plus the owed-withdrawal fact and its send, never the marker's storage)
  - (planned) `mobile/KokonadaHealth/src/app/ports/playback.ts`
  - (planned) `mobile/KokonadaHealth/src/app/ports/body.ts`
- **Adapters** (planned), in `mobile/KokonadaHealth/src/app/adapters/`: `sessionAdapter.ts`, `healthStateAdapter.ts`, `bodyAdapter.ts`, `spotifyPlaybackAdapter.ts`, `noProviderPlaybackAdapter.ts`.
  - They are the only importers of the runtime singletons.
  - (RA-84) Each one refcounts its subscriptions: subscribe and unsubscribe 50 times returns to the `APP_STORE_SINGLETONS` baseline.
- **The three lanes are sacred.**
  - COLD is written only through the existing reducers, via SessionPort.
  - HOT stays in PlateTouch's worklet and `screenToCircumplex`.
  - WARM is read-only.
  - The wire `emotion_update {taps, textPrompt, activity}` then `request_playlist {reqId}` is byte-unchanged (4bc06ef `socketClient.ts:379-402`). (R2, RA-93) Its shape is unchanged; its values are fail-closed: `textPrompt` is `''` unless the grant is current, and the whole intent is empty while a withdrawal is owed (item 119).
- **Where changes land.** Contract changes to v1 files go to main as small additive PRs, never inside the batch PR. The batch PR (`design/v2-b2`) holds new files only: no `src/navigation/**`, no `App.tsx`, no J12 or J18 path, no T11 copy.

### 0.3 Copy additions
- **No server string renders** (QA-146). Each server value goes through a closed own-key table: a `Map`, never an object-literal lookup (RA-80).
- **Provider metadata is not copy.** It shows in full and bidi-isolated (CMP-014, CMP-130). The server placeholders "Unknown title" and "Unknown artist" map to null (RA-88).
- **Link-back labels are locked English** (DEC-053, still OPEN, so T9 fires).
- **(P10-E A applied) Held R slots replace the bound constants:**
  - `legal.aiDisclosure.short`: one key, shared with P10 and P11, the item-38 sentence, entering at the cutover (item 77);
  - `legal.medical.disclaimer` and `legal.medical.consult`, replacing `MEDICAL_DISCLAIMER`, `MEDICAL_CONSULT_REMINDER` and `PULSE_LEGAL_LINES`.
  - Hebrew twins are M4 copy (OD-3 wording for the disclaimer).
- **(R2, items 115 and 120; closes CA-B2-14, RB2-4, RA-107) `legal.aiDisclosure.short` is consent-locked.**
  - P5 renders the same key. The health-consent hash covers the whole screen above P5's buttons, the AI line included.
  - A test owned by B3 (C-P5-3 and C-P5-4) binds the key's EN and HE text to the consent version.
  - A change that widens its meaning raises the version, and re-consent follows. A wording-only change is kept as an additional hash.
  - Every change needs the owner's approval. No B2 G5 rewords it.
  - B2's pages consume the key and never fork it.

### 0.4 Always (additions)
- No visual reads the track's tempo, beat or position as motion (CMP-016).
- No sound. No haptic except PlateTouch's place, replace and remove. No haptic on a server push (RA-55). Nothing is synced to heart rate. (R2, RA-97) Fork P2-I adds at most one haptic on the person's own commit press.
- **No vital in a client log** (QA-096). A static guard bans `hr`, `heartRate`, `bpm`, `hrv` and `liveHr` in production `console.*`.
- **No vital on a client wire**, except P7's owner-only numbers under ADR-0019 (planned, M1 Q5). (R2, items 109 and 116; closes CA-B2-02, RB2-2, RA-94) Read this line as follows:
  - Server to client: no raw heart value in any message, except P7's owner-only numbers. C-P2-6 removes the unused ones (item 121).
  - Client to server: the heart rate goes only to choose music, and only under a current grant. That covers `request_heart_playlist {heartRate}` and the lane's `/watch/hr` ingest.
  - The server already drops it unread without a grant (4bc06ef `biometricHandler.js:2278-2285`; `integrationsController.js:28-32`). The client never sends it without one (C-P2-4).
  - The number shown on Body comes from the phone and never round-trips through the server.
  - The heart-entry copy and the Data safety form say so (owner (c); a pre-distribution condition, §0.7).
- **No page requests an OS permission.** P6 owns them. A closure guard bans `PermissionsAndroid`, `react-native-ble-plx` and `react-native-health-connect`.
- **(R2, items 112 and 119) No B2 adapter starts a Health Connect read.** Every lane start passes B3's owed-withdrawal gate (C-P5-5, in `healthLaneServices.ts`, J5). While a withdrawal is owed, no session starts (C-P2-3). Pin: `shadow.b2Closures`' adapter scan.
- **(compliance X7, RA-87) No device persistence of Spotify content or of B2's stores.** A static guard bans storage modules in pages, ports, adapters and `src/playback/model/**`.
- **(compliance X3) Overlays during playback keep the strip's cover, metadata and attribution visible:** no scrim over CoverArt.
- **(RA-51, RA-52) The teardown resets every B2 store** (queue, setAims, cover pair, generation status, pulse store) by epoch. A QA-019 sweep checks that every registered store is back to its initial state. (R2, RA-95) This lands in C-B2-T (§2).

### 0.5 SHARED BASE common lines
- B1 §0.5 in full, as full paths (`design-tokens/base.tokens.json` … `mobile/KokonadaHealth/android`).
- B1 §0.6 in full: copy port, catalogs, five fonts, `v2FaceSources.ts`, `typeface/*`, ScreenFrame, Text, Announcer.
- P1's leaf seams:
  - (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/contract.ts`
  - (planned) `mobile/KokonadaHealth/src/pages/P1/navigation/useScreenFocus.ts`
  - (planned, field pages) `mobile/KokonadaHealth/src/pages/P1/navigation/useChromeRects.ts`

### 0.6 Socket events and routes (QA-093)
- **Consumed through ports:**
  - client to server: `emotion_update`, `request_playlist`, `request_heart_playlist`, `live_mode`;
  - server to client: `playlist_ready`, `playlist_error`, `playlist_building`, `live_assembling`;
  - GET `/api/pulse/state`, GET `/api/consent/status`, GET `/api/integrations/status`.
- **`playback_event`:** built pure. It is not emitted while H-B2-1 stands (P3-B). (R2, items 117 and 122; CA-B2-01) This line is superseded:
  - No v1 build builds or emits `playback_event` or `track_skipped`, and the Spotify player never emits one (P3-B C).
  - The server's listeners (4bc06ef `biometricHandler.js:2308`, `:2318`) stay dormant, and no client emits to them (verified: 0 matches in `mobile/KokonadaHealth/src`).
  - They are listed for the future provider's batch in a TASKS row.
- **Not consumed:**
  - `track_skipped` (it double-counts with `playback_event`);
  - `biometric_ack {normalized}` and `recalibration_pending/cancelled {delta}`: removal is OQ-2(c). (R2, item 109(c) and item 121; RB2-3, RA-100) These are removed by C-P2-6, together with the cutover. No mobile file consumes any of the three (4bc06ef: 0 matches);
  - `profile_progress` (P6, B3);
  - `auth_expired` and `connection_error` (P1).

### 0.7 HALTs (DEC-192 ruling 6)
- The scribe writes each page's list into `docs/design-v2/pages/B2/gates.json` from the compliance-auditor's G1 text at the dispatch SHA.
- The expected set, from the 11-24 brief: P2 CMP-086 · P3 CMP-008, CMP-022, CMP-138, H-B2-1 · P4 CMP-008, CMP-086 · P7 CMP-086.
  - (R2, CA-B2-13) The compliance-auditor's G1 list adds CMP-008 to P2 and P7, through the strip. So it reads: P2 CMP-086, CMP-008 · P3 CMP-008, CMP-022, CMP-138, H-B2-1 · P4 CMP-008, CMP-086 · P7 CMP-086, CMP-008.
- CMP-021 closes on OPS-501 (B1 §0.7).
- Every listed HALT binds at the cutover's G1 refresh and G12F.
- **(R2, RB2-1, item 108; items 116, 121, 114; RA-103) Pre-distribution conditions.** These are not HALTs. They go into `gates.json` beside the HALTs, and each binds before any build reaches anyone but the owner:
  - BE-264 and BE-266: the server stops the estimate and the note without a grant (item 108, landing with item 37's cutover PR);
  - C-P2-6, with the cutover (item 121);
  - C-P7-1 deployed, after C-B2-T;
  - DEC-080 recorded with items 109 and 116, and DEC-072 recorded; ADR-0019;
  - item 116's heart-rate copy and the Data safety declaration (owner (c));
  - the policy published (items 15 and 16), describing only what runs in v1 (item 122);
  - O1: the final EN and HE text in every R slot;
  - items 108–123 recorded into DEC-194 or its successor.
- **(R2, RA-103, item 114) Evidence owed after 2026-12-18, on the emulator only.** It goes into `gates.json` as dated rows. Before then:
  - lab fakes;
  - backend tests that seed grants through the harness;
  - G11P on the owner's existing grant only.

### 0.8 Rulings presumed (T9)
- **Recorded:** DEC-192, DEC-193, DEC-194 items 1–6 and 21–103, DEC-195 to DEC-198, DEC-141, DEC-174, DEC-066 (P2). (R2) On main at `5d36d02`, DEC-194 holds items 1–107.
- **(R2, RB2-1) Binding but not yet in DEC-194:** items 108–123 (`Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, Rounds 25–28). B2 applies:
  - 108 (§6, invariant 11, §0.7);
  - 109, 116 and 121 (§0.4, §0.6, C-P2-6);
  - 110, 117 and 122 (§0.6, P3-B);
  - 111 (P3);
  - 112 and 119 (§0.4, C-P2-3);
  - 114 (§0.7);
  - 115 and 120 (§0.3).
  - Items 113, 118 and 123 do not touch B2.
  - The scribe records them before the batch PR. Until then, every line that presumes one cites the rulings file.
- **(R2) DEC-200 (OPEN, Play's target-audience groups)** is not presumed by any B2 line.
- **Still OPEN at 4bc06ef:** DEC-039, 042, 045, 046, 053, 058, 059, 060, 061, 064, 065, 072, 080, 087, 089, 092. Every line that presumes one fires T9 until it is recorded. (R2) For Spotify, item 117 already settles DEC-039's answer (never). DEC-039 stays open only for a future provider.
- **ADR-0019** (planned; owner-only vitals behind a grant, M1 Q5) precedes P7's batch PR.
- **DEC-130 and ADR-0017** are on main at 97549f6. The batch branch merges main.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`. Route `P2.session`, a main tab, `field:true`.

**PAGE SLICE:**
- **P2-L (logic):** `mobile/KokonadaHealth/src/pages/P2/model/sessionMachine.ts`, `.../model/wellMode.ts`, `.../model/voiceLine.ts`, `.../model/failureKeys.ts`, `.../model/quietZones.ts`, `mobile/KokonadaHealth/src/pages/P2/__tests__/model/`.
- **P2-U (UI):** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`, `.../route.ts`, `.../layout/useSessionLayout.ts`, `.../ContextSheet.tsx`, `.../copy/keys.ts`, `.../__tests__/SessionPage.test.tsx`.
- **Lab (X1-B):** `mobile/KokonadaHealth/src/design/lab/pages/P2/scenes.tsx`, `mobile/KokonadaHealth/src/design/lab/pages/P2/fakePorts.ts`.
- **Seam files P2-L writes** (never in a page closure except the ports): `src/app/ports/session.ts`, `src/app/ports/healthState.ts`, `src/app/adapters/sessionAdapter.ts`, `src/app/adapters/healthStateAdapter.ts`, with tests in `mobile/KokonadaHealth/src/app/__tests__/`. (R2, RA-96, item 119) Also `mobile/KokonadaHealth/src/app/adapters/effectiveLiveMode.ts` (planned, pure), with its test.

**SHARED BASE:** §0.5, plus the following.
- **Field (4bc06ef)**, under `mobile/KokonadaHealth/src/design/v2/field/`: `FieldView.tsx`, `FieldSurface.tsx`, `FieldFallback.tsx`, `fieldImage.tsx`, `effect.ts`, `blueNoise.ts`, `blueNoise.generated.ts`, `fieldShader.ts`, `fieldLaw.ts`, `uniforms.ts`, `fallbackDraw.ts`, `fallbackModel.ts`, `fallbackReport.ts`, `fieldDriver.ts`, `fieldFrame.ts`, `placementLedger.ts`, `crossfade.ts`, `statics.ts`, `firstFrameReport.ts`, `surfaceDrawReport.ts`.
- **Clock, motion and colour:** `mobile/KokonadaHealth/src/design/v2/clock/fieldClock.ts`, `.../clock/frameDt.ts`, `mobile/KokonadaHealth/src/design/v2/motion/breathPhaser.ts`, `.../motion/breathLaw.ts`, `mobile/KokonadaHealth/src/design/v2/color/oklab.ts`, `.../color/mixSafe.ts`, `.../color/redBand.ts`, `.../color/sweepConvert.ts`.
- **Hero group**, under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Plate/Plate.tsx`, `Plate/geometry.ts`, `Plate/rim.ts`, `Plate/index.ts`, and (planned, at 8bf78e9) `Plate/readingOrder.ts`;
  - `RimLabels/RimLabels.tsx`, `RimLabels/arc.ts`, `RimLabels/draw.ts`, `RimLabels/index.ts`;
  - `Bead/BeadLayer.tsx`, `Bead/Bead.tsx`, `Bead/beadModel.ts`, `Bead/beadTimeline.ts`, `Bead/beadPresence.ts`, `Bead/useBeadPresence.ts`, and (planned, at 8bf78e9) `Bead/beadDriver.ts`, `Bead/useBeadClock.ts`;
  - `PlateTouch/PlateTouch.tsx`, `PlateTouch/PlateEntry.tsx`, `PlateTouch/plateTouchModel.ts`;
  - `Well/Well.tsx`, `Well/wellMotion.ts`, `Well/index.ts`;
  - `CommitCTA/CommitCTA.tsx`, `CommitCTA/ctaState.ts`.
- **Logic:** `mobile/KokonadaHealth/src/experience/wheel/wheelGeometry.ts`, `mobile/KokonadaHealth/src/state/hot/laneCommit.ts`.
- **Ports:** `src/app/ports/session.ts`, `src/app/ports/healthState.ts`, `src/app/ports/playback.ts`; (planned) `mobile/KokonadaHealth/src/playback/model/types.ts`, `.../availabilityKeys.ts`.
- **F10 (planned)**, under `mobile/KokonadaHealth/src/design/v2/components/`: `VoiceText/VoiceText.tsx`, `AiDisclosure/AiDisclosure.tsx`, `ConsentSlot/ConsentSlot.tsx`, `EmotionListSheet/EmotionListSheet.tsx`, `Sheet/Sheet.tsx`, `InlineNotice/InlineNotice.tsx`, `ProgressText/ProgressText.tsx`, `Button/Button.tsx`, `IconButton/IconButton.tsx`, `Toggle/Toggle.tsx`, `TextField/TextField.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Icon/Icon.tsx`.
- **(planned, DT-10)** the icon set under `design-tokens/icons/` and its generated renderer.
- **Never:** `mobile/KokonadaHealth/src/legal/legalCopy.ts`; ListEntry (FY-6).

## 2. CONTRACT paths
All are test-first and additive.
- **C-P2-1** (to main; J3, J13, J2). Files: `mobile/KokonadaHealth/src/net/socketClient.ts`, its test, `mobile/KokonadaHealth/src/experience/generate/generationStatusStore.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts` (wiring only).
  - (RA-60) `abandon(reqId)`, called at the 30 s auto-settle, clears `pending` and the building timer and bumps `latestReqId`. A late reply never plays.
    - (R2, RA-60 stress cases) The abandon is keyed to the reqId that began the settle.
    - A `begin()` from building re-arms the settle (4bc06ef `playbackServices.ts:84`).
    - A `begin()` from assembling (`:81`) never abandons a manual request it did not start.
    - Pin: `shadow.genesisEnds.test.ts`.
  - (RA-64) `playlist_error.reason` and the progress `code` are forwarded to a store that SessionPort reads. `message` never reaches the page.
  - (RA-63) The manager's `reconnect_failed` reaches the factory port, and `ensureOpen` reopens a dead socket, with B1's P1-H reconnect. (R2, RA-105) Struck: this is already at 4bc06ef (`socketClient.ts:155`, `:226-230`; `socketFactory.ts:15-37`), so it is no longer C-P2-1 work.
  - The static vital-log guard (§0.4).
  - Already at 4bc06ef: the heart-rate log carries only `hasHr` (`:413-414`), and `disconnect()` clears `pending` (`:433-438`).
- **C-P2-2** (LG-B2-1, backend, to main; J3, J13; T8 additive). Files: `backend/app/sockets/biometricHandler.js`, `backend/tests/biometricHandler.pipeline.test.js`.
  - Each `playlist_error` gains a closed `reason`: `TIMEOUT|USER_NOT_FOUND|NO_PROVIDER|TOKEN_REFRESH_FAILED|EMPTY|NO_PLAYABLE_PROVIDER|GENERIC|NO_HEART_RATE`. `err.message` is no longer interpolated.
  - (RA-65) Progress codes `IN_FLIGHT|WARMING_UP|LIBRARY_BUILDING|ASSEMBLING`.
  - `message` is kept for v1.
  - (R2, RA-66) Today a newer reqId that lands mid-run is answered by the running generation, built from the older intent (4bc06ef `biometricHandler.js:848-863`, `:887-889`). The fix:
    - When the intent captured at the new request differs from the running run's, one slot (latest wins) queues the new request. It runs when the current run ends.
    - The running run replies under its own reqId, which the client's gate drops.
    - Pin: emotion_update(A), request(1), emotion_update(B), request(2) mid-run → reqId 2's set is built from B.
- **C-P2-3** (the `sessionAdapter` rules). (R2, RA-93, RA-96, item 119) Files: `mobile/KokonadaHealth/src/app/adapters/sessionAdapter.ts`, `.../effectiveLiveMode.ts`, `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts` (wiring: `getEmotionIntent`, `getLiveMode`), and tests. It depends on B3's C-P5-5 marker landing first.
  - (RA-69) Live's stored owner uid is compared at hydrate, and a mismatch forces it off.
  - (regulatory P2-M2, OD-10) Without a current grant, `setTextPrompt` is refused and the stored note is cleared. No TextField renders.
  - (R2, RA-93) The re-hydrate on every connect (4bc06ef `socketClient.ts:187-192`) reads `getEmotionIntent` (`playbackServices.ts:65-68`), which never crosses the adapter. So:
    - `getEmotionIntent` sends `textPrompt: ''` unless the grant is current. It fails closed on `unknown`.
    - The stored note is wiped when the verdict is `closed`.
    - While the verdict is `unknown`, the note is held, but never sent or shown.
    - Pin: `shadow.noteNeedsGrant.test.ts`.
  - (RA-57) `availability ∉ {ready, disconnected}` sends `live_mode {enabled:false}`; the stored preference is unchanged.
  - (RA-54) `live_mode false` is also sent when the app leaves the foreground, and re-asserted on return.
  - (R2, RA-96) One pure effective mode: `stored ∧ foreground ∧ availability ∈ {ready, disconnected} ∧ lane open ∧ grant current ∧ ¬owedWithdrawal`.
    - `getLiveMode` in the wiring reads it, so every reconnect asserts the effective mode, never the stored one (4bc06ef `socketClient.ts:196`, `:422-424`; `playbackServices.ts:79`).
    - Every input change calls `syncLiveMode`.
    - Pin: `shadow.liveModeEffective.test.ts`.
  - (R2, items 112 and 119; fork P2-H A) The session-start gate. While HealthStatePort reports a withdrawal owed for this uid:
    - a commit, a heart start or Live on first calls `sendOwedWithdrawal()`;
    - on failure, no `emotion_update` content, `request_playlist`, `request_heart_playlist` or `live_mode true` leaves the phone, and the session shows `withdrawalOwed`;
    - `getEmotionIntent` returns the empty intent;
    - any pending request is abandoned through C-P2-1's `abandon`, so a reconnect re-sends nothing.
    - The marker is B3's (`koko.consent.<uid>.owedWithdraw`); P2 never reads storage.
    - Pin: a sessionAdapter table over {marker set or clear} × {send ok, fails} × {commit, heart, Live, reconnect}: 0 start packets on fail.
  - (RA-67) A biometric READY never moves a manual Genesis.
  - The haptics port wraps the device haptics; the lab injects a recorder.
- **C-P2-4** (to main; J5, J13). Files: `mobile/KokonadaHealth/src/health/healthLane.ts`, `mobile/KokonadaHealth/src/state/warm/warmStore.ts`, `mobile/KokonadaHealth/src/health/biometricsWiring.ts`, and their tests.
  - (RA-61) The lane publishes an observable verdict: `open` (a feed is running) or `closed{withdrawn|stale|noOptIn}` or `unknown`. Live is stored off only on `withdrawn` or `noOptIn`.
  - (RA-62) `liveHrAt` is a monotonic timestamp, cleared on the feed's `onError`. Presence uses the DEC-087 limit. A stale value is sent as null.
  - (R2, item 116) A heart rate leaves the phone only to choose music, and only under a current grant.
    - `request_heart_playlist` carries a number only when the grant is current and the lane is open.
    - A verdict change to `closed` abandons a pending heart request, so its re-send (4bc06ef `socketClient.ts:204`, `:285`) never carries the value.
  - The signed RETIRE of `socketClient.test.ts`'s stale re-send pin (QA-041).
- **C-P2-5** (F10 lane; DEC-174 clarification, recorded by the orchestrator; RA-58). `ctaState` shows at once on a mount with a non-empty store. In fieldOff, the existing JS ledger admits starts (≥ 600 ms). (R2, RA-58) `ctaInitial` is part-fixed at 4bc06ef (`ctaState.ts:150-163`). The pin is E6 over {full, low, still, fallback, fieldOff, a mid-life switch to fallback} × {empty, restored}: pressable within one show ramp.
- **(R2, RA-100, RB2-3, item 109(c), item 121; fork P2-J B) C-P2-6** (backend, to main; J3, J13; a T8 removal, so the custodian reviews with proof of death). Files: `backend/app/sockets/biometricHandler.js`, `backend/tests/biometricHandler.pipeline.test.js`, (new) `backend/tests/shadow.noRawHrToClient.test.js`.
  - It removes the client-bound emits `biometric_ack` (`:1920`), `recalibration_pending` (`:2094`) and `recalibration_cancelled` (`:2051`, `:2086`, `:2089`).
  - Proof of death: 0 consumers under `mobile/KokonadaHealth/src` at 4bc06ef.
  - It retires the `biometric_ack` pin (`biometricHandler.pipeline.test.js:2034-2044`, read at 306b746) with a signed RETIRE entry (QA-041).
  - It lands with the cutover, before any non-owner build (item 121; §0.7).
  - Needs DEC-080 recorded first (T9).
- **(R2, RA-95; closes RA-51 and RA-52's landing gap) C-B2-T** (to main; J5, J2; deploys before C-P7-1). Files: `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, `mobile/KokonadaHealth/src/experience/profile/sessionTeardown.ts`, and their tests.
  - `clearLocal` calls `orchestrator.clear()` and `setCover(null)`. At 4bc06ef it does neither (`profileServices.ts:26-44` against `:50`, `:53`).
  - It resets the pulse store, the generation status and `setAimsStore` by epoch.
  - Every B2 store is registered in `APP_STORE_SINGLETONS`.
  - (item 112) It keeps B3's `koko.consent.<uid>.owedWithdraw` through logout. That marker goes only on a confirmed withdrawal or on account deletion.
  - Pins:
    - `shadow.pulseCrossAccount.test.ts`;
    - a QA-019 sweep: after logout, every registered store equals its initial state;
    - a planted marker survives logout.
- **Pinned, unchanged:** `src/state/cold/emotionSlice.ts` reducers, `laneCommit.ts`, the wire shape, and the server's `_admitTaps`, `_admitPrompt` and `_admitChipActivity`.

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| AI line | AiDisclosure holding `legal.aiDisclosure.short` (heldCopy; P10-E A). Pinned above the scroll region (DEC-140). First frame, one accessibility node read before the plate, untinted, not a live region, ≥ 4.5:1, not clipped at 2.0. (R2) Consent-locked (§0.3) |
| Plate, rim words | Plate and RimLabels; `plate.rim.*` (R, shared with P10; the U+05F4 guard) |
| Beads | SessionPort `taps()` (cold lane, ≤3, the 4th replaces the oldest). PlateTouch with `toPoint = screenToCircumplex`, `haptics = SessionPort.haptics` |
| List path | PlateEntry, then `onOpenList`, then EmotionListSheet. The same reducers and the same cap. Auto-opens under TalkBack (FY-6) |
| Voice line | `voiceLine(taps)` gives keys in the person's axis words (DEC-139, R), through VoiceText (Bellefair limits, DEC-052) |
| Well | `wellMode` (§4). The Well's hint uses `hintAccessibilityLabel` (FY-4) |
| Commit | CommitCTA with `onStart={cta.start}` directly (DEC-195). Label `session.commit` (N) |
| Heart entry | HealthStatePort: `open ∧ present ∧ taps===0 ∧ !live ∧ availability===ready`. Label R. No number. (R2, CA-B2-03, RA-109, item 116) Now `grant current ∧ open ∧ present ∧ taps===0 ∧ !live ∧ availability ∈ {ready, disconnected} ∧ ¬owedWithdrawal`. Its R copy says the heart rate goes to the server to choose music |
| Live | SessionPort `live()`/`setLive()`; the Toggle and the sentence (R) show only while the lane is open and availability is ready. (R2, CA-B2-03, RA-109) Now only while `grant current ∧ lane open ∧ availability ∈ {ready, disconnected} ∧ ¬owedWithdrawal` |
| Genesis and failure | the forwarded code and reason map to `session.genesis.*` and `session.failure.*` (N; `.assembling` R) through ProgressText after 400 ms |
| (R2, item 119) Withdrawal owed | `session.withdrawalOwed.*` (R, held; consent wording, T11) through InlineNotice with one action, Try again, which re-sends the withdrawal. No dead end |
| Provider notice | PlaybackPort `availability()` maps to `provider.*` and InlineNotice with one action. Store listing (`openSpotifyStoreListing`, DEC-193), sign-in (the only authorize path), or `P6.integrations`. (R2, RA-101) With no item on screen, the store action is C-P3-1's item-free export |
| Hand-off | P1's strip slot (P1-L B), filled by P3's strip binding |
| Context sheet (P2-D) | Sheet: the six activity chips (`activity.*`; no work or study framing, REG-015) and, only with a current grant, the note TextField (`session.note.hint`; it never invites disclosure of health or mood) |
| Field | FieldView with:<br>• `abyss`, `face`, statics, `taps`;<br>• `layout`, `pxPerDp`, `tier`;<br>• `active = focused ∧ appActive` (4bc06ef `FieldView.tsx:106,258`). (R2, RA-59) `active` defaults to true (`:121`), so P2 passes it explicitly. A P2 blur test asserts the prop is `false` on blur and in the background, and counts 0 frame and 0 clock callbacks;<br>• `stress:0`, `confidence:null` (P2-B);<br>• `genesis` while generating or assembling;<br>• `quietPresence` from `quietZones`;<br>• `onStart` feeds `cta.start` |
| Quiet zones | `quietZones.ts` (RA-68): one slot table, `QUIET_ZONE` (4bc06ef `fieldLaw.ts:100,107`), absent zones as zero rects with presence 0, presence clamped to [0,1].<br>• Slots 0, 2 and 5 come from `useChromeRects()` `{avatar, navAndStrip, notice}`, translated by the field view's window origin.<br>• Slot 1 is the AI line, 3 the voice box and 4 the well.<br>• (P1-P B) P2 proves the field stays quiet inside the bands |

## 4. Session machine (pure, total)
- **Types:** as in the draft, plus:
  - `lane: {verdict:'open'|'closed'|'unknown'; reading:'present'|'absent'}`;
  - `FailureKind ∪ 'abandoned'`.
  - (R2) `grant: 'current'|'none'|'unknown'` and `owedWithdrawal: boolean`, with a failure kind `withdrawalOwed`.
- **Well resolution:**
  1. `availability ∉ {ready, disconnected}`: `providerNotice` when taps > 0, otherwise `none`. Commit, heart and Live are barred in every rule (RA-57).
  2. `live ∧ lane open`: `liveSentence`. (R2) It also needs `grant current ∧ ¬owedWithdrawal`.
  3. `taps > 0`: `commit`.
  4. `taps === 0 ∧ open ∧ present`: `heart`. (R2) It also needs `grant current ∧ ¬live ∧ ¬owedWithdrawal`.
  5. Otherwise `none`, a designed absence. There is no disabled mode.
  - (R2, RA-109) One rule: heart, Live and commit share availability `∈ {ready, disconnected}`. §3 now says the same. `shadow.p2WellTotality` asserts it, with grant and owedWithdrawal added to its product.
- **Invariants:**
  1. A commit emits exactly `emotion_update` then `request_playlist`, with zero packets per place, undo, clear, list or context edit (QA-090).
  2. Only the latest reqId moves `gen`. The trigger is checked first, and a biometric READY never ends a manual Genesis (RA-67).
  3. Heart and Live are unreachable unless the lane is open. No module reads `liveHr` (QA-102). (R2) …and unless the grant is current.
  4. The CTA is pressable iff `ctaState().pressable`, including after a restored mount and in every field mode (RA-58).
  5. With `availability ≠ ready`, zero play commands and zero authorize calls (QA-122 to QA-125, RA-53). (R2, RA-109) This reads `availability ∉ {ready, disconnected}`. Under `disconnected`, the reconnect is non-interactive and authorizes nothing.
  6. Genesis always ends. READY after `failed` is ignored. The settle abandons the request (RA-60).
  7. Blur gives zero field frames and zero clock callbacks (QA-018).
  8. The previous session's taps, note, activity, Live and requests never reach the wire (QA-019, QA-174).
  9. After process death the beads restore, no generation runs, and the CTA is pressable (QA-017).
  10. The quiet-zone and presence lengths are equal and ≤ 6, with fixed slot indices (QA-180).
  11. With no grant, no note is held, shown or sent (OD-10). (R2, RA-93, item 108) This holds on every connect and reconnect as well as on a commit. Under `unknown`, the note is held but never shown or sent. The server stops using a note without a grant before any non-owner build (BE-266).
  12. (R2, item 119) While a withdrawal is owed, no session-start packet leaves the phone until the withdrawal is confirmed.
  13. (R2, RA-96) Every `live_mode` packet carries the effective mode, never the stored one.

## 5. States
- **Session:** idle (first run, returning) · 1–3 beads · replace · undo · clear · list (manual, TalkBack) · context sheet (with and without a grant).
- **Generation:** generating · library building · in flight · assembling · served · failed (timeout, noProvider, noPlayableProvider, noHeartRate, offline, generic) · abandoned at settle · superseded. (R2) Plus withdrawalOwed: send failed, retry.
- **Provider:** ready · noProvider (testers under item 34) · notInstalled · needsSignIn · cannotPlayHere (lab only, DEC-092) · disconnected.
- **Lane:** closed · unknown · open with no reading · open with a reading · Live on · withdrawn in the foreground. (R2) Plus grant unknown at a cold boot with a persisted note (RA-93).
- **Connection:** P1's notice slot (5) per the arbiter (DEC-198 F).
- **Field:** full · low · still · fallback · fieldOff (a lab parameter until P9).
- **(R2, RA-102) Power:** battery saver gives the low tier within 1 s and restores on exit (QA-011, QA-035). Thermal follows the fixed table (QA-012, QA-036).
- **Focus:** blurred · return.
- **Both faces; font 1.0 and 2.0; LTR (X-LTR) and RTL (the plate stays LTR, QA-088); 320 dp; ≥ 600 dp in both orientations.**

## 6. Permissions, consent, providers, ADRs
- **OS permissions:** none (static guard).
- **Consent:**
  - None for taps (OD-7).
  - Heart, Live and the note need a current grant (OD-10). (R2, item 108) The server stops the estimate and the note without a grant before any non-owner build (BE-264, BE-266; §0.7).
  - The ConsentSlot is reserved and empty (DEC-066). REG-031 is OPEN.
  - No consent prompt (item 58; ruling 16).
  - (R2, items 112 and 119) An owed withdrawal blocks the session start until it is confirmed (C-P2-3). That is a gate, not a prompt.
  - (R2, item 114) Grant fixtures are fake ports. No "Agree" is tapped before the final text (after 2026-12-18), and then only on the emulator.
- **Providers:**
  - the backend;
  - Spotify, temporary and dormant for testers in policy v1 (item 34). The heart-chosen play command is disclosed under the health consent (item 35);
  - the LLM provider, server-side, receiving closed tags only (BE-229, BE-261).
  - No Garmin chip (DEC-047, ADR-0018).
- **Deep link, exported activity, token in a URL, file export:** none.
- **ADR-0005:** no number on P2. **ADR-0013:** no state label, confidence or inferred tint; the hue comes only from taps.
- **G9:** security-auditor (the emotion wire, the heart path, the note). (R2) …plus the owed-withdrawal gate and the effective Live mode.

## 7. Copy
- **N:** `session.commit`, `session.genesis.finding|building`, `session.failure.*`, `provider.*` (worded by compliance), `session.list.open|close`, `session.undo|clear`, `session.context.open`.
- **N with a G5 condition:** `session.plate.hint` (an instruction, never a second line at open), `activity.*`, `session.note.hint`.
- **R:** `plate.rim.*`, `session.voice.*`, `session.heart.*`, `session.live.*`, `session.genesis.assembling`, `session.list.preset.*`, `legal.aiDisclosure.short`.
  - (R2) Plus `session.withdrawalOwed.*` (item 119).
  - (R2, item 116) `session.heart.*` says the heart rate goes to the server to choose music.
  - (R2, RB2-P2-1) `session.live.*` cites no item 54. Under A7, G5 checks that it claims the estimate only where the Live push path builds targets with it for a grant holder.
- **Back:** a root tab exits. An open sheet closes. A focused field dismisses the keyboard. Back during Genesis exits; the request continues until it settles.
- **Analytics:** none.

## 8. Cannot be drawn
- A heart-rate number.
- A state label, confidence or inferred tint.
- The field's response to an inferred state until P9 (DEC-141, item 54).
- A consent step.
- Separate "no Premium" and "other device" states.
- Offline playback, captions, sound, a Garmin chip, Up Next, the Living background switch.
- Real covers in the lab (synthetic art only, CMP-037).

## 9. Captures (B1 grammar: Base / ★ / ⊕)
- P2-01 idle ★⊕
- P2-02 one bead ★
- P2-03 three beads ★ (its contrast at G11P, RA-85)
- P2-04 replace (filmstrip)
- P2-05 list, manual ★ and TalkBack
- P2-06 Genesis ★, normal and still
- P2-07 library building
- P2-08 failed.timeout ★
- P2-09 failed.noPlayableProvider
- P2-10 notInstalled ★
- P2-11 needsSignIn
- P2-12 noProvider ★
- P2-13 disconnected
- P2-14 heart ★
- P2-15 Live ★
- P2-16 hand-off strip ★
- P2-17 tiers × faces
- P2-18 LTR plate under RTL ★
- P2-19 320 dp
- P2-20 ≥ 600 dp, both orientations
- P2-21 notice in slot 5 ★
- P2-22 context sheet with the keyboard
- P2-23 restored mount, CTA pressable ★
- P2-24 context sheet with no grant (no note)
- (R2) P2-25 withdrawal owed, send failed ★ (item 119)
- (R2) P2-26 battery saver on and off (RA-102)
- (R2) The spec's capture IDs govern at G4. This list is the charter's minimum set.

G11P: the field, ring, dither and never-red under the CTA and strip; the rim-letter lead (item 104); Perfetto; a 10-minute soak; BLE Live with the owner's own heart rate only (item 62) and no vibration on a push; the Spotify path; the leak loop. (R2) Plus thermal (QA-036), and the strap removed → the heart entry is gone within DEC-087's limit (RA-62).

(R2, RA-103, RA-93, RA-96, RA-60, RA-58) Cutover G11e on a staging backend:
- airplane mode past the settle → nothing plays;
- `am kill` with three beads → the CTA is pressable;
- Live on, Home, 10 s of airplane mode → `[live_mode]` reads false after the reconnect;
- grant `unknown` at boot with a note → no note in the backend's handling;
- owed after 2026-12-18, on the emulator only: the A→B switch with a grant, a withdrawal at foreground, and the owed-withdrawal path.

## 10. Forks
All are non-legal; the orchestrator rules under DEC-142.

| Fork | Options | Recommendation |
|---|---|---|
| P2-A heart entry vs DEC-174 | A. a separate secondary Button in the well, progressive reveal; B. amend DEC-174 so the CTA has a heart mode; C. drop the heart one-shot | **A.** Slice only; DEC-174 untouched; reversible. (R2) Item 116 keeps the heart entry |
| P2-B field `stress`/`confidence` | A. `0`/`null` in production, lab-driven, source ruled at B3 with P9 (item 54); B. derived locally from the warm heart rate (ADR-0013 defect); C. a new socket field (T8, QA-102) | **A** |
| P2-C quiet-zone budget | A. fit the named six slots (§3); B. raise `QUIET_SLOTS` (re-certifies the V1 law); C. text outside the field (a band reads as chrome) | **A.** The designer measures the well at 2.0 |
| P2-D chips and note | A. plate only; B. an "Add context" Sheet, with the note only with a grant (OD-10); C. inline (breaks DEC-032) | **B** |
| P2-E hand-off | strip (P1-L B) vs auto-navigate | **strip.** Already ruled by P1-L B |
| P2-F Live | A. a Toggle while the lane is open, the sentence replaces the CTA, pushes only in the foreground (CMP-034); B. move to P9; C. drop | **A.** (R2) Item 116 keeps Live under the grant; the effective mode is per RA-96 |
| P2-G CTA after a restored mount (new; RA-58) | A. `ctaState` shows on a mount with a non-empty store, plus the JS ledger in fieldOff, via the F10 lane (DEC-174 clarification); B. clear the restored taps (breaks QA-017); C. the page synthesises a start (duplicates the ledger) | **A.** Blast radius: `CommitCTA/ctaState.ts` and its E6 cases; reversible |

(R2) New forks, decision tables:

**P2-H. Where the item-119 session-start gate lives** (the behaviour is the owner's; where it lives is the orchestrator's).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. One gate in the session wiring** (sessionAdapter plus `getEmotionIntent`, `getLiveMode` and `abandon` in `playbackServices.ts`), reading the marker through HealthStatePort | every start path is covered: commit, heart, Live and the reconnect re-send | `src/app/adapters/*`, `playbackServices.ts` (J2), HealthStatePort; depends on B3's C-P5-5 | low | high | a stuck marker blocks sessions until the next confirmed send; the notice keeps a Try again, so there is no dead end |
| B. Gate in the page only | small | P2 only | a second gate later | high | a reconnect re-send and a Live push bypass it (the RA-93 pattern) |
| C. A new KokonadaSocket dependency `canStartSession` | catches every emit | `socketClient.ts` (J3, J13) | couples the socket to consent | medium | a wider security surface for one boolean |

Recommend **A**.

**P2-I. Haptics** (RA-97: the spec adds `commit` and `ready`; §0.4 bans both).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A commit haptic on the person's own press only; no `ready` haptic; v1's `fireHaptic('success')` on every `playlist_ready` is removed (RA-55, C-P3-2)** | input feedback only, so QA-070 holds | spec, SessionPort haptics, `playbackServices.ts:69` | none | high | none known |
| B. Keep `ready` too, from the adapter, for the latest manual reqId while focused and active | richer | adapter plus a QA-070 amendment | a server-driven haptic rule to maintain | medium | a mis-scoped focus check vibrates on a push |
| C. No new haptics | strict | spec | none | high | a weaker commit acknowledgement |

Recommend **A**. The spec drops `ready`.

**P2-J. How item 109(c) lands** (RA-100, item 121).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Drop only `normalized` and `delta` from the events | events stay as empty acks | `biometricHandler.js`, pipeline test | three dead events | high | an empty event invites a new field later |
| **B. Remove `biometric_ack`, `recalibration_pending` and `recalibration_cancelled` (0 consumers at 4bc06ef)** | the surface shrinks | `biometricHandler.js`, pipeline test, custodian proof | none | medium (re-add is additive) | an unknown external client (none exists; the watch uses REST) |
| C. Keep them | none | none | contradicts item 109(c) | — | — |

Recommend **B**, with the cutover.

## 11. Build order (P2)
P2-L day 0: ports, adapters, machine, C-P2-1, C-P2-3 and C-P2-4 → P2-U after the F10 controls, legal and feedback groups and the copy port → LE scenes → G7–G12e.

(R2) The DAG now reads:
1. Day 0, in parallel: C-P4-0 (RA-91, backend log trim; security first), C-P2-1, C-P2-4, C-B2-T.
2. C-P2-3 starts after B3's C-P5-5 marker and C-P2-1's `abandon`.
3. C-P2-2 (with RA-66) runs in parallel to main.
4. P2-L, then P2-U, then the scenes, then G7–G12e.
5. C-P2-6 lands with the cutover, beside BE-264 and BE-266.
=== END P2 charter ===

=== BEGIN P3 charter ===
# P3 charter: Playing, Up Next and the now-playing strip (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `wip/v2-hero-lab` `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Line references follow P2's rule. D: `docs/design-v2/pages/B2/P3/`. (R2) Main is now at `5d36d02`.

## 0. Common rules
B1 P1 §0 and B2 §0 (`docs/design-v2/pages/B2/P2/charter.md` §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P3/PlayingPage.tsx`. Route `P3.playing`, pushed group, `showsNowPlaying:true`.

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P3/PlayingPage.tsx`, `.../route.ts`, `.../UpNextSheet.tsx`, `.../model/transportModel.ts`, `.../model/upNextModel.ts`, `.../copy/keys.ts`, `.../__tests__/`.
- (P1-L B: B2 owns the strip's content, tap and link-back) (planned) `mobile/KokonadaHealth/src/app/nowPlaying/StripBinding.tsx`, bound to `ShellPorts.nowPlaying.Strip`, with its test.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P3/scenes.tsx`, `.../fakePlaybackPort.ts`. Synthetic art only.
- **The playback seam** (P3-L writes it; reviewed with P3; in no page slice except where the page imports it): `src/app/ports/playback.ts`, `src/app/adapters/spotifyPlaybackAdapter.ts`, `src/app/adapters/noProviderPlaybackAdapter.ts`, `src/net/playlistReady.ts`, `src/playback/model/types.ts`, `.../positionClock.ts`, `.../playbackEvents.ts`, `.../availabilityKeys.ts`. All planned, under `mobile/KokonadaHealth/`, each with tests.
  - (R2, P3-B C; items 117 and 122) `.../playbackEvents.ts` is struck; no v1 build models or emits a listening event.
  - (R2, RA-98) `.../coverFailure.ts` (pure) is added.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `mobile/KokonadaHealth/src/app/ports/playback.ts`, `mobile/KokonadaHealth/src/playback/model/types.ts`, `.../availabilityKeys.ts`, `.../positionClock.ts`.
- F10 G8-6, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `CoverArt/CoverArt.tsx`, `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `TrackRow/TrackRow.tsx`, `Transport/Transport.tsx`, `ProgressTrack/ProgressTrack.tsx`, `SourceTag/SourceTag.tsx`, `NowPlayingStrip/NowPlayingStrip.tsx` (StripBinding's closure).
- Also planned: `Sheet/Sheet.tsx`, `IconButton/IconButton.tsx`, `Button/Button.tsx`, `Heading/Heading.tsx`, `InlineNotice/InlineNotice.tsx`, `EmptyState/EmptyState.tsx`, `ProgressText/ProgressText.tsx`, `Icon/Icon.tsx`.
- `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_White.png`, `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png`. Provenance hashes go in `manifest.ts` (compliance X5).

## 2. PlaybackPort (provider-neutral, QA-134)
As in the draft, plus:
- `NowPlayingView.restrictions: {next, previous, toggle: boolean}` (P3-F);
- `cover: {uri}|'retrying'|'none'` (RA-71);
- `position: … | null`, clamped (RA-79);
- `itemWebUrl` for the title and cover link (DEC-193).
- (R2, RA-98) `coverFailed: {uri, reason} | null`, plus `retryCover()`. Retry re-runs the resolver and never resumes playback on its own.
- (R2, RA-101) `openStoreListing()`, item-free, for the notInstalled notice and the no-set EmptyState.

The no-provider adapter returns `noProvider` and an empty set (CMP-001). It is the tester path in policy v1 (item 34).

## 3. CONTRACT paths
Test-first and additive; each v1 file goes to main in its own PR.
- **C-P3-1** (J11, J2). Files: `mobile/KokonadaHealth/src/experience/player/spotifyController.ts`, `.../spotifyRemoteAdapter.ts`, and their tests.
  - (RA-53) Interactivity is a controller policy dependency: on by default for v1, off in v2. Only `signIn()` passes a one-shot interactive request, and it never joins a non-interactive connect in flight.
  - (RA-72) `notInstalled` comes from the install probe (`spotifyLinkBack.ts:14`, 4bc06ef). The controller exposes a reason channel.
  - Tests drive the real controller over `installSpotifyFake`.
  - (R2, RA-101; fork P3-H A) `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts` gains one additive export, `openSpotifyStoreListingAlone()`.
    - It opens exactly `market://details?id=com.spotify.music`, then falls back to the Play web listing, with no parameters (item 111).
    - The item-bound `openSpotifyStoreListing` (`:73-74`, 4bc06ef) and its null pin (`spotifyLinkBack.test.ts:24-30`) stay unchanged.
    - Pin: `shadow.storeListingNoItem.test.ts`.
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test.
  - `autoContinue` is false in v2 (CMP-034).
  - (RA-54) A push the conductor may not play is never loaded.
  - (RA-89) `isPlaying` comes from the command's result.
  - (RA-55) No haptic on a biometric `playlist_ready` (`playbackServices.ts`, wiring). (R2, P2-I A) No haptic on any `playlist_ready`.
- **C-P3-3** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/nowPlayingStore.ts`, `.../coverArtResolver.ts`, `playbackServices.ts` (wiring), and tests.
  - Position, duration and a monotonic `positionAt`.
  - (RA-71) The cover gets a bounded, jittered retry and `coverStatus`. The terminal state after the cap is ruled by compliance at G5.
    - (R2, compliance P3 MUST 6) Ruled at G1: playback pauses with a reason and a user Retry, and art is resolved again before play resumes. A placeholder on the strip while paused is compliant.
  - (R2, RA-98; fork P3-G A) One owner decides the pause: the Spotify adapter, through the pure `coverFailureCommand`. It pauses only when:
    - the failure is for the URI now playing;
    - that URI is in Kokonada's queue;
    - it is playing;
    - and no pause was sent for this failure.
    - It never pauses a foreign track, the next track after an auto-advance, or twice from the strip and P3. The resolver runs on every PlayerState (4bc06ef `playbackServices.ts:49-54`).
    - Pin: `shadow.coverFailure.test.ts`.
- **C-P3-4** (J3, J13; T8 additive client emitter). Files: `mobile/KokonadaHealth/src/net/playlistReady.ts`, its test, `src/net/socketClient.ts` (`emitPlaybackEvent`; never buffered, RA-86).
  - (R2, items 117 and 122; CA-B2-01; P3-B C) Revised: no `emitPlaybackEvent` and no T8 change. Files: `mobile/KokonadaHealth/src/net/playlistReady.ts` and its test (J3, J13).
  - The parser reads the committed backend fixture `backend/tests/fixtures/playlistReady.v2.json`. Compare only; it writes under a flag CI never sets (RA-75).
  - `playbackEvents.ts`: `complete` only within `END_EPSILON` of the end (RA-70); nothing for a foreign track. (R2) Struck, and deferred to the future provider's batch. Its TASKS row carries RA-70, item 110's skip point (the last observed position, `null` when unknown) and regulatory P3-M3 as acceptance criteria.
  - (H-B2-1) No emit from `spotifyPlaybackAdapter` until DEC-039 is ruled and BE-061 lands. A static test pins this. (R2, item 117) This becomes permanent for Spotify:
    - no client module in any v1 build emits `playback_event` or `track_skipped`;
    - the Spotify player never emits one;
    - `shadow.b2Closures` pins it.
    - BE-061's disconnect purge still lands (Terms V.8).
- **C-P3-5** (new; J6, J11, J2; compliance X4). Files: `mobile/KokonadaHealth/modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt`, `spotifyRemoteAdapter.ts`, and tests. Forward `playbackRestrictions` as one additive event field.
- **Pinned:** `spotifyContentLink.ts`; `spotifyLinkBack.ts` (`foregroundSpotify :26`, `openSpotifyWebPage :51`, `openSpotifyStoreListing :73`, 4bc06ef); `upNextGate.ts` (v1 stays hidden until the cutover); `backend/app/agents/runtime/learning/playbackEvent.js`. (R2) `spotifyLinkBack.ts` takes only C-P3-1's additive export.

## 4. Where each displayed field comes from
| Field | Source |
|---|---|
| Cover | `nowPlaying().cover`, paired with its URI. CoverArt, `radius.art` 4/8, never cropped, covered or animated. ♪ only while `retrying`. Tapping it opens `itemWebUrl` (DEC-193). (R2, CA-B2-06) G11P checks that it lands in the Spotify app when Spotify is installed. If it opens a browser, the installed branch uses `spotify:track:<id>` for the title and the cover |
| Title, artist | provider metadata in full, bidi-isolated. The title links to `itemWebUrl` |
| Attribution | AttributionSlot: the full logo ≥ 70 dp, clear space, on a solid token plate. Also in the Up Next header. (R2, CA-B2-05) The visible mark is measured at ≥ 70 dp, with the exclusion zone at half the icon's own height, at G11e. The X5 SHA-256 goes in `manifest.ts` |
| Link-back | installed: OPEN SPOTIFY (G1 picks among DEC-053's), foregrounding the exact item. Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193). Rendered only after the probe, re-probed on foreground (MB-070) |
| Transport | `transportModel` with restrictions: a restricted control is not displayed. Glyphs are never mirrored. Hide and say why; never disabled. (R2, RA-104) Hidden means also out of the accessibility tree (`importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, `pointerEvents="none"`), with one `playing.restricted.*` line (N) |
| Progress | ProgressTrack (read-only, linear) plus "m:ss of m:ss" through ICU. Feeds nothing visual |
| Up Next | TrackRows for Spotify-track URIs only (RA-77), each with its own LinkBack. Jump only on a playable row |
| More like this | offered only while the cold lane holds the set's intent byte-equal, single-flight (RA-78); otherwise it routes to P2 |
| Why this music | a Link to `P4.receipt {trackId}` |
| Availability | `provider.*` shared with P2, plus SourceTag `provider.beta`. (R2, RB2-P3-3) At G5 the wording must be true of policy v1, where only the owner's existing link plays (item 34) |
| (R2, RA-98) Cover failed | the reason line `playing.cover.failed` (N) plus Retry. A pause only per `coverFailureCommand` |
| Strip (StripBinding) | cover, title and artist (truncation allowed; the tap opens P3), attribution, its own LinkBack. Single-flight navigate (RA-92). (R2, CA-B2-04) Row 1 opening P3 is compliant, because row 2 carries the LinkBack |

## 5. States
- playing · paused · connecting · cover retrying · cover terminal · foreign (no transport, no metadata).
- disconnected with Reconnect · notInstalled · needsSignIn · noProvider (an action to `P6.integrations`). (R2, RA-101) notInstalled with no set uses the item-free store listing.
- nothing playing · end of set (More like this) · pushed Live set in the foreground (≤ 150 ms visual crossfade, a rate-limited announcement) · restricted controls.
- Up Next open or closed · notice slot (P1).
- The strip: absent · on tabs · on pushed and modal screens.
- Both faces, 2.0, LTR and RTL, 320 dp, ≥ 600 dp, still, low.
- (R2, RA-98) A cover failure on a foreign track: no pause.

## 6. Permissions, providers, ADRs
- OS permissions and consent: none.
- No AI line while P3 shows no state word and no receipt line (QA-126).
- **Providers:** Spotify, temporary (DEC-042 and CMP-033 are NEEDS OWNER), and the backend.
- **Outbound:** `spotify:track:<id>`, `https://open.spotify.com/track/<id>`, `market://details?id=com.spotify.music`, and the Play web listing. No token, no query (DAN-041, OQ-4). (R2, item 111) This is now ruled. The byte-equal URI test pins it.
- **No deep link in, exported activity or export.**
- **ADR-0005 and ADR-0013:** nothing displayed on P3.
- **G9:** security-auditor and compliance-auditor (X9: J11 does not cover `src/app/**`, `src/playback/**` or `src/pages/P3/**`, so `gates.json` names compliance at G5, G9 and G12). (R2, CA-B2-09) This also covers `src/net/playlistReady.ts` and the F10 media components. The J11 widening is a TASKS row for the owner, class (a).

## 7. Copy
- **N:** `playing.*` (no health, mood or effect words). Covers transport accessibility, position, Up Next, why, empty, end of set, more, foreign, disconnected, reconnect, cover retrying. (R2) Plus `playing.restricted.*` and `playing.cover.failed`.
- **Compliance words:** `provider.beta`.
- **Locked English:** the link-back labels and "Spotify".
- **Back:** pops; the sheet closes first.
- **Analytics:** none.

## 8. Cannot be drawn
Seek, Up Next covers, captions, track features, the DEC-092 split, the media notification, auto-continue, offline playback, visuals synced to the music, YouTube, and the final provider. (R2, items 117 and 122) Also any listening-event learning.

## 9. Captures
- P3-01 playing ★⊕
- P3-02 paused
- P3-03 connecting
- P3-04 cover retrying ★
- P3-05 foreign
- P3-06 disconnected ★
- P3-07 notInstalled ★
- P3-08 nothing playing
- P3-09 end of set
- P3-10 Up Next ★
- P3-11 long metadata at 2.0 ★
- P3-12 RTL ★
- P3-13 320 dp
- P3-14 ≥ 600 dp
- P3-15 the strip on P2 and P7 ★
- P3-16 restricted controls
- P3-17 cover terminal state
- (R2) P3-18 GET SPOTIFY FREE with no set ★ (RA-101)
- (R2) P3-19 restricted controls under TalkBack (RA-104)
- (R2) The spec's capture IDs govern at G4.

The attribution bounds are measured at G11e (RA). G11P: the real cover and its retry; the exact-item link-back; a skip from the notification; the leak loop.

(R2) Updates to that list:
- G11P adds the App Link landing (CA-B2-06) and a cover cap reached on a foreign track with no pause (RA-98).
- "A skip from the notification" now checks that nothing is emitted.
- Cutover G11e: on an AVD without Spotify, GET SPOTIFY FREE from a set and from the no-set EmptyState opens exactly the Play listing, read from the ActivityManager START line.

## 10. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P3-A seam home | A. pages import the runtime; B. ports and adapters (§0.2); C. P3 owns the model | **B** |
| P3-B listening events | A. both events; B. `playback_event` only; C. `track_skipped` only | **B, built pure and not emitted until H-B2-1 clears.** OQ-3 decides the scope. (R2, items 117 and 122) Replaced by the table below |
| P3-C field on P3 | ground / still / live | **ground** |
| P3-D end of queue | auto / person-started | **person-started** |
| P3-E Up Next | re-enable with per-row LinkBack / hide | **re-enable** (RA-77 rule) |
| P3-F restrictions (new) | A. forward native `playbackRestrictions` (C-P3-5, J6); B. infer them from command failures (shows controls that fail); C. never hide | **A.** Blast radius: the native module, the adapter and NowPlayingView; additive; reversible |

(R2) **P3-B revised: listening events in v1.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Build the pure model and the emitter now, with no caller | ready for a provider | `playbackEvents.ts`, `socketClient.ts` (J3, T8) | a dead wire contract | high | a future edit wires it to Spotify (III.13, III.14) |
| B. Build the pure model only | the contract is documented in tests | `src/playback/model/` | dead code for custodian | high | drift from the future provider's real events |
| **C. Neither; a TASKS row for the future provider's batch carries RA-70, item 110's skip point and P3-M3; the static guard bans any listening-event emit in v1** | nothing to keep in sync | none | none | high | none in v1 |

Recommend **C**.

(R2) **P3-G. Who pauses on a cover failure** (RA-98).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. One pure `coverFailureCommand` in the adapter** | at most one pause, own track only | `src/playback/model/coverFailure.ts`, adapter | none | high | none known |
| B. Each surface pauses | simple | strip, P3 | a duplicated rule | high | double pause; pausing the person's own Spotify music |
| C. Never pause; placeholder only | no control taken | resolver | conflicts with compliance's terminal state | high | art missing while playing |

Recommend **A**.

(R2) **P3-H. GET SPOTIFY FREE with no item** (RA-101).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. An additive item-free export in `spotifyLinkBack.ts` (J11)** | the store action is always live | `spotifyLinkBack.ts` plus a test | none | high | none; the URL is fixed |
| B. Route a notInstalled with no item to `P6.integrations` | no v1 file edit | P2 and P3 notices | a detour | high | not the store, against the guideline |
| C. Change the item-bound function | one function | its null pin is retired | a retired pin | medium | an unlinkable item silently opens the store |

Recommend **A**.
=== END P3 charter ===

=== BEGIN P4 charter ===
# P4 charter: Receipt, "why this music" (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P4/`. (R2) Main is now at `5d36d02`.

## 0. Common rules
B1 P1 §0 and B2 §0 (P2 charter §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`. Route `P4.receipt {trackId}`, modal group (strip with `useChromeRects().strip` clearance).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P4/ReceiptPage.tsx`, `.../route.ts`, `.../model/receiptModel.ts`, `.../components/CeilingBar.tsx`, `.../components/AttainmentBar.tsx`, `.../components/SectionRail.tsx`, `.../copy/keys.ts`, `.../__tests__/`.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P4/scenes.tsx`, `.../fixtures.ts`, synthetic, from the committed backend fixture's shape.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `src/app/ports/playback.ts`, `src/app/ports/healthState.ts`, `src/playback/model/types.ts`, under `mobile/KokonadaHealth/`.
- F10, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `AiDisclosure/AiDisclosure.tsx`, `MedicalDisclaimer/MedicalDisclaimer.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Heading/Heading.tsx`, `NumberText/NumberText.tsx`, `Link/Link.tsx`, `InlineNotice/InlineNotice.tsx`, `IconButton/IconButton.tsx`, `Icon/Icon.tsx`.
- The two Spotify logo assets.
- **Never:** `legalCopy.ts`.

## 2. CONTRACT paths
- **(R2, RA-91 S0 PRE-EXISTING; fork P4-F A) C-P4-0** (backend, to main, first; J3, J13; T1, security-auditor). File: `backend/app/sockets/biometricHandler.js` (`[gen.targets]`, live at `:1448`, 4bc06ef) and a log-sink test.
  - The log keeps only `tempoBand` and counts.
  - No `bpmCenter`, `bpmWidth`, energy, valence, confidence or tap coordinates.
  - Pin: a heart run at HR 137 writes no number within 2 of `0.85·137 + 12.5`.
- **C-P4-1** (LG-B2-2, backend, to main; J3, J13, J10; T8 additive; compliance CMP-017). Files: `backend/app/sockets/biometricHandler.js` (`buildReceipt`, `toClientTrack`, the four ready emits), `backend/app/agents/runtime/knowledge/stateTaxonomy.js` (an opaque `explainTemplate.key`), `backend/app/agents/runtime/knowledge/explain.js` (`{key, text}`), `backend/tests/biometricHandler.pipeline.test.js`, (new) `backend/tests/playlistReady.contract.test.js` (compares with the committed fixture; RA-75; one payload per ready path), (new) `backend/tests/fixtures/playlistReady.v2.json`, (new) `backend/tests/shadow.aimsNoVital.test.js`.
  - **Per track**, `receipt.codes = {kind, basis, targetBpm|null, whyKey|null}`.
    - `targetBpm` is null on heart or Live sets (RA-56: `bpmCenter ≈ 0.85·HR`). The security-auditor and regulatory-researcher confirm this at G5.
    - (R2, RB2-P4-1; fork P4-E A) Plus `activitySource: chip|watch|note|null`.
      - The activity on a set may be the chip, the watch's (`biometricHandler.js:1057-1062`, 4bc06ef) or the note's (`geminiEngine.js:189`, 4bc06ef).
      - `note` occurs only under a grant (item 108).
  - **Per set**, `aims`:
    - (RA-56) A set shaped by readings carries only coarse codes: `tempoBand`, `cadenceLocked`, `activityDriven`, `confidenceWord`, `shapedByReadings`, `liveSource`.
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
  - (regulatory §0.2) `shapedByReadings = hrDriven || profileShaped`, never `healthInputs`. (R2, RB2-P4-1) This becomes `hrDriven || profileShaped || activitySource==='watch'`.
  - **Excluded:** `state{…}`, coverage `confidence`, `hourOfDay`, `version`, explain text.
  - **Fallback paths** send `aims:null`.
  - (RA-91) The `[gen.targets]` log keeps only `tempoBand` and counts (T1, security-auditor). (R2, P4-F) Moved to C-P4-0, which lands first.
  - (R2, compliance P4 MUST 2) The G9 check confirms in the backend that no Spotify track is filtered by Spotify audio features (Policy III.13). Until then it is UNVERIFIED.
- **C-P4-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackQueue.ts` (keeps optional `codes`; the v1 `why` text is not rendered by v2), (new) `mobile/KokonadaHealth/src/experience/playback/setAimsStore.ts`, `playbackServices.ts` (wiring), and tests.
  - `setAimsStore` is memory only, registered in `APP_STORE_SINGLETONS`, and cleared on logout, on Spotify disconnect and on a new set. A refused push leaves it unchanged (RA-54). (R2, RA-95) It is cleared on logout through C-B2-T.
- **Pinned:** CMP-017's DTO test; `DISCOVERY_CAPTION_LLM` off in a release (LG-B2-6).

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| Item | TrackMeta, AttributionSlot and this item's LinkBack (CMP-008) |
| Kind | `codes.kind` → `receipt.kind.*` (N) |
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart |
| Target tempo | `codes.targetBpm` when non-null and within 40–220 → `receipt.targetBpm` (R), phrased as the music's tempo ("aimed for about {n} BPM"), never next to heart wording |
| Set aims | CeilingBar (`energyCeiling`, full range, cap tick, legend) and AttainmentBar (the aim only). Values are checked against the fixture's domains (RA-81). Readings-shaped sets show only the coarse codes as words. (R2, RA-56 NOT VERIFIED) Whether `tempoBand` may show on a heart set is checked at G5 by the security-auditor and the regulatory-researcher. If they find a disclosure the rulings do not cover, it becomes owner (c) at M4 |
| (R2, RB2-P4-1) Activity | `codes.activitySource` → `receipt.activity.*`. "You chose" renders only for `chip`. `watch` is a readings line under the display rule, with an R variant. `note` gets its own R line or no line. `null` gives no line |
| Why line | `codes.whyKey` → `receipt.why.<key>` (R), a closed `Map` written new for M4. It describes the music only (REG-082). Unknown: no line |
| Confidence | `aims.confidenceWord` → one R word, beside the AI line. Never a number (DEC-059 OPEN, T9) |
| Readings | `shapedByReadings`, `liveSource` → `receipt.readings.*` (R). Health Connect is never called live. Never truncated. Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070) |
| AI line | `legal.aiDisclosure.short` (held), in the same section as the why line and the confidence word. (R2) Consent-locked (B2 §0.3) |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Trust line | `receipt.trust`, a ReservedSlot (heldCopy) |
| Stale | `trackId` not in the current set → `receipt.stale` (N) |

**Display rule:** the why line, the confidence word and the readings line render only when HealthStatePort reports a current grant and the set was estimate-shaped. They fail closed on `unknown`. (R2, item 108) After BE-264 the server builds no estimate without a grant, so the client rule and the server agree. (R2) A grant withdrawn while P4 is open removes them without a remount.

## 4. States
- full · partial without aims · partial without a why line · readings-shaped (coarse only) · favorites · no state · no grant (rule applied) · stale · malformed or prototype keys (fail closed).
- No loading state.
- Both faces, 2.0 (legal lines in full), RTL (bars mirror, numerals isolated), 320 dp, ≥ 600 dp, still, low.
- (R2) Activity chosen · activity from the watch · activity from the note · grant withdrawn mid-view · a buffered payload from before C-P4-1 (gives partial).

## 5. Permissions, providers, ADRs
- OS permissions: none.
- Consent: the display rule.
- Providers: Spotify metadata; Health Connect naming; Garmin credit dormant (ADR-0018).
- No deep link, export or token in a URL.
- **ADR-0005:** no vital; `targetBpm` is null on heart sets. **ADR-0013:** no state name; one word; valence only as the person's own placement.
- **G9:** security-auditor and compliance-auditor (X9). (R2, CA-B2-09) `src/pages/P4/**` is outside J11, so `gates.json` names compliance at G5, G9 and G12.

## 6. Copy
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`.
- **N with a G5 condition:** `receipt.section.*`, `receipt.legend.ceiling`. (R2, RB2-P4-1) Plus `receipt.activity.driven|cadence` (chip only) and `receipt.aim.brightness.fromPoints`.
- **R:** `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`, `receipt.trust`, `receipt.targetBpm`, plus the three held legal keys. (R2) Plus the watch and note variants of `receipt.activity.*`, and `receipt.aim.tempoBand.*`.
- **Back:** dismisses; never prevented (CMP-111).

## 7. Cannot be drawn
A confidence number, the state name, inferred magnitudes, coverage, a TrajectoryFigure, a caption, Spotify analysis, Garmin credit, a per-input origin app, the final trust line, Up Next, and any scalar aim on a readings-shaped set. (R2) Also "you chose" for an activity the person did not choose.

## 8. Captures
- P4-01 full ★
- P4-02 no aims ★
- P4-03 favorites
- P4-04 no state
- P4-05 stale
- P4-06 legal at 2.0 ★
- P4-07 RTL bars ★
- P4-08 320 dp
- P4-09 ≥ 600 dp
- P4-10 malformed
- P4-11 readings-shaped coarse ★
- P4-12 no grant
- (R2) P4-13 activity from the watch (RB2-P4-1)
- (R2) P4-14 grant withdrawn mid-view
- (R2, item 114) The grant pair uses the lab fake only until 2026-12-18. The spec's capture IDs govern at G4.

## 9. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P4-A server English or codes | A. render the server text; B. codes plus an opaque `whyKey`; C. match the English on the client | **B** |
| P4-B scope of the aims (revised by RA-56) | A. the whole `targets` object; B. a key whitelist (leaks heart rate by value); **C. coarse codes on readings-shaped sets, scalars only on unshaped sets, with a value-differential pin** | **C.** Blast radius: `biometricHandler.js`, the fixture, `receiptModel`; reversible |
| P4-C TrajectoryFigure | draw / designed absence | **absence** |
| P4-D where P4 reads | A. the queue codes plus `setAimsStore`; B. a new route (T8) | **A**; revisit at P8 |

(R2) **P4-E. Where the activity line comes from** (RB2-P4-1).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. A closed `codes.activitySource` enum; the wording depends on it; `watch` counts as a reading** | every line true of the code (A7) | `biometricHandler.js`, the fixture, `receiptModel`, copy keys | none | high | an unknown value → no line (fail closed) |
| B. Drop the activity lines | nothing to get wrong | copy only | loses an honest explanation | high | none |
| C. Keep "Shaped by the activity you chose" | none | none | false for watch and note (Consumer Protection Law s.2) | — | a misleading claim |

Recommend **A**.

(R2) **P4-F. RA-91's log trim** (S0 PRE-EXISTING, live).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Its own small PR first (C-P4-0)** | the S0 stops leaking now | one log line plus a test | none | high | none |
| B. Inside C-P4-1 | one PR | wider review | the S0 waits on a larger contract | high | the leak continues for weeks |

Recommend **A**.
=== END P4 charter ===

=== BEGIN P7 charter ===
# P7 charter: Body (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` (ADR-0018 present; ADR-0019 planned) and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P7/`. (R2) Main is now at `5d36d02`.

## 0. Common rules
B1 P1 §0 and B2 §0 (P2 charter §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P7/BodyPage.tsx`. Route `P7.body`, a main tab (in flow, not a field tab).

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P7/BodyPage.tsx`, `.../route.ts`, `.../model/bodyModel.ts`, `.../model/labelKeys.ts`, `.../components/MetricTile.tsx`, `.../components/StateHeadline.tsx`, `.../copy/keys.ts`, `.../__tests__/`.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P7/scenes.tsx`, `.../fakeBodyPort.ts`.
- Seam files: (planned) `mobile/KokonadaHealth/src/app/ports/body.ts`, `mobile/KokonadaHealth/src/app/adapters/bodyAdapter.ts`.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `src/app/ports/body.ts`, `src/app/ports/healthState.ts`, under `mobile/KokonadaHealth/`.
- F10, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `AiDisclosure/AiDisclosure.tsx`, `MedicalDisclaimer/MedicalDisclaimer.tsx`, `ReservedSlot/ReservedSlot.tsx`, `Heading/Heading.tsx`, `NumberText/NumberText.tsx`, `InlineNotice/InlineNotice.tsx`, `EmptyState/EmptyState.tsx`, `ProgressText/ProgressText.tsx`, `Button/Button.tsx`, `Link/Link.tsx`, `SourceTag/SourceTag.tsx`, `Icon/Icon.tsx`.
- **Never:** `legalCopy.ts`, `src/health/**`.

## 2. CONTRACT paths
- **C-P7-1** (LG-B2-4, backend, to main; J3, J13; T8 removal, so custodian reviews too). Needs DEC-080 and DEC-072 recorded and ADR-0019. Files: `backend/app/routes/pulse.js`, `backend/app/controllers/pulseController.js`, `backend/tests/pulse.test.js`, `backend/tests/wave4.pulseSuperset.test.js`.
  - (R2, RB2-P7-1) DEC-080 is recorded with item 109's three parts and item 116's reading before this PR (T9). Items 109(a) and 116 also constrain ADR-0019's text.
  - `requireConsent(HEALTH_CONSENT_PURPOSE)` after `auth`. A consent-store failure gives a 5xx, never a 200 with data. (R2) At 4bc06ef the route has no gate: `router.get('/state', auth, getPulseState)` (`pulse.js:7`).
  - `morning.drift` is removed (DEC-072). (R2) It is still sent at 4bc06ef (`pulseController.js:105`, `:171`).
  - (compliance X10) An additive `sources.garminLinked` fact from a Garmin credential. Until LG lands it, absent means false.
  - (R2, RA-106, item 109(a); fork P7-G C) `vitals.bodyBattery` and `vitals.dailyReadiness` (`pulseController.js:203-204`, 4bc06ef) are sent only when `garminLinked` and ADR-0018 allows them. Readiness is never sent (BE-013).
  - Deploys only after C-P7-2's teardown rules (RA-51). (R2, RA-95) …and after C-B2-T.
- **C-P7-2** (J3, J13, J2). Files: `mobile/KokonadaHealth/src/experience/pulse/pulseApi.ts`, `.../pulseStateStore.ts`, `mobile/KokonadaHealth/src/net/apiClient.ts` (RA-73: parse the 403 body), and their tests.
  - `affect` and `morning` types without drift. `parsePulseState` fails closed (QA-147).
  - Only the exact `consent_required` or `consent_stale` maps to consent; any other 403 maps to `server`. Consent clears the data at once (RA-73).
  - (RA-74) The read is bounded by DEC-087's `T_timeout`, the flag released in `finally`, a late answer dropped by epoch.
  - (RA-51) The teardown resets the store and bumps the epoch. (R2, RA-95) It lands in C-B2-T, because `profileServices.ts` is not in this PR's files.
  - Memory only. Ages from a monotonic window (RA-82).
  - (R2, RA-106; P7-G C) `parsePulseState` drops `bodyBattery` and `dailyReadiness` unless `garminLinked`, whatever the payload holds. Pin: a parse test with both present gives no Garmin row and no Readiness.
  - (R2, item 115) A renewal refused after an unclear send leads to the no-grant state, and the last-good data is cleared, never shown.
- **C-P7-3** (J5, J11; P7-C). Files: `mobile/KokonadaHealth/src/health/fetchHistory.ts`, `.../healthSync.ts`, and tests.
  - The origin package set for categories this phone read, in memory only, mapped through a closed client table of known apps.
  - Unknown → no "from" clause. Never on BLE or Garmin rows (RA-76).
  - No `<queries>`, no `QUERY_ALL_PACKAGES`, nothing sent (no T4).
  - (R2, CA-B2-10, RA-99) No PackageManager label lookup anywhere. `shadow.b2Closures`' adapter scan bans `NativeModules` and `PackageManager` in `bodyAdapter.ts`.
  - (R2, items 112 and 119) C-P7-3 records origins from reads the lane already ran. It starts no read; the lane's start is B3's gate.
- **Pinned:** `stateDisplayVocabulary.ts` (J18), `statusLabels.ts`, the `warmStore` lanes, and the v1 Pulse contract pins until the cutover's RETIRE.

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| AI line | `legal.aiDisclosure.short` (held), beside the headline. (R2) Consent-locked (B2 §0.3) |
| Headline | `affect.domain/band` only (regulatory P7-O2) → `labelKeys` (a `Map`) → "Read as {word}" (R). The `emotional` domain and off-list values → the neutral fallback. No headline from the legacy status alone. Never tinted |
| Confidence | `affect.confidence` → one R word. Never `stateVector.confidence`. No `%` |
| Age | `computedAt` and `updatedAt`, through ICU relative time; `max(0, …)` |
| Resting HR, HRV, sleep | owner-only numbers with a current grant (M1 Q5, ADR-0019). NumberText with units. Plausibility bounds (RA-83) |
| Live heart rate | BodyPort presence plus value within the DEC-087 limit, only with the lane open (OQ-2b). Source "Heart-rate sensor"; Health Connect is never called live. (R2, items 109 and 116; RB2-P7-2) The number comes from the phone's warm lane only. It never round-trips through the server, and the P7 display sends, logs and persists nothing. It needs a current grant and an open lane |
| Garmin row | Body Battery™ (locked), text only, attributed "Garmin" under the heading, shown only when `garminLinked`, with an honest-empty note while ADR-0018 holds. **Readiness is dropped** (compliance; BE-013). (R2, item 109(a)) Its values are owner-only numbers under the grant |
| Source line | C-P7-3: "from {app} via Health Connect" only for categories this phone read, plus the app-permissions link (CMP-070) |
| Honest empty | per metric, rewritten (not ported) as N keys. No dash, no "Pull down", no Garmin prompt to a non-Garmin user |
| No or stale grant | a neutral R explanation with no action until P5 can record a grant (P7-M8, item 58). Afterwards, one action to `P5.consent` |
| Insufficient access | a named state with an action to `P6.integrations` (CMP-071) |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Refresh | on focus (single-flight, once per window) plus a Refresh text Button. No RefreshControl |

## 4. States
- no grant · stale grant · no source (mood-only, equal) · insufficient access.
- Health Connect only · BLE only · full · partial · Garmin linked without values · Garmin not linked (no row).
- stale data · refreshing · network error (last data kept, InlineNotice "Try again") · malformed.
- affect absent (no headline, no word) · withdrawal at foreground (numbers gone) · uid change (cleared).
- Both faces, 2.0, RTL (numerals isolated), 320 dp, ≥ 600 dp, still, low.
- (R2) Further states:
  - a renewal refused after an unclear send (item 115);
  - any other 403 → `server`, never consent (RA-73);
  - hung or slow → ends within `T_timeout` (RA-74);
  - Garmin values arriving unfenced → no row (RA-106);
  - battery saver.

## 5. Permissions, providers, ADRs
- **OS permissions:** none (P6).
- **Consent:** the numbers and the headline need a current grant, enforced on the server and failing closed on the client.
- (R2, items 112 and 119) P7 starts no Health Connect read. A refresh reads only `/api/pulse/state` and the warm lane.
- **Providers:** the backend; Health Connect; Garmin as text (no logo until Garmin answers in writing, item 60; its categories are not in the consent text, item 23).
- **No deep link, export or token.**
- **ADR-0005:** superseded on this point only by ADR-0019. Never logged, persisted or sent to analytics. **ADR-0013:** a word, never the id; nothing infers valence.
- **G9:** security-auditor.

## 6. Copy
- **N:** metric names, units, `body.refresh`, `body.age`, `body.error.*`, `body.source.*` (P7-M7 condition), P1's "Body".
- **N with a G5 condition:** `body.empty.*`, `body.section.*` (never "vitals", "health score", "stress", "recovery" or "readiness").
- **R:** `body.state.readAs`, `state.word.*`, `state.fallback`, `body.confidence.*`, `body.consent.*`, plus the held legal keys.
- **Locked:** `body.garmin.bodyBattery`.
- **Back:** a root tab exits.
- **Analytics:** none.

## 7. Cannot be drawn
Drift or any alert, a confidence or coverage number, condition words, a value-driven colour, the state id, the Garmin device model or logo, Garmin values while fenced, Readiness, SpO₂, respiration and stress, history charts, pull-to-refresh, the morning buckets, any number without a grant, and a dead-end consent action.
- (R2, CA-B2-12) "The Garmin device model" holds only while Garmin rows stay in the lab. Before any Garmin row leaves the lab, G5 reads the official Garmin API Brand Guidelines PDF, which may require the model when the API supplies it, and rules on it. Garmin is hidden in app builds until then. That is a cutover condition.
- (R2, CA-B2-11) No `body.garmin.readiness` key exists.

## 8. Captures
- P7-01 full ★⊕
- P7-02 no grant ★
- P7-03 stale grant
- P7-04 no source ★
- P7-05 partial ★
- P7-06 Garmin without values ★
- P7-07 stale data ★
- P7-08 refreshing
- P7-09 network error ★
- P7-10 malformed
- P7-11 headline fallback
- P7-12 no affect
- P7-13 legal at 2.0 ★
- P7-14 RTL numerals ★
- P7-15 320 dp
- P7-16 ≥ 600 dp
- P7-17 insufficient access
- (R2) P7-18 renewal refused after an unclear send (item 115)
- (R2) P7-19 Garmin values present but not linked → no row (RA-106)
- (R2) The spec's capture IDs govern at G4.

G11P: a real Health Connect read; BLE with its age and expiry (the owner's own heart rate, item 62); a withdrawal from another device.

(R2, RA-103, item 114) G11P runs on the owner's existing grant only. Cutover G11e on a staging backend:
- no grant → the neutral state;
- airplane mode → the error with the last data and its age;
- a proxy stall → ends within `T_timeout` (RA-74);
- owed after 2026-12-18, on the emulator only: the two-account switch (RA-51) and a withdrawal through the API, then foreground.

## 9. Forks
| Fork | Owner | Options | Recommendation |
|---|---|---|---|
| P7-A grant enforcement | orchestrator | server / client / both | **both** (C-P7-1 plus fail-closed) |
| P7-B headline vocabulary | orchestrator; the words are owner (c) at M4 | A. the v1 J18 map; B. M1 Q3's closed list keyed from `affect` only, ReservedSlot in the batch; C. none | **B**, with no legacy fallback headline |
| P7-C Health Connect origin | orchestrator, compliance at G5 | A. "Health Connect" only; B. server-side origin (T4, owner (c)); C. client-local, scoped to this phone's categories | **C** for the lab and the Israel stage. B goes to the owner before any multi-device launch |
| P7-D morning buckets | orchestrator | show / absence / freshness only | **absence** |
| P7-E Garmin rows (revised) | orchestrator | A. hidden until a linked fact; B. text rows with honest empty | **B behind the `garminLinked` fact.** Until LG lands it, this behaves as A. Readiness dropped |
| P7-F refresh | orchestrator and designer | pull / focus plus button | **focus plus button** |

(R2) **P7-G. Where unfenced Garmin values are stopped** (RA-106; orchestrator).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Client parse drop only (C-P7-2) | P7 never shows them | `pulseApi.ts` | the server still sends them | high | a v1 build or another client renders them |
| B. Server fence only (C-P7-1) | nothing leaves | `pulseController.js` | none | high | a regression on the server reaches the screen |
| **C. Both** | defence in depth; matches P7-A | both files, already in C-P7-1 and C-P7-2 | none | high | none known |

Recommend **C**.
=== END P7 charter ===

Plan ready — approve before implementation.

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3