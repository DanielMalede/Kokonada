# P10 · Onboarding (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

ONE JOB: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

Capture ID grammar: P1 §0.

**Reached only** with an active session and `!seen(uid)`. Steps 1 to 3, then `markSeen(uid)` through the flags port (DEC-195 CTA wiring), then P1 resolves the next route.

**(R2, REG-206)** The device key is `koko.onboarding.<uid>.seen` (P10-A A: a per-uid device flag, no backend field).

**(R2, RA-152) Precondition:** the integration branch's successor of 13635c2 merges into `design/v2-b1` before P10's G7. Until then, the states marked ⟐ below have no source: the structural reading order (`Plate/readingOrder.ts`) and the late-exit rule (`EXIT_MIN_MS`, `exitPlayMs`).

## 1. The frame, top to bottom
1. The top row, 56, with Skip (`onboarding.skip`, Button text) at the end, on all three steps.
2. **The AI line** (R2, P10-E A; REG P10-1 and P10-2; compliance P10-C1):
   - the held R slot `legal.aiDisclosure.short`, a heldCopy ReservedSlot that never collapses and never imports `legalCopy.ts`;
   - the same constant as P11's first layer (items 38 and 77);
   - `ui.legal`, `text.secondary`, with a 16 info glyph;
   - pinned and present in step 1's first frame (QA-126), with no entrance of its own.
3. 24 (`layout.gap.aiToVoice`), then the step line: `voice.m`, `text.primary`, centred.
4. 24, then the Plate group: PlateEntry, RimLabels, BeadLayer and PlateTouch (child order per ruling 9). PlateTouch takes the `haptics: PlateHaptics` port from `src/app/ports/onboarding.ts`; the lab injects a recording fake (R2, architect P10-2).
5. 32, then the Well (host `'commit'`, `hintAlign 'center'`), min 56:
   - before a placement, `onboarding.plate.hint`, with its accessibility label `onboarding.plate.hint.a11y` through the additive `hintAccessibilityLabel` prop (DEC-195 FY-4, merged through the F10 lane before any B1 page's G8);
   - after one, CommitCTA "Continue", or "Begin" on step 3 (`radius.pill`, `cta.height` 56).
6. 16, then the pager row (48) with PagerDots.

**Plate anchoring (ruling 6b):**
- The block [step line, plate, Well] is centred between the AI line's bottom and the pager's top:
  - the step line is reserved at the height of the tallest of the three resolved step lines, at least 2 lines;
  - the Well is counted at `well.height`.
- The plate's centre is then fixed for the page's life at that size, scale and locale.
- A taller Well grows downward. If the block does not fit, the content scrolls.
- (R2) The AI line at its full budget only moves the centring input, which is the same on every step.

**Steps** change in place. The step line holds no placement words. There is no Genesis rehearsal.

**Plate behaviour (sacred, visual layer only):**
- taps are page-local: at most 3, with the oldest evicted;
- never emitted or persisted (RA-39);
- every placing touch goes through `screenToCircumplex`, which the page passes as `toPoint` (QA-087, QA-088);
- they persist across steps and are discarded at the exit;
- 16 dp of reach past the rim places a point, and 17 dp places nothing;
- a drag places at release.

**The list (DEC-195 FY-6):** PlateEntry (`hero.listEntry`) is the only path to EmotionListSheet. ListEntry leaves P10's SHARED BASE. A choice places a point through the same `onPlace`, under the same cap.

**CommitCTA (DEC-174; DEC-195 CTA wiring):**
- `onStart={cta.start}`;
- it shows and tints on admitted starts from these local taps only, and hides when no point is left;
- Continue moves to the next step; Begin and Skip call `markSeen(uid)`;
- **(R2, RA-150) the CTA also starts in fallback,** because F1's JS ledger is present at G (`src/design/v2/field/FieldView.tsx:27-30`, per 0010). There is no dead end.

**Field:**
- FieldView: the direction from `useTokens()`, the face, the statics and the local taps; stress 0, confidence null, genesis false; the tier from MotionPorts.
- Before the first tap, only the rest glow shows. At the still tier, a fixed clock at t*.
- **(R2, RA-151)** The real `active` prop (`FieldView.tsx:102-121`, per 0010) is bound to focus and app state, so blurred or backgrounded means 0 Skia frames.
- **Quiet slots:** 0 top row; 1 AI line; 3 step line; 4 Well; 2 pager; 5 unused.

**Reserved consent place (DEC-066; items 74 and 75; compliance P10-C2; architect P10-4):**
- **App builds:** it renders nothing and takes no space.
- **Lab only** (a dial, default off): on step 1 the Well becomes `well.consentSlotHeight` 108, holding a hatched line plus two equal 48 dp pill outlines, decline-side first. They are inert: no role, no label, no action, not focusable. They carry the "RESERVED · not final" marker (the reservedPlace kind).
- The plate is inert and PlateEntry hidden while it shows. No copy.

**Back:**
- **(R2, RA-153)** With EmotionListSheet open, back closes the sheet first.
- On steps 2 and 3, back returns to the previous step and keeps the points.
- On step 1, back exits the app, with no sign-out.

## 2. States (each in both faces, at every font scale from 1.0 to 2.0)

| Group | States |
|---|---|
| Steps and points | steps 1, 2 and 3 × 0, 1 or 3 points; replace (a 4th evicts the oldest); remove the latest; remove the last one (focus to the plate node) |
| CTA | hidden; shown in each tint quadrant; neutral |
| Consent place | app: absent; lab: off or on |
| Field tier | full, low, still; (R2, RA-150) fallback with the CTA starting |
| Slow (⟐) | a JS thread under load: a late bead exit is compressed, never skipped |
| Exits | skip, begin |
| Failures | a failed KV write: completes in memory and shows again next launch, with no UI |
| List | the sheet open; a point chosen from it; back closes the sheet |

- **Font 2.0:** scrolls between the fixed rows; the rim band is 56; the step line runs to at most 4 lines; the Well grows downward.
- **RTL:** Skip on the left; the AI line right-aligned with its glyph on the right; the pager runs right to left; the plate stays LTR (R7).
- **Large screens:** the 560 column; the plate scales by the short side, between 264 and 340.

## 3. Motion

| Moment | Full and low tier | Reduced (still tier) |
|---|---|---|
| Entry | the P1 route fade brings the whole page; then the rest glow rises over `motion.drift` | the still at t*, with one `fadeReduced` ramp |
| Step change | the step line and the pager crossfade over `motion.respond`; the plate stays put | 150 ms |
| Bead entrance | the grey twin (OKLab L of the fill, chroma 0) 0→1 over `motion.press` 100 ms; then, from the frame it is opaque, the colour disc 0→1 over `motion.respond` 350 ms; scale from 0.6 to 1 on `motion.settle` (`motion.placement`). Never translucent in colour (F1, P0). | one frame, opaque, full colour |
| Bead exit (⟐ for the late case) | the colour disc 1→0 over `motion.press`, then the grey opacity 1→0 over `motion.respond`, scale held. A bead caught translucent fades at once with no colour. **(R2) A late exit plays over what is left of its timeline, never less than `EXIT_MIN_MS` = `motion.respond` = 350 ms, which the designer confirms:** compressed, never skipped. | gone in one frame |
| Rim letters | knocked out in the frame a bead appears. Near a leaving bead they return with opacity 1 − (bead opacity ÷ its opacity when the fade began), on the UI thread, only during an exit. They stay out near any live bead. | they return in the frame the bead goes |
| CTA show, hide and tint | DEC-174 | `fadeReduced` |
| Well hint | gives way on the CTA's show ramp (`motion.settle`) and returns on its hide ramp (`motion.respond`) | `fadeReduced` |
| Sheet | over `motion.respond` | 150 ms |
| Exit | the P1 route fade | none |
| Field | the breath law | the still at t* |

All bead motion runs on the native driver.

## 4. Haptics (Abyss; `haptics.minEventGap` 80 ms; through the injected port)

| Moment | Token | Pattern |
|---|---|---|
| Place (tap, drag release, list choice) | haptics.place | TICK@0:0.50 |
| Replace | haptics.replace | TICK@0:0.50, TICK@60:0.30 |
| Remove | haptics.remove | TICK@0:0.30 |
| Continue, Begin, Skip, the consent place, the sheet | — | none |

## 5. Accessibility

| Item | Rule |
|---|---|
| Order (⟐ structural) | Skip → the AI line (not a live region) → the step line → the plate node (PlateEntry: button, `plate.a11y.label`, `plate.a11y.hint`; activate opens the list) → the rim words top, bottom, right, left, in every locale → the latest bead (Remove action) → the CTA while shown → the pager as one node, "Step n of 3" |
| Focus | to the step line on a step change; to the plate node when Remove leaves no point; back to the plate node when the sheet closes |
| Placements | announced politely (`announce.*`) |
| Never | a screen-reader user is never told to tap the plate |
| Targets | Skip 48; CTA 56; latest bead 48; the plate node D × D |
| AI line | 4.5:1 over the worst field frame (DSN-024; C(2026) 7702 ¶142) |
| Font | no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` on the step line, the AI line, the hint or the CTA (QA-013) |
| Element IDs | `hero.cta`, `hero.cta.label`, `hero.plate.bead.<0–2>` (+ `.setting`), `hero.plate.bead.leaving`, `hero.plate.touch`, `hero.plate.bead.latest.a11y`, `hero.listEntry`, `hero.well`, `hero.aiLine`, `hero.voiceLine`, `hero.plate.word.<top/bottom/right/left>`, `hero.plate.rim` |

## 6. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| onboarding.continue | Continue | המשך |
| onboarding.begin | Begin | להתחיל |
| onboarding.skip | Skip | דילוג |
| onboarding.pager.a11y (ICU) | Step {n} of {m} | שלב {n} מתוך {m} |
| onboarding.plate.hint | Tap the plate to place a point. | אפשר לגעת בלוח כדי לסמן נקודה. |
| onboarding.plate.hint.a11y | Open the plate's list to place a point. | אפשר לפתוח את רשימת הלוח כדי לסמן נקודה. |

**R keys** (EN PROPOSALS; ReservedSlots in the batch):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| legal.aiDisclosure.short (R2: held slot shared with P11; items 38 and 77) | one sentence true for everyone (ruling 38) | An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong. | ui.legal (312 dp beside the glyph) | 140 / 150 | 4 / 5 | 8 / 9 |
| onboarding.step.1.line | invite one placement | Place a point for how you feel right now. | voice.m, centred | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.2.line | the cap, and that the newest can be undone | Add up to three. The newest can be taken back. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.3.line | a capability claim, truth-gated at M4 (DAN-135) | Each time, Kokonada tunes the music to your points. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| plate.a11y.label (shared with P2) | names the plate | The plate | TalkBack label | 30 / 33 | — | — |
| plate.a11y.hint (shared with P2; P2's G1 classifies it) | the plate holds up to three points; a double-tap opens a list; never "tap the plate" | Holds up to three points. Double-tap to pick from a list. | TalkBack hint | 90 / 100 | — | — |

**Shared P2 keys** (budgets owed at P2's G4): `plate.rim.*`, `plate.rim.a11y.*`, `announce.*`, `bead.latest.*`, `placement.*`, `list.*`.
- Provisional: `list.title` ≤ 24 / 26; each `list.item.*` ≤ 24 / 26; `list.close` ≤ 12 / 14.

## 7. Component inventory

| Component | Mark |
|---|---|
| Plate, RimLabels, Bead + BeadLayer + `useBeadPresence`, PlateTouch, PlateEntry, CommitCTA, Well | shared v2, on G (⟐ `readingOrder.ts` and the late exit arrive with the 13635c2 successor) |
| FieldView (with `active` and F1's fallback ledger), FieldFallback | shared v2, on G |
| Well `hintAccessibilityLabel` | an additive shared v2 change (FY-4, F10 lane, before any page G8) |
| Sheet, EmotionListSheet | F10, new |
| VoiceText, Button (text), PagerDots, AiDisclosure, ReservedSlot (heldCopy and reservedPlace kinds), Heading, Text, ScreenFrame, Announcer | F10, new |
| OnboardingPanel, `onboardingModel.ts` | new, page |
| ListEntry | (R2) removed from P10's SHARED BASE |

## 8. Hardest plate placement per face (`design-tokens/direction.abyss.tokens.json` `hardest`)
- **dark:**
  - `reach.top`, beads I (−0.5, 0.85), J (0, 0.98), J (0.5, 0.85), genesis hold: for `hero.aiLine` and `hero.voiceLine`;
  - `word.top`, J (0.02, 0.948) at 1.0 and (0.02, 0.872) at 2.0;
  - `reach.bottom`: for `hero.cta.label`;
  - `edge.rim`, C (0, −1), at 3:1.
- **light:**
  - `reach.top`;
  - `word.top`, I (−0.02, 0.948) at 1.0 and (−0.02, 0.872) at 2.0;
  - `reach.bottom`;
  - `edge.rim`, R (−0.01, −1).
- The contrast report takes the minimum over one full field cycle at these placements.

## 9. Capture list (P1 §0 grammar)

**Steps:**
- **P10-S1** step 1 at rest ★.
- **P10-S1b** one point with the CTA ★.
- **P10-S2** three points ★.
- **P10-S3** Begin ★.

**Plate:**
- **P10-P1** the hardest word placements per face, `-D1`, `-L1`, `-D2`, `-L2`, with the band edges outlined and no ink crossing them. Hebrew in Heebo at `-DR` 1.0 and 2.0.
- **P10-P3** reach and sweep, Base.
- **P10-E** `edge.rim` per face, Base.
- **P10-A** anchoring: the plate centre pixel-equal across S1, S2, S3 and the lab consent place, at `-D1` and `-D2`.

**Field, CTA and text:**
- **(R2, DEC-195 P1-P B) P10-Q** the field is 0 inside P10's quiet bands (slots 0, 1, 3, 4 and 2) in every frame at `reach.top` and `reach.bottom`, `-D1` and `-L1`.
- **P10-C** CTA tints in each quadrant, including light joy deep mid-transition, Base.
- **P10-F** the field at full, low, still and fallback, `-D1` and `-L1`.
- **(R2, RA-150) P10-F2** forced fallback: one tap shows Continue, and Begin completes. Base.
- **P10-D** the AI line at `reach.top` ★, plus (R2, compliance P10-C4) `-D2@36` with Skip.
- **(R2) P10-D2** the AI line at its full budget (140 / 150) with pseudo-text at 2.0, `-D2`, `-L2`, `-DR`: the plate does not move.

**RTL, consent place, list and sizes:**
- **P10-R** the plate LTR under RTL ★.
- **(R2) P10-K** the lab consent place (inert, marked "RESERVED · not final"), Base + `-D2`.
- **(R2) P10-K2** an app-variant frame of step 1: nothing rendered, no space taken (the cutover's G11e).
- **P10-L** the list sheet at 2.0, `-D2`, `-L2`.
- **P10-L2** a point placed from the sheet, Base.
- **(R2, RA-153) P10-L3** back closes the sheet, Base.
- **P10-N** narrow320, Base; **P10-W** large screen, Base.

**P10-NR, never red (F1):**
- seam-pair filmstrips (`neverRedScenes.seam`) and `ringHalo`, both faces, entrance and exit;
- every translucent frame is grey, and the sampled-colour list shows none in the red band;
- a planted coloured-fill case fails the sweep (jest, float and 8-bit).

**Filmstrips**, `-D1` and `-LM`:
- entry → step 1;
- a step change;
- place, replace and remove with the grey-then-colour seam;
- ⟐ a late exit under a loaded JS thread (compressed to no less than 350 ms, never skipped);
- rim letters returning;
- skip; begin.

**TalkBack:**
- dumps with the field paused (RA-43) on S1, S1b and S2;
- ⟐ a swipe log of the plate node → top → bottom → right → left → latest bead, in EN and forced HE;
- focus on the plate node after removing the last point.

UI idle within 5 s.

**jest:**
- the brief's page test 10 (fallback CTA, RA-129);
- the RA-128 sheet-back test;
- (R2, P10-C3; CMP-122) the voice guard on `onboarding.step.*.line` and `plate.rim.*`, EN and HE, against Bellefair's cmap: no U+05F4, with a planted ״ that must fail;
- no import of `legalCopy.ts` (`legalSingleSource.test.ts`, `labExclusion.test.ts`);
- the RA-40 AST guard with its planted file;
- blurred, backgrounded and still each give 0 frame callbacks through the real `active` prop;
- (R2, P10-C5; OPS-506) the release-bundle planted-import proof (P1's test).

**G11P (phone only):** field, ring, dither and never-red; Perfetto timing; QA-088 on a Hebrew-locale phone; 0 Skia frames while still or blurred.
