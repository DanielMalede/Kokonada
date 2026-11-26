# P10 charter: Onboarding (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P10/row.md`. The row still reads "a reserved slot for an age step". Q1 moved the age step to P1, and amending the plan row is J16, owner (a).

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB:** in three calm steps on the real plate, let a person feel that a placed point becomes their music and that an AI does the reading, while asking for nothing.

**Page entry:** `mobile/KokonadaHealth/src/pages/P10/OnboardingPage.tsx`

**PAGE SLICE:** `mobile/KokonadaHealth/src/pages/P10` (`OnboardingPage.tsx`, `route.ts`, `OnboardingPanel.tsx`, `onboardingModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P10/scenes.tsx`.

**(R2, RA-152, RA-129) Merge precondition.** 13635c2, or the integration branch's successor that contains it, is merged into `design/v2-b1` before P10's G7. Until then the late-exit rule, the structural reading order (`readingOrder.ts`) and the "late exit under a loaded JS thread" states have no source. Once it is merged, `readingOrder.ts` loses its "planned" mark.

**SHARED BASE:** §0.5 and §0.6, plus the following (traced from imports; G9 re-declares it from madge):
- **Field:** `mobile/KokonadaHealth/src/design/v2/field/`: `FieldView.tsx`, `FieldSurface.tsx`, `FieldFallback.tsx`, `fieldImage.tsx`, `effect.ts`, `blueNoise.ts`, `blueNoise.generated.ts`, `fieldShader.ts`, `fieldLaw.ts`, `uniforms.ts`, `fallbackDraw.ts`, `fallbackModel.ts`, `fallbackReport.ts`, `fieldDriver.ts`, `fieldFrame.ts`, `placementLedger.ts`, `crossfade.ts`, `statics.ts`, `firstFrameReport.ts`, `surfaceDrawReport.ts`.
- **Clock, motion and colour:**
  - `mobile/KokonadaHealth/src/design/v2/clock/fieldClock.ts`, `mobile/KokonadaHealth/src/design/v2/clock/frameDt.ts`;
  - `mobile/KokonadaHealth/src/design/v2/motion/breathPhaser.ts`, `mobile/KokonadaHealth/src/design/v2/motion/breathLaw.ts`;
  - `mobile/KokonadaHealth/src/design/v2/color/oklab.ts`, `mobile/KokonadaHealth/src/design/v2/color/mixSafe.ts`, `mobile/KokonadaHealth/src/design/v2/color/redBand.ts`, `mobile/KokonadaHealth/src/design/v2/color/sweepConvert.ts`.
- **The hero group:**
  - `mobile/KokonadaHealth/src/design/v2/components/Plate/Plate.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Plate/geometry.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/rim.ts`, `mobile/KokonadaHealth/src/design/v2/components/Plate/index.ts`;
  - (planned, 13635c2) `mobile/KokonadaHealth/src/design/v2/components/Plate/readingOrder.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/RimLabels/RimLabels.tsx`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/arc.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/draw.ts`, `mobile/KokonadaHealth/src/design/v2/components/RimLabels/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Bead/BeadLayer.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/Bead.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadModel.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadTimeline.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/beadPresence.ts`, `mobile/KokonadaHealth/src/design/v2/components/Bead/useBeadPresence.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateTouch.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/PlateEntry.tsx`, `mobile/KokonadaHealth/src/design/v2/components/PlateTouch/plateTouchModel.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`, `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`, `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`;
  - `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/CommitCTA.tsx`, `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts`.
- **Logic:** `mobile/KokonadaHealth/src/experience/wheel/wheelGeometry.ts`, `mobile/KokonadaHealth/src/state/hot/laneCommit.ts`.
- `mobile/KokonadaHealth/src/pages/P1/navigation/useScreenFocus.ts` (planned).
- (planned) `mobile/KokonadaHealth/src/app/ports/onboarding.ts`. (R2, architect G4 P10-2) It carries `haptics: PlateHaptics`, which PlateTouch requires (`components/PlateTouch/PlateTouch.tsx:28-45`). `onboardingAdapter.ts` wraps the device haptics, the lab injects a recording fake, and the page never imports `playbackServices.ts`.
- **(planned, F10):** `Button/Button.tsx`, `VoiceText/VoiceText.tsx`, `PagerDots/PagerDots.tsx`, `AiDisclosure/AiDisclosure.tsx`, `ReservedSlot/ReservedSlot.tsx`, `EmotionListSheet/EmotionListSheet.tsx`, `Sheet/Sheet.tsx`, `Heading/Heading.tsx`, `Icon/Icon.tsx`, under `mobile/KokonadaHealth/src/design/v2/components/`.
- (R2, FY-6, DEC-195; architect G4 P10-5) **ListEntry leaves the SHARED BASE,** because PlateEntry is the only path to the list.
- **Never:** `mobile/KokonadaHealth/src/legal/legalCopy.ts`.

## 2. CONTRACT paths
**C8.** (new) `mobile/KokonadaHealth/src/onboarding/accountOnboarding.ts` and its test.
- `hydrate`, `isSeen`, `markSeen` and `forget` per uid, with the key `koko.onboarding.<uid>.seen`. Writes return their results.
- v1 (`onboardingStore.ts:16`, its pin at `onboardingStore.test.ts:33`) is retired at the cutover.
- The legacy key is deleted only in `firstBoot.ts`.
- `forget` runs in C9 on deletion.
- (R2, P10-A A, DEC-195) A REG-206 entry.
- **Review:** J2.

**Backend gap:** none.

## 3. Where each field comes from
- **Step lines:** R, voice role, under the U+05F4 guard (R2, compliance P10-C3).
- **Plate and rim words:** F10, with the rim words R and under the same guard.
- **Beads:**
  - page-local, at most 3, never written, emitted or persisted;
  - the page passes `screenToCircumplex` as `toPoint` (the QA-087 and QA-088 amended lines);
  - (R2, RA-128) the list path (PlateEntry → `onOpenList` → EmotionListSheet) calls the same `onPlace` with the same cap.
- **Field:** FieldView (abyss, `useTokens`, `staticsFor`, local taps, `stress:0`, `confidence:null`, `genesis:false`).
  - The tier comes through P1's motion port, with a fixed clock at 11 000 ms at the still tier.
  - (R2, at G; RA-151) FieldView has an `active` input (`src/design/v2/field/FieldView.tsx:102-106,121`) that gates every frame (`:258`). P10 passes `active = focused && appActive`, and the motion-fake tests (blur, background, still → 0 callbacks) bind to the real prop.
  - (R2, at G; RA-150, architect G4 P10-3) F1's JS ledger runs in fallback (`FieldView.tsx:27-30,263-282`), so the CTA starts in fallback too.
- **(R2, P10-E A, DEC-195; regulatory P10-1; compliance P10-C1; RA-126) AI line:**
  - `AiDisclosure` holds the R `heldCopy` slot `legal.aiDisclosure.short`, which never collapses and never imports `legalCopy.ts`;
  - it is one key with no state input, shared with P11's first layer;
  - its final text is the item-38 sentence, approved at M4 and entering only with the new interface (item 77);
  - budget EN ≤ 140, HE ≤ 150 (regulatory P10-2), with the plate not moving at that budget;
  - shown on the first frame, not a live region, read before the plate.
- **Pager:** PagerDots.
- **(R2, CTA wiring, DEC-195) CTA:** CommitCTA with `onStart={cta.start}` directly. Continue moves to the next step. Begin and Skip call `markSeen(uid)` through the flags port.
- **(R2, items 74 and 75; compliance P10-C2; RA-122) Consent place:** a `reservedPlace`.
  - It renders nothing and takes no space in app builds, so it does not block navigation.
  - In the lab, inert outlines are allowed: no role, no label, no action, not focusable, marked "RESERVED · not final".
  - The plate stays inert while the outlines show.
  - Its existence is DEC-066, still to be recorded.
- **Plate anchoring:** per the designer's ruling 6b.
- **Completion:** `markSeen(uid)`.

## 4. State matrix
- each step;
- 0, 1 and 3 beads; replace; remove the latest;
- (R2, RA-128) the list sheet open;
- the field at full, low, still and fallback, and (R2, RA-150) fallback with the CTA: one tap shows Continue, and Begin completes;
- Skip, Continue, Begin, completion;
- a key-value write failure;
- the lab reserved outlines;
- both faces, 2.0, LTR and RTL, 320 dp, large screens;
- UI idle within 5 s;
- (R2, RA-152) the late exit under a loaded JS thread, once 13635c2 is merged.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none; the AST guard with its planted file (QA-156). (R2, RA-122) `shadow.p10Closure` also bans consent modules.
- **Consent:** the reserved place only.
- **Providers:** none.
- **No deep link, exported activity, token in a URL or file export.**
- **ADR-0005 and ADR-0013:** as round 1.
- **Components:** OnboardingPanel (page-specific). The rest are F10.

## 6. Copy
- **N:** `onboarding.continue`, `.begin`, `.skip`, `.pager.a11y`. `onboarding.plate.hint`: no duty found by the regulatory-researcher.
- **R:** the step lines (step 3 truth-gated at M4, DAN-135); the rim words and `plate.a11y.*` (shared with P2, classified at P2's G1); `legal.aiDisclosure.short`.
- **Removed:** `onboarding.age.*`; any binding to `legalCopy.ts`.

## 7. Back
- (R2, RA-153) Back first closes an open EmotionListSheet.
- Then, on steps 2 and 3, back goes to the previous step and keeps the beads.
- On step 1, back exits the app.

## 8. Analytics
None (DEC-065, still to be recorded).

## 9. Cannot be drawn
As round 1.

## 10. Socket events and routes
None.

## 11. Evidence the charter requires
- each step;
- the plate at 0, 1 and 3 beads, at the hardest placement;
- four tiers in both faces;
- (R2, RA-150) the forced fallback with the CTA;
- (R2, compliance P10-C4) the AI line and Skip at 2.0 on API 36;
- the AI line at the raised budget;
- the plate LTR under RTL;
- the plate centre pixel-equal across steps;
- the Skip and completion filmstrips;
- (R2, RA-152) the late-exit filmstrip after 13635c2.
- **Jest:**
  - (R2, RA-150) "forced fallback: one tap shows Continue; Begin completes";
  - (R2, RA-128) "3 list placements + 1 evicts the oldest; nothing sent; the sheet's BackHandler is gone after close";
  - (R2, RA-126) the AI line is identical under every fake-port combination;
  - (R2) the voice-role guard.
- **G11P:** as round 1, including 0 Skia frames over 10 s while blurred, now buildable at G.

## 12. HALTs
CMP-086.

## 13. Forks
(R2) Ruled by DEC-195: P10-A A, P10-C (`firstBoot.ts` only), P10-E A, FY-6, the CTA wiring.
- **The owner's:** P10-B / DEC-066 (existence), and items 74 and 75 (rendering).
- P10-D was removed.
