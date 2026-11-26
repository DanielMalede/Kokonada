# P10 charter: Onboarding (B1, G0)

Input SHA (Y): `ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y. "(Y)" marks a change against 2026-11-24.

G0 inputs: `docs/design-v2/pages/B1/P10/row.md`. The row cites no L1 ID.
- (Y) The row still reads "a reserved slot for an age step", mirrored from `docs/plans/DESIGN_V2_PLAN.md`. The owner's Q1 moved the age step before sign-in (P1).
- This charter follows the ruling. Amending the plan row is J16, owner class (a), and the row guard test keeps the two equal until then.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB:** in three calm steps on the real plate, let a person feel that a placed point becomes their music and that an AI does the reading, while asking for nothing.

**Page entry:** `mobile/KokonadaHealth/src/pages/P10/OnboardingPage.tsx`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P10`, with:
- `OnboardingPage.tsx`, `route.ts`, `OnboardingPanel.tsx` (page-specific, G8 at P10), `onboardingModel.ts`, `copy/keys.ts` and `__tests__/`;
- `mobile/KokonadaHealth/src/design/lab/pages/P10/scenes.tsx`.

**SHARED BASE:** §0.5 and §0.6, plus the following. (Y) Traced from import lines at Y; G9 re-declares it from madge.
- **Field, in `mobile/KokonadaHealth/src/design/v2/field/`:**
  - `FieldView.tsx`, `FieldSurface.tsx`, `FieldFallback.tsx`, `fieldImage.tsx`;
  - `effect.ts`, `blueNoise.ts`, `blueNoise.generated.ts`, `fieldShader.ts`, `fieldLaw.ts`, `uniforms.ts`;
  - `fallbackDraw.ts`, `fallbackModel.ts`, `fallbackReport.ts`;
  - `fieldDriver.ts`, `fieldFrame.ts`, `placementLedger.ts`, `crossfade.ts`, `statics.ts`;
  - `firstFrameReport.ts`, `surfaceDrawReport.ts`.
- **Clock, motion and colour:**
  - `mobile/KokonadaHealth/src/design/v2/clock/fieldClock.ts`, `mobile/KokonadaHealth/src/design/v2/clock/frameDt.ts`;
  - `mobile/KokonadaHealth/src/design/v2/motion/breathPhaser.ts`, `mobile/KokonadaHealth/src/design/v2/motion/breathLaw.ts`;
  - `mobile/KokonadaHealth/src/design/v2/color/oklab.ts`, `mobile/KokonadaHealth/src/design/v2/color/mixSafe.ts`, `mobile/KokonadaHealth/src/design/v2/color/redBand.ts`, `mobile/KokonadaHealth/src/design/v2/color/sweepConvert.ts`.
- **(Y) The hero group as built at Y:**
  - `mobile/KokonadaHealth/src/design/v2/components/Plate/Plate.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Plate/geometry.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/rim.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/index.ts`;
  - (planned, `13635c2` in `.claude/worktrees/v2-hero-lab`) `mobile/KokonadaHealth/src/design/v2/components/Plate/readingOrder.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/RimLabels/RimLabels.tsx`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/arc.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/draw.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Bead/BeadLayer.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/Bead.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadModel.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadTimeline.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadPresence.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/useBeadPresence.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateTouch.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateEntry.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/plateTouchModel.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`, `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/CommitCTA.tsx`, `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts`.
- **Logic:** `mobile/KokonadaHealth/src/experience/wheel/wheelGeometry.ts` (`screenToCircumplex`, read-only) and `mobile/KokonadaHealth/src/state/hot/laneCommit.ts` (imported at `wheelGeometry.ts:1`).
- `mobile/KokonadaHealth/src/pages/P1/navigation/useScreenFocus.ts` (planned).
- (planned) `mobile/KokonadaHealth/src/app/ports/onboarding.ts`.
- **(planned, F10)** under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `Button/Button.tsx`, `VoiceText/VoiceText.tsx`, `PagerDots/PagerDots.tsx`, `AiDisclosure/AiDisclosure.tsx`, `ReservedSlot/ReservedSlot.tsx`;
  - `ListEntry/ListEntry.tsx`, `EmotionListSheet/EmotionListSheet.tsx`, `Sheet/Sheet.tsx`;
  - `Heading/Heading.tsx`, `Icon/Icon.tsx`.
- (Y) **Removed:** `mobile/KokonadaHealth/src/legal/legalCopy.ts`. Its `AI_DISCLOSURE_SHORT` (`:15`) is not ruling 38's sentence. Binding it would also break `src/legal/__tests__/legalSingleSource.test.ts:77`, and it is a planted lab violation (`labExclusion.test.ts:106-108`).

## 2. CONTRACT paths
**C8.** Files: (new) `mobile/KokonadaHealth/src/onboarding/accountOnboarding.ts` and (new) `mobile/KokonadaHealth/src/onboarding/__tests__/accountOnboarding.test.ts`.
- **A per-account module:** `hydrate(uid)`, `isSeen(uid)`, `markSeen(uid)` and `forget(uid)`. The key is `koko.onboarding.<uid>.seen`, mirroring `src/experience/connect/connectStore.ts:19`. Each write returns its result.
- **v1 stays untouched until the cutover:** `onboardingStore.ts` (key at `:16`) and its one-way pin (`onboardingStore.test.ts:33`). They are retired then, with signed RETIRE entries.
- **The legacy key is deleted only from `src/app/firstBoot.ts`.**
- **`forget(uid)` runs inside C9's teardown** when an account is deleted.
- **Review:** J2.

**Backend gap:** none under P10-A.

## 3. Where each field comes from
- **Step lines:** R.
- **Plate and rim words:** the F10 hero group, with the rim words R (shared P2 keys).
- **Beads:**
  - page-local taps, at most 3, with the oldest evicted;
  - never written to the cold lane, never emitted and never persisted;
  - PlateTouch takes callbacks only.
  - (Y) Per the architect's F10 ruling Q2, the page passes `screenToCircumplex` itself as `toPoint`. Its page test asserts that identity, and that the four quadrant spots and the centre reach `onPlace` as `screenToCircumplex(spot, wheelLayout(plate))`, with no fake (the QA-087 and QA-088 amended lines).
- **Field:** `FieldView` with `direction:'abyss'`, the face from `useTokens`, statics from `staticsFor` over `tokens.extensions.generated.ts`, the local taps, `stress:0`, `confidence:null` and `genesis:false`.
  - The tier comes from `useMotionPolicy` through P1's motion port.
  - At the still tier, a fixed clock at t* = 11 000 ms.
  - Otherwise it runs only while focused, the app is active and the tier is not still. `useRealtimeFieldClock(periodMs, active)` (`fieldClock.ts:66`) takes `active`. (Y) FieldView itself has no `active` input yet (hero B task 5b, F5), and this blocks "0 Skia frames while blurred".
- **(Y) AI line:** `AiDisclosure` (short) holds an R `heldCopy` slot `legal.aiDisclosure.short`. Its final text is ruling 38's one sentence, true for every user: the AI chooses music from the points marked, with health data also infers the state, and can be wrong. It comes on the held branch.
  - It shows on the first frame, is not a live region, is never truncated, and is pinned in place.
  - At G12 it shows 4.5:1 over the worst field frame.
- **Pager:** PagerDots, with "Step {n} of {m}".
- **CTA:** CommitCTA, tinted only by the person's own placement.
- **Consent slot:** a `reservedPlace` before the first tap (M1, DEC-066 for P10, unrecorded at Y; `DECISIONS.md:99`). It renders empty in app builds, and no grant is recorded (DEC-192 ruling 8).
- **(Y) Plate anchoring:** per the designer's F10 ruling 6b, the step-line, plate and Well block is centred once, then the plate is fixed across the steps and the slot.
- **Completion:** `markSeen(uid)` through the flags port.

## 4. State matrix
- each step;
- the plate empty, with one bead and with three; replace; remove the latest;
- the field at full, low, still and fallback;
- Skip, Continue, Begin and completion;
- a failed key-value write, which fails toward showing again;
- the reserved place;
- both faces, font 2.0, RTL (the plate stays LTR), 320 dp and large screens;
- UI idle within 5 s, with dumps taken with the field paused.
- (Y) "Full" exists in the lab through `src/design/lab/adapters/labPowerSaveSource.ts`. The app's power port waits on F3.
- No age stage, no blocked stage, and no removing or removeFailed states.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none. A guard walks the AST of every closure file for `PermissionsAndroid`, the request APIs, the BLE and Health Connect entry points, `NativeModules` and `TurboModuleRegistry`, with a planted file (QA-156). P10 is never Health Connect's onboarding target.
- **Consent:** the reserved place only.
- **Providers:** none. No real music, artists or covers (CMP-037), and no sound (CMP-015).
- **Deep link, exported activity, token in a URL, file export:** none.
- **ADR-0005:** no vital and no body reading.
- **ADR-0013:** no state label or confidence, and no copy that says the body decides feelings.
- **New components:** OnboardingPanel (page-specific). F10: the hero group, VoiceText, Button, PagerDots, AiDisclosure, ReservedSlot, ListEntry, EmotionListSheet and Sheet.

## 6. Copy
- **N:** `onboarding.continue`, `onboarding.begin`, `onboarding.skip`, `onboarding.pager.a11y` (ICU). `onboarding.plate.hint` is classified at G1.
- **R:** the step lines (capability claims, CMP-086, judged at M4); the shared rim words and plate accessibility keys; (Y) `legal.aiDisclosure.short`.
- **Removed:** `onboarding.age.*`, and (Y) the read-only binding to `legalCopy.ts:15`.

## 7. Back
- On steps 2 and 3, back goes to the previous step and keeps the beads.
- On step 1, back exits the app, with no sign-out.

## 8. Analytics
None. No shader-failure report: M1 ruled DEC-065 "no report", which is OPEN at `DECISIONS.md:98` until L0 records it.

## 9. Cannot be drawn
- real music, artists or covers;
- any body reading;
- an estimate or a confidence;
- the final step copy;
- (Y) the final AI sentence;
- a consent control;
- any age question.

## 10. Socket events and routes
None consumed. P10 emits nothing and listens to nothing.

## 11. Evidence the charter requires
(Y) spec.md owns the IDs.
- each step;
- the plate at 0, 1 and 3 beads, at the placement the designer names as hardest on contrast, measured over one full cycle;
- the field at four tiers in both faces;
- the AI slot at 2.0;
- the plate LTR under RTL;
- (Y) the plate centre pixel-equal across the steps and the slot, at 1.0 and 2.0;
- filmstrips of Skip and completion.
- **G11P:** field, ring, dither and never-red; Perfetto timing; QA-088 on a Hebrew phone; 0 Skia frames over 10 s while blurred (needs hero B 5b). The post-cutover rule of DEC-192 ruling 7 applies.

## 12. HALTs
CMP-086 (`INDEX.md:188`), its open half, listed in `gates.json`.

## 13. Forks
- **P10-A, where the per-account flag lives:**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. On the device, keyed by uid** | no backend | `accountOnboarding.ts` (J2), the flags port | low | high | the same account on a new phone sees onboarding again (accepted, as with Connect) |
| B. A server field plus a route | follows the account | `User.js` (T4, (c)), a new route (T8), /me | medium | medium | T4 needs (c) |

Recommend A.

- **P10-B:** resolved by M1: a reserved place. It is unrecorded at Y (T9).
- **P10-C:** ignore and delete the legacy flag, from `src/app/firstBoot.ts` only.
- **P10-D:** removed (Q1).
- **(Y) P10-E, the AI line's source:** **A**, a held slot carrying ruling 38's sentence. B, binding `legalCopy.ts:15`, is untrue for a user without health data (ruling 38) and breaks two guards. Recommend A.
