## Covering note (outside the markers)

The four B2 charters are below. I started from my 2026-11-24 draft (written against 306b746) and changed only what the brief's "what changed" list and the three G1 drafts require. I work read-only with no shell. Each claim names the tree it was read in:
- **4bc06ef:** `.claude/worktrees/v2-b1` at `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. I confirmed the SHA from `.git/refs/heads/design/v2-b1`.
- **8bf78e9:** `.claude/worktrees/v2-hero-lab` at `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. I confirmed it from `.git/refs/heads/wip/v2-hero-lab`.
- **97549f6:** the main checkout at `97549f6`, per the session's git status. I could not run `git show`, so I read the files on disk.

### What changed since my draft
1. **§0 now refers to B1's rules.** It points at `docs/design-v2/pages/B1/P1/charter.md` §0 (4bc06ef). My own COMMON and COPY base lists are replaced by B1 §0.5 and §0.6.
2. **X-1 is closed** by DEC-192 ruling 6 (`DECISIONS.md:130`). The open HALTs go into `docs/design-v2/pages/B2/gates.json`, one list per page.
3. **X-2 and X-3 are closed.**
   - P1-L B (DEC-195) gives the strip on every main-group screen.
   - P1 publishes `useChromeRects()` as `ChromeRects{avatar, navAndStrip, strip, notice, insets}`.
   - B2 now owns the strip's binding, its tap and its link-back (P1 §3, strip row).
4. **X1-B:** the lab files move to `src/design/lab/pages/<P>/`.
5. **No page imports `legalCopy.ts`** (B1 §0.1, P10-E A).
   - The AI line on P2, P4 and P7 is the one held key `legal.aiDisclosure.short` (DEC-194 items 38 and 77).
   - I applied the same mechanism to the medical lines: they are held slots now, not bound constants.
6. **Rulings applied to P2:**
   - FY-6: there is no ListEntry; PlateEntry is the only path to the list.
   - FY-4: the Well's hint gets an accessibility label.
   - The CTA wiring: `onStart={cta.start}`.
   - P1-P B: the check that the field stays quiet inside P1's bands is now P2's.
   - FieldView's `active` input exists (4bc06ef `FieldView.tsx:31,106,258`), so RA-59 closes.
   - PlateTouch requires a haptics port (`PlateTouch.tsx:28-45`), so SessionPort carries it.
7. **Already fixed at 4bc06ef by #309:**
   - MB-023: `socketClient.ts:413-414` logs only whether a heart rate is present, never the value.
   - RA-50: `disconnect()` clears `pending` and `latestReqId` (`:433-438`).
   - C-P2-1 shrinks to the abandon-at-settle fix, the failure reason, and a static guard.
8. **DEC-193 supersedes DEC-112** (`DECISIONS.md:199`; `spotifyLinkBack.ts:51,73`). GET SPOTIFY FREE now opens the store listing, and the title and cover open the item's web page.
9. **The G1 drafts are adopted.**
   - Regulatory: the note only with a grant (OD-10); readings attribution from `hrDriven || profileShaped`; why lines written new for M4.
   - Compliance:
     - playback restrictions forwarded from native (J6), which replaces my "no native change";
     - H-B2-1: no listening event from the Spotify adapter;
     - Readiness dropped from P7;
     - Garmin rows hidden until a "Garmin linked" fact exists;
     - no persistence of Spotify content;
     - the attribution mark on a solid plate.
   - Resilience: RA-51 to RA-89 are folded into the contracts and invariants, each by its ID.
10. **DEC-194 items applied:** 26 and 27 (Israel only), 34 (Spotify dormant in policy v1, so testers get `noProvider`), 35, 36, 38, 46, 54, 60, 62 and 77.

### Forks
Each fork is in its charter's table.
- **The orchestrator's (non-legal), under DEC-142:**
  - P2-A to P2-G (P2-G is new: the CTA after a restored mount);
  - P3-A to P3-F (P3-F is new: playback restrictions);
  - P4-A to P4-D (P4-B is revised by RA-56);
  - P7-A to P7-F.
- **The owner's (legal):** OQ-1 to OQ-4, below.

### What I could not verify
- **The copy port** exists on `wip/v2-hero-lab` at 8bf78e9 (`src/design/v2/copy/CopyPort.ts`, `useCopy.ts`), but not on `design/v2-b1` at 4bc06ef. The brief says the foundations hold it. I kept it as "(planned)" against 4bc06ef.
- **No F10 control, feedback, legal or media component exists** in either tree: AiDisclosure, InlineNotice, Sheet, CoverArt and the rest are all planned.
- **DEC-194 at 4bc06ef holds items up to 103.** Items 104–107 exist only in `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`. None of them changes B2, except item 104: the rim-letter lead is an open defect, judged at G11P on P2.
- **DEC-130, ADR-0017 and RN 0.88.1 are on main (97549f6), not on 4bc06ef.** The batch branch must merge main first. `@react-navigation/native-stack` is absent at 97549f6 (`package.json:17-22`), so D0 is still owed.
- **No madge closure was run.** Every SHARED BASE is traced by hand and re-declared at G9.
- **Line references not marked 4bc06ef were read at 306b746** and were not re-checked. Most of them are in the backend and in v1 playback.
- **Still unverified:** the Spotify `getCapabilities()` signal for DEC-092; the field names of PlayerRestrictions; looking up an app's label from PackageManager without `<queries>`.
- **The M1 DECs are still OPEN at 4bc06ef** (DEC-053, 058, 059, 060, 061, 064, 065, 072, 080, 087, 089, 092). T9 fires on every line that presumes them until they are recorded.

### Owner questions (plain Hebrew, by option selection)

**OQ-1 (השאלה המרכזית).** האם השרת מפסיק לחשב הערכת מצב ולהשתמש בהערה החופשית אצל מי שלא נתן הסכמה בריאותית, לפני שגרסה כלשהי מגיעה לאדם נוסף מלבדך? (BE-264, BE-266)
- "שניהם קודם (מומלץ)": זו ההחלטה שלך עצמך על הערכה ועל הערה, והאפליקציה רק מסתירה את התוצאה ואינה עוצרת את העיבוד.
- "רק הפסקת ההערכה קודם": את ההערה חוסמת בינתיים האפליקציה החדשה.
- "אף אחד": מדיניות הפרטיות תכתוב שההערכה רצה גם בלי הסכמה.

**OQ-2 (היקף DEC-080).**
- (א) המספרים שרק אתה רואה כוללים גם את ערכי השעון (Body Battery), כשיהיו כאלה. מומלץ: כן.
- (ב) הדופק החי שהטלפון קורא מוצג במסך הגוף ואינו נשלח לשרת. מומלץ: כן.
- (ג) השרת מפסיק לשלוח לטלפון את הדופק הגולמי בהודעות שאף מסך לא צורך. מומלץ: כן.

**OQ-3 (למידה מהאזנה).** על מה האפליקציה לומדת מאירועי ההאזנה?
- "דילוג, נקודת הדילוג וסיום טבעי, על בסיס החוזה (מומלץ)": פריט 46 שלך כבר מכסה דילוגים.
- "רק דילוגים".
- "בלי אירועים עכשיו".

בכל מקרה, מנגן ספוטיפיי לא שולח אירוע עד ש־DEC-039 מוכרע.

**OQ-4 (פרמטר מעקב בקישורים לספוטיפיי, DAN-041).**
- "בלי פרמטר מעקב (מומלץ)": פרמטר כזה הוא שדה חדש שנשלח לספוטיפיי.
- "להוסיף פרמטר".

Paths cited, all relative to the repository root:
- `docs/design-v2/pages/B1/P1/charter.md`, `docs/design-v2/pages/B1/P10/charter.md`
- `docs/design-v2/decisions/DEC-194.md` to `DEC-198.md`, `docs/design-v2/DECISIONS.md`
- `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx`, `mobile/KokonadaHealth/src/design/v2/field/fieldLaw.ts`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateTouch.tsx`, `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts`
- `docs/adr/0017-design-system-v2.md`, `docs/adr/0018-garmin-music-fence.md`

Private inputs:
- `Kokonada-private/design-v2/B2_CHARTERS_architect_2026-11-24.md`
- `Kokonada-private/design-v2/B2_PK_compliance_G1_2026-11-24.md`
- `Kokonada-private/design-v2/B2_PK_regulatory_G1_2026-11-24.md`
- `Kokonada-private/design-v2/B2_PK_resilience_QA_2026-11-24.md`

=== BEGIN P2 charter ===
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
=== END P2 charter ===

=== BEGIN P3 charter ===
# P3 charter: Playing, Up Next and the now-playing strip (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `wip/v2-hero-lab` `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Line references follow P2's rule. D: `docs/design-v2/pages/B2/P3/`.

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

The no-provider adapter returns `noProvider` and an empty set (CMP-001). It is the tester path in policy v1 (item 34).

## 3. CONTRACT paths
Test-first and additive; each v1 file goes to main in its own PR.
- **C-P3-1** (J11, J2). Files: `mobile/KokonadaHealth/src/experience/player/spotifyController.ts`, `.../spotifyRemoteAdapter.ts`, and their tests.
  - (RA-53) Interactivity is a controller policy dependency: on by default for v1, off in v2. Only `signIn()` passes a one-shot interactive request, and it never joins a non-interactive connect in flight.
  - (RA-72) `notInstalled` comes from the install probe (`spotifyLinkBack.ts:14`, 4bc06ef). The controller exposes a reason channel.
  - Tests drive the real controller over `installSpotifyFake`.
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test.
  - `autoContinue` is false in v2 (CMP-034).
  - (RA-54) A push the conductor may not play is never loaded.
  - (RA-89) `isPlaying` comes from the command's result.
  - (RA-55) No haptic on a biometric `playlist_ready` (`playbackServices.ts`, wiring).
- **C-P3-3** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/nowPlayingStore.ts`, `.../coverArtResolver.ts`, `playbackServices.ts` (wiring), and tests.
  - Position, duration and a monotonic `positionAt`.
  - (RA-71) The cover gets a bounded, jittered retry and `coverStatus`. The terminal state after the cap is ruled by compliance at G5.
- **C-P3-4** (J3, J13; T8 additive client emitter). Files: `mobile/KokonadaHealth/src/net/playlistReady.ts`, its test, `src/net/socketClient.ts` (`emitPlaybackEvent`; never buffered, RA-86).
  - The parser reads the committed backend fixture `backend/tests/fixtures/playlistReady.v2.json`. Compare only; it writes under a flag CI never sets (RA-75).
  - `playbackEvents.ts`: `complete` only within `END_EPSILON` of the end (RA-70); nothing for a foreign track.
  - (H-B2-1) No emit from `spotifyPlaybackAdapter` until DEC-039 is ruled and BE-061 lands. A static test pins this.
- **C-P3-5** (new; J6, J11, J2; compliance X4). Files: `mobile/KokonadaHealth/modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt`, `spotifyRemoteAdapter.ts`, and tests. Forward `playbackRestrictions` as one additive event field.
- **Pinned:** `spotifyContentLink.ts`; `spotifyLinkBack.ts` (`foregroundSpotify :26`, `openSpotifyWebPage :51`, `openSpotifyStoreListing :73`, 4bc06ef); `upNextGate.ts` (v1 stays hidden until the cutover); `backend/app/agents/runtime/learning/playbackEvent.js`.

## 4. Where each displayed field comes from
| Field | Source |
|---|---|
| Cover | `nowPlaying().cover`, paired with its URI. CoverArt, `radius.art` 4/8, never cropped, covered or animated. ♪ only while `retrying`. Tapping it opens `itemWebUrl` (DEC-193) |
| Title, artist | provider metadata in full, bidi-isolated. The title links to `itemWebUrl` |
| Attribution | AttributionSlot: the full logo ≥ 70 dp, clear space, on a solid token plate. Also in the Up Next header |
| Link-back | installed: OPEN SPOTIFY (G1 picks among DEC-053's), foregrounding the exact item. Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193). Rendered only after the probe, re-probed on foreground (MB-070) |
| Transport | `transportModel` with restrictions: a restricted control is not displayed. Glyphs are never mirrored. Hide and say why; never disabled |
| Progress | ProgressTrack (read-only, linear) plus "m:ss of m:ss" through ICU. Feeds nothing visual |
| Up Next | TrackRows for Spotify-track URIs only (RA-77), each with its own LinkBack. Jump only on a playable row |
| More like this | offered only while the cold lane holds the set's intent byte-equal, single-flight (RA-78); otherwise it routes to P2 |
| Why this music | a Link to `P4.receipt {trackId}` |
| Availability | `provider.*` shared with P2, plus SourceTag `provider.beta` |
| Strip (StripBinding) | cover, title and artist (truncation allowed; the tap opens P3), attribution, its own LinkBack. Single-flight navigate (RA-92) |

## 5. States
- playing · paused · connecting · cover retrying · cover terminal · foreign (no transport, no metadata).
- disconnected with Reconnect · notInstalled · needsSignIn · noProvider (an action to `P6.integrations`).
- nothing playing · end of set (More like this) · pushed Live set in the foreground (≤ 150 ms visual crossfade, a rate-limited announcement) · restricted controls.
- Up Next open or closed · notice slot (P1).
- The strip: absent · on tabs · on pushed and modal screens.
- Both faces, 2.0, LTR and RTL, 320 dp, ≥ 600 dp, still, low.

## 6. Permissions, providers, ADRs
- OS permissions and consent: none.
- No AI line while P3 shows no state word and no receipt line (QA-126).
- **Providers:** Spotify, temporary (DEC-042 and CMP-033 are NEEDS OWNER), and the backend.
- **Outbound:** `spotify:track:<id>`, `https://open.spotify.com/track/<id>`, `market://details?id=com.spotify.music`, and the Play web listing. No token, no query (DAN-041, OQ-4).
- **No deep link in, exported activity or export.**
- **ADR-0005 and ADR-0013:** nothing displayed on P3.
- **G9:** security-auditor and compliance-auditor (X9: J11 does not cover `src/app/**`, `src/playback/**` or `src/pages/P3/**`, so `gates.json` names compliance at G5, G9 and G12).

## 7. Copy
- **N:** `playing.*` (no health, mood or effect words). Covers transport accessibility, position, Up Next, why, empty, end of set, more, foreign, disconnected, reconnect, cover retrying.
- **Compliance words:** `provider.beta`.
- **Locked English:** the link-back labels and "Spotify".
- **Back:** pops; the sheet closes first.
- **Analytics:** none.

## 8. Cannot be drawn
Seek, Up Next covers, captions, track features, the DEC-092 split, the media notification, auto-continue, offline playback, visuals synced to the music, YouTube, and the final provider.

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

The attribution bounds are measured at G11e (RA). G11P: the real cover and its retry; the exact-item link-back; a skip from the notification; the leak loop.

## 10. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P3-A seam home | A. pages import the runtime; B. ports and adapters (§0.2); C. P3 owns the model | **B** |
| P3-B listening events | A. both events; B. `playback_event` only; C. `track_skipped` only | **B, built pure and not emitted until H-B2-1 clears.** OQ-3 decides the scope |
| P3-C field on P3 | ground / still / live | **ground** |
| P3-D end of queue | auto / person-started | **person-started** |
| P3-E Up Next | re-enable with per-row LinkBack / hide | **re-enable** (RA-77 rule) |
| P3-F restrictions (new) | A. forward native `playbackRestrictions` (C-P3-5, J6); B. infer them from command failures (shows controls that fail); C. never hide | **A.** Blast radius: the native module, the adapter and NowPlayingView; additive; reversible |
=== END P3 charter ===

=== BEGIN P4 charter ===
# P4 charter: Receipt, "why this music" (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P4/`.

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
- **C-P4-1** (LG-B2-2, backend, to main; J3, J13, J10; T8 additive; compliance CMP-017). Files: `backend/app/sockets/biometricHandler.js` (`buildReceipt`, `toClientTrack`, the four ready emits), `backend/app/agents/runtime/knowledge/stateTaxonomy.js` (an opaque `explainTemplate.key`), `backend/app/agents/runtime/knowledge/explain.js` (`{key, text}`), `backend/tests/biometricHandler.pipeline.test.js`, (new) `backend/tests/playlistReady.contract.test.js` (compares with the committed fixture; RA-75; one payload per ready path), (new) `backend/tests/fixtures/playlistReady.v2.json`, (new) `backend/tests/shadow.aimsNoVital.test.js`.
  - **Per track**, `receipt.codes = {kind, basis, targetBpm|null, whyKey|null}`.
    - `targetBpm` is null on heart or Live sets (RA-56: `bpmCenter ≈ 0.85·HR`). The security-auditor and regulatory-researcher confirm this at G5.
  - **Per set**, `aims`:
    - (RA-56) A set shaped by readings carries only coarse codes: `tempoBand`, `cadenceLocked`, `activityDriven`, `confidenceWord`, `shapedByReadings`, `liveSource`.
    - Scalar aims (`energyCeiling`, `energyFloor`, the biases, `valenceTarget`) appear only on a set no reading shaped. `valenceTarget` appears only on a set shaped by taps.
  - (regulatory §0.2) `shapedByReadings = hrDriven || profileShaped`, never `healthInputs`.
  - **Excluded:** `state{…}`, coverage `confidence`, `hourOfDay`, `version`, explain text.
  - **Fallback paths** send `aims:null`.
  - (RA-91) The `[gen.targets]` log keeps only `tempoBand` and counts (T1, security-auditor).
- **C-P4-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackQueue.ts` (keeps optional `codes`; the v1 `why` text is not rendered by v2), (new) `mobile/KokonadaHealth/src/experience/playback/setAimsStore.ts`, `playbackServices.ts` (wiring), and tests.
  - `setAimsStore` is memory only, registered in `APP_STORE_SINGLETONS`, and cleared on logout, on Spotify disconnect and on a new set. A refused push leaves it unchanged (RA-54).
- **Pinned:** CMP-017's DTO test; `DISCOVERY_CAPTION_LLM` off in a release (LG-B2-6).

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| Item | TrackMeta, AttributionSlot and this item's LinkBack (CMP-008) |
| Kind | `codes.kind` → `receipt.kind.*` (N) |
| Basis | `codes.basis` → `receipt.basis.*` (R). Favorites claims nothing about mood or heart |
| Target tempo | `codes.targetBpm` when non-null and within 40–220 → `receipt.targetBpm` (R), phrased as the music's tempo ("aimed for about {n} BPM"), never next to heart wording |
| Set aims | CeilingBar (`energyCeiling`, full range, cap tick, legend) and AttainmentBar (the aim only). Values are checked against the fixture's domains (RA-81). Readings-shaped sets show only the coarse codes as words |
| Why line | `codes.whyKey` → `receipt.why.<key>` (R), a closed `Map` written new for M4. It describes the music only (REG-082). Unknown: no line |
| Confidence | `aims.confidenceWord` → one R word, beside the AI line. Never a number (DEC-059 OPEN, T9) |
| Readings | `shapedByReadings`, `liveSource` → `receipt.readings.*` (R). Health Connect is never called live. Never truncated. Plus a link to Health Connect's app-permissions screen when Health Connect shaped the set (CMP-070) |
| AI line | `legal.aiDisclosure.short` (held), in the same section as the why line and the confidence word |
| Not medical | `legal.medical.disclaimer`, `legal.medical.consult` (held) |
| Trust line | `receipt.trust`, a ReservedSlot (heldCopy) |
| Stale | `trackId` not in the current set → `receipt.stale` (N) |

**Display rule:** the why line, the confidence word and the readings line render only when HealthStatePort reports a current grant and the set was estimate-shaped. They fail closed on `unknown`.

## 4. States
- full · partial without aims · partial without a why line · readings-shaped (coarse only) · favorites · no state · no grant (rule applied) · stale · malformed or prototype keys (fail closed).
- No loading state.
- Both faces, 2.0 (legal lines in full), RTL (bars mirror, numerals isolated), 320 dp, ≥ 600 dp, still, low.

## 5. Permissions, providers, ADRs
- OS permissions: none.
- Consent: the display rule.
- Providers: Spotify metadata; Health Connect naming; Garmin credit dormant (ADR-0018).
- No deep link, export or token in a URL.
- **ADR-0005:** no vital; `targetBpm` is null on heart sets. **ADR-0013:** no state name; one word; valence only as the person's own placement.
- **G9:** security-auditor and compliance-auditor (X9).

## 6. Copy
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`.
- **N with a G5 condition:** `receipt.section.*`, `receipt.legend.ceiling`.
- **R:** `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`, `receipt.trust`, `receipt.targetBpm`, plus the three held legal keys.
- **Back:** dismisses; never prevented (CMP-111).

## 7. Cannot be drawn
A confidence number, the state name, inferred magnitudes, coverage, a TrajectoryFigure, a caption, Spotify analysis, Garmin credit, a per-input origin app, the final trust line, Up Next, and any scalar aim on a readings-shaped set.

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

## 9. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P4-A server English or codes | A. render the server text; B. codes plus an opaque `whyKey`; C. match the English on the client | **B** |
| P4-B scope of the aims (revised by RA-56) | A. the whole `targets` object; B. a key whitelist (leaks heart rate by value); **C. coarse codes on readings-shaped sets, scalars only on unshaped sets, with a value-differential pin** | **C.** Blast radius: `biometricHandler.js`, the fixture, `receiptModel`; reversible |
| P4-C TrajectoryFigure | draw / designed absence | **absence** |
| P4-D where P4 reads | A. the queue codes plus `setAimsStore`; B. a new route (T8) | **A**; revisit at P8 |
=== END P4 charter ===

=== BEGIN P7 charter ===
# P7 charter: Body (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` (ADR-0018 present; ADR-0019 planned) and `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. D: `docs/design-v2/pages/B2/P7/`.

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
  - `requireConsent(HEALTH_CONSENT_PURPOSE)` after `auth`. A consent-store failure gives a 5xx, never a 200 with data.
  - `morning.drift` is removed (DEC-072).
  - (compliance X10) An additive `sources.garminLinked` fact from a Garmin credential. Until LG lands it, absent means false.
  - Deploys only after C-P7-2's teardown rules (RA-51).
- **C-P7-2** (J3, J13, J2). Files: `mobile/KokonadaHealth/src/experience/pulse/pulseApi.ts`, `.../pulseStateStore.ts`, `mobile/KokonadaHealth/src/net/apiClient.ts` (RA-73: parse the 403 body), and their tests.
  - `affect` and `morning` types without drift. `parsePulseState` fails closed (QA-147).
  - Only the exact `consent_required` or `consent_stale` maps to consent; any other 403 maps to `server`. Consent clears the data at once (RA-73).
  - (RA-74) The read is bounded by DEC-087's `T_timeout`, the flag released in `finally`, a late answer dropped by epoch.
  - (RA-51) The teardown resets the store and bumps the epoch.
  - Memory only. Ages from a monotonic window (RA-82).
- **C-P7-3** (J5, J11; P7-C). Files: `mobile/KokonadaHealth/src/health/fetchHistory.ts`, `.../healthSync.ts`, and tests.
  - The origin package set for categories this phone read, in memory only, mapped through a closed client table of known apps.
  - Unknown → no "from" clause. Never on BLE or Garmin rows (RA-76).
  - No `<queries>`, no `QUERY_ALL_PACKAGES`, nothing sent (no T4).
- **Pinned:** `stateDisplayVocabulary.ts` (J18), `statusLabels.ts`, the `warmStore` lanes, and the v1 Pulse contract pins until the cutover's RETIRE.

## 3. Where each displayed field comes from
| Field | Source |
|---|---|
| AI line | `legal.aiDisclosure.short` (held), beside the headline |
| Headline | `affect.domain/band` only (regulatory P7-O2) → `labelKeys` (a `Map`) → "Read as {word}" (R). The `emotional` domain and off-list values → the neutral fallback. No headline from the legacy status alone. Never tinted |
| Confidence | `affect.confidence` → one R word. Never `stateVector.confidence`. No `%` |
| Age | `computedAt` and `updatedAt`, through ICU relative time; `max(0, …)` |
| Resting HR, HRV, sleep | owner-only numbers with a current grant (M1 Q5, ADR-0019). NumberText with units. Plausibility bounds (RA-83) |
| Live heart rate | BodyPort presence plus value within the DEC-087 limit, only with the lane open (OQ-2b). Source "Heart-rate sensor"; Health Connect is never called live |
| Garmin row | Body Battery™ (locked), text only, attributed "Garmin" under the heading, shown only when `garminLinked`, with an honest-empty note while ADR-0018 holds. **Readiness is dropped** (compliance; BE-013) |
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

## 5. Permissions, providers, ADRs
- **OS permissions:** none (P6).
- **Consent:** the numbers and the headline need a current grant, enforced on the server and failing closed on the client.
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

G11P: a real Health Connect read; BLE with its age and expiry (the owner's own heart rate, item 62); a withdrawal from another device.

## 9. Forks
| Fork | Owner | Options | Recommendation |
|---|---|---|---|
| P7-A grant enforcement | orchestrator | server / client / both | **both** (C-P7-1 plus fail-closed) |
| P7-B headline vocabulary | orchestrator; the words are owner (c) at M4 | A. the v1 J18 map; B. M1 Q3's closed list keyed from `affect` only, ReservedSlot in the batch; C. none | **B**, with no legacy fallback headline |
| P7-C Health Connect origin | orchestrator, compliance at G5 | A. "Health Connect" only; B. server-side origin (T4, owner (c)); C. client-local, scoped to this phone's categories | **C** for the lab and the Israel stage. B goes to the owner before any multi-device launch |
| P7-D morning buckets | orchestrator | show / absence / freshness only | **absence** |
| P7-E Garmin rows (revised) | orchestrator | A. hidden until a linked fact; B. text rows with honest empty | **B behind the `garminLinked` fact.** Until LG lands it, this behaves as A. Readiness dropped |
| P7-F refresh | orchestrator and designer | pull / focus plus button | **focus plus button** |
=== END P7 charter ===

Plan ready — approve before implementation.

AUTHORED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3