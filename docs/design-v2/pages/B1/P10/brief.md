## compliance-auditor
# P10 · Onboarding: compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §4 and the spec is P10 in `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`. P10 has no age stage (ruling Q1).

## 1. External surfaces

| Surface | Detail |
|---|---|
| Providers | none (charter §4) |
| Permissions | none: QA-156's AST guard (charter, Permissions) |
| Network | none: taps are page-local, never emitted or persisted |
| Copy | the AI line (bound today to `AI_DISCLOSURE_SHORT`, `mobile/KokonadaHealth/src/legal/legalCopy.ts:15`); the step lines (R); the rim words (R) |
| Consent | a lab-only reserved consent placeholder (DEC-066 for P10 is not ruled: `docs/design-v2/DECISIONS.md:99`) |
| Fonts | Bellefair for voice, Heebo for UI |
| Marks | none |

## 2. MUST

- **M1 · CMP-079.** No OS permission request, and no Health Connect, BLE or `NativeModules` entry point anywhere in P10's closure. The AST guard needs a planted file. P10 is never the target of Health Connect's onboarding or rationale intents (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:86-107` targets PermissionsRationaleActivity only).
- **M2 · CMP-086.** No step line, rim word, AI line or asset states a misleading or clinical health claim, or a capability the product lacks.
  - Source: Play Health Content and Services, "We don't allow apps with health and medical related functionalities that are misleading or potentially harmful", and "misleading health claims that contradict existing medical consensus".
  - Source: Play Deceptive Behavior, apps must not "misrepresent their functionality, or claim impossible features".
  - Step 3 ("Each time, Kokonada tunes the music to your points.") and every "music" claim are true only once a music provider is ruled and live at the cutover (DAN-135; Spotify dormant, ruling 34). They stay held until then.
- **M3 · CMP-134 and CMP-109.** The AI line names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1. Ruling 38 changes the line to one sentence that is true for everyone, so P10's AI line becomes a heldCopy slot, no longer a binding to `AI_DISCLOSURE_SHORT`. G5 re-clears it. Under ruling 14 and O1, P10 enters navigation only with the approved line.
- **M4 · CMP-037.** No real artists, tracks, covers or sound anywhere on P10, in the lab, or in its captures.
- **M5 · CMP-015.** No sound, earcon or audio layer. Haptics only, per the spec.
- **M6 · CMP-027 and CMP-094.** P10's style does not suggest the app is for children. Source: Play target audience, apps whose listing elements suggest child appeal "may" be rejected; "youthful animation and young characters" are named. The Abyss direction is accepted. This is re-checked at P13 for store art.
- **M7 · CMP-098, with ruling 58.** The lab's reserved consent placeholder has no tappable choice controls. The spec's "two equal blank 48 dp pills" must have no button role, no press handler and no focus, and must carry the "RESERVED · not final" tag. Ruling 58 says the lab consent screen shows only the proposed text, marked "not in force", "with no choice buttons". In app builds it renders nothing. Regulatory confirms the reading of ruling 58 for P10.
- **M8 · CMP-122, the voice face.** The same guard as P11 M12: no step line or rim word in the voice role, in EN or HE, contains U+05F4 or any code point missing from Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`).
- **M9 · CMP-110.** The AI line, which is pinned and present on the first frame, and Skip are never under a system bar at any font scale. Android 16 edge-to-edge applies.
- **M10 · CMP-141 and X1-B.** Lab files go only under `mobile/KokonadaHealth/src/design/lab/pages/P10/`. The same static test and OPS-506 apply as for P1.

## 3. MUST NOT

- **N1.** No age question, no consent control, no body reading, no estimate or confidence number, no "reads your mind", no clinical or predictive label (CMP-086).
- **N2.** No consent grant is recorded by any build before the final text (ruling 9), or in production before the cutover (rulings 12 and 17).
- **N3.** No analytics and no shader-failure report. DEC-065 (`docs/design-v2/DECISIONS.md:98`) is OPEN at Y; the M1 ruling "no report" must be recorded (T9).
- **N4.** No release build reaches anyone but the owner while §8's HALT is open.

## 4. Open questions

- **OQ-1 (owner, T9).** DEC-066 for P10: the reserved place. M1's ruling is not recorded at Y.
- **OQ-2 (regulatory and the owner, M4 on 12-18).** The ruling 38 AI line text, and whether onboarding before any health consent may say the AI "infers the state". This bears on CMP-086's truth test.
- **OQ-3.** DAN-135, the music provider, decides M2's step 3.

## 5. Locked strings

`onboarding.continue`, `.begin`, `.skip` and `.pager.a11y` are N and carry no compliance lock. No provider name appears on P10.

## 6. Reserved slots

- `onboarding.step.1.line`, `.2.line` and `.3.line` (heldCopy);
- the shared `plate.rim.*` keys (heldCopy, set at P2's G4);
- the AI line (heldCopy under ruling 38, never collapsible);
- the consent placeholder (reservedPlace, lab only, M7).

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Permissions | COMPLIANT (M1), with the planted guard |
| Copy | NEEDS CHANGE: the AI-line binding becomes heldCopy (M3) |
| Step 3 | held, truth-gated (M2) |
| Consent placeholder | NEEDS CHANGE (M7) |
| No real content or sound | COMPLIANT (M4, M5) |
| Style | COMPLIANT (M6) |
| Voice guard | NEEDS CHANGE (M8) |
| Edge-to-edge | NEEDS CHANGE until P10-D at font 2.0 on API 36 is captured (M9) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P10

**CMP-086** (`docs/design-v2/registry/INDEX.md:188`), its open half on P10's copy. The v1 "read confidence" surface is retired (`mobile/KokonadaHealth/src/experience/pulse/__tests__/PulseScreen.test.tsx:190`); UI-020's half stays with P2 and P8. On P10 it closes at the cutover when three things are true:
- the step lines, rim words and AI line show the owner-approved text (ruling 14);
- each music or inference claim is true on the cutover head with the ruled music provider (DAN-135);
- G12F's captures show that exact text.

Compliance re-issues the status line. No other HALT is on P10.

## 9. Carried to G5 and G12

- the AST guard's planted-file output;
- the copy table against M2 and M3;
- P10-D (the AI line at 2.0, 4.5:1 over the worst field frame) and P10-K (the placeholder, inert);
- the Garmin notice: N/A.

VERDICT P10: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a new HALT. The BLOCK lifts at G5 when M3, M7 and M8 are absorbed.
## regulatory-researcher
# P10 · Onboarding: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · prepares, never decides.

## 0. Sources (status)
- [EU-AIA] AI Act Art. 50(3) and 50(5); Art. 113 (Art. 50 applies from 2 Aug 2026).
  - The text is REPRODUCTION (the AI Act Service Desk consolidation as at 27 Jul 2026); the OJ text is UNRETRIEVED.
  - The Commission's Art. 50 Guidelines, C(2026) 7702 final, 5.11.2026, ¶142 ("clear and distinguishable"): RETRIEVED 2026-11-24.
  - The registry's "C(2026) 5054" is SUPERSEDED or misidentified.
- [IL-CPL] s.2(א)(4): REPRODUCTION, 2026-11-26.
- REG-070, REG-075, REG-057, REG-066, REG-031 and REG-043 as registered.
- The Authority's AI guidance: UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- Israel: [IL-CPL] is in force. There is no AI-specific statute; the Authority's AI guidance is UNRETRIEVED.
- EU, by choice (item 49): Art. 50 has applied since 2 Aug 2026. Annex III high-risk applies from 2 Dec 2027 (Digital Omnibus, Reg. 2026/1744; REPRODUCTION).
- The AI line changes at the cutover with F3-B (rulings 9 and 15).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | Consumer Protection Law s.2 (truth of use and benefit) | the step lines and the AI line | REPRODUCTION |
| IL | PPL s.11 | none on P10: the taps stay in page state, never written or emitted (charter: "never written to the cold lane, never emitted and never persisted") | REPRODUCTION |
| EU, by choice | AI Act Art. 50(3) and 50(5) | the deployer of emotion recognition (B2/B3's lanes); P10 shows the line before any exposure | REPRODUCTION / Guidelines RETRIEVED |
| EU, by choice | GDPR Art. 12(1) (child-readable) | 16–17 users | RETRIEVED 11-24 |

## 3. THE PIVOT
- **Is the AI line of item 38 true on the cutover build for every user?** It reads: the AI chooses music from the points marked, also infers the state with health data, and can be wrong.
- It is true only if BE-264 lands with the cutover (item 37): no state estimate without consent (DEC-190 OD-7 and round 6).
- Until BE-264 lands, the code builds a taps-only estimate without consent, and the "with health data" clause is false.

## 4. OBLIGATIONS THAT ATTACH REGARDLESS
MUST
- P10-M1 (item 38; REG-217; [IL-CPL] s.2(א)(4)):
  - the AI line is the one item-38 sentence, the same constant P11's first layer uses;
  - it is an R heldCopy slot, no longer a bound read-only constant.
  - At Y, `mobile/KokonadaHealth/src/legal/legalCopy.ts:15` holds "An AI system infers your emotional state. It can be wrong.", and v1's `ONBOARDING_LEGAL_LINES` and `PULSE_LEGAL_LINES` use it (`:35-40`). Either a new v2 constant, or a replacement in both v1 and v2 at the cutover (F-R5; J18; T11; owner (c)). [CUTOVER-BLOCKING]
- P10-M2 ([EU-AIA] Art. 50(5); Guidelines ¶142; QA-126):
  - the line is on step 1's first frame;
  - it is not truncated at font 2.0;
  - 4.5:1 contrast over the worst field frame at G12.
- P10-M3: the AI line is framed as a statement about Kokonada, not as happening now. Nothing is inferred on P10: the taps never leave the page.
- P10-M4 (REG-066; DEC-065 OPEN): no analytics and no shader-failure report.
- P10-M5 (REG-043, by choice):
  - the step lines are plain enough for 16- and 17-year-olds;
  - the Hebrew is not a literal translation.
- P10-M6 (REG-206, by choice): `koko.onboarding.<uid>.seen` goes on the device record.

MUST NOT
- P10-N1 (REG-070, REG-075, REG-262): no step line or rim word claims calming, regulating, reducing stress or any health effect.
  - Step 3, "Kokonada tunes the music to your points", is truth-gated at M4 on the music provider (DAN-135; Spotify dormant, item 34).
- P10-N2 (DEC-192 rulings 8 and 10; DEC-066 not ruled for P10):
  - no consent control and no grant on P10;
  - the reserved place records nothing.
- P10-N3 (REG-057): the CTA's tint comes only from the person's own local placement, never from an inferred state.
- P10-N4 (CMP-079): no permission request.

OPEN (the owner's)
- P10-Q1 = F-R3: ruling 12's selected option counts "an empty reserved slot" as text that is not approved.
  - Does an app-build `reservedPlace` that renders nothing (the charter's DEC-066 slot) keep P10 out of navigation?
  - The charter asked me to confirm it does not; I cannot. On its face, the owner's chosen option names an empty reserved slot.
- P10-Q2, with F-R5: the AI line as a new v2 constant, or a change to v1's.

## 5. BRANCH MAP
- **P10-Q1:**
  - (a) the empty place counts: P10 enters navigation only once DEC-066 for P10 is ruled and its slot is filled or removed;
  - (b) it does not count: P10 enters with the space empty, with the owner's ruling recorded.
- **The pivot:**
  - BE-264 lands with the cutover: item 38's sentence is true;
  - it slips: the "with health data" clause is false (REG-217), and the line or the cutover waits (ruling 14's logic; the owner's).

## 6. REGULATED SLOTS (OPS-522)
| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| AI line (item 38) | AI transparency; truth | R | yes |
| `onboarding.step.1.line`, `.2.line`, `.3.line` | truth; health claims | R | yes |
| `plate.rim.*` and the shared P2 keys | REG-031 (open); REG-057 | R (P2's) | yes |
| `onboarding.plate.hint`, `.continue`, `.begin`, `.skip`, `.pager.a11y` | none found | N | no |
| the DEC-066 reserved place | ruling 12 | P10-Q1 | yes |

PROPOSAL for the AI line (item 38), EN / HE, not approved:
- EN: "An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong."
- HE: "בינה מלאכותית בוחרת מוזיקה לפי הנקודות שסימנת, ואם שיתפת מידע בריאותי היא גם מעריכה את המצב הרגשי שלך; היא עלולה לטעות."
- Its truth is checked at M4 against the selection pipeline (history and learned taste also shape the choice: OD-4 round 7; item 46).

## 7. LOCKED STRINGS
- The AI line's content (item 38). Its wording is not locked until M4.

## 8. T9
- DEC-066 for P10, OPEN: M1's reserved slot is unrecorded.
- DEC-065, OPEN: M1's "no report" is unrecorded.
- DEC-190 OD-15 as recorded contradicts item 38, which is unrecorded.
- DEC-087, OPEN (non-legal).
- DEC-174 and DEC-025 are DECIDED.

## 9. THE COUNTER-CASE
- **The argument:** P10 processes nothing, so neither the AI line nor Art. 50 has anything to attach to on this page.
- **What it must overcome:** the owner placed the line here as product policy (item 38; QA-126), and any statement the page shows must be true ([IL-CPL]; REG-217). So the duty is truth, not Art. 50.

## 10. UNRETRIEVED
- The AI Act OJ text. It would settle Art. 50's exact wording. EUR-Lex, in a browser.
- The Authority's AI guidance. It would settle Israel's expectations for AI notices. gov.il.

## 11. QUESTIONS FOR COUNSEL (the owner)
P10-Q1 and P10-Q2. Their Hebrew text is in the covering note's question 4 and in F-R5.

## 12. WHAT I AM NOT SAYING
- Not that the taps are, or are not, health data (REG-031 stays OPEN).
- Not that Art. 50 attaches to P10.
- Not that the proposal is approved.
## resilience-auditor
P10 · onboarding (three plate steps, the AI line, the reserved consent slot; no age stage) — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Inputs that bind: SP:1000-1158 (P10 rev 11-24: the age stage removed, SP:1117,1154); F10D ruling 6b (plate anchored) and ruling 9 (PlateEntry opens the list through onOpenList); F10A F1 and F5; OR:57 and OR:74-76 (no placeholder regulated text in navigation); OR:133 (one AI sentence true for all); OR:52-58 (no consent grant before M4; the lab shows only proposed text, no choice buttons). F10A = Kokonada-private/design-v2/F10_G8_hero_architect_rulings_2026-11-25.md; F10D = Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md; hl:m/ = mobile/KokonadaHealth/ in .claude/worktrees/v2-hero-lab (at 13635c2).

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| — | loading: entry from P11 or boot | the route fade brings the whole page with the AI line; no separate fade (QA-126) | AiDisclosure test |
| QA-087 | empty: step 1, 0 beads | rest glow only; hint; CTA hidden | page test |
| QA-087, QA-090 | partial: 1 bead, 3 beads, a 4th tap evicts the oldest, remove the latest | page-local taps only; at most 3; only the latest removable; screenToCircumplex unchanged | shadow.p10Closure + behaviour test |
| RA-128 | list path (PlateEntry → EmotionListSheet) | the same onPlace and the same cap of 3; back closes the sheet before stepping back; Sheet teardown parity | page test |
| RA-42 | error: KV write of the seen flag fails | completes in memory, shows again next launch, no UI | onboardingPersistence.test.ts |
| QA-072 | error: field builder throws | FieldFallback; the CTA still shows (F1, RA-129); no report call | page test with forced fallback |
| RA-122 | consent slot on (lab dial) | inert: no pressables, no consent API, no copy; plate inert | shadow.p10Closure; slot test |
| — | stale: a seen flag of another uid | ignored (C8 per account) | accountOnboarding.test.ts |
| — | offline | needs no network; emits nothing | behaviour test: FakeSocketServer.received [] |
| — | slow: JS loaded | a late bead exit is compressed, never skipped (hl:m/src/design/v2/components/Bead/beadTimeline.ts:11) | Bead tests in the hero group |
| QA-010, QA-018 | reduced motion / blur / background | still tier: a fixed clock at t*, 0 frame callbacks; blur → 0; background → 0 | motion fake; G11P Perfetto |
| QA-035 | battery saver | low tier; an unanswered power-save reads 'low' (useMotionPolicy.ts:27-28) | motion fake |
| QA-013 | 200% font | step line ≤ 4 lines; content scrolls between fixed rows; no truncation props on the step line, AI line, hint or CTA | static check; G11e P10-D |
| QA-088, QA-110 | RTL | the plate root stays LTR; 4 quadrants plus the centre equal LTR (toStrictEqual); the gesture half is never claimed from the proxy | jest half; G11P Hebrew-locale phone |
| — | width 320 / large | the 560 column; the plate scales by the short side; the plate centre is pixel-equal across steps and the slot (F10D 6b) | G11e P10-N, P10-W |
| QA-086, QA-103 | back | steps 2–3 go to the previous step and keep the beads; step 1 exits with no sign-out; BackHandler subscriptions back to baseline on unmount | page test |

FAILURE MODES
- RA-38 S1 EXPOSED · m/src/onboarding/onboardingStore.ts; m/src/prodBootstrap.ts:57 · RESOLVED IN CHARTER (CH:1024, additive C8; the legacy key deleted only from src/app/firstBoot.ts, CH:1103). Pin: shadow.v1OnboardingPersist (R24:661-765, unchanged; green at Y; AppFlow still takes dwellMs and start, m/src/navigation/AppFlow.tsx:34-40).
- RA-39 S1 · PlateTouch is callbacks-only, with a closure guard at the component (m/src/design/v2/components/PlateTouch/__tests__/plateTouchClosure.test.ts:98-141) · The page-level closure is still owed. Pin: shadow.p10Closure (below) and a behaviour test: 3 taps + Continue + Begin → FakeSocketServer.received is [] and only the per-account seen key is written (QA-172(p)).
- RA-40 S1 · covered at the component level by the AST walk; owed at the page. Pin: shadow.p10Closure.
- RA-41 S1 · m/src/design/v2/clock/fieldClock.ts:66-80 (the caller owns `active`); at Y, FieldView has no `active` input. 13635c2 adds it (hl:m/src/design/v2/field/FieldView.tsx:31; F10A F5). · Fix: P10 passes active = focused && appActive && tier !== 'still', and a fixed clock at t* at still. Pin: motion-fake tests (still, blur, background, tier change → 0 callbacks); G11P.
- RA-42 S2 · SecureStore never throws (it returns false). Pin: onboardingPersistence.test.ts with the real SecureStore over a throwing backend.
- RA-43 S2 · uiautomator dumps never idle while the field runs. Fix: dumps with the field paused; record dumpMode in the manifest; screenshots at the running tier.
- RA-48 S2 · the lab forces RTL (DesignLabActivity.kt:36-37), so no LTR column and no 'full' capture before F3.
- RA-122 S2 INTRODUCED · SP:1036-1039 (two blank 48 dp pills) · If the pills are pressable, or focusable as buttons, TalkBack meets two dead controls, and the lab shows "choice buttons" before M4 against OR:153. · fix: decorative placeholders (not accessible, no onPress); the plate inert while the slot shows; no consent module in the closure. · pin: shadow.p10Closure (bans consent modules); slot render test: 0 accessible actions, onPlace never called.
- RA-126 S2 INTRODUCED · OR:133 · The AI line is one sentence, true for everyone. A branch on consent, link or health state would make it false for one group and reveal that state on screen. · fix: AiDisclosure renders one key with no state input. · pin: render it under every fake-port combination (mood-only, linked, consented, withdrawn) → identical text and node; present in the first render, not a live region, read before the plate.
- RA-128 S2 INTRODUCED · F10D ruling 9 (PlateEntry → onOpenList → EmotionListSheet) · The list is a second way to place points, and it can bypass the cap or the page-local rule if it writes elsewhere. · fix: the sheet calls the same onPlace; back closes the sheet first. · pin: page test "3 list placements + 1 more evicts the oldest; FakeSocketServer.received is []; the Sheet's BackHandler is gone after close".
- RA-129 S1 EXPOSED · F10A F1 ("No CTA starts in fallback"); fixed at 13635c2 (hl:m/src/design/v2/field/FieldView.tsx:27-30), not at Y · In fallback the CTA never shows, so the user can only Skip: onboarding cannot be completed as designed. · fix: merge 13635c2 into the batch before P10's G7. · pin: P10 page test "forced fallback: one tap shows Continue; Begin completes"; NOT VERIFIED at Y.

STRESS CASES
- A seeded tap storm of 60 taps in 3 s → at most 3 beads; the CTA changes ≤ 5 times and flashes ≤ 2 times per second (DEC-174); a late exit is compressed, not skipped; 0 packets to the socket fake.
- Tap, blur, background and return mid-crossfade → 0 frame callbacks while not focused; no dt jump (frameDt clamp).
- A tier change full → still → full mid-life → teardown and re-arm without leaking a frame callback.
- A KV write failing on Begin → onboarding completes in memory; the next launch shows it again.
- Back pressed 10 times fast on step 3 → steps 2, 1, then exit; no sign-out; the beads kept on 2.
- Font 2.0 at 320 dp with the consent slot on → content scrolls; the plate centre fixed.
- Field builder throws on the first frame → fallback, the CTA works, no report call.

RED-FIRST TESTS
1. shadow.p10Closure.test.ts (below; RED until the page lands).
2. The behaviour half of RA-39/RA-128 (taps and list placements → received [], only the seen key written).
3. RA-41 / QA-010 / QA-018 with the QA-046 motion fake.
4. AiDisclosure per RA-126 (QA-126).
5. CommitCTA under a seeded storm (state machine only; pixels are G11P).
6. RA-42 and RA-38: markSeen for a uid that is no longer current never changes the route.
7. Back per the matrix; BackHandler subscriptions to baseline (QA-086, QA-103).
8. QA-088 jest half with the platform fake's isRTL.
9. Font 2.0 static check (QA-013).
10. RA-129 forced-fallback page test.

EVIDENCE PLAN (DEC-192)
- jest: items 1–10.
- G11e at B1 (the lab): S1, S1b, S2, S3 ★; P1, P3, E; C; F at full, low, still and fallback ('full' only after F3 or with power-save forced); D (the AI line at 2.0) ★; R ★ (needs an LTR capture to compare, RA-48); K (the consent slot); L; N; W; filmstrips normal and reduced; taps via `adb shell input tap` at the 4 quadrant points; dumps with the field paused.
- G11P only: the field, ring, dither and never-red over the live field; Perfetto frame timing; QA-088 on a Hebrew-locale phone; 0 Skia frames over 10 s while still or blurred.

FALSE-GREEN TRAPS
- RA-40's import-only walk.
- RA-41 with `active:true`.
- RA-42's throwing KV, a path production never takes.
- RA-43's still-tier dumps.
- The gesture proxy (QA-110), the Skia stub (QA-108), and any "full" capture taken before F3.
- plateReadingOrder.test.tsx models Android, not Android (hl:m/src/design/v2/components/Plate/__tests__/plateReadingOrder.test.tsx:26); the order is proven by a device dump.

PROPOSED TESTS (P10) — m/src/__tests__/ (plus shadow.v1OnboardingPersist from R24:661-765, unchanged)

=== shadow.p10Closure.test.ts ===
// RA-39, RA-40, RA-122, RA-128 · QA-172, QA-156 (proposed): nothing P10's page reaches may write the cold lane, open a
// socket, reach a consent, health, permission or native back door, or persist anything but the per-account seen flag
// through its port. Walks the TypeScript syntax tree of every file in the page's relative closure (the component guard,
// plateTouchClosure.test.ts, covers PlateTouch alone). Planted sources prove the walk is not blind. RED until
// src/pages/P10/OnboardingPage.tsx exists; only ENTRY may adapt.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';

const ENTRY = path.join(SRC_ROOT, 'pages', 'P10', 'OnboardingPage.tsx');
const BANNED_MODULES: readonly RegExp[] = [
  /socket\.io/, /react-native-mmkv/, /react-native-keychain/, /async-storage/, /react-native-ble-plx/,
  /react-native-health-connect/, /(^|\/)(net|health|storage)(\/|$)/, /(^|\/)state\/cold(\/|$)/,
  /socketClient|emotionSlice|laneCommit|secureStore|consent|playbackServices|healthLane/i,
];
const BANNED_RN_NAMES = new Set(['PermissionsAndroid', 'NativeModules', 'TurboModuleRegistry', 'Linking']);
const BANNED_IDENTIFIERS = new Set(['NativeModules', 'TurboModuleRegistry', 'PermissionsAndroid', 'requestPermission', 'requestMultiple', 'emitEmotion']);

type Scan = { modules: string[]; rnNames: string[]; identifiers: string[] };

function scan(source: string, fileName: string): Scan {
  const kind = fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind);
  const out: Scan = { modules: [], rnNames: [], identifiers: [] };
  const visit = (n: ts.Node) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
      const spec = n.moduleSpecifier.text;
      out.modules.push(spec);
      const b = ts.isImportDeclaration(n) ? n.importClause?.namedBindings : undefined;
      if (spec === 'react-native' && b && ts.isNamedImports(b)) for (const e of b.elements) out.rnNames.push((e.propertyName ?? e.name).text);
    }
    if (ts.isCallExpression(n) && n.arguments.length > 0 && ts.isStringLiteral(n.arguments[0])) {
      const c = n.expression;
      if ((ts.isIdentifier(c) && c.text === 'require') || c.kind === ts.SyntaxKind.ImportKeyword) out.modules.push(n.arguments[0].text);
    }
    if (ts.isIdentifier(n)) out.identifiers.push(n.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}

const offences = (s: Scan) => [
  ...s.modules.filter((m) => BANNED_MODULES.some((re) => re.test(m))).map((m) => `module ${m}`),
  ...s.rnNames.filter((n) => BANNED_RN_NAMES.has(n)).map((n) => `react-native ${n}`),
  ...s.identifiers.filter((n) => BANNED_IDENTIFIERS.has(n)).map((n) => `identifier ${n}`),
];

function resolveFile(from: string, spec: string): string {
  const base = path.resolve(path.dirname(from), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`${path.relative(SRC_ROOT, from)} names ${spec}, which does not resolve`);
}

function closure(entry: string): Map<string, Scan> {
  const seen = new Map<string, Scan>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    const s = scan(fs.readFileSync(file, 'utf8'), file);
    seen.set(file, s);
    for (const spec of s.modules) if (spec.startsWith('.')) queue.push(resolveFile(file, spec));
  }
  return seen;
}

describe('shadow · P10 · the page keeps its taps and asks for nothing', () => {
  it('the walk sees a real closure that includes the hero group', () => {
    const files = [...closure(ENTRY).keys()].map((f) => path.relative(SRC_ROOT, f).split(path.sep).join('/'));
    expect(files.length).toBeGreaterThan(10);
    expect(files.some((f) => f.includes('design/v2/components/PlateTouch/PlateTouch.tsx'))).toBe(true);
  });

  it('no file in it reaches a banned module, name or identifier', () => {
    const found = [...closure(ENTRY).entries()].flatMap(([f, s]) => offences(s).map((o) => `${path.relative(SRC_ROOT, f)}: ${o}`));
    expect(found).toEqual([]);
  });

  const q = String.fromCharCode(39);
  it.each([
    ['a consent API', 'import { grant } from ' + q + '../../health/consent' + 'Api' + q + ';', 'module'],
    ['the cold lane', 'import { addTap } from ' + q + '../../state/cold/emotion' + 'Slice' + q + ';', 'module'],
    ['the socket client', 'import { kokoSocket } from ' + q + '../../experience/playback/playback' + 'Services' + q + ';', 'module'],
    ['a permission prompt', 'import { Permissions' + 'Android } from ' + q + 'react-native' + q + ';', 'react-native'],
  ])('flags a planted file that reaches %s', (_l, source, kind) => {
    expect(offences(scan(source, path.join(SRC_ROOT, 'pages', 'P10', 'planted.ts'))).some((o) => o.startsWith(kind))).toBe(true);
  });
});

STABILITY: Read at Y, not run. Holding today: the component-level closure guard for PlateTouch and PlateEntry, the field clock's clamp and pause laws (fieldClock.ts:7-12), and v1's persisted onboarding flag (R24 pin, green). Owed at the batch head: 13635c2's FieldView `active` input and fallback starts.
