# P10 · Onboarding (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

Capture ID grammar: as P1 §0.

**Reached only** with an active session and `!seen(uid)`. Flow: steps 1 to 3, then `markSeen(uid)`, then P1 resolves the next route. There is no age stage.

## 1. The frame, top to bottom
1. The top row, 56, with Skip (`onboarding.skip`, Button text, quiet tone) at the end, on all three steps.
2. The AI line: AiDisclosure short, bound `legal.aiDisclosure.short`, `ui.legal`, `text.secondary`, with a 16 info glyph.
   - Pinned and present in step 1's first frame (QA-126), with no entrance of its own.
   - (Y) Ruling 38: at M4 it becomes one sentence true for everyone (the AI chooses music from the points marked, with health data also estimates the state, and can be wrong). On Y it is `legalCopy.ts:15`.
   - Its budget: EN ≤ 120 / HE ≤ 132 characters; at 1.0, EN 3 / HE 4 lines; at 2.0, EN 7 / HE 8.
3. 24 (`layout.gap.aiToVoice`), then the step line: `voice.m`, `text.primary`, centred.
4. 24 (`gap.voiceToPlate`), then the Plate group: Plate, RimLabels, BeadLayer, PlateTouch and PlateEntry.
5. 32 (`gap.plateToWell`), then the Well (host `'commit'`, `hintAlign 'center'`), min `well.height` 56:
   - before a placement, `onboarding.plate.hint` (`ui.body`, `text.secondary`);
   - after one, CommitCTA "Continue", or "Begin" on step 3 (`radius.pill`, `cta.height` 56).
6. 16 (`gap.wellToNav`), then the pager row (`pager.row` 48) with PagerDots.

**(Y) Plate anchoring** (ruling 6b):
- The block [step line, plate, Well] is centred between the AI line's bottom and the pager's top:
  - the step line is reserved at the height of the tallest of the three resolved step lines, and never less than 2 lines;
  - the Well is counted at `well.height`.
- The plate's centre is then fixed for the page's life at that layout size, font scale and locale. It never moves between steps, when the CTA shows, or when the consent slot shows.
- A taller Well (the consent slot's 108, or a 2.0 CTA) grows downward into the gap above the pager.
- If the block does not fit, the content scrolls between the fixed top row and the pager.
- The AI line's M4 length changes only the centring input, which is the same on all three steps.

**Steps** change in place, with no swipe pager. The step line holds no placement words; placements are announced. There is no Genesis rehearsal.

**Plate behaviour (sacred, visual layer only):**
- taps are page-local: at most 3, with the oldest evicted;
- never emitted or persisted; PlateTouch takes callbacks only (RA-39);
- every placing touch goes through `screenToCircumplex`, which the page passes as `toPoint` (QA-087, QA-088);
- they persist across steps and are discarded at the exit;
- 16 dp of reach past the rim places a point at 12, 3, 6 and 9 o'clock, and 17 dp places nothing;
- a drag places at release.

**(Y) The list.** PlateEntry (`hero.listEntry`) is the only path to EmotionListSheet.
- It is a TalkBack and keyboard node over the plate: role button, `plate.a11y.label` / `plate.a11y.hint`, `pointerEvents` none.
- The visible ListEntry is gone (FY-6).
- A choice in the sheet places a point through the same `onPlace`, under the same 3-point cap.

**CommitCTA (DEC-174):** it shows and tints on the field's admitted starts from these local taps only, and hides when no point is left. The CTA tints only from the person's own placement, and no legal surface on this page is tinted.

**Field:**
- FieldView: the direction from `useTokens()`, the face, the statics and the local taps; stress 0, confidence null, genesis false.
- The tier comes from MotionPorts. Before the first tap, only the rest glow shows.
- At the still tier, a fixed clock at t* (`field.stillTime`). Otherwise the clock runs only while the page is focused and the app is active (RA-41; architect F5: blurred means 0 Skia frames).
- **Quiet slots:** 0 the top row; 1 the AI line; 3 the step line; 4 the Well; 2 the pager; 5 unused.

**Reserved consent slot (DEC-066), a lab dial, default off:**
- On step 1 the Well becomes `well.consentSlotHeight` 108: a hatched line plus two equal 48 dp pill outlines, decline-side first.
- (Y) Ruling 58: the pills are inert outlines with no role, no label and no action.
- The plate is inert, and PlateEntry hidden, while it shows. There is no copy.

**Back:** on steps 2 and 3, back returns to the previous step and keeps the points. On step 1 it exits the app, with no sign-out.

## 2. States (each in both faces, at every font scale from 1.0 to 2.0)

| Group | States |
|---|---|
| Steps and points | steps 1, 2 and 3 × 0, 1 or 3 points; replace (a 4th evicts the oldest); remove the latest; remove the last one left (focus goes to the plate node) |
| CTA | hidden; shown in each tint quadrant; neutral (centre) |
| Consent slot | off; on |
| Field tier | full, low, still, fallback (no CTA start in fallback unless F1's JS ledger lands: architect F1) |
| Exits | skip, begin |
| Failures | a failed KV write: onboarding completes in memory and shows again next launch, with no UI |
| List | the sheet open; a point chosen from it |

- **Font 2.0:** the content scrolls between the fixed rows; the rim band is 56 (`labelBand.min` × 2); the step line runs to at most 4 lines; the Well grows downward.
- **RTL:** Skip on the left; the AI line right-aligned with its glyph on the right; the pager runs right to left; the plate is unchanged (LTR, R7).
- **Large screens:** the 560 column; the plate scales by the short side, within `plate.minDiameter` 264 and `plate.maxDiameter` 340.

## 3. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Entry (from P11 or boot) | the P1 route fade brings the whole page, the AI line included; then the rest glow rises over `motion.drift` | the still at t*, with one `fadeReduced` ramp |
| Step change | the step line and the pager crossfade over `motion.respond`; the plate stays put | 150 ms |
| (Y) Bead entrance (place, replace's new point, a list choice) | the grey twin (OKLab L of the fill, chroma 0) rises 0→1 opacity over `motion.press` (100 ms); then, from the frame it is opaque, the colour disc 0→1 over `motion.respond` (350 ms); scale from `motion.placement.scaleFrom` 0.6 to 1 on `motion.settle`. Never translucent in colour (F1, P0). | one frame: opaque, in full colour |
| (Y) Bead exit (remove; replace's evicted point) | the colour disc 1→0 over `motion.press`, then the grey opacity 1→0 over `motion.respond`, with scale held. A bead caught translucent fades at once with no colour. A late exit is compressed, never skipped: it plays at least `motion.respond` (`EXIT_MIN_MS`, 13635c2). | gone in one frame |
| (Y) Rim letters near a bead | they knock out in the frame a bead appears. Near a leaving bead they return with opacity 1 − (bead opacity ÷ its opacity when the fade began), on the UI thread, only while an exit runs. Near any live bead they stay out. | they return in the frame the bead goes |
| Halo and lobe | follow the field over `motion.drift` | the still |
| CTA show, hide and tint | DEC-174 | `fadeReduced` |
| Well hint (commit host) | gives way on the CTA's show ramp (`motion.settle`) and returns on its hide ramp (`motion.respond`) | `fadeReduced` |
| Sheet open and close | over `motion.respond` | 150 ms |
| Exit | the P1 route fade | none |
| Field | the breath law | the still at t* |

Everything bead-related runs on the native driver.

## 4. Haptics (Abyss tokens; `haptics.minEventGap` 80 ms)

| Moment | Token | Pattern |
|---|---|---|
| Place (tap, drag release, list choice) | haptics.place | TICK@0:0.50 |
| Replace (a 4th point) | haptics.replace | TICK@0:0.50, TICK@60:0.30 |
| Remove | haptics.remove | TICK@0:0.30 |
| Continue, Begin, Skip, consent slot, the sheet | — | none |

## 5. Accessibility

| Item | Rule |
|---|---|
| (Y) Order | Skip → the AI line (not a live region) → the step line → the plate node (PlateEntry: button, `plate.a11y.label`, `plate.a11y.hint`; activate opens the list) → the rim words top, bottom, right, left, in every locale (`RIM_READING_ORDER`, structural at 13635c2) → the latest bead (`hero.plate.bead.latest.a11y`, with a Remove action) → the CTA, exposed only while shown → the pager as one node, "Step n of 3" |
| (Y) Focus | to the step line on a step change; to the plate node when Remove leaves no point |
| Placements | announced politely (`announce.*`, P2's keys) |
| (Y) Never | a screen-reader user is never told to tap the plate. The Well hint's accessibility label is `onboarding.plate.hint.a11y` (FY-4: Well gains `hintAccessibilityLabel`). |
| Targets | Skip 48; CTA 56; latest bead `bead.hitTarget` 48; the plate node D × D |
| AI line | G12 evidence of clear and distinguishable: 4.5:1 over the worst field frame (DSN-024; the Commission's Art. 50 Guidelines, C(2026) 7702 final, ¶142) |
| Font | no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` on the step line, the AI line, the hint or the CTA (QA-013) |
| (Y) Element IDs | `hero.cta`, `hero.cta.label`, `hero.plate.bead.<0–2>` (+ `.setting`), `hero.plate.bead.leaving`, `hero.plate.touch`, `hero.plate.bead.latest.a11y`, `hero.listEntry`, `hero.well`, `hero.aiLine`, `hero.voiceLine`, `hero.plate.word.<top/bottom/right/left>`, `hero.plate.rim` |

## 6. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| onboarding.continue | Continue | המשך |
| onboarding.begin | Begin | להתחיל |
| onboarding.skip | Skip | דילוג |
| onboarding.pager.a11y (ICU) | Step {n} of {m} | שלב {n} מתוך {m} |
| onboarding.plate.hint (G1) | Tap the plate to place a point. | אפשר לגעת בלוח כדי לסמן נקודה. |
| onboarding.plate.hint.a11y (Y, G1) | Open the plate's list to place a point. | אפשר לפתוח את רשימת הלוח כדי לסמן נקודה. |

**R keys** (EN PROPOSALS; ReservedSlots in the batch):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| onboarding.step.1.line | invite one placement | Place a point for how you feel right now. | voice.m, centred | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.2.line (Y: no "tap") | the cap, and that the newest can be undone | Add up to three. The newest can be taken back. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.3.line | a capability claim, truth-gated at M4 | Each time, Kokonada tunes the music to your points. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| plate.a11y.label (shared with P2) | names the plate as the place for how you feel | The plate | TalkBack label | 30 / 33 | — | — |
| plate.a11y.hint (Y, ruling 9; shared with P2) | the plate holds up to three points, and a double-tap opens a list of every place; never "tap the plate". The regulatory-researcher drafts it. | Holds up to three points. Double-tap for a list of every place. | TalkBack hint | 90 / 100 | — | — |

**Shared P2 R keys** (budgets owed at P2's G4; P10's sheet G8 waits on them): `plate.rim.*`, `plate.rim.a11y.*`, `announce.*`, `bead.latest.*`, `placement.*`, `list.*`.
- Provisional for the sheet: `list.title` ≤ 24 / 26 characters; each `list.item.*` ≤ 24 / 26, one line at 1.0 and two at 2.0; `list.close` ≤ 12 / 14.

**Bound read-only:** `legal.aiDisclosure.short` (J18, held branch; ruling 38).

## 7. Component inventory

| Component | Mark |
|---|---|
| Plate, RimLabels, Bead + BeadLayer + `useBeadPresence`, PlateTouch, PlateEntry, CommitCTA, Well | shared v2, on Y (13635c2's reading-order slots and late exit merge in later) |
| FieldView, FieldFallback | shared v2, on Y |
| Well `hintAccessibilityLabel` (Y) | change to a shared v2 component (G8, FY-4) |
| Sheet, EmotionListSheet | F10, new |
| VoiceText, Button (text), PagerDots, AiDisclosure, ReservedSlot, Heading, Text, ScreenFrame, Announcer | F10, new |
| OnboardingPanel, `onboardingModel.ts` | new, page |
| Static guard (RA-40): an AST walk for permission, BLE, Health Connect and NativeModules entry points | page test |

## 8. Hardest plate placement per face (`direction.abyss.tokens.json` `hardest`)
- **dark:**
  - `reach.top`, beads I (−0.5, 0.85), J (0, 0.98), J (0.5, 0.85), genesis hold: for `hero.aiLine` and `hero.voiceLine`, text 4.5:1;
  - `word.top`, J (0.02, 0.948) at 1.0 and (0.02, 0.872) at 2.0, sweep T@4Hz: the rim words;
  - `reach.bottom`: `hero.cta.label`;
  - `edge.rim`, C (0, −1): the rim at 3:1.
- **light:**
  - `reach.top`, the same beads;
  - `word.top`, I (−0.02, 0.948) at 1.0 and (−0.02, 0.872) at 2.0;
  - `reach.bottom`;
  - `edge.rim`, R (−0.01, −1).
- The G11 contrast report takes the minimum over one full field cycle at these placements.

## 9. Capture list
**Steps:**
- **P10-S1** step 1 at rest ★.
- **P10-S1b** one point with the CTA ★.
- **P10-S2** three points ★.
- **P10-S3** Begin ★.

**Plate:**
- **P10-P1** the hardest word placements per face (§8), `-D1`, `-L1`, `-D2`, `-L2`, with the band edges outlined and no ink crossing them (Hebrew in Heebo, `-DR` at 1.0 and 2.0).
- **P10-P3** reach (16 dp places, 17 dp does not) and sweep, Base.
- **P10-E** `edge.rim` per face, Base.
- **(Y) P10-A** the plate anchoring: the plate centre pixel-equal across S1, S2, S3 and the consent slot, at `-D1` and `-D2`.

**CTA, field and text:**
- **P10-C** CTA tints in each quadrant, including light joy deep mid-transition, Base.
- **P10-F** the field at full, low, still and fallback, `-D1`, `-L1`.
- **P10-D** the AI line at `reach.top` ★.
- **(Y) P10-D2** the AI line at its M4 budget with pseudo-text at 2.0, `-D2`, `-L2`, `-DR`: the plate does not move.

**RTL, slot, list and sizes:**
- **P10-R** the plate LTR under RTL ★.
- **P10-K** the consent slot (inert pills), Base + `-D2`.
- **P10-L** the list sheet at 2.0, `-D2`, `-L2`.
- **(Y) P10-L2** a point placed from the sheet, Base.
- **P10-N** narrow320, Base; **P10-W** large screen, Base.

**(Y) P10-NR** never red (F1):
- seam-pair filmstrips (`neverRedScenes.seam`: I (−0.15, 0.8), J (0.15, 0.8)) and `ringHalo` (I (−0.02, 0.948)), both faces, entrance and exit;
- every translucent frame is grey, and the sampled-colour list shows none in the red-exclusion band;
- a planted coloured-fill case fails the sweep (jest, float and 8-bit).

**Filmstrips**, `-D1` and `-LM`:
- entry → step 1;
- a step change;
- (Y) place, replace and remove with the grey-then-colour seam;
- (Y) a late exit under a loaded JS thread (compressed, never skipped);
- rim letters returning;
- skip; begin.

**TalkBack:**
- dumps with the field paused (RA-43), on S1, S1b and S2;
- (Y) a swipe log: plate node → top → bottom → right → left → latest bead, in EN and forced HE;
- (Y) focus on the plate node after removing the last point.

UI idle within 5 s.

**G11P (phone only):** field, ring, dither and never-red; Perfetto timing; QA-088 on a Hebrew-locale phone; 0 Skia frames while still or blurred.
