# P2 charter: Session (selection and Genesis) (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`, branch `design/v2-b1`, worktree `.claude/worktrees/v2-b1`. Also read:
- main at `97549f6` (RN 0.88.1, #308; DEC-130 and ADR-0017, #312);
- `wip/v2-hero-lab` at `8bf78e9d684dc708b7a226cc2a565fd7870cace9`.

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
  - (planned) `mobile/KokonadaHealth/src/app/ports/healthState.ts` (presence and grant, never a number)
  - (planned) `mobile/KokonadaHealth/src/app/ports/playback.ts`
  - (planned) `mobile/KokonadaHealth/src/app/ports/body.ts`
- **Adapters** (planned), in `mobile/KokonadaHealth/src/app/adapters/`: `sessionAdapter.ts`, `healthStateAdapter.ts`, `bodyAdapter.ts`, `spotifyPlaybackAdapter.ts`, `noProviderPlaybackAdapter.ts`.
  - They are the only importers of the runtime singletons.
  - (RA-84) Each one refcounts its subscriptions: subscribe and unsubscribe 50 times returns to the `APP_STORE_SINGLETONS` baseline.
- **The three lanes are sacred.**
  - COLD is written only through the existing reducers, via SessionPort.
  - HOT stays in PlateTouch's worklet and `screenToCircumplex`.
  - WARM is read-only.
  - The wire `emotion_update {taps, textPrompt, activity}` then `request_playlist {reqId}` is byte-unchanged (4bc06ef `socketClient.ts:379-402`).
- **Where changes land.** Contract changes to v1 files go to main as small additive PRs, never inside the batch PR. The batch PR (`design/v2-b2`) holds new files only: no `src/navigation/**`, no `App.tsx`, no J12 or J18 path, no T11 copy.

### 0.3 Copy additions
- **No server string renders** (QA-146). Each server value goes through a closed own-key table: a `Map`, never an object-literal lookup (RA-80).
- **Provider metadata is not copy.** It shows in full and bidi-isolated (CMP-014, CMP-130). The server placeholders "Unknown title" and "Unknown artist" map to null (RA-88).
- **Link-back labels are locked English** (DEC-053, still OPEN, so T9 fires).
- **(P10-E A applied) Held R slots replace the bound constants:**
  - `legal.aiDisclosure.short`: one key, shared with P10 and P11, the item-38 sentence, entering at the cutover (item 77);
  - `legal.medical.disclaimer` and `legal.medical.consult`, replacing `MEDICAL_DISCLAIMER`, `MEDICAL_CONSULT_REMINDER` and `PULSE_LEGAL_LINES`.
  - Hebrew twins are M4 copy (OD-3 wording for the disclaimer).

### 0.4 Always (additions)
- No visual reads the track's tempo, beat or position as motion (CMP-016).
- No sound. No haptic except PlateTouch's place, replace and remove. No haptic on a server push (RA-55). Nothing is synced to heart rate.
- **No vital in a client log** (QA-096). A static guard bans `hr`, `heartRate`, `bpm`, `hrv` and `liveHr` in production `console.*`.
- **No vital on a client wire**, except P7's owner-only numbers under ADR-0019 (planned, M1 Q5).
- **No page requests an OS permission.** P6 owns them. A closure guard bans `PermissionsAndroid`, `react-native-ble-plx` and `react-native-health-connect`.
- **(compliance X7, RA-87) No device persistence of Spotify content or of B2's stores.** A static guard bans storage modules in pages, ports, adapters and `src/playback/model/**`.
- **(compliance X3) Overlays during playback keep the strip's cover, metadata and attribution visible:** no scrim over CoverArt.
- **(RA-51, RA-52) The teardown resets every B2 store** (queue, setAims, cover pair, generation status, pulse store) by epoch. A QA-019 sweep checks that every registered store is back to its initial state.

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
- **`playback_event`:** built pure. It is not emitted while H-B2-1 stands (P3-B).
- **Not consumed:**
  - `track_skipped` (it double-counts with `playback_event`);
  - `biometric_ack {normalized}` and `recalibration_pending/cancelled {delta}`: removal is OQ-2(c);
  - `profile_progress` (P6, B3);
  - `auth_expired` and `connection_error` (P1).

### 0.7 HALTs (DEC-192 ruling 6)
- The scribe writes each page's list into `docs/design-v2/pages/B2/gates.json` from the compliance-auditor's G1 text at the dispatch SHA.
- The expected set, from the 11-24 brief: P2 CMP-086 · P3 CMP-008, CMP-022, CMP-138, H-B2-1 · P4 CMP-008, CMP-086 · P7 CMP-086.
- CMP-021 closes on OPS-501 (B1 §0.7).
- Every listed HALT binds at the cutover's G1 refresh and G12F.

### 0.8 Rulings presumed (T9)
- **Recorded:** DEC-192, DEC-193, DEC-194 items 1–6 and 21–103, DEC-195 to DEC-198, DEC-141, DEC-174, DEC-066 (P2).
- **Still OPEN at 4bc06ef:** DEC-039, 042, 045, 046, 053, 058, 059, 060, 061, 064, 065, 072, 080, 087, 089, 092. Every line that presumes one fires T9 until it is recorded.
- **ADR-0019** (planned; owner-only vitals behind a grant, M1 Q5) precedes P7's batch PR.
- **DEC-130 and ADR-0017** are on main at 97549f6. The batch branch merges main.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`. Route `P2.session`, a main tab, `field:true`.

**PAGE SLICE:**
- **P2-L (logic):** `mobile/KokonadaHealth/src/pages/P2/model/sessionMachine.ts`, `.../model/wellMode.ts`, `.../model/voiceLine.ts`, `.../model/failureKeys.ts`, `.../model/quietZones.ts`, `mobile/KokonadaHealth/src/pages/P2/__tests__/model/`.
- **P2-U (UI):** `mobile/KokonadaHealth/src/pages/P2/SessionPage.tsx`, `.../route.ts`, `.../layout/useSessionLayout.ts`, `.../ContextSheet.tsx`, `.../copy/keys.ts`, `.../__tests__/SessionPage.test.tsx`.
- **Lab (X1-B):** `mobile/KokonadaHealth/src/design/lab/pages/P2/scenes.tsx`, `mobile/KokonadaHealth/src/design/lab/pages/P2/fakePorts.ts`.
- **Seam files P2-L writes** (never in a page closure except the ports): `src/app/ports/session.ts`, `src/app/ports/healthState.ts`, `src/app/adapters/sessionAdapter.ts`, `src/app/adapters/healthStateAdapter.ts`, with tests in `mobile/KokonadaHealth/src/app/__tests__/`.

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
  - (RA-64) `playlist_error.reason` and the progress `code` are forwarded to a store that SessionPort reads. `message` never reaches the page.
  - (RA-63) The manager's `reconnect_failed` reaches the factory port, and `ensureOpen` reopens a dead socket, with B1's P1-H reconnect.
  - The static vital-log guard (§0.4).
  - Already at 4bc06ef: the heart-rate log carries only `hasHr` (`:413-414`), and `disconnect()` clears `pending` (`:433-438`).
- **C-P2-2** (LG-B2-1, backend, to main; J3, J13; T8 additive). Files: `backend/app/sockets/biometricHandler.js`, `backend/tests/biometricHandler.pipeline.test.js`.
  - Each `playlist_error` gains a closed `reason`: `TIMEOUT|USER_NOT_FOUND|NO_PROVIDER|TOKEN_REFRESH_FAILED|EMPTY|NO_PLAYABLE_PROVIDER|GENERIC|NO_HEART_RATE`. `err.message` is no longer interpolated.
  - (RA-65) Progress codes `IN_FLIGHT|WARMING_UP|LIBRARY_BUILDING|ASSEMBLING`.
  - `message` is kept for v1.
- **C-P2-3** (the `sessionAdapter` rules).
  - (RA-69) Live's stored owner uid is compared at hydrate, and a mismatch forces it off.
  - (regulatory P2-M2, OD-10) Without a current grant, `setTextPrompt` is refused and the stored note is cleared. No TextField renders.
  - (RA-57) `availability ∉ {ready, disconnected}` sends `live_mode {enabled:false}`; the stored preference is unchanged.
  - (RA-54) `live_mode false` is also sent when the app leaves the foreground, and re-asserted on return.
  - (RA-67) A biometric READY never moves a manual Genesis.
  - The haptics port wraps the device haptics; the lab injects a recorder.
- **C-P2-4** (to main; J5, J13). Files: `mobile/KokonadaHealth/src/health/healthLane.ts`, `mobile/KokonadaHealth/src/state/warm/warmStore.ts`, `mobile/KokonadaHealth/src/health/biometricsWiring.ts`, and their tests.
  - (RA-61) The lane publishes an observable verdict: `open` (a feed is running) or `closed{withdrawn|stale|noOptIn}` or `unknown`. Live is stored off only on `withdrawn` or `noOptIn`.
  - (RA-62) `liveHrAt` is a monotonic timestamp, cleared on the feed's `onError`. Presence uses the DEC-087 limit. A stale value is sent as null.
  - The signed RETIRE of `socketClient.test.ts`'s stale re-send pin (QA-041).
- **C-P2-5** (F10 lane; DEC-174 clarification, recorded by the orchestrator; RA-58). `ctaState` shows at once on a mount with a non-empty store. In fieldOff, the existing JS ledger admits starts (≥ 600 ms).
- **Pinned, unchanged:** `src/state/cold/emotionSlice.ts` reducers, `laneCommit.ts`, the wire shape, and the server's `_admitTaps`, `_admitPrompt` and `_admitChipActivity`.

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| AI line | AiDisclosure holding `legal.aiDisclosure.short` (heldCopy; P10-E A). Pinned above the scroll region (DEC-140). First frame, one accessibility node read before the plate, untinted, not a live region, ≥ 4.5:1, not clipped at 2.0 |
| Plate, rim words | Plate and RimLabels; `plate.rim.*` (R, shared with P10; the U+05F4 guard) |
| Beads | SessionPort `taps()` (cold lane, ≤3, the 4th replaces the oldest). PlateTouch with `toPoint = screenToCircumplex`, `haptics = SessionPort.haptics` |
| List path | PlateEntry, then `onOpenList`, then EmotionListSheet. The same reducers and the same cap. Auto-opens under TalkBack (FY-6) |
| Voice line | `voiceLine(taps)` gives keys in the person's axis words (DEC-139, R), through VoiceText (Bellefair limits, DEC-052) |
| Well | `wellMode` (§4). The Well's hint uses `hintAccessibilityLabel` (FY-4) |
| Commit | CommitCTA with `onStart={cta.start}` directly (DEC-195). Label `session.commit` (N) |
| Heart entry | HealthStatePort: `open ∧ present ∧ taps===0 ∧ !live ∧ availability===ready`. Label R. No number |
| Live | SessionPort `live()`/`setLive()`; the Toggle and the sentence (R) show only while the lane is open and availability is ready |
| Genesis and failure | the forwarded code and reason map to `session.genesis.*` and `session.failure.*` (N; `.assembling` R) through ProgressText after 400 ms |
| Provider notice | PlaybackPort `availability()` maps to `provider.*` and InlineNotice with one action. Store listing (`openSpotifyStoreListing`, DEC-193), sign-in (the only authorize path), or `P6.integrations` |
| Hand-off | P1's strip slot (P1-L B), filled by P3's strip binding |
| Context sheet (P2-D) | Sheet: the six activity chips (`activity.*`; no work or study framing, REG-015) and, only with a current grant, the note TextField (`session.note.hint`; it never invites disclosure of health or mood) |
| Field | FieldView with:<br>• `abyss`, `face`, statics, `taps`;<br>• `layout`, `pxPerDp`, `tier`;<br>• `active = focused ∧ appActive` (4bc06ef `FieldView.tsx:106,258`);<br>• `stress:0`, `confidence:null` (P2-B);<br>• `genesis` while generating or assembling;<br>• `quietPresence` from `quietZones`;<br>• `onStart` feeds `cta.start` |
| Quiet zones | `quietZones.ts` (RA-68): one slot table, `QUIET_ZONE` (4bc06ef `fieldLaw.ts:100,107`), absent zones as zero rects with presence 0, presence clamped to [0,1].<br>• Slots 0, 2 and 5 come from `useChromeRects()` `{avatar, navAndStrip, notice}`, translated by the field view's window origin.<br>• Slot 1 is the AI line, 3 the voice box and 4 the well.<br>• (P1-P B) P2 proves the field stays quiet inside the bands |

## 4. Session machine (pure, total)
- **Types:** as in the draft, plus:
  - `lane: {verdict:'open'|'closed'|'unknown'; reading:'present'|'absent'}`;
  - `FailureKind ∪ 'abandoned'`.
- **Well resolution:**
  1. `availability ∉ {ready, disconnected}`: `providerNotice` when taps > 0, otherwise `none`. Commit, heart and Live are barred in every rule (RA-57).
  2. `live ∧ lane open`: `liveSentence`.
  3. `taps > 0`: `commit`.
  4. `taps === 0 ∧ open ∧ present`: `heart`.
  5. Otherwise `none`, a designed absence. There is no disabled mode.
- **Invariants:**
  1. A commit emits exactly `emotion_update` then `request_playlist`, with zero packets per place, undo, clear, list or context edit (QA-090).
  2. Only the latest reqId moves `gen`. The trigger is checked first, and a biometric READY never ends a manual Genesis (RA-67).
  3. Heart and Live are unreachable unless the lane is open. No module reads `liveHr` (QA-102).
  4. The CTA is pressable iff `ctaState().pressable`, including after a restored mount and in every field mode (RA-58).
  5. With `availability ≠ ready`, zero play commands and zero authorize calls (QA-122 to QA-125, RA-53).
  6. Genesis always ends. READY after `failed` is ignored. The settle abandons the request (RA-60).
  7. Blur gives zero field frames and zero clock callbacks (QA-018).
  8. The previous session's taps, note, activity, Live and requests never reach the wire (QA-019, QA-174).
  9. After process death the beads restore, no generation runs, and the CTA is pressable (QA-017).
  10. The quiet-zone and presence lengths are equal and ≤ 6, with fixed slot indices (QA-180).
  11. With no grant, no note is held, shown or sent (OD-10).

## 5. States
- **Session:** idle (first run, returning) · 1–3 beads · replace · undo · clear · list (manual, TalkBack) · context sheet (with and without a grant).
- **Generation:** generating · library building · in flight · assembling · served · failed (timeout, noProvider, noPlayableProvider, noHeartRate, offline, generic) · abandoned at settle · superseded.
- **Provider:** ready · noProvider (testers under item 34) · notInstalled · needsSignIn · cannotPlayHere (lab only, DEC-092) · disconnected.
- **Lane:** closed · unknown · open with no reading · open with a reading · Live on · withdrawn in the foreground.
- **Connection:** P1's notice slot (5) per the arbiter (DEC-198 F).
- **Field:** full · low · still · fallback · fieldOff (a lab parameter until P9).
- **Focus:** blurred · return.
- **Both faces; font 1.0 and 2.0; LTR (X-LTR) and RTL (the plate stays LTR, QA-088); 320 dp; ≥ 600 dp in both orientations.**

## 6. Permissions, consent, providers, ADRs
- **OS permissions:** none (static guard).
- **Consent:**
  - None for taps (OD-7).
  - Heart, Live and the note need a current grant (OD-10).
  - The ConsentSlot is reserved and empty (DEC-066). REG-031 is OPEN.
  - No consent prompt (item 58; ruling 16).
- **Providers:**
  - the backend;
  - Spotify, temporary and dormant for testers in policy v1 (item 34). The heart-chosen play command is disclosed under the health consent (item 35);
  - the LLM provider, server-side, receiving closed tags only (BE-229, BE-261).
  - No Garmin chip (DEC-047, ADR-0018).
- **Deep link, exported activity, token in a URL, file export:** none.
- **ADR-0005:** no number on P2. **ADR-0013:** no state label, confidence or inferred tint; the hue comes only from taps.
- **G9:** security-auditor (the emotion wire, the heart path, the note).

## 7. Copy
- **N:** `session.commit`, `session.genesis.finding|building`, `session.failure.*`, `provider.*` (worded by compliance), `session.list.open|close`, `session.undo|clear`, `session.context.open`.
- **N with a G5 condition:** `session.plate.hint` (an instruction, never a second line at open), `activity.*`, `session.note.hint`.
- **R:** `plate.rim.*`, `session.voice.*`, `session.heart.*`, `session.live.*`, `session.genesis.assembling`, `session.list.preset.*`, `legal.aiDisclosure.short`.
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

G11P: the field, ring, dither and never-red under the CTA and strip; the rim-letter lead (item 104); Perfetto; a 10-minute soak; BLE Live with the owner's own heart rate only (item 62) and no vibration on a push; the Spotify path; the leak loop.

## 10. Forks
All are non-legal; the orchestrator rules under DEC-142.

| Fork | Options | Recommendation |
|---|---|---|
| P2-A heart entry vs DEC-174 | A. a separate secondary Button in the well, progressive reveal; B. amend DEC-174 so the CTA has a heart mode; C. drop the heart one-shot | **A.** Slice only; DEC-174 untouched; reversible |
| P2-B field `stress`/`confidence` | A. `0`/`null` in production, lab-driven, source ruled at B3 with P9 (item 54); B. derived locally from the warm heart rate (ADR-0013 defect); C. a new socket field (T8, QA-102) | **A** |
| P2-C quiet-zone budget | A. fit the named six slots (§3); B. raise `QUIET_SLOTS` (re-certifies the V1 law); C. text outside the field (a band reads as chrome) | **A.** The designer measures the well at 2.0 |
| P2-D chips and note | A. plate only; B. an "Add context" Sheet, with the note only with a grant (OD-10); C. inline (breaks DEC-032) | **B** |
| P2-E hand-off | strip (P1-L B) vs auto-navigate | **strip.** Already ruled by P1-L B |
| P2-F Live | A. a Toggle while the lane is open, the sentence replaces the CTA, pushes only in the foreground (CMP-034); B. move to P9; C. drop | **A** |
| P2-G CTA after a restored mount (new; RA-58) | A. `ctaState` shows on a mount with a non-empty store, plus the JS ledger in fieldOff, via the F10 lane (DEC-174 clarification); B. clear the restored taps (breaks QA-017); C. the page synthesises a start (duplicates the ledger) | **A.** Blast radius: `CommitCTA/ctaState.ts` and its E6 cases; reversible |

## 11. Build order (P2)
P2-L day 0: ports, adapters, machine, C-P2-1, C-P2-3 and C-P2-4 → P2-U after the F10 controls, legal and feedback groups and the copy port → LE scenes → G7–G12e.
