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
  - (r3, item 124; DEC-201) The phone sends heart rate only while the effective Live mode is on (C-P2-3) or once on a heart press. With Live off nothing goes to `/watch/hr` and no `whr_` token is minted; while the lane is armed, the phone may still read (C-P2-4). The policy and the consent text still describe storing what is sent and estimating from it. Item 130 limits this to the live channel: the Health Connect history sync continues under the health consent (B3 P6).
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
  - (r3, item 125; CA-B2-15) The round-2 G5 ledger adds CMP-018 with DEC-039 to P3 and P4, binding at the cutover. `OPS-587` tracks the owner's choice under item 125.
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
  - items 108–123 recorded into DEC-194 or its successor. (r3) #317 records items 108–135 in DEC-194, with DEC-201 and DEC-203. This condition closes when #317 is on main.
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
- **(r3) Recorded by #317:** DEC-194 items 108–135, DEC-201 (B2's round-2 forks) and DEC-203 (B3's). B2 also applies item 124 (§0.4, C-P2-3, C-P2-4), item 125 (P3, P4), and items 128, 134 and 135. Until #317 is on main, a line that presumes one of them cites #317.
- **(R2) DEC-200 (OPEN, Play's target-audience groups)** is not presumed by any B2 line.
- **Still OPEN at 4bc06ef:** DEC-039, 042, 045, 046, 053, 058, 059, 060, 061, 064, 065, 072, 080, 087, 089, 092. Every line that presumes one fires T9 until it is recorded. (R2) For Spotify, item 117 settles DEC-039's listening-event half (never). (r3, item 125; CA-B2-15) Its other half stays OPEN: the server's taste model from Spotify top artists and genres (CMP-018, Policy III.13). Item 125's interim keeps that taste for the owner only, and `receipt.basis.favorites` and `receipt.kind.familiar` show to the owner only. `OPS-587` tracks the choice. T9 still fires on every line that presumes DEC-039.
- **ADR-0019** (planned; owner-only vitals behind a grant, M1 Q5) precedes P7's batch PR.
- **DEC-130 and ADR-0017** are on main at 97549f6. The batch branch merges main.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`. Route `P2.session`, a main tab, `field:true`.

**PAGE SLICE:**
- **P2-L (logic):** `mobile/KokonadaHealth/src/pages/P2/model/sessionMachine.ts`, `.../model/wellMode.ts`, `.../model/voiceLine.ts`, `.../model/failureKeys.ts`, `.../model/quietZones.ts`, `mobile/KokonadaHealth/src/pages/P2/__tests__/model/`.
- **P2-U (UI):** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`, `.../route.ts`, `.../layout/useSessionLayout.ts`, `mobile/KokonadaHealth/src/pages/P2/OptionsSheet.tsx` (r3, E-P2-4; was `ContextSheet.tsx`), `.../copy/keys.ts`, `.../__tests__/SessionPage.test.tsx`.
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
  - (r3, E-P2-4) Also `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/RadioGroup.tsx` and `mobile/KokonadaHealth/src/design/v2/components/ListRow/ListRow.tsx` (planned, F10). `ProgressText/ProgressText.tsx` stays only if the page imports it, because the Genesis line is VoiceText in the voice box (§3). G9 re-declares the SHARED BASE from madge.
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
    - (r3, RA-115) When the lane verdict changes to `closed`, `abandon` is also called for a pending heart request, so its re-send never carries the value. Pin: `shadow.heartNeedsGrant.test.ts`.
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
    - Pin: `shadow.noteNeedsGrant.test.ts`. (r3, RA-112) It gains a case asserting that the stored note is still held after an `unknown` boot. The spec follows the charter.
  - (RA-57; r3, E-P2-1, RA-109, DEC-201) `availability !== 'ready'` sends `live_mode {enabled:false}`; the stored preference is unchanged.
  - (RA-54) `live_mode false` is also sent when the app leaves the foreground, and re-asserted on return.
  - (R2, RA-96; r3, E-P2-1, RA-109) One pure effective mode: `stored ∧ foreground ∧ availability==='ready' ∧ lane open ∧ grant current ∧ ¬owedWithdrawal`. Here "lane open" means armed (C-P2-4).
    - (r3, E-P2-3) `effectiveLiveMode.ts` names `¬owedWithdrawal` explicitly. HealthStatePort keeps `grant` and `owedWithdrawal` as two separate fields. The spec's "reports no current grant while the flag is set" means the derived predicate `grantCurrent ∧ ¬owedWithdrawal`.
    - (r3, item 124; DEC-203 AG4-B3-11 A) The composition root injects this mode into the lane as `lane.setPushDemand(boolean)`. Apart from a pending heart request, it is the lane's only reason to send (C-P2-4).
    - `getLiveMode` in the wiring reads it, so every reconnect asserts the effective mode, never the stored one (4bc06ef `socketClient.ts:196`, `:422-424`; `playbackServices.ts:79`).
    - Every input change calls `syncLiveMode`.
    - Pin: `shadow.liveModeEffective.test.ts`. (r3, RA-109) It adds the case stored on, foreground, `disconnected` → the last `live_mode` packet is false.
  - (R2, items 112 and 119; fork P2-H A) The session-start gate. While HealthStatePort reports a withdrawal owed for this uid:
    - a commit, a heart start, Live on or (r3, E-P3-3) P3's More like this first calls `sendOwedWithdrawal()`;
    - (r3, build note) that send is bounded by DEC-087's `T_timeout` (OPEN, T9). A timeout counts as a failure and ends Genesis, so invariant 6 also covers the phase before any emit;
    - on failure, no `emotion_update` content, `request_playlist`, `request_heart_playlist` or `live_mode true` leaves the phone. The session shows the failure kind `withdrawalOwed`, which renders the existing `session.failure.offline` or `session.failure.generic` line, with the CTA as the retry (r3, E-P2-2, RA-111);
    - `getEmotionIntent` returns the empty intent;
    - any pending request is abandoned through C-P2-1's `abandon`, so a reconnect re-sends nothing.
    - The marker is B3's (`koko.consent.<uid>.owedWithdraw`); P2 never reads storage.
    - Pin: a sessionAdapter table over {marker set or clear} × {send ok, fails, times out} × {commit, heart, Live, reconnect, More, end-of-queue}: 0 start packets on fail (r3, E-P3-3, build note). It also asserts the rendered key (RA-111).
  - (RA-67) A biometric READY never moves a manual Genesis.
  - (r3, RA-115, items 116 and 124) The heart send rule lives here, in the sessionAdapter and the `playbackServices.ts` wiring (the emit and its re-send are at `socketClient.ts:204` and `:285`, 4bc06ef):
    - `request_heart_playlist` carries a number only when the grant is current, the lane is armed and `¬owedWithdrawal`;
    - the number is the value `lane.oneShot()` returns, sent only in that payload and never to `/watch/hr`;
    - with no value, no number is sent.
    - Pin: `shadow.heartNeedsGrant.test.ts`.
  - The haptics port wraps the device haptics; the lab injects a recorder.
  - (r3, build note; P2-I A) The commit haptic fires inside SessionPort's commit, only when the commit is accepted and never on a latched press. The page wires `onStart={cta.start}` directly (DEC-195).
- **C-P2-4** (to main; J5, J13). Files: `mobile/KokonadaHealth/src/health/healthLane.ts`, `mobile/KokonadaHealth/src/state/warm/warmStore.ts`, `mobile/KokonadaHealth/src/health/biometricsWiring.ts`, and their tests.
  - (RA-61) The lane publishes an observable verdict: `open`, `closed{withdrawn|stale|noOptIn}` or `unknown`. Live is stored off only on `withdrawn` or `noOptIn`.
    - (r3, DEC-203 AG4-B3-11 A) `open` means armed: opt-in ∧ a current grant (a fresh GET) ∧ `healthReadAllowed(uid)`, whether or not anything is being sent. It no longer means "a feed is running", so the effective Live mode and the lane never wait on each other.
  - (r3, item 124; DEC-201, DEC-203 AG4-B3-11 A; B3 build notes 1–5) Reading is split from sending:
    - while armed, the phone may read the chosen strap, for Body's on-phone number (item 109) and for a heart press;
    - sending (`/watch/hr`) runs only while `pushDemand` is true. The composition root sets it through `lane.setPushDemand(boolean)` (C-P2-3), and `src/health/**` never imports `src/app/**`. After Live turns off, 0 pushes start, judged by monotonic time; a push already in flight may finish;
    - the `whr_` mint is lazy and single-flight: it runs at the first push the gate allows, never at boot or pairing. A 401 forgets the token and re-mints once at the next allowed push; a second 401 shows refused. A 403 `consent_*` closes the lane;
    - `restFallback.ts` never ticks while `pushDemand` is false: no `readRecords` and no push;
    - a heart press calls `lane.oneShot()`, which takes the strap's on-phone reading within DEC-087's limit, or one Health Connect `readRecords`. Both pass `healthReadAllowed` (B3X-3).
    - Files added by the split: `mobile/KokonadaHealth/src/health/liveHr.ts` and `mobile/KokonadaHealth/src/health/restFallback.ts`. This PR is lane PR L1, together with B3's C-P6-4 and `healthReadGate.ts` (§11).
    - Pins: `shadow.liveHrSendsOnlyWhenLive.test.ts` (from the B3 round-2 resilience co-sign) and `shadow.healthReadGateCoverage`.
  - (RA-62) `liveHrAt` is a monotonic timestamp, cleared on the feed's `onError`. Presence uses the DEC-087 limit. A stale value is sent as null. (r3, build note) Neither `liveHrAt` nor `LIVE_HR_MAX_AGE` exists at 4bc06ef. This PR introduces both; the limit is one constant from DEC-087 (OPEN, T9), read by P2 and P7.
  - (R2, item 116) A heart rate leaves the phone only to choose music, and only under a current grant. (r3, RA-115) The send rule has moved to C-P2-3, and the abandon on `closed` to C-P2-1's `abandon`. This PR only publishes the verdict they read.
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
| List path | PlateEntry, then `onOpenList`, then EmotionListSheet. The same reducers and the same cap. (r3, AG4-B2-01 A, DEC-201; QA-127) On P2's first focus in each app session with a screen reader on, the EmotionListSheet opens once. Close returns focus to PlateEntry, and later focuses do not open it again. PlateEntry stays the only entry control (FY-6) |
| Voice line | `voiceLine(taps)` gives keys in the person's axis words (DEC-139, R), through VoiceText (Bellefair limits, DEC-052) |
| Well | `wellMode` (§4). The Well's hint uses `hintAccessibilityLabel` (FY-4) |
| Commit | CommitCTA with `onStart={cta.start}` directly (DEC-195). Label `session.commit` (N) |
| Heart entry | HealthStatePort: `open ∧ present ∧ taps===0 ∧ !live ∧ availability===ready`. Label R. No number. (R2, CA-B2-03, RA-109, item 116) Now `grant current ∧ open ∧ present ∧ taps===0 ∧ !live ∧ availability==='ready' ∧ ¬owedWithdrawal` (r3, E-P2-1, RA-109; "open" means armed, C-P2-4). (r3, CA-B2-16, DEC-201) The R key `session.heart.explain` is visible in the Well's heart mode next to the button, never only behind Options. Its wording, intent included, is the owner's at M4 (DEC-194 item 134) |
| Live | SessionPort `live()`/`setLive()`; the Toggle and the sentence (R) show only while the lane is open and availability is ready. (R2, CA-B2-03, RA-109) Now only while `grant current ∧ lane open ∧ availability==='ready' ∧ ¬owedWithdrawal` (r3, E-P2-1, RA-109) |
| Genesis and failure | the forwarded code and reason map to `session.genesis.*` and `session.failure.*` (N; `.assembling` R) through VoiceText in the voice box after 400 ms (r3, E-P2-4) |
| (R2, item 119) Withdrawal owed | (r3, E-P2-2, RA-111, DEC-201) the internal failure kind `withdrawalOwed` maps to the existing `session.failure.offline` or `session.failure.generic` line. The CTA stays as the retry, which sends the withdrawal again before any start packet. No `session.withdrawalOwed.*` key, no consent wording, no T11 key. No dead end |
| Provider notice | PlaybackPort `availability()` maps to `provider.*` and InlineNotice with one action. Store listing through `PlaybackPort.openStoreListing()` (DEC-193; r3, build note: only the playback adapter imports C-P3-1's `openSpotifyStoreListingAlone()`, and no page holds an item-bound link), sign-in (the only authorize path), or `P6.integrations`. (R2, RA-101) With no item on screen, the store action is C-P3-1's item-free export |
| Hand-off | P1's strip slot (P1-L B), filled by P3's strip binding |
| Context sheet (P2-D) | Sheet: the six activity chips (`activity.*`; no work or study framing, REG-015) and, only with a current grant, the note TextField (`session.note.hint`; it never invites disclosure of health or mood) |
| Field | FieldView with:<br>• `abyss`, `face`, statics, `taps`;<br>• `layout`, `pxPerDp`, `tier`;<br>• `active = focused ∧ appActive` (4bc06ef `FieldView.tsx:106,258`). (R2, RA-59) `active` defaults to true (`:121`), so P2 passes it explicitly. A P2 blur test asserts the prop is `false` on blur and in the background, and counts 0 frame and 0 clock callbacks;<br>• `stress:0`, `confidence:null` (P2-B);<br>• `genesis` while generating or assembling;<br>• `quietPresence` from `quietZones`;<br>• `onStart` feeds `cta.start` |
| Quiet zones | `quietZones.ts` (RA-68): one slot table, `QUIET_ZONE` (4bc06ef `fieldLaw.ts:100,107`), absent zones as zero rects with presence 0, presence clamped to [0,1].<br>• Slots 0, 2 and 5 come from `useChromeRects()` `{avatar, navAndStrip, notice}`, translated by the field view's window origin. (r3, build note) P2 reserves `strip.minHeight` (planned, 112) in its own `useSessionLayout`, and slot 2 takes the larger of the chrome rect and that reserved band. P1's lab ReservedSlot of 72 is in B1's PAGE SLICE, and B2 never edits it.<br>• Slot 1 is the AI line, 3 the voice box and 4 the well.<br>• (P1-P B) P2 proves the field stays quiet inside the bands |

## 4. Session machine (pure, total)
- **Types:** as in the draft, plus:
  - `lane: {verdict:'open'|'closed'|'unknown'; reading:'present'|'absent'}`;
  - `FailureKind ∪ 'abandoned'`.
  - (R2) `grant: 'current'|'none'|'unknown'` and `owedWithdrawal: boolean`, with a failure kind `withdrawalOwed`.
- **Well resolution:**
  1. `availability ∉ {ready, disconnected}`: `providerNotice` when taps > 0, otherwise `none`. Commit, heart and Live are barred in every rule (RA-57).
  2. `live ∧ lane open`: `liveSentence`. (R2) It also needs `grant current ∧ ¬owedWithdrawal`. (r3, E-P2-1) It also needs `availability==='ready'`.
  3. `taps > 0`: `commit`.
  4. `taps === 0 ∧ open ∧ present`: `heart`. (R2) It also needs `grant current ∧ ¬live ∧ ¬owedWithdrawal`. (r3, E-P2-1) It also needs `availability==='ready'`.
  5. Otherwise `none`, a designed absence. There is no disabled mode.
  - (R2, RA-109; r3, E-P2-1, DEC-201) One availability rule: a commit accepts `{ready, disconnected}`; the heart entry, Live and the effective Live mode need `ready`. §3 and C-P2-3 say the same. `shadow.p2WellTotality` asserts it, with grant and owedWithdrawal added to its product.
- **Invariants:**
  1. A commit emits exactly `emotion_update` then `request_playlist`, with zero packets per place, undo, clear, list or context edit (QA-090).
  2. Only the latest reqId moves `gen`. The trigger is checked first, and a biometric READY never ends a manual Genesis (RA-67).
  3. Heart and Live are unreachable unless the lane is open. No module reads `liveHr` (QA-102). (R2) …and unless the grant is current.
  4. The CTA is pressable iff `ctaState().pressable`, including after a restored mount and in every field mode (RA-58).
  5. With `availability ≠ ready`, zero play commands and zero authorize calls (QA-122 to QA-125, RA-53). (R2, RA-109) This reads `availability ∉ {ready, disconnected}`. Under `disconnected`, the reconnect is non-interactive and authorizes nothing. (r3, E-P2-1) Under `disconnected` only a commit can start a session: no heart request and no `live_mode true` leaves the phone.
  6. Genesis always ends. READY after `failed` is ignored. The settle abandons the request (RA-60). (r3, build note) This also covers the owed-withdrawal send before any emit: the send is bounded by `T_timeout`, and its failure ends Genesis.
  7. Blur gives zero field frames and zero clock callbacks (QA-018).
  8. The previous session's taps, note, activity, Live and requests never reach the wire (QA-019, QA-174).
  9. After process death the beads restore, no generation runs, and the CTA is pressable (QA-017).
  10. The quiet-zone and presence lengths are equal and ≤ 6, with fixed slot indices (QA-180).
  11. With no grant, no note is held, shown or sent (OD-10). (R2, RA-93, item 108) This holds on every connect and reconnect as well as on a commit. Under `unknown`, the note is held but never shown or sent. The server stops using a note without a grant before any non-owner build (BE-266).
  12. (R2, item 119) While a withdrawal is owed, no session-start packet leaves the phone until the withdrawal is confirmed.
  13. (R2, RA-96) Every `live_mode` packet carries the effective mode, never the stored one.

## 5. States
- **Session:** idle (first run, returning) · 1–3 beads · replace · undo · clear · list (manual, TalkBack; r3, AG4-B2-01 A: the one auto-open per app session under a screen reader) · context sheet (with and without a grant).
- **Generation:** generating · library building · in flight · assembling · served · failed (timeout, noProvider, noPlayableProvider, noHeartRate, offline, generic) · abandoned at settle · superseded. (R2) Plus withdrawalOwed: send failed, retry. (r3, E-P2-2) It renders as `offline` or `generic`.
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
  - (R2) Plus `session.withdrawalOwed.*` (item 119). (r3, E-P2-2, RA-111, DEC-201) Struck: the owed state uses `session.failure.offline` and `.generic`, and no T11 key is added.
  - (R2, item 116; r3, CA-B2-16, DEC-201) `session.heart.*` gains the slot `session.heart.explain` (R), visible in the Well's heart mode next to the button. What it says, its intent included, is the owner's at M4 with the other R strings (DEC-194 item 134). It must be true of item 124's send rule.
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
- P2-05 list, manual ★ and TalkBack. (r3, AG4-B2-01 A) Its TalkBack log shows the one auto-open on the first focus, focus back on PlateEntry after Close, and no auto-open on a later focus
- P2-06 Genesis ★, normal and still
- P2-07 library building
- P2-08 failed.timeout ★
- P2-09 failed.noPlayableProvider
- P2-10 notInstalled ★
- P2-11 needsSignIn
- P2-12 noProvider ★
- P2-13 disconnected
- P2-14 heart ★ (r3, CA-B2-16) re-sized for `session.heart.explain` beside the button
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
- (R2) P2-25 withdrawal owed, send failed ★ (item 119). (r3, E-P2-2) Renumbered as the spec's P2-35. It shows the offline or generic line, with the CTA as the retry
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
1. Day 0, in parallel: C-P4-0 (RA-91, backend log trim; security first), C-P2-1, C-B2-T, and (r3, E-P3-3) C-P3-2's `requestMore` gate. C-P2-3's gate table cannot close without that gate.
   - (r3, DEC-203 AG4-B3-11; B3 build note 8) C-P2-4 leaves day 0. It lands as lane PR L1 (C-P2-4 + the item-124 split + B3's C-P6-4 + `healthReadGate.ts`), after B3X-3's port shape (`owed`) is frozen. B3's L2 (C-P6-2) follows L1. While they run, no other PR edits `liveHr.ts`, `restFallback.ts` or `healthLane.ts`. The push demand L1 receives before C-P2-3 lands is fork FK-B2-1 (round 3).
   - (r3, RA-120) The five `playbackServices.ts` wiring PRs land one after another, each merging main before its own review: C-P2-1, C-P3-2, C-P3-3, C-P4-2, then C-P2-3. `shadow.noHapticOnPush`, `shadow.noteNeedsGrant`, `shadow.liveModeEffective` and `shadow.genesisEnds` drive the real `playbackServices` on each one.
2. C-P2-3 starts after B3's C-P5-5 marker, C-P2-1's `abandon` and L1's armed verdict.
3. C-P2-2 (with RA-66) runs in parallel to main.
4. P2-L, then P2-U, then the scenes, then G7–G12e.
5. C-P2-6 lands with the cutover, beside BE-264 and BE-266.
