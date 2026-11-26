## compliance-auditor
# P10 · Onboarding: compliance constraint brief (G1, R2)

Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched.
- Charter (R2): `docs/design-v2/pages/B1/P10/charter.md`.
- Rulings (R2): DEC-194 items 38, 58, 74, 75 and 77, and DEC-195 P10-A A, P10-C, P10-E A, FY-6 and the CTA wiring.
- P10 has no age stage (item 1).

## 1. External surfaces

| Surface | Detail |
|---|---|
| Providers | none (charter §5) |
| Permissions | none: QA-156's AST guard. (R2) `shadow.p10Closure` also bans consent modules. |
| Network | none: taps are page-local, never emitted or persisted |
| (R2) Device storage | a per-uid onboarding flag `koko.onboarding.<uid>.seen`, no backend field (P10-A A), with a REG-206 entry |
| Copy | (R2) the AI line, now the R heldCopy `legal.aiDisclosure.short` with no import of `legalCopy.ts` (P10-E A); the step lines (R); the rim words (R) |
| Consent | (R2) a `reservedPlace` that renders nothing in app builds, with inert outlines in the lab only (items 74 and 75). Its existence is DEC-066, still to be recorded. |
| Fonts | Bellefair for voice, Heebo for UI |
| Marks | none |

## 2. MUST

- **M1 · CMP-079.** No OS permission request, and no Health Connect, BLE or `NativeModules` entry point anywhere in P10's closure. The AST guard needs a planted file. P10 is never the target of Health Connect's onboarding or rationale intents (`mobile/KokonadaHealth/android/app/src/main/AndroidManifest.xml:86-107` targets PermissionsRationaleActivity only).
- **M2 · CMP-086.** No step line, rim word, AI line or asset states a misleading or clinical health claim, or a capability the product lacks.
  - Source: Play Health Content and Services, "We don't allow apps with health and medical related functionalities that are misleading or potentially harmful", and "misleading health claims that contradict existing medical consensus".
  - Source: Play Deceptive Behavior, apps must not "misrepresent their functionality, or claim impossible features".
  - Step 3 ("Each time, Kokonada tunes the music to your points.") and every "music" claim are true only once a music provider is ruled and live at the cutover (DAN-135; Spotify dormant, item 34). They stay held until then. (R2) STILL OPEN, truth-gated (charter §6).
- **M3 · CMP-134 and CMP-109.** The AI line names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1.
  - (R2) **CLOSED** by DEC-195 P10-E A and charter §3: one never-collapsing heldCopy key, shared with P11, no `legalCopy.ts` import, text per item 38 at M4, entering only with the new interface (item 77). G5 re-clears the approved sentence against II.1 and M2.
- **M4 · CMP-037.** No real artists, tracks, covers or sound anywhere on P10, in the lab, or in its captures.
- **M5 · CMP-015.** No sound, earcon or audio layer. Haptics only. (R2) Through `ports/onboarding.ts` `haptics`, never `playbackServices.ts`.
- **M6 · CMP-027 and CMP-094.** P10's style does not suggest the app is for children. Source: Play target audience, apps whose listing elements suggest child appeal "may" be rejected; "youthful animation and young characters" are named. The Abyss direction is accepted. This is re-checked at P13 for store art.
- **M7 · CMP-098, with items 58, 74 and 75.** The lab's reserved consent place has no tappable choice controls: no button role, no press handler, no focus, and the "RESERVED · not final" tag. In app builds it renders nothing and takes no space.
  - (R2) **CLOSED** by items 74 and 75 and charter §0.3 and §3 Consent place. Inert outlines are allowed in the lab only, the plate stays inert while they show, and the place does not block navigation.
- **M8 · CMP-122, the voice face.** No step line or rim word in the voice role, in EN or HE, contains U+05F4 or any code point missing from Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`).
  - (R2) **CLOSED in plan** by charter §0.3, §3 and §11 Jest.
- **M9 · CMP-110.** The AI line, pinned and present on the first frame, and Skip are never under a system bar at any font scale (Android 16 edge-to-edge).
  - (R2) **CLOSED in plan** by charter §11, the AI line and Skip at 2.0 on API 36. Evidence owed.
- **M10 · CMP-141 and X1-B.** Lab files go only under `mobile/KokonadaHealth/src/design/lab/pages/P10/`. The same static test and OPS-506 apply as for P1.
  - (R2) **CLOSED in plan** (charter §0.2). Proof at G13.

## 3. MUST NOT

- **N1.** None of these: an age question, a consent control, a body reading, an estimate or confidence number, "reads your mind", or a clinical or predictive label (CMP-086).
- **N2.** No consent grant is recorded by any build before the final text (ruling 9), or in production before the cutover (rulings 12 and 17).
- **N3.** No analytics and no shader-failure report. DEC-065 (`docs/design-v2/DECISIONS.md:98`) is OPEN at I; the M1 ruling "no report" must be recorded (T9). (R2) STILL OPEN (charter §0.8, §8).
- **N4.** No release build reaches anyone but the owner while §8's HALT is open.

## 4. Open questions

- **OQ-1 (owner, T9).** DEC-066 for P10, the reserved place's existence. (R2) STILL OPEN as a T9 record. Items 74 and 75 settle how it renders, and that it does not block navigation.
- **OQ-2 (the AI line).** (R2) **CHANGED.** Item 38 fixes the meaning: one sentence true for all, that the AI chooses music from the points marked, also infers the state when there is health data, and can be wrong. Item 77 fixes when it enters. Still owed: the exact text at M4 with (c), and G5's check that the health clause stays conditional, because onboarding runs before any health consent.
- **OQ-3.** DAN-135, the music provider, decides M2's step 3. (R2) STILL OPEN.

## 5. Locked strings

`onboarding.continue`, `.begin`, `.skip` and `.pager.a11y` are N and carry no compliance lock. No provider name appears on P10.

## 6. Reserved slots

- `onboarding.step.1.line`, `.2.line` and `.3.line` (heldCopy);
- the shared `plate.rim.*` and `plate.a11y.*` keys (heldCopy, classified at P2's G1);
- (R2) `legal.aiDisclosure.short` (heldCopy, never collapsible, shared with P11);
- the consent place (reservedPlace; inert outlines in the lab only, M7).

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Permissions | COMPLIANT (M1), with the planted guard |
| Copy | (R2) COMPLIANT in plan (M3) |
| Step 3 | held, truth-gated (M2) |
| Consent place | (R2) COMPLIANT (M7; items 74 and 75) |
| No real content or sound | COMPLIANT (M4, M5) |
| Style | COMPLIANT (M6) |
| Voice guard | (R2) COMPLIANT in plan (M8) |
| Edge-to-edge | (R2) COMPLIANT in plan; the API 36 evidence is owed (M9) |

## 7a. (R2) Status of my round-1 items

- **G1 items:**
  - M1, M4, M5 and M6 COMPLIANT.
  - M2 STILL OPEN (truth gate).
  - M3 CLOSED (P10-E A).
  - M7 CLOSED (items 74 and 75).
  - M8, M9 and M10 CLOSED in plan.
  - N3 STILL OPEN (T9).
  - OQ-1 STILL OPEN (T9 record only). OQ-2 CHANGED. OQ-3 STILL OPEN.
- **G5 items:**
  - P10-C1 CLOSED (charter §3, §6).
  - P10-C2 CLOSED (charter §3 Consent place).
  - P10-C3 CLOSED in plan.
  - P10-C4 CLOSED in plan (§11).
  - P10-C5 CLOSED in plan (§0.2).

## 7b. (R2) New findings

None on P10. The P1 R2-2 HALT-list gap applies to P10's CMP-086 too.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P10

**CMP-086** (`docs/design-v2/registry/INDEX.md:188`), its open half on P10's copy. The v1 "read confidence" surface is retired (`mobile/KokonadaHealth/src/experience/pulse/__tests__/PulseScreen.test.tsx:190`); UI-020's half stays with P2 and P8. On P10 it closes at the cutover when three things are true:
- the step lines, rim words and AI line show the owner-approved text (ruling 14);
- each music or inference claim is true on the cutover head with the ruled music provider (DAN-135);
- G12F's captures show that exact text.

Compliance re-issues the status line. No other HALT is on P10. (R2) STILL OPEN.

## 9. Carried to G5 and G12

- the AST guard's planted-file output, and (R2) `shadow.p10Closure`'s consent-module ban;
- the copy table against M2 and M3, and (R2) the item-38 sentence at M4;
- the AI line at 2.0 on API 36, at 4.5:1 over the worst field frame, and the inert lab outlines;
- the Garmin notice: N/A.

VERDICT P10 (R2): APPROVE @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e, as a brief. Every G1 and G5 NEEDS CHANGE item is absorbed, and CMP-086 stays listed. The batch-level R2-2 still applies.
## regulatory-researcher
# P10 · Onboarding: regulatory G1 brief, round 2
(R2) Input SHA 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · charter at G 45a6c79 · prepares, never decides.

## R2 · Disposition of round-1 items
| Item | Status | Closed by, or what remains |
|---|---|---|
| P10-M1 (the AI line as an R heldCopy slot, one constant) | CLOSED in charter; CHANGED by item 77 | §3 `:62-67`. The new line enters only with the new interface; v1 keeps `legalCopy.ts:15` until the cutover. [CUTOVER-BLOCKING: its approved text] |
| P10-M2 (first frame; budget) | CLOSED in charter | EN ≤ 140, HE ≤ 150 (`:66`); the evidence is `:122-123` |
| P10-M3, M4, M5 | STILL OPEN (standing rules) | DEC-065 is still OPEN (`DECISIONS.md:98`) |
| P10-M6 (REG-206 for the onboarding key) | CLOSED in charter | `:46`; the entry is owed under DAN-032 |
| P10-N1 to N4 | STILL OPEN (standing rules) | step 3 is truth-gated at M4 (`:100`) |
| P10-Q1 = F-R3 (the empty reserved place) | CLOSED | item 74; charter `:70-71`, P1 §0.3 `:53` |
| P10-Q2 = F-R5 (v2 constant or a v1 change) | CLOSED | item 77; P11 charter `:160` |
| G5 P10-1, P10-2 | CLOSED in charter | — |
| G5 P10-4 (lab outlines) | CLOSED | item 75; charter `:72-73` |
| G5 P10-5 | CLOSED | item 74 |
| G5 P10-6 | CLOSED in charter | `:46` |
| The pivot (BE-264 with the cutover) | STILL OPEN [CUTOVER-BLOCKING] | item 37 |
| DEC-066's existence for P10 | STILL OPEN (T9) | P1 §0.8 `:132`; DEC-066 at `DECISIONS.md:99` reads "P10 not ruled" |

(R2) New findings: none.
- The charter carries items 74, 75 and 77 faithfully.
- P10 shows no consent control, so items 58, 61, 79 and 80 do not reach it.
- Note: `docs/design-v2/pages/B1/P10/row.md` still says "a reserved slot for an age step". The charter names it (`:5`). Amending it is J16, owner (a), and has no regulatory effect.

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
- The AI line changes at the cutover with F3-B (rulings 9 and 15). (R2) v1 keeps its own line until then (item 77).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | Consumer Protection Law s.2 (truth of use and benefit) | the step lines and the AI line | REPRODUCTION |
| IL | PPL s.11 | none on P10: the taps stay in page state, never written or emitted (charter: "never written, emitted or persisted") | REPRODUCTION |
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
  - (R2) Item 77: the new constant exists only in the v2 interface. v1's `AI_DISCLOSURE_SHORT` (`mobile/KokonadaHealth/src/legal/legalCopy.ts:15`), and its uses in `ONBOARDING_LEGAL_LINES` and `PULSE_LEGAL_LINES` (`:35-40`), stay until the cutover retires v1. No v2 build falls back to `legalCopy.ts` (charter `:38`, `:63`). [CUTOVER-BLOCKING]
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
  - (R2) In app builds it renders nothing and takes no space (item 74). In the lab its outlines are inert, with no role, label, action or focus, and are marked "RESERVED · not final" (item 75).
- P10-N3 (REG-057): the CTA's tint comes only from the person's own local placement, never from an inferred state.
- P10-N4 (CMP-079): no permission request.

OPEN (the owner's)
- (R2) P10-Q1 and P10-Q2 are closed (items 74 and 77).
- (R2) DEC-066's existence for P10 needs recording (T9); items 74 and 75 rule only its rendering.

## 5. BRANCH MAP
- (R2) **P10-Q1:** item 74 took branch (b). P10 enters navigation with the place empty, and the owner's ruling is recorded.
- **The pivot:**
  - BE-264 lands with the cutover: item 38's sentence is true;
  - it slips: the "with health data" clause is false (REG-217), and the line or the cutover waits (ruling 14's logic; the owner's).

## 6. REGULATED SLOTS (OPS-522)
| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| `legal.aiDisclosure.short` (item 38) | AI transparency; truth | R; budget EN ≤ 140, HE ≤ 150 | yes |
| `onboarding.step.1.line`, `.2.line`, `.3.line` | truth; health claims | R | yes |
| `plate.rim.*` and the shared P2 keys | REG-031 (open); REG-057 | R (P2's) | yes |
| `onboarding.plate.hint`, `.continue`, `.begin`, `.skip`, `.pager.a11y` | none found | N | no |
| the DEC-066 reserved place | ruling 12; (R2) item 74: does not block | `reservedPlace`, renders nothing | listed, for completeness |

PROPOSAL for the AI line (item 38), EN / HE, not approved:
- EN: "An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong."
- HE: "בינה מלאכותית בוחרת מוזיקה לפי הנקודות שסימנת, ואם שיתפת מידע בריאותי היא גם מעריכה את המצב הרגשי שלך; היא עלולה לטעות."
- Its truth is checked at M4 against the selection pipeline (history and learned taste also shape the choice: OD-4 round 7; item 46).

## 7. LOCKED STRINGS
- The AI line's content (item 38). Its wording is not locked until M4.

## 8. T9
- DEC-066 for P10, OPEN: M1's reserved slot is unrecorded.
- DEC-065, OPEN: M1's "no report" is unrecorded.
- (R2) DEC-190 OD-15 is refined by DEC-194 item 38, which is recorded at I: CLOSED.
- DEC-087, OPEN (non-legal).
- DEC-174 and DEC-025 are DECIDED.

## 9. THE COUNTER-CASE
- **The argument:** P10 processes nothing, so neither the AI line nor Art. 50 has anything to attach to on this page.
- **What it must overcome:** the owner placed the line here as product policy (item 38; QA-126), and any statement the page shows must be true ([IL-CPL]; REG-217). So the duty is truth, not Art. 50.

## 10. UNRETRIEVED
- The AI Act OJ text. It would settle Art. 50's exact wording. EUR-Lex, in a browser.
- The Authority's AI guidance. It would settle Israel's expectations for AI notices. gov.il.

## 11. QUESTIONS FOR COUNSEL (the owner)
(R2) None new. DEC-066 and DEC-065 need recording (covering note question 5 covers how indexes are updated).

## 12. WHAT I AM NOT SAYING
- Not that the taps are, or are not, health data (REG-031 stays OPEN).
- Not that Art. 50 attaches to P10.
- Not that the proposal is approved.
## resilience-auditor
P10 · onboarding (three plate steps, the AI line, the reserved consent place; no age stage) — resilience constraint brief, round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e (round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 38 and 77 (the AI line: one sentence, the new interface only), 74 and 75 (the reserved place renders nothing in app builds; inert outlines in the lab only);
- DEC-195 P10-A A, P10-C, P10-E A, FY-6, the CTA wiring;
- P10 charter §1 merge precondition (13635c2 before G7).
- Round-1 inputs stand: F10D ruling 6b, F10D ruling 9, F10A F1 and F5.

STATE MATRIX
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| — | loading: entry from P11 or boot | the route fade brings the whole page with the AI line; no separate fade (QA-126) | AiDisclosure test |
| QA-087 | empty: step 1, 0 beads | rest glow only; hint; CTA hidden | page test |
| QA-087, QA-090 | partial: 1 bead, 3 beads, a 4th tap evicts the oldest, remove the latest | page-local taps only; at most 3; only the latest removable; screenToCircumplex unchanged | shadow.p10Closure + behaviour test |
| RA-128 | list path (PlateEntry → EmotionListSheet; (R2) FY-6: the only path) | the same onPlace and the same cap of 3; back closes the sheet before stepping back; Sheet teardown parity | page test |
| RA-42 | error: KV write of the seen flag fails | completes in memory, shows again next launch, no UI | onboardingPersistence.test.ts |
| QA-072 | error: field builder throws | FieldFallback; (R2, at I) the CTA starts in fallback: one tap shows Continue, Begin completes; no report call | page test with forced fallback |
| RA-122 | (R2, items 74 and 75) consent place | app builds: renders nothing and takes no space, whatever `__DEV__` is; lab: inert outlines (no role, label, action or focus) marked "RESERVED · not final", the plate inert while they show; no consent module | shadow.reservedPlace; shadow.p10Closure |
| — | stale: a seen flag of another uid | ignored (C8 per account) | accountOnboarding.test.ts |
| — | offline | needs no network; emits nothing | behaviour test: FakeSocketServer.received [] |
| — | slow: JS loaded | a late bead exit is compressed, never skipped; (R2) its source arrives only with 13635c2 (charter §1 precondition) | Bead tests in the hero group |
| QA-010, QA-018 | reduced motion / blur / background | (R2, at I) `active = focused && appActive` on FieldView's real prop; still tier: a fixed clock at 11 000 ms, no running frame loop; blur → 0; background → 0 | motion fake on the real `active`; G11P Perfetto |
| QA-035 | battery saver | low tier; an unanswered power-save reads 'low' | motion fake |
| QA-013 | 200% font | step line ≤ 4 lines; content scrolls between fixed rows; no truncation props on the step line, AI line, hint or CTA; (R2) the AI line at its budget (EN ≤ 140, HE ≤ 150) does not move the plate | static check; G11e P10-D on API 36 |
| QA-088, QA-110 | RTL | the plate root stays LTR; 4 quadrants plus the centre equal LTR (toStrictEqual); the gesture half is never claimed from the proxy | jest half; G11P Hebrew-locale phone |
| — | width 320 / large | the 560 column; the plate scales by the short side; the plate centre pixel-equal across steps | G11e P10-N, P10-W |
| QA-086, QA-103 | back | (R2) first closes an open sheet; steps 2–3 go to the previous step and keep the beads; step 1 exits with no sign-out; BackHandler subscriptions back to baseline on unmount | page test |
| (R2) | haptics | through `ports/onboarding.ts` `haptics: PlateHaptics` only; the lab injects a recording fake; the page never reaches playbackServices | shadow.p10Closure |

FAILURE MODES
- RA-38 S1 EXPOSED · (R2) CLOSED (C8; P10-A A; the legacy key deleted only in firstBoot.ts, P10-C). Pin: shadow.v1OnboardingPersist (R24:661-765, unchanged).
- RA-39 S1 · (R2) CLOSED in charter (§3 Beads). Pin owed: shadow.p10Closure and the behaviour test (QA-172(p)).
- RA-40 S1 · (R2) CLOSED in charter (§5). Pin owed: shadow.p10Closure.
- RA-41 S1 · (R2) CHANGED. FieldView's `active` input exists at I (m/src/design/v2/field/FieldView.tsx:106,121) and gates every frame (`:258`, `running = drawing && active && (tier !== 'still' || awake)`). P10 passes `active = focused && appActive` (charter §3). The still tier is handled inside FieldView. Pin: motion-fake tests bound to the real prop (still, blur, background, tier change → 0 callbacks); G11P.
- RA-42 S2 · STILL OPEN (the state is in charter §4). Pin: onboardingPersistence.test.ts with the real SecureStore over a throwing backend.
- RA-43 S2 · STILL OPEN. Fix: dumps with the field paused; record dumpMode in the manifest.
- RA-48 S2 · (R2) CLOSED by X-LTR A (P1 charter §0.2).
- RA-122 S2 · (R2) CLOSED by items 74 and 75 (charter §3). (R2) Pin re-cut: the place's lab mode comes from a provider the lab root mounts, never from `__DEV__`. Otherwise a debug app build would draw the outlines in navigation. Pin: shadow.reservedPlace (below) plus shadow.p10Closure (consent modules banned).
- RA-126 S2 · (R2) CLOSED (§3 AI line: one key with no state input, shared with P11; §11 jest). Pin: rendered under every fake-port combination → identical text and node.
- RA-128 S2 · (R2) CLOSED (§3, §7, §11 jest).
- RA-129 S1 EXPOSED · (R2) CLOSED @ m/src/design/v2/field/FieldView.tsx:27-30,263-282 at I (F1's JS ledger runs in fallback). The charter absorbs it (§3, §4, §11). Pin owed: "forced fallback: one tap shows Continue; Begin completes".
- RA-150..RA-153 · (R2) CLOSED (charter §1 precondition, §3, §4, §7, §11).

STRESS CASES
- A seeded tap storm of 60 taps in 3 s → at most 3 beads; the CTA changes ≤ 5 times and flashes ≤ 2 times per second (DEC-174); a late exit compressed, not skipped (after 13635c2); 0 packets to the socket fake; (R2) haptics only through the injected port.
- Tap, blur, background and return mid-crossfade → 0 frame callbacks while not focused; no dt jump (frameDt clamp).
- A tier change full → still → full mid-life → teardown and re-arm without leaking a frame callback.
- A KV write failing on Begin → onboarding completes in memory; the next launch shows it again.
- Back pressed 10 times fast on step 3 with the sheet open → the sheet closes, then steps 2, 1, then exit; no sign-out; the beads kept on 2.
- Font 2.0 at 320 dp with the lab outlines on → content scrolls; the plate centre fixed.
- Field builder throws on the first frame → fallback, the CTA works, no report call.

RED-FIRST TESTS
1. shadow.p10Closure.test.ts (unchanged; P10/brief.md:272-368).
2. The behaviour half of RA-39/RA-128 (taps and list placements → received [], only the seen key written).
3. RA-41 / QA-010 / QA-018 with the QA-046 motion fake, bound to FieldView's real `active`.
4. AiDisclosure per RA-126 (QA-126).
5. CommitCTA under a seeded storm (state machine only; pixels are G11P).
6. RA-42 and RA-38: markSeen for a uid that is no longer current never changes the route.
7. Back per the matrix; BackHandler subscriptions to baseline (QA-086, QA-103).
8. QA-088 jest half with the platform fake's isRTL.
9. Font 2.0 static check (QA-013).
10. RA-129 forced-fallback page test.
11. (R2) shadow.reservedPlace.test.ts (below).
12. (R2) The voice-role guard over the step lines and rim words (no U+05F4).

EVIDENCE PLAN (DEC-192)
- jest: items 1–12.
- G11e at B1 (the lab):
  - S1, S1b, S2, S3 ★; P1, P3, E; C;
  - F at full, low, still and fallback, and (R2) the forced fallback with the CTA;
  - D (the AI line and Skip at 2.0 on API 36) ★; R ★ with an LTR capture to compare (X-LTR);
  - K (the lab outlines); L; N; W;
  - filmstrips normal and reduced, and (R2) the late-exit filmstrip after 13635c2;
  - taps via `adb shell input tap` at the 4 quadrant points; dumps with the field paused.
- G11P only: the field, ring, dither and never-red over the live field; Perfetto frame timing; QA-088 on a Hebrew-locale phone; 0 Skia frames over 10 s while still or blurred.

FALSE-GREEN TRAPS
- RA-40's import-only walk.
- RA-41 with `active:true` hard-coded.
- RA-42's throwing KV, a path production never takes.
- RA-43's still-tier dumps.
- The gesture proxy (QA-110), the Skia stub (QA-108), and any "full" capture taken before F3.
- plateReadingOrder.test.tsx models Android in jest; the order is proven only by a device dump.
- (R2) A reservedPlace test run with the lab provider mounted proves nothing about app builds.

PROPOSED TESTS (P10) — m/src/__tests__/ (plus shadow.v1OnboardingPersist from R24:661-765, unchanged, and shadow.p10Closure at P10/brief.md:272-368, unchanged)

=== shadow.reservedPlace.test.ts ===
// B1-RA-122 · DEC-194 items 74 and 75. A reservedPlace renders nothing and takes no space outside the lab, whatever
// `__DEV__` is; inside the lab it draws inert outlines only (no role, label, action or focus). RED until the F10
// ReservedSlot lands. Only the bindings may adapt: the component's module, its props, and the lab-mode provider.
export {};

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ReservedSlot } from '../design/v2/components/ReservedSlot/ReservedSlot';
import { LabModeProvider } from '../design/v2/components/ReservedSlot/labMode';

function mount(el: React.ReactElement): TestRenderer.ReactTestRenderer {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => { r = TestRenderer.create(el); });
  return r;
}
const place = () => React.createElement(ReservedSlot, { kind: 'reservedPlace', id: 'p10.consent' });

describe('shadow · B1-RA-122 · the reserved consent place', () => {
  it.each([true, false])('outside the lab (__DEV__ %s): no node at all', (dev) => {
    const g = global as any;
    const was = g.__DEV__;
    g.__DEV__ = dev;
    try {
      expect(mount(place()).toJSON()).toBeNull();
    } finally {
      g.__DEV__ = was;
    }
  });

  it('inside the lab: outlines with no role, label, action or focus', () => {
    const r = mount(React.createElement(LabModeProvider, { value: true }, place()));
    const nodes = r.root.findAll((n) => typeof n.type === 'string');
    expect(nodes.length).toBeGreaterThan(0);
    for (const n of nodes) {
      expect(n.props.accessibilityRole).toBeUndefined();
      expect(n.props.role).toBeUndefined();
      expect(n.props.accessibilityLabel).toBeUndefined();
      expect(n.props.onPress).toBeUndefined();
      expect(n.props.focusable).not.toBe(true);
      expect(n.props.accessible).not.toBe(true);
    }
  });
});

STABILITY: Read at I, not run. Holding at I: FieldView's F1 fallback starts and its F5 `active` gate (m/src/design/v2/field/FieldView.tsx:27-33,102-121,258-282), the component-level closure guard for PlateTouch and PlateEntry, the field clock's clamp and pause laws, and v1's persisted onboarding flag (R24 pin). Owed before G7: 13635c2 merged (charter §1). No blocker.
