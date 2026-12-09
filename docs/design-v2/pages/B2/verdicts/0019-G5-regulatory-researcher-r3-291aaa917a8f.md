B2/B3 PK round 3: the regulatory researcher's G1 round 2 (a full replacement section per page) and G5 round 3 (delta only, DEC-194 item 136).

Inputs: B2 at `291aaa917a8f4187deb8b0cc4c1c66dff503cb91` (`C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2`) and B3 at `54010c1e93ea4e708765d84e9ce55c53c0524e25` (`C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3`). I read `docs/design-v2/pages/B2|B3/P*/{charter,spec,brief}.md`, `gates.json`, `verdicts/0010`/`0012` (my round-2 G5) and `verdicts/0013`/`0014` (the round-3 edit lists; they are the same text in both batches). Rulings come from `C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records/docs/design-v2/decisions/{DEC-194 (items 108–140),DEC-201,DEC-203}.md` and that worktree's `TASKS.md` (OPS-587 to OPS-608).

I have no shell. So I could not confirm that either worktree's HEAD equals the SHA I was given. I checked by content: every round-3 EDIT I sampled is present in the committed files. Code is cited from the batch worktrees at their HEADs.

No statute or guidance was fetched this round. Every source keeps the status it had on 2026-11-24/25: Israeli texts REPRODUCTION, GDPR articles RETRIEVED, the AI Act Art. 50 Commission page RETRIEVED, and U1–U12 UNRETRIEVED.

I prepare and the owner decides, in counsel's place (DEC-190). BRIEFED is not APPROVE.

**What "blocking" means here (the round-2 definition):** a finding that changes what the lab-only build does on fakes, meaning its state machine, a marker rule, or an N or N·G5 string. Every other finding is a TASKS row, for M4, G12F or a code PR.

=== BEGIN B2/P2 G1 brief-regulatory ===
# P2 · Session (selection and Genesis) · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

This brief replaces my round-1 section. It was written against the round-3 charter and spec, and against DEC-194 items 108–140, DEC-201 and DEC-203 (#317, not yet on main).

## 0. B2 common part (P3, P4 and P7 take this in by reference)

### 0.1 In force now / applies from
- **Today (2026-11-28).**
  - Production holds only the owner's account.
  - B2 is lab-only, on fakes.
  - Every line below binds from the first build that reaches another person: the cutover build with M4, about 2026-12-18 (items 16 and 37).
- **Israel (the v1 market, item 26).**
  - The Protection of Privacy Law as amended by Amendment 13 has been in force since 14 Aug 2025. Status: REPRODUCTION; the enacted text is UNRETRIEVED (U4).
  - The Consumer Protection Law s.2 (REPRODUCTION).
  - The Medical Equipment Law (REPRODUCTION).
  - The Transfer Regulations 2001 (REPRODUCTION).
  - The PPA's AI guidance exists as a draft only (UNRETRIEVED, U3).
- **EU (build standard only, item 49).**
  - AI Act Art. 50(1), (3) and (5) apply since 2 Aug 2026 (Commission page, RETRIEVED 2026-11-24).
  - The Art. 5 points added by the Digital Omnibus apply from 2 Dec 2026. Which points they are is UNRETRIEVED (U2).
  - Annex III 1(c) applies from 2 Dec 2027. That is a plan, not a live exposure.
  - GDPR Arts 5, 7, 9, 13 and 25: RETRIEVED (carried).
- **UK and US: not engaged.** This rests on item 27, which item 107 records as the owner's own unverified statement. If it is wrong:
  - the HBNR (16 CFR 318.1(a), RETRIEVED) attaches on any US citizen or resident;
  - the GDPR and the AI Act attach on any tester located in the EU.
- **Live exposure before the cutover: lane PR L1 on main.**
  - L1 changes when the owner's own heart rate leaves his phone (item 124; FK-B2-1, see G5).
  - That reaches only the owner's production account.

### 0.2 Jurisdiction matrix
| Market | Instrument | Test | v1 status | Source |
|---|---|---|---|---|
| Israel | PPL s.3 (special-sensitivity health information), s.11 notice, ss.13–14 rights | the controller's seat; a business purpose | attaches at the cutover | REPRODUCTION |
| Israel | Consumer Protection Law s.2 | a "עסקה" (open, REG-262) | applies to copy | REPRODUCTION |
| Israel | Medical Equipment Law | the marketed purpose | P4 and P7 copy | REPRODUCTION; the medical-devices division's software guidance is UNRETRIEVED (U8) |
| Israel | Transfer Regulations 2001 | personal data sent abroad | the backend region and the model provider (REG-257; item 40) | REPRODUCTION |
| EU | GDPR; AI Act | Art. 3(2); Art. 2(1) | build standard only | RETRIEVED / REPRODUCTION |
| US | HBNR; FTC Act s.5; WA MHMDA | residence or citizenship; commerce; Washington consumers | not engaged on item 27 | RETRIEVED / registry / UNRETRIEVED (U6) |

### 0.3 The pivot for B2, this round
**Is every heart-rate send that the B2 build performs inside item 124's rule ("only while Live is on, or on a heart press") and RA-109's rule (the effective Live mode needs `availability==='ready'`, owner-confirmed by item 135)? And does it stay inside them in every intermediate state between merges?**
- This is a question of fact and mechanism, and G12F answers it against the head.
- The one place where it is not yet answered is FK-B2-1, the interim push demand between L1 and C-P2-3 (see G5, RR-B2R3-1).

### 0.4 Obligations that attach regardless (Israel v1 and EU grade; actionable now)
- **A1. No health-effect or treatment claim.** REG-070, REG-075, REG-208, REG-218, REG-226, REG-227, REG-260, REG-262.
- **A2. No overclaimed accuracy.** Confidence is one word, never a number (REG-071, REG-209, REG-219).
- **A3. Inferred states read as Kokonada's reading.** Explain lines describe the music (REG-082, REG-213; GDPR Art. 5(1)(d)).
- **A4. No condition, prediction, drift or alarm words.** Server strings pass a closed map that fails closed (REG-076 to REG-078, REG-081, REG-083).
- **A5. Health data is used or shown only under a current grant.**
  - The server enforces it: BE-264 and BE-266 before any non-owner build (item 108), and C-P7-1.
  - The client fails closed (REG-026, REG-250; Art. 9(2)(a)).
- **A6. No inferred state changes any control** (REG-057; DEC-141).
- **A7. Every user-facing statement is true of the code at the build it ships in** (REG-217; Art. 5(1)(a); Consumer Protection Law s.2).
- **A8. Mood-only is a full, equal product,** with no re-prompt and no dead end (REG-036, REG-041).
- **A9. No vital in a client log, analytics or device storage** (QA-096, QA-097).
- **A10. The AI line is the held key `legal.aiDisclosure.short`** (REG-005, REG-008, REG-009, QA-126).
  - It sits on the first frame, untinted, never in a live region, at 4.5:1 or more, and is not clipped at 2.0.
  - It is inside the health-consent hash and locked to the consent version (items 115, 120 and 139). No page may reword it for its own reasons.
- **A11. No real grant from a placeholder build.** Agree is tapped only after the final text, on the emulator (item 114).
- **A12 (new).** **When heart rate leaves the phone is the owner's rule, and every intermediate state honours it.**
  - Heart rate is sent only while the effective Live mode is on (`stored ∧ foreground ∧ availability==='ready' ∧ lane armed ∧ grant current ∧ ¬owedWithdrawal`), or once on a heart press (items 124 and 135; DEC-201 RA-109; DEC-203 AG4-B3-11).
  - The Health Connect history sync is outside this rule and runs under the health consent (item 130).
- **I1–I5 (Israel).**
  - Health is special-sensitivity information (s.3).
  - The s.11 notice covers purpose, controller, recipients, voluntariness and rights.
  - The policy is published before the cutover (items 15 and 16).
  - The transfer route (REG-257).
  - Hebrew twins of every legal line before navigation (items 10, 14 and 73).

### 0.5 Counter-case (the strongest argument against exposure, and what it must overcome)
- **C1. Israel only, so no foreign law applies.**
  - It must overcome: item 107 (the statement is unverified); no Play country list exists yet (item 29); and the HBNR's citizenship test (318.1(a)).
- **C2. The engine is not an emotion recognition system.**
  - It must overcome: Art. 3(39) tests what is inferred; the taxonomy has an `emotional` domain; and C(2025) 5052 para 251 lists heartbeats among behavioural biometrics. REG-001 moves only the EU calendar.
- **C3. It is wellness, not medical.**
  - It must overcome: the intended purpose is read from the maker's own statements, and P4 and P7 copy is where such a statement would sit.
- **C4. On-device display is not processing.**
  - It must overcome: the PPL and GDPR definitions include use by the controller's software.

### 0.6 T9 at this HEAD
- **DEC-039, DEC-072, DEC-074, DEC-080, DEC-087 and DEC-089 are OPEN.** Every line that presumes one fires T9.
- **Items 108–140 are recorded only on #317,** which is not on main.
- **Charter §0.8 cites #317 as "items 108–135".** It omits 136–140. Item 137 bears on P4 and §0.8 itself (RR-B2R3-2, RR-B2R3-8).

### 0.7 Unretrieved (unchanged; what it would settle; the cheapest route)
- **U1.** The Art. 50 Guidelines PDF. It settles REG-006, REG-008 and REG-012. Route: open it in a browser.
- **U2.** The OJ texts of Reg. 2024/1689 and the Digital Omnibus. Route: EUR-Lex.
- **U3.** The PPA's draft AI guidance. It settles REG-259.
- **U4.** Amendment 13 as enacted. Route: Reshumot.
- **U5.** The FDA General Wellness text. Route: its official guidance page.
- **U6.** RCW 19.373. Route: the Washington Legislature's official code site.
- **U7.** MDCG 2019-11 rev.1. Route: the Commission's medical-devices guidance page.
- **U8.** The Israeli medical-devices software guidance. Route: the Health Ministry's medical-devices division site.
- **U9.** EDPB 03/2022. Route: the PDF on the EDPB site.
- **U10.** EDPB Guidelines 2/2019 on Art. 6(1)(b), the personalisation section. It is moot in v1: no listening-event learning runs (items 117 and 122; CA-B2-17).

## 1. P2 facts at this HEAD
- **The phone's stored Live preference defaults to off.**
  - `koko.liveMode` initialises to `false` (`mobile/KokonadaHealth/src/experience/generate/liveModeStore.ts:25`).
  - A test pins it (`.../generate/__tests__/liveModeStore.test.ts:13-14`).
  - This closes round 2's unverified point.
- **The round-3 spec states the send rule as item 124 rules it** (spec line 14; charter C-P2-3 and C-P2-4, EDITs 11 and 16).
- **The charter's contract lines still say "the heart rate goes only to choose music"** (charter lines 61 and 227). That is item 116's wording. Item 124 itself records that what is sent is also stored and feeds the state estimate (RR-B2R3-3).

## 2. MUST
- **P2-M1. The AI line (A10).** It is pinned above the scroll region. P2 never rewords it.
- **P2-M2. The note exists only with a current grant.**
  - With the grant `none`: wiped at hydrate.
  - With the grant `unknown`: held, but never shown or sent (RA-112).
  - No packet carries a note without a current grant (RA-93).
  - Sources: REG-250; Art. 9(2)(a) and 5(1)(c).
- **P2-M3. The heart entry and Live appear only while `grant current ∧ lane armed ∧ availability==='ready' ∧ ¬owedWithdrawal`.** They show as presence, never as a number (A12; DEC-201 RA-109).
- **P2-M4. Sending follows A12.**
  - With Live off: no `/watch/hr` request and no `whr_` mint.
  - A heart press sends exactly one `request_heart_playlist` carrying `lane.oneShot()`'s value. With no value, it sends no number.
  - Pins: `shadow.heartNeedsGrant`, `shadow.liveHrSendsOnlyWhenLive`; capture P2-45.
- **P2-M5. A visible disclosure beside each sending control** (DEC-201 CA-B2-16, owner-confirmed by item 135).
  - `session.heart.explain` sits beside the heart button in heart mode, never only behind Options, and is never truncated at 2.0.
  - `session.live.explain` sits on the Live row.
  - Their wording, intent included, is the owner's at M4 (item 134).
  - Source: Consumer Protection Law s.2 (REPRODUCTION); EU grade Art. 13(1)(c) and 5(1)(a).
- **P2-M6. An owed withdrawal blocks every start and never names consent** (items 112, 119 and 126; DEC-201 RA-111).
  - The send is bounded by `T_timeout` (DEC-087 OPEN, T9).
  - A failure renders `session.failure.offline` or `.generic`, with the CTA as the retry.
  - The flag also gates More like this and end-of-queue (E-P3-3).
- **P2-M7. The field receives `stress:0, confidence:null`** (DEC-141).
- **P2-M8. Mood-only is whole.** No consent prompt and no nudge (items 58 and 114; REG-041).
- **P2-M9. Failure and progress lines come from closed codes only,** never from `message` (QA-146).
- **P2-M10. Live is off by default** (Art. 25(2) at EU grade; no preselection). This is already true in code (§1). Keep the test.

## 3. MUST NOT
- No state label, confidence or inferred tint (ADR-0005, ADR-0013).
- No therapy or "process" framing (REG-239, REG-244, REG-245).
- No work or study chips (Art. 5(1)(f), REPRODUCTION).
- No prompt timed by an inferred state (REG-017).
- No disclosure line that says or implies that turning Live off stops all processing. Storage and the estimate stay described in the policy and the consent text (item 124).
- No heart-rate send outside A12 in any build that reaches main, interim builds included (RR-B2R3-1).

## 4. Open questions
- **P2-O1.** The wording and intent of `session.heart.explain` and `session.live.explain` (item 134). The constraint: a 60-character slot cannot carry send, store and estimate. A layered notice works only if P5's document carries the rest (OPS-589).
- **P2-O2.** Does `session.note.helper` need to say that the AI reads the note, and that the note goes to the model provider abroad? Or do P5 and the policy carry that (RB2-R2-P2-2; REG-257)?
- **P2-O3.** FK-B2-1's interim (see the owner questions).
- **P2-O4.** REG-031: are taps health data? Still OPEN.

## 5. Strings
- **Held R:** `legal.aiDisclosure.short`, with its HE twin (M4).
- **R ▢:**
  - `plate.rim.*`, `placement.*`, `session.voice.*`;
  - `session.heart.action`, `session.heart.explain` (owner, M4), `session.live.*`, `session.live.explain` (owner, M4; the round-2 proposal is withdrawn);
  - `session.genesis.assembling`, `session.list.preset.*`.
- **N with a G5 condition:** `session.note.*`, `activity.*` (contexts, never states).
- **N:** the rest of spec §7.
- **Locked (compliance's):** GET SPOTIFY FREE, OPEN SPOTIFY, "Spotify".
- **Removed (r3):** `session.withdrawalOwed.*`, so no T11 key is added (RA-111).

## 6. Device storage (REG-206)
- `cold.emotion.<uid>`: wiped on `none`, held on `unknown` (RA-112).
- `koko.liveMode`: per device, default false; C-P2-3 forces it off on a uid mismatch.

## 7. NOT VERIFIED
- Whether the composition root can read `availability` in L1 (FK-B2-1).
- That the JS lane stops reading on the background edge on a real device (AG4-B3-12; capture P2-45 and P6's G11P item).
- Whether any `bio:affect:` path other than the one checked builds an estimate from taps (RB2-5, Info).

## 8. By market
- **Israel:** I1–I5, P2-M2, P2-M5, and the Hebrew AI line before navigation.
- **EU grade:** Art. 50(3) and (5), Art. 9(2)(a), Art. 25(2) (REG-058).
- **UK and US:** not engaged on item 27.

## 9. HALTs (compliance's, for `gates.json`)
- CMP-086, CMP-008.

**Pre-cutover legal conditions (not HALTs):**
- BE-264 and BE-266 (item 108);
- C-P2-6 (item 121);
- #317 on main (T9);
- every R slot final in EN and HE (M4);
- the policy published.

## 10. What I am not saying
- That P2 is compliant, or that any proposed wording is approved.
- That storing live readings is unlawful, or lawful.
- That taps are, or are not, health data.
=== END ===

=== BEGIN B2/P2 G5 r3 ===
# P2 · G5 round 3 (delta only) · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## Status of my round-2 findings
| ID | Status | Where it stands at this HEAD |
|---|---|---|
| RB2-R2-1 | CLOSED as a finding | Item 124 answered ש5. The spec withdraws the "While Kokonada is open" proposal (spec line 212) and adds `session.heart.explain` (lines 79, 210). Both wordings are the owner's at M4 (item 134). No TASKS row exists for them yet (RR-B2R3-5). |
| RB2-R2-2 | CLOSED in the spec; RESIDUAL in the charter | Spec line 14 states item 124's rule and names storage and the estimate. Charter lines 61 and 227 still assert "only to choose music" (RR-B2R3-3). |
| RB2-R2-P2-1 | CLOSED | Verified in code: `liveModeStore.ts:25` with `liveModeStore.test.ts:13-14`. Now P2-M10 in the G1 brief. |
| RB2-R2-P2-2 | STILL OPEN | `session.note.helper` is unchanged, and no TASKS row exists. The finding needs a new row. |

## Round-3 delta, checked
- **Clean, no finding:**
  - EDITs 1 and 11–18 (charter): the send gate, `lane.setPushDemand` and the armed verdict;
  - EDITs 13–14 and 23: the owed-withdrawal rendering with no consent wording;
  - spec EDITs 3, 4, 8, 10 and 23 (P2-45 send log).
- **EDITs 19, 31 and 34 (AG4-B2-01):** the list auto-opens once per session under a screen reader. This is an accessibility equaliser, with no nudge and no consent bearing. No finding.
- **EDIT 20 and spec EDITs 2, 12, 14 and 21:** the placement of `session.heart.explain` meets CA-B2-16. Its geometry is F-R3-1 (see RR-B2R3-6).

## New findings
- **RR-B2R3-1 · P1 · NOT lab-blocking; binds lane PR L1 before it merges · FK-B2-1 touches privacy.**
  - **What FK-B2-1 A does.** It injects "v1's Live preference ∧ foreground" as L1's push demand until C-P2-3 lands. That satisfies item 124's literal trigger.
  - **What it leaves out.** It omits `availability==='ready'`. The owner confirmed that rule as his own (DEC-201 RA-109, item 135), and DEC-201 records it as the privacy-protective reading. So in the interim, with Live on and the provider not ready, heart rate leaves the phone where the owner's rule says it should not.
  - **Reach:** the owner's production account only, on main, between L1 and C-P2-3.
  - **Branches:**
    - (a) the interim adds `availability==='ready'`, if the composition root can read it (NOT VERIFIED). Then it is mechanism only.
    - (b) the owner accepts the interim gap in his own words.
    - (c) L1 and C-P2-3 land together (FK-B2-1 B).
  - **Why it is not the orchestrator's:** under DEC-155 a fork that sets when health data leaves the phone is the owner's. FK-B2-1 needs his confirmation, or the conformed variant (a).
  - **Row:** NEW: "FK-B2-1's interim push demand omits RA-109's `availability==='ready'`; owner's or conform before L1".
- **RR-B2R3-2 · P2 · row · charter §0.8 (line 130) and P4 rest on item 125, which item 137 refines.**
  - Item 137 turns the Spotify taste model off now, by a code PR (`OPS-587`). The scribe's note reads it as: until that PR merges, the keys still show to the owner.
  - **Fix:** §0.8 cites item 137 next to item 125: the interim lasts until the code PR, then no one sees the two keys. Details are on P4.
  - **Row:** extend `OPS-587`.
- **RR-B2R3-3 · P3 · row · charter lines 61 and 227.** "The heart rate goes only to choose music" is item 116's wording.
  - Item 124 records storage and the estimate. Whether "only" stays is `OPS-589`, B3's row.
  - These are contract lines, not user copy, but A7 reads them as the single source copy is checked against.
  - **Fix:** cite `OPS-589` on both lines, and describe what happens rather than the purpose limit.
  - **Row:** extend `OPS-589` to B2/P2.
- **RR-B2R3-4 · P3 · row · spec line 14.** "The line beside each sending control says it sends" fixes an intent that item 134 reserves to the owner.
  - **Fix:** "beside each sending control there is a disclosure line (owner, M4)".
  - **Row:** the NEW row of RR-B2R3-5.
- **RR-B2R3-5 · P1 · row.** `session.heart.explain` and `session.live.explain` have no TASKS row, though item 134 puts both wordings at M4. The designer's covering note flags this too.
  - **Row:** NEW: "B2/P2 wording of `session.heart.explain` and `session.live.explain` at M4 (item 134). It must be true of item 124 (Live on, or a press) and of RA-109. Storage and the estimate are named in the line or in P5's document (layered; `OPS-589`)."
- **RR-B2R3-6 · P2 · condition on F-R3-1, which I read as non-legal.**
  - Either option keeps the line beside the button. The legal constraint is that a disclosure is never truncated.
  - Option A's band is sized "two lines at font 1.0", but the slot's budget is 4/5 lines at 2.0 (spec line 210).
  - **Condition:** the band grows with the font scale, or the layout reflows, so the line is never clipped. P2-14 at 2.0 proves it.
  - **Row:** none. F-R3-1's ruling carries it.
- **RR-B2R3-8 · P3 · row · charter §0.8 line 128.** "#317 records items 108–135" omits 136–140. Item 137 bears on B2.
  - **Row:** NEW, shared with RR-B3R3-1: "B2 §0.8 and B3 §0.9 list #317's items 136–140".

## Copy check (G5) at this HEAD
- **Cleared, no change:** the N keys as at round 2, and `session.genesis.*` and `session.failure.*` through VoiceText.
- **Not cleared (owner, M4):** `session.heart.explain` and `session.live.explain`.
- **Deceptive-pattern check:** no preselection (Live is off by default), no confirmshaming, no nudge and no false urgency. The auto-open does not steer a choice.

Verdict P2: BRIEFED. Blocking: none. RR-B2R3-1 binds L1 and is the owner's.
=== END ===

=== BEGIN B2/P3 G1 brief-regulatory ===
# P3 · Playing, Up Next and the strip · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

B2 common part: the P2 brief §0, by reference.

## 1. Facts
- **No playback reaches testers in policy v1.** Spotify is dormant for testers (item 34). Only the owner's link plays.
- **No listening-event model or emitter exists in v1.**
  - `playbackEvents.ts` is struck (spec EDIT 1).
  - A static guard bans `playback_event` and `track_skipped` (CA-B2-17).
  - Item 117 bars it for Spotify for good. Item 122 keeps it out of policy v1.
- **More like this runs SessionPort's commit path,** so the owed-withdrawal gate covers it (E-P3-3). End-of-queue calls are gated off in v2 (`autoContinue` false).
- **Outbound links carry no parameter** (item 111).

## 2. MUST
- **P3-M1. No health, mood or effect words in `playing.*`** (A1; Consumer Protection Law s.2).
- **P3-M2. Nothing plays on its own, and no inferred state drives playback** (CMP-034, REG-017).
- **P3-M3. No listening event is emitted in v1** (items 117 and 122). If a future provider is switched on, three things must come first: a record-of-processing entry (REG-059), a new policy version, and a consent check on `rewardDispatch` (RB2-R2-P3-2).
- **P3-M4. No AI line while P3 shows no state word and no receipt line** (QA-126).
- **P3-M5. Restriction copy never speaks for Spotify** (A7). "Some controls aren't available right now." (CA-B2-18).
- **P3-M6. `provider.beta` renders only from the Spotify adapter's view** (A7: true under item 34).

## 3. MUST NOT
- No visual synced to the music or to the heart rate (REG-016).
- No persistence of Spotify content.
- No item-bound link from a page.

## 4. Open questions
- **P3-O1.** Is a heart-shaped set played through Spotify a disclosure of health-derived data (OD-10(3); DAN-135)?
- **P3-O2.** REG-012 (Art. 50(1)): P2's line is the notice at the first interaction.

## 5. Strings
- **No R strings.**
- **N:** `playing.*` (P3-M1), `playing.coverFailed.body|retry`, `strip.coverFailed`.
- **Compliance words:** `provider.beta` (EN and HE).
- **Locked:** OPEN SPOTIFY, GET SPOTIFY FREE, "Spotify".

## 6. Device storage
None.

## 7. NOT VERIFIED
- The SDK's pause/play restriction field (E-P3-4). That case is lab-only.

## 8. By market
- **Israel:** Consumer Protection Law s.2.
- **EU grade:** Art. 6(1)(b), which is moot in v1 (U10).

## 9. HALTs (for `gates.json`)
CMP-008, CMP-022, CMP-138, H-B2-1, CMP-018.

## 10. What I am not saying
- That a heart-shaped play command is, or is not, a disclosure.
- That Art. 6(1)(b) would carry listening-event learning.
=== END ===

=== BEGIN B2/P3 G5 r3 ===
# P3 · G5 round 3 (delta only) · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

| ID | Status | Why |
|---|---|---|
| RB2-R2-P3-1 | CLOSED | CA-B2-18: "Some controls aren't available right now." / "חלק מהפקדים לא זמינים כרגע." It no longer attributes the restriction to Spotify or to the song, which is better than my round-2 proposal. |
| RB2-R2-P3-2 | STILL OPEN | No TASKS row. Its reach in v1 is nil (CA-B2-17: no emitter). It is a guard for the future provider. **Row:** NEW: "a consent check in `rewardDispatch` before any provider emits a listening event". |

**Delta checked, with no finding:**
- `PlaybackPort.moreLikeThis` through the commit path (the item-119 gate);
- `provider: 'none'` on the no-provider view;
- the pinned now-playing row with its attribution (compliance's);
- `positionClock` stops;
- the `provider.beta` HE twin "הניגון דרך Spotify נמצא בבדיקה." (A7 holds under item 34).

**Copy cleared (regulatory):** `playing.restricted.body` (new wording) and `playing.coverFailed.*`. Compliance owns the field-name check.

Verdict P3: BRIEFED. Blocking: none.
=== END ===

=== BEGIN B2/P4 G1 brief-regulatory ===
# P4 · Receipt, "why this music" · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

B2 common part: the P2 brief §0, by reference.

## 1. Facts
- **"Estimate-shaped" is `aims.confidenceWord !== null`.** A contract test asserts that it is null unless the estimate shaped the targets, and always null without a grant (E-P4-1; item 108).
- **The display rule is RA-113's split** (owner-confirmed, item 135):
  - Why and confidence need `grant ∧ estimate-shaped ∧ confidenceWord ∧ whyKey ∈ Map`;
  - the readings line needs `grant ∧ shapedByReadings`.
- **Phone-fed readings carry no activity.**
  - The ingest defaults it to `0`, which maps to `'resting'` (round 2: `liveHrClient.ts:57`, `integrationsController.js:830`, `adapter.js:53`).
  - So `activitySource:'watch'` can be set for an activity no watch detected. Still open (RB2-R2-P4-1).
- **The Spotify-derived taste model (favourites, familiar) is to be turned off by a code PR** (item 137, refining item 125; `OPS-587`). Until that PR merges, the two keys show to the owner only.

## 2. MUST
- **P4-M1. Legal lines.**
  - The held AI line sits in view with the why line and the confidence word.
  - `legal.medical.disclaimer` and `.consult` are never truncated at 2.0 (REG-005, REG-079, REG-082).
- **P4-M2. Why and confidence fail closed** (RA-113; item 108), including on `unknown` and on a flip while the receipt is open.
- **P4-M3. The readings line renders only on `grant ∧ shapedByReadings`.**
  - It is never sourced from `healthInputs`.
  - Health Connect is never called "live" (QA-136).
  - `watch` is set only when the ingest received a real activity (RB2-R2-P4-1; A7).
- **P4-M4. Why lines are written new at M4.** Tempo, energy, texture and shape only; no feeling, body, need or change of state (REG-070, REG-081, REG-082, REG-208, REG-227, REG-244).
- **P4-M5. Confidence is one word,** never a number (DEC-059 OPEN, T9).
- **P4-M6. Aims.**
  - Coarse codes only on a readings-shaped set.
  - No tempo next to heart wording (REG-227).
  - Brightness only from the person's own placement.
  - End words describe the music only (CA-B2-20).
- **P4-M7. "Favourites" and "familiar" make no claim about mood or heart.**
  - They render to the owner only, until item 137's code PR.
  - After that PR they render to no one, because no source exists (A7).
- **P4-M8. "You chose" renders only for `activitySource: chip`.**

## 3. MUST NOT
- No state ID or name.
- No inferred magnitudes.
- No TrajectoryFigure (REG-070, REG-208).
- No caption.
- No match percentage.
- No Garmin credit while ADR-0018's fence holds (CA-B2-21).

## 4. Open questions
- **P4-O1.** REG-046 and REG-056 (Art. 22 not engaged): neither blocks.
- **P4-O2.** REG-001: the EU calendar only.
- **P4-O3.** CMP-018 and DEC-039: what "New to you" means when the server knows only its own ledger (RB2-R2-P4-3).

## 5. Strings
- **Held R:** `legal.aiDisclosure.short`, `legal.medical.disclaimer`, `.consult` (HE at M4).
- **R ▢:**
  - `receipt.basis.*` (`favorites` to the owner only, then removed under item 137);
  - `receipt.why.*`, `receipt.confidence.*` with its frame, `receipt.readings.*`;
  - `receipt.aim.tempo`, `receipt.aim.tempoBand.*`, `receipt.trust`.
- **N with a G5 condition:**
  - `receipt.section.*`, `receipt.legend.ceiling`, `receipt.aim.brightness.fromPoints`;
  - `receipt.activity.driven|cadence` (chip only);
  - `receipt.aim.energy|acoustic|instrumental` with their end words.
- **N:**
  - `receipt.title`;
  - `receipt.kind.*` (`.familiar` to the owner only, then removed under item 137);
  - `receipt.stale`, `receipt.partial.*`, `receipt.close`, `receipt.manageHc`.

## 6. Device storage
None (`setAimsStore` is memory only).

## 7. NOT VERIFIED
- Whether item 137's code PR also deletes the stored Spotify-derived profile, or only stops building it.
- CMP-070's exact Health Connect target (G9 and G11).

## 8. By market
- **Israel:** Consumer Protection Law s.2, the Medical Equipment Law, REG-259.
- **EU grade:** Art. 50(3), Art. 5(1)(a) and (d), REG-071, REG-081, REG-082.

## 9. HALTs
CMP-008, CMP-086, CMP-018.

## 10. What I am not saying
- That the receipt is required by Recital 60.
- That any proposed R wording is approved.
=== END ===

=== BEGIN B2/P4 G5 r3 ===
# P4 · G5 round 3 (delta only) · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

| ID | Status | Why |
|---|---|---|
| RB2-R2-P4-1 | STILL OPEN; binds C-P4-1 | Not touched in round 3. The charter (lines 32, 39 and 56) and the spec (lines 43–45 and 123) still let `watch` stand for a defaulted `0`. **Row:** NEW: "`activitySource:'watch'` only when the ingest received a real `activityType`; otherwise `null` or `default`, with no line" (A7; s.2). |
| RB2-R2-P4-2 | STILL OPEN | The frame "How sure the reading was…" is unchanged (spec line 121). **Row:** NEW, for M4: "How sure Kokonada's reading was: {word}. It can be wrong." |
| RB2-R2-P4-3 | STILL OPEN | CMP-018 and DEC-039, carried. |
| RB2-R2-P4-4 | CLOSED | RA-113's split is the one rule (E-P4-2; owner, item 135). |

**New:**
- **RR-B2R3-2 (P4 half) · P2 · row: extend `OPS-587`.** Charter lines 52–53 and spec lines 81, 107 and 119 rest on item 125's interim.
  - Spec line 119, "Before Spotify reaches anyone else it is removed, unless Spotify's written permission is held", describes an option item 137 did not choose. Item 137 turns the model off now.
  - FK-B2-2 A ("by construction under item 34") is therefore an interim rule only, until item 137's PR.
  - The charter says "by construction". Spec line 107 says "through the adapter's owner-only fact". The two disagree on the mechanism.
  - **Fix:** cite item 137. Both keys render to no one once its PR lands. Pick one mechanism for the interim.
  - **Reading of FK-B2-2:** non-legal. Under item 137 it governs only the remaining interim, and compliance owns the §III.13 side.

**Copy cleared (regulatory):**
- `receipt.aim.energy|acoustic|instrumental` with "Calm · Lively" / "Less · More" (and HE). They describe the music, with no effect claim (A1, A3).
- "Calm" sits as the low end of the energy scale, never as an outcome. Compliance owns the field-name check.

Verdict P4: BRIEFED. Blocking: none. Binds C-P4-1: RB2-R2-P4-1. Binds the cutover: item 137's PR.
=== END ===

=== BEGIN B2/P7 G1 brief-regulatory ===
# P7 · Body · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

B2 common part: the P2 brief §0, by reference.

## 1. Facts
- **The route has no consent gate until C-P7-1** (round 1: `backend/app/routes/pulse.js:7`). Drift is still sent (DEC-072 OPEN).
- **Item 109:** watch values are owner-only. Item 116 reads (b): the number on Body comes from the phone. Item 121: raw heart rate leaves client-bound messages at the cutover.
- **Item 124:** the same strap reading that Body shows leaves the phone while Live is on, or on a press.
- **While a withdrawal is owed, P7 sends no `/api/pulse/state` refresh** (E-P7-2; item 119).

## 2. MUST
- **P7-M1. Enforcement in two places.** C-P7-1 on the server, plus fail-closed rendering. A consent-store failure gives a 5xx, never a 200 with data (REG-026, REG-250).
- **P7-M2. Drift is removed; no alert** (DEC-072 OPEN, T9; REG-077).
- **P7-M3. The headline** is "Read as {word}" from a closed Map keyed from `affect` only. It is never tinted and never the state ID (REG-076, REG-081, REG-083).
- **P7-M4. Legal lines.** The held AI line sits beside the headline. Each medical line appears once and is never truncated at 2.0.
- **P7-M5. Confidence** is one word from `affect.confidence`, absent without `affect`.
- **P7-M6. Numbers** are plain, with units. No ranges, "normal", value colours, verdicts, trends or readiness (REG-078, REG-084, REG-226).
- **P7-M7. The live number** comes only from the phone, under a current grant and an armed lane, within one `LIVE_HR_MAX_AGE` (DEC-087 OPEN, T9). It is never logged or persisted by P7 (A9).
- **P7-M8. Source lines** come from the closed table only. A Garmin-origin record reads "From Garmin Connect via Health Connect" (REG-217; s.2).
- **P7-M9. Error states never show the consent state for a non-consent failure.** `body.error.server` names no consent and no cause (RA-114; A7).
- **P7-M10. No-grant and stale-grant states:** neutral, with no repeated prompting (REG-036, REG-041).
- **P7-M11. Garmin is hidden in app builds** until the device-model fact lands (CA-B2-21). When shown: "Garmin {model}" or "Garmin", Body Battery™ locked, owner-only (item 109(a)).

## 3. MUST NOT
- No SpO₂, respiration or stress.
- No history charts.
- No `%` node.
- No "Open Garmin Connect" for a non-Garmin user.
- **(new, RB2-R2-P7-1)** No P7 copy says or implies that the number stays on the phone. The same reading leaves the phone under item 124's trigger.

## 4. Open questions
- **P7-O1.** REG-002 (the classifier as an AI system): moot for display.
- **P7-O2.** REG-221 (HBNR): not engaged on item 27.
- **P7-O3.** REG-260, REG-080 and REG-211 (medical or not): P7's copy sets the intended purpose.
- **P7-O4.** P7-C option B (a server-side origin) is T4 and the owner's (c).

## 5. Strings
- **Held R:** `legal.aiDisclosure.short`, `legal.medical.*`.
- **R ▢:** `body.state.readAs`, `state.word.*`, `state.fallback`, `body.confidence.*`, `body.consent.required.title`, `body.consent.stale.title`.
- **Locked:** `body.garmin.bodyBattery`.
- **N with a G5 condition:** `body.empty.*`, `body.section.*`, `body.access.partial`.
- **N:** metric names, units, `body.refresh*`, `body.error.network|server|retry`, `body.source.*`.

## 6. Device storage
None.

## 7. NOT VERIFIED
- Whether any stored Garmin data holds a device model (FK-B2-3).

## 8. By market
- **Israel:** s.3; s.13 (showing a person their own data); no treatment claim.
- **EU grade:** Art. 9(2)(a); REG-075 to REG-081 and REG-084.

## 9. HALTs
CMP-086, CMP-008.

**Pre-cutover:** C-P7-1; DEC-080 and DEC-072 recorded; ADR-0019; the device-model fact before any Garmin row.

## 10. What I am not saying
- That P7 is a personal health record, a medical device, or wellness.
- That on-device display falls outside privacy law.
=== END ===

=== BEGIN B2/P7 G5 r3 ===
# P7 · G5 round 3 (delta only) · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

| ID | Status | Why |
|---|---|---|
| RB2-R2-P7-1 | CARRIED into the G1 brief as a MUST NOT | No P7 string at this HEAD says the number stays on the phone (grep: none). No row is needed; G12F reads the MUST NOT. |

**Delta checked:**
- RA-114's single error row and `body.error.server` "Your readings didn't load." / "המדידות לא נטענו.": cleared. It names no consent and no cause, and a consent 403 never shows for these.
- E-P7-2 (no refresh while owed): meets item 119.
- `body.access.partial` from the lane's last known set: no finding.
- "Garmin {model}" (CA-B2-21) and the "Garmin Connect" table entry: compliance's. No regulatory finding.

**FK-B2-3 A (my reading): non-legal, on one condition.**
- The condition: it adds no stored field. Option B would be new personal data, owner (c), as the charter says.
- Returning a stored device model to its own user discloses nothing new to a third party.
- NOT VERIFIED: that any model is stored. If none is, the fact stays null and "Garmin" shows.

Verdict P7: BRIEFED. Blocking: none.
=== END ===

=== BEGIN B3/P5 G1 brief-regulatory ===
# P5 · Consent · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## 0. B3 common part (P6, P8, P9 and P14 take this in by reference)

### 0.1 In force now / applies from
- **Today:** production holds only the owner, and B3 is lab-only.
- **Every B3 obligation binds from the cutover with M4, about 2026-12-18.**
- **The held branch carries C-P5-1 to C-P5-7, and every one of them is (c).**
- **Israel** (the PPL as amended, in force since 14 Aug 2025) and **the EU at grade only:** as in B2 §0.1.

### 0.2 Jurisdiction matrix
- As B2 §0.2.
- Item 27 is still the owner's unverified statement (item 107). If it is wrong, the UK, US and EU lines come back.

### 0.3 The pivot for B3, this round
**Which processing actually runs at the cutover head?**
- when heart rate leaves the phone (items 124 and 130);
- whether anything writes learned taste (fact 2 of round 2; items 117, 118, 122 and 127);
- whether a Spotify-derived music profile exists (items 125 and 137).

This is a question of fact. G12F answers it against the head, and the owner rules each wording at M4 (item 132).

### 0.4 Obligations that attach regardless
- **A1–A11 and I1–I5:** as in B2 §0.4.
- **A12:** when heart rate leaves the phone (item 124), as in B2 §0.4.
- **A13. The owner's consent mechanisms are his own rulings, and the build implements them exactly** (item 135; DEC-203):
  - AG4-B3-01: a grant only from a question state, and no notice key hashed;
  - AG4-B3-02: the framing follows `consent_stale`;
  - AG4-B3-04: the four confirmations;
  - RA-145: the tombstone;
  - RA-147: server insertion time;
  - AG4-B3-10: the strap states (item 138);
  - AG4-B3-11 and AG4-B3-12: the send gate and the background behaviour.
- **A14. New persisted personal data gets a retention period and a place in the deletion cascade in the PR that creates it** (OPS-603; Art. 5(1)(e) at EU grade; PPL s.17 information security, REPRODUCTION).

### 0.5 Counter-case
- As B2 §0.5.
- **C5. The tombstone is not personal data.**
  - It must overcome: it holds a `userId`, which is linked to a person by design.

### 0.6 T9 at this HEAD
- **DEC-039, DEC-074, DEC-080, DEC-087 and DEC-089 are OPEN.** Whether AG4-B3-04 presumes DEC-089 is NOT VERIFIED (RR317-11).
- **Items 108–140 are recorded only on #317.**
- **Charter §0.9 cites "items 108–135".** It omits items 137, 138, 139 and 140 (RR-B3R3-1).

### 0.7 Unretrieved
- **U1:** EDPB Guidelines 05/2020. ¶108 bears on the hash scope.
- **U3:** Amendment 13 as enacted.
- **U4:** the PPA's consent guidance.
- **U5:** IS 5568 (a paid standard, from the Standards Institution of Israel).
- **U6:** the definitions in the Equal Rights for Persons with Disabilities Law.
- **U8:** Data Act Arts 6(2) and 50.
- **U9:** RCW 19.373 (moot for v1).
- **U12:** Railway's log retention (`OPS-604`). The owner reads it in the console.

## 1. Facts at this HEAD
- **Account deletion erases the consent records** (round 2: `backend/app/services/privacy/erasure.js:99`).
- **The tombstone is not yet in the cascade** (OPS-603).
- **In v1, nothing writes learned taste** (round 2, fact 2).
- **The Health Connect history sync starts at launch, when the lane boots open** (`mobile/KokonadaHealth/src/prodBootstrap.ts:122`), and from the connect and profile screens. I found no background scheduler in `src/health/**`.

## 2. MUST
- **P5-M1. The document (C-P5-4, held) covers, in EN and HE:**
  1. The controller and privacy@kokonada.com (items 28 and 22; s.11; Art. 13(1)(a)).
  2. Each purpose: reading, the baseline, the estimate from taps and readings (stopped without consent, item 108), choosing music, showing readings back.
     - When heart rate leaves the phone (item 124).
     - That what is sent is stored and feeds the estimate.
     - That the Health Connect history sync runs under this consent (item 130).
     - "Only" is the owner's (`OPS-589`).
  3. Voluntariness, and that mood only stays whole (s.11(1); Recital 42).
  4. Recipients and transfers abroad (s.11(4); REG-257).
  5. Access and correction (s.11(5)).
  6. Withdrawal any time on P9, one button and one confirm (Art. 7(3)).
  7. What withdrawal erases and what stays, true of the code at the cutover head.
     - The learned-taste clause is `OPS-590`.
     - "The music profile stays" is checked against item 137 (RR-B3R3-6).
     - Notes follow DAN-133 and BE-266 (`OPS-598`).
  8. Only what runs in v1 (items 117 and 122).
  9. Renewal after an unclear send erases the readings and the personal baseline from the earlier period, and only that (items 115 and 127; `OPS-588`).
     - "Readings" is defined to cover nightly summaries and session heart data.
- **P5-M2. The AI line** is the shared held key, inside the hash, and locked to the version (items 115, 120 and 139).
- **P5-M3. Decline and Agree are equal and plain:** Decline first, identical geometry, no primary (DEC-074 OPEN, T9).
  - In `submit_error`, Decline and Try again; Try again sends 0 grant POSTs (AG4-B3-01).
- **P5-M4. "Decline always leaves no consent" holds across process death** (items 112, 119 and 126; AG4-B3-04).
  - The flag is written before the first compensating send.
  - It clears on `compensated`, `notRecorded`, `alreadyWithdrawn` or `superseded`, or on account deletion.
  - It never clears at logout, on a network error or on a 401.
- **P5-M5. Every text says, before a Decline, what that Decline erases** (item 115; s.11(1); Art. 7(3)).
  - The renew line shows whenever `submit_error` was entered from `consent_stale` (AG4-B3-02).
- **P5-M6. The categories shown equal the categories sent** (REG-030; CMP-075). No Garmin item, no Training Readiness.
- **P5-M7. No grant before M4.** In testing, Agree only from the M4-approved head, on the emulator (item 114).
- **P5-M8. The hash covers exactly the consent text above Agree in a question state** (items 120 and 140).
  - It holds the union scope (`OPS-591`), in one defined reading order.
  - A transient state notice is not hashed (item 140).
  - Whether the renewal "what-changed" block is a notice or consent text is `OPS-608` (RR-B3R3-2).
- **P5-M9. A late grant after its compensation records nothing** (RA-145).
  - The tombstone's retention is no shorter than the longest grant-request lifetime, and it is in the deletion cascade (OPS-603).

## 3. MUST NOT
- No default choice, scroll gate or bundling (REG-035).
- The v1 text is never rendered (item 58).
- No inferred state shapes P5 (REG-057).
- P5 never opens itself (REG-041).
- No Agree while an owed withdrawal stands.

## 4. Open questions (each the owner's at M4 unless marked)
- `OPS-588`: the renew line and the document's erasure clause.
- `OPS-589`: "only to choose music".
- `OPS-590`: the learned-taste clause (CA-B3W2-06 against RR-B3R2-5; item 133).
- `OPS-591`: the hash lists, and their order.
- `OPS-592`: the lab key name (P3).
- `OPS-593`: `consent.title.renew`.
- `OPS-594`: `consent.error.decline`.
- `OPS-603`: the tombstone retention, in its code PR.
- `OPS-607`: item 118's server change.
- `OPS-608`: the renewal notice under item 140.
- **EU-grade note only:** REG-065 (ePrivacy Art. 5(3)).

## 5. Strings
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R (owner, M4):** `consent.title.first` and `.renew`; `legal.aiDisclosure.short`; `consent.subtitle.*`; the document and the what-changed block; the category labels; `consent.version`; `consent.decline` and `.agree`; `consent.error.submit`, `.submit.renew` and `.decline`; `consent.ack.*`; `consent.needsUpdate.*`; the controller line.
- **Lab, X-3 and G11P only:** `consent.notice.unavailable` (or `previewOnly`, `OPS-592`), `consent.preview.marker`, `consent.version.proposed`.
- **N·G5:** `consent.submitting`.
- **N:** `consent.checking`, `.check.error`, `.retry`, `.close.action`.

## 6. Device storage (REG-206, owner (c))
- `koko.consent.<uid>.owedWithdraw`.

## 7. NOT VERIFIED
- Whether AG4-B3-04 presumes DEC-089.
- The longest grant-request lifetime (it sets RA-145's retention floor).

## 8. By market
- **Israel:** ss.3 ("מדעת"), 11 and 13–14 (REPRODUCTION).
- **EU grade:** Arts 4(11), 5(1)(e), 7, 9(2)(a) and 13; Recitals 32, 42 and 43; Art. 50(3).

## 9. HALTs
CMP-066, CMP-067, CMP-081.

## 10. What I am not saying
- That the consent is valid.
- That any proposal is approved.
- That the tombstone's retention may be any particular value.
=== END ===

=== BEGIN B3/P5 G5 r3 ===
# P5 · G5 round 3 (delta only) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

| ID | Status | Where it stands at this HEAD |
|---|---|---|
| RR-B3R2-1 | CLOSED | §0.11 now clears on the four confirmations and never at logout, on a network error or on a 401 (spec lines 100, 109 and 125). `grantedAt` is struck. The fake models `superseded` (spec line 313). P9 follows (P9 spec line 36). |
| RR-B3R2-2 | CLOSED | One rule, AG4-B3-01 A (owner, item 135; item 140): Decline + Try again, and no notice is hashed (spec lines 145, 172, 179 and 198; charter line 350). |
| RR-B3R2-3 / OPS-588 | TEXT APPLIED; wording the owner's | The proposal drops learned taste (spec line 260). So do the `declining` row (line 199) and §9 (line 265). Residual: the document must define "readings" to include nightly summaries and session heart data. Extend `OPS-588`. |
| RR-B3R2-4 / OPS-589 | APPLIED in the spec; open in the charter | Spec line 265 states item 124 and item 130. Charter line 227 keeps item 116's sentence with the `OPS-589` pointer (line 233). That is acceptable while it is marked. |
| RR-B3R2-5 / OPS-590 | MARKED | Owner, M4. |
| RR-B3R2-6 / OPS-591 | PARTLY APPLIED | The union scope is adopted. The canonical reading order of the union is still not defined, and a hash depends on order. Extend `OPS-591`. |
| RR-B3R2-7 / OPS-592 | OPEN | The charter (line 487) and the spec (line 272) still differ. |
| RR-B3R2-8 / OPS-593 | MARKED | — |
| RR-B3R2-9 / OPS-594 | MARKED | — |

**New:**
- **RR-B3R3-1 · P3 · row: NEW, shared with RR-B2R3-8.** Charter §0.9 cites #317 as items 108–135. It omits items 137 (taste model off), 138 (AG4-B3-10 is the owner's), 139 (the AI line in the hash, his own ruling) and 140 (a state notice is not hashed). Each bears on B3.
- **RR-B3R3-2 · P2 · row: extend `OPS-608` · owner's.**
  - Spec §4 line 196 renders `consent_stale` with "the what-changed block as the state notice".
  - Item 140 excludes "a transient state notice (an error, a renewal)" from the hash. Yet both hash lists include the what-changed block (spec line 173; charter line 349).
  - Read literally, item 140 would take the what-changed block out of the hash. Read with item 120, it stays in.
  - The lab is unaffected (ReservedSlots).
  - **Fix:** the owner says which. Until then, the spec stops calling the block "the state notice".
- **FK-B3-1 A (my reading): non-legal.** It implements item 126's serialisation.
  - Condition: a Redis outage answers 503, the client keeps the marker, and a 503 never reads as a confirmation. The TTL fencing re-check never lets a grant be withdrawn that item 126 protects.
  - Pin it in `shadow.consentCompensate`. No row.
- **FK-B3-2 B: the location is non-legal; its TTL is the owner's.**
  - A TTL index sets retention (T5, owner (b)). The collection is a new personal-data path (T4, owner (c)).
  - Retention pulls both ways. Minimisation (Art. 5(1)(e)) pushes it short. RA-145's consent integrity (owner, item 135) needs it no shorter than the longest grant-request lifetime.
  - The orchestrator's DEC-202 must not fix the TTL value. That value belongs to `OPS-603`, in the code PR.
  - Row: extend `OPS-603` with the floor.

Verdict P5: BRIEFED. Blocking: none (round 2's RR-B3R2-1 and RR-B3R2-2 are closed).
=== END ===

=== BEGIN B3/P6 G1 brief-regulatory ===
# P6 · Connect services · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## 1. Facts
- **The strap's status is local** (AG4-B3-13).
  - Pairing mints no token. The `whr_` mint happens at the first allowed push.
  - Pushes run only while Live is on, or once on a press (item 124).
- **In the background, the strap's Bluetooth link stops.** It reconnects on return. No foreground service (AG4-B3-12).
- **A push already in flight may finish** after Live turns off or after the background edge (B2 charter C-P2-4).
- **The Health Connect history sync is outside item 124** (item 130). It starts at launch (`prodBootstrap.ts:122`).
- **A Spotify disconnect erases the skips on Spotify sessions** (item 129; C-P6-5, T6, owner (b)).

## 2. MUST
- **P6-M1. The order of asks:** P5, then the disclosure, then the OS ask. Never at boot, and notifications never (REG-026; QA-099; CMP-079).
- **P6-M2. Mood only and every source are equal,** with none preselected (REG-068; QA-144).
- **P6-M3. Every description is true at the cutover head** (A7; s.2).
  - The mood-only lines list operations, not a classification (REG-031).
  - `connect.hc.desc` names the history sync (item 130) and the Live-only near-live feed (item 124).
- **P6-M4. Disconnect confirms are true** (REG-054).
  - Strap: erases nothing; the 90-day keep.
  - Garmin: while BE-031 is open, it also erases the strap's readings stored as `garmin` (`OPS-596`).
  - Spotify: the skips go too (item 129).
- **P6-M5. The strap disclosure** names the data, its use and storage, the trigger (item 124) and the OS ask (CMP-078).
  - Its background sentence is true of the code. It is scoped to the strap's live channel, and allows for an in-flight push (RR-B3R3-4).
- **P6-M6. The strap states say only what is true** (AG4-B3-10, owner, item 138).
  - "Connected · Last signal" with Live off claims no sending.
  - A refused push is never described as an absent or out-of-range strap (RR-B3R3-3).
- **P6-M7. The read switch and the owed flag stop reads in code,** at every start, push and `oneShot()` included (C-P6-4; `healthReadGate`).
- **P6-M8. Only the person's own strap,** connected by address (REG-033).
- **P6-M9. Beyond the lab, no Garmin block without the official tile.** CMP-052's 30-day notice comes before any Garmin data (CA-B3W2-04).

## 3. MUST NOT
- No Garmin wording implying that Garmin data chooses music (DEC-047).
- No re-prompts (REG-041).
- No values or counts.
- No disclosure saying sending continues in the background.

## 4. Open questions (owner, M4)
- `OPS-593`: `connect.health.stale`.
- `OPS-595`: `connect.hc.desc`, `connect.strap.desc` and `.disclosure.*`, with RR-B3R3-4.
- `OPS-596`: the Garmin disconnect.
- `OPS-597`: `.locationOff` and `.moodOnly.desc`.
- `OPS-602`: the strap state strings, with RR-B3R3-3.
- `OPS-606`: the Data safety form for the history sync.
- The REG-206 entries.

## 5. Strings
- **Bound:** the privacy-link constants.
- **Locked (compliance):** Health Connect, Garmin Connect, Spotify, YouTube; the logos.
- **R (owner, M4):** `connect.lead`, `.moodOnly.desc`, `.hc.desc`, `.hc.read.desc`, `.hc.disclosure.*`, `.strap.desc`, `.strap.disclosure.*`, `.garmin.*`, `.disconnect.*`, `.spotify.unavailable`, `.youtube.unavailable`, `.health.off`, `.health.stale`.
- **Held for OPS-602 (not N while item 138 stands):** `connect.strap.lost`, `connect.status.lastSignal`, and the refused-state line.
- **N·G5:** `connect.hc.notGiven`; `connect.strap.permissionDenied` (the OS label on API 31+, UNVERIFIED until G11e).
- **N:** the rest.

## 6. Device storage (REG-206, owner (c))
- `koko.liveHr.<uid>.device`, `koko.liveHr.<uid>.link`, `koko.prefs.<uid>.hcRead`, and the per-uid sync keys.

## 7. NOT VERIFIED
- The background edge on a real device (G11P).
- Whether the history sync can run while backgrounded mid-upload.
- The OS label for nearby devices.

## 8. By market
- **Israel:** s.11 at each collection point; s.2.
- **EU grade:** Art. 13; REG-065; Data Act (U8).

## 9. HALTs
CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139 (C-P6-5 joins it).

## 10. What I am not saying
- That the near-live channel or the history sync is lawful, or unlawful.
- That any wording is approved.
=== END ===

=== BEGIN B3/P6 G5 r3 ===
# P6 · G5 round 3 (delta only) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

| ID | Status | Why |
|---|---|---|
| RR-B3R2-10 | CLOSED (mechanism); strings `OPS-602` | Receiving now reads the on-phone reading, and "Connected · Last signal" exists for Live off (spec lines 109–111 and 261; charter lines 134 and 146). It is the owner's ruling (item 138). |
| RR-B3R2-11 / OPS-595 | APPLIED as intents | The trigger is item 124's, and the 90-day keep is named (spec lines 201, 202 and 206). Residual: RR-B3R3-4. |
| RR-B3R2-12 / OPS-596 | MARKED | — |
| RR-B3R2-13 / OPS-597 | MARKED | — |

**New:**
- **RR-B3R3-3 · P2 · row: extend `OPS-602`; holds keys out of the G5 freeze; not lab-blocking.**
  - Spec line 185 still lists `connect.strap.lost` as N, with final EN and HE. Item 138 puts the wording of AG4-B3-10's strings at M4.
  - Spec line 111 maps a refused push (a second 401) to the same line, "Not receiving. The strap may be off or out of range." For a refusal that is a wrong cause (A7; s.2, REPRODUCTION).
  - The charter's open list (lines 276–280) omits `OPS-602`.
  - **Fix:** mark the strap state keys "owner, M4, `OPS-602`". The refused state gets its own slot. Add `OPS-602` to the charter's list.
  - I do not clear these keys at G5.
- **RR-B3R3-4 · P3 · row: extend `OPS-595`.**
  - The strap disclosure's intent (spec line 206) says "Nothing is sent while Kokonada is in the background". It is unscoped, and C-P2-4 lets a push already in flight finish.
  - **Fix:** scope the intent to the strap's live channel ("stops sending when Kokonada leaves the screen"). G12F checks it against the in-flight rule.
- Item 129's Spotify-disconnect proposal now keeps only "points and activity" (spec line 209). Cleared for regulatory; compliance owns it.

Verdict P6: BRIEFED. Blocking: none (round 2's RR-B3R2-10 is closed).
=== END ===

=== BEGIN B3/P8 G1 brief-regulatory ===
# P8 · Archive · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## MUST
- **P8-M1.** A row shows the time, the source and the person's own points only (REG-082).
- **P8-M2.** Only real points are seeded (C-P8-1).
- **P8-M3.** Beginning again goes through P2: the AI line, the estimate gate (item 108) and the owed-withdrawal gate (item 119).
- **P8-M4.** "From heart rate" appears only on `bio:` rows, including sessions begun by item 124's press. It carries no value (item 56).
- **P8-M5.** No device cache (QA-097).
- **P8-M6.** No note, activity or track metadata (static test).

## MUST NOT
- No title or tint from a state.
- No source shown by colour alone.
- P8 emits nothing.

## Open questions
- None.
- The DTO minimisation (`backend/app/controllers/sessionsController.js:45-57` sends the decrypted note) stays a G14 row (Art. 5(1)(c)).

## Strings
- **R:** P2's shared region words in `archive.row.a11y`.
- **N·G5:** `archive.source.points`, `.heartRate`, `archive.hint`, `archive.row.begin.hint`.
- **N:** the rest, the empty title through VoiceText included.

## NOT VERIFIED
None new.

## By market
- **Israel:** REG-253 (moot under P8-D B).
- **EU grade:** REG-082.

## HALTs
CMP-022, CMP-086.
=== END ===

=== BEGIN B3/P8 G5 r3 ===
# P8 · G5 round 3 (delta only) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

- The delta is the SHARED BASE only: `VoiceText`, and P1's banner signal hiding the refresh line.
- No copy changed, and no regulatory bearing.
- No round-2 finding was open.

Verdict P8: BRIEFED. Blocking: none.
=== END ===

=== BEGIN B3/P9 G1 brief-regulatory ===
# P9 · You and Vault · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## MUST
- **P9-M1. Rights come first** (REG-050; Art. 12(2); ss.13–14).
- **P9-M2. Withdrawal takes 2 taps,** as many as granting (Art. 7(3); QA-152).
- **P9-M3. The withdraw confirm and the done notice are true at the cutover head.**
  - Learned taste: `OPS-590`.
  - The notes: `OPS-598`.
  - "The music profile stays" is checked against item 137 (RR-B3R3-6).
  - "A daily job completes it" holds only if C-P9-3 lands.
- **P9-M4. The export** is JSON, saved where the person chooses, with what it holds described (Arts 15(3) and 20(1)).
- **P9-M5. Deletion runs on the server first.**
  - The confirm names what goes, and that logs and privacy-address messages are kept as the policy says (item 123).
  - The policy must state the period (`OPS-604`).
- **P9-M6. The consent state is true.**
  - On only for a current grant, never while the flag stands.
  - On `superseded`, after a re-read, the newer grant shows On (item 126; AG4-B3-19).
- **P9-M7. The Living background disclosure sits beside the switch** (item 54).
- **P9-M8. Neutral framing of the stale state** (`OPS-593`; s.2; s.3 "מדעת"; Art. 4(11)).
- **P9-M9. The Connections summary** reads Garmin from `garmin:{linked}` and the strap from local state. CMP-052's notice comes before any Garmin data in the export.

## MUST NOT
- No guilt or loss wording (REG-069).
- No notification settings.
- No Withdraw, age-consent withdrawal or Delete on the owner's account at G11P.

## Open questions (owner, M4)
- `OPS-590`, `OPS-593` (with RR-B3R3-5), `OPS-598`, `OPS-599`, `OPS-604`.
- **EU-grade note only:** P9-O2 (REG-055; Art. 21(4)).

## Strings
- **Bound:** `PRIVACY_POLICY_LABEL`; `legal.privacyContact`.
- **R (owner, M4):** `you.health.status.*` and `.desc.*`; `you.withdraw.*`; `you.export.*`; `you.rights.*`; `you.ageConsent.*`; `you.delete.*`; `you.livingBackground.disclosure`.
- **N·G5:** `you.withdrawing`, `you.section.yourData`, `you.health.turnOn`, `you.manageAccess`.

## Device storage (REG-206)
- `koko.prefs.<uid>.livingBackground`.

## NOT VERIFIED
- Whether item 137's PR deletes the stored Spotify-derived profile.
- Railway's log retention (U12).

## By market
- **Israel:** ss.13 and 14.
- **EU grade:** Arts 7(3), 12, 15, 17, 20 and 21(4).

## HALTs
CMP-023, CMP-026, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
=== END ===

=== BEGIN B3/P9 G5 r3 ===
# P9 · G5 round 3 (delta only) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

| ID | Status | Why |
|---|---|---|
| RR-B3R2-5 / OPS-590 | MARKED | Spec line 133: the proposal still carries the clause, marked as the owner's. |
| RR-B3R2-14 / OPS-598 | MARKED | — |
| RR-B3R2-15 / OPS-599 | MARKED | — |
| RR-B3R2-8 (P9 half) / OPS-593 | MARKED | — |

The `superseded` row (spec lines 36 and 187) meets item 126.

**New:**
- **RR-B3R3-5 · P3 · row: extend `OPS-593`.** `you.health.desc.stale` (spec line 131) "…until you agree again" is the same framing as `.status.stale`, and `OPS-593` does not name it.
  - Prefer "until you choose again", which matches P5's `consent.subtitle.renew`.
- **RR-B3R3-6 · P2 · row: extend `OPS-590`.** Spec line 41 says "the music profile" stays. Item 137 turns the Spotify-derived taste model off.
  - If its PR deletes the stored profile, the clause describes nothing. If it does not, it is true (NOT VERIFIED).
  - G12F checks it against the head.

Verdict P9: BRIEFED. Blocking: none.
=== END ===

=== BEGIN B3/P14 G1 brief-regulatory ===
# P14 · About · G1 brief-regulatory, round 2 · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

B3 common part: the P5 brief §0, by reference.

## MUST
- **P14-M1.** The disclaimer and the reminder are held R slots, never truncated. The Hebrew is OD-3's.
- **P14-M2.** `about.whatItIs` makes no health, therapy, treatment or effect claim, and no work or study framing. Its wording is the owner's (`OPS-600`).
- **P14-M3.** The contact is exactly `legal.privacyContact`.
- **P14-M4.** The accessibility statement is true of the G11e and G12 evidence, and is checked against reg. 35ה's list (REPRODUCTION; IS 5568 UNRETRIEVED, U5; `OPS-601`). It makes no claim of conformance to a level.
- **P14-M5.** Legal rows show only once their documents are bundled.
- **P14-M6.** `about.garmin.tm` shows only with a Garmin surface. Beyond the lab, that surface needs the official tile (CA-B3W2-04).

## MUST NOT
- No General Sans (CMP-120).
- No AI line (no inferred state shows here).

## Open questions
- P14-O1: REG-254 (s.17ב1).
- P14-O2: REG-087 and REG-088 (EU grade).
- RR-B3W1-18's residual (the coordinator as a role), as the owner ruled.
- RR-B3W1-19: `about.controller` equals the Play account name.

## Strings
- **Bound:** `legalLinks.ts`; `legal.privacyContact`.
- **R (owner, M4):** the disclaimer and reminder; `about.whatItIs`, `.contact.line`, `.controller`, `.accessibility.statement`, `.garmin.tm`, `.terms.label`, `.webDeletion.label`.
- **N:** the version lines, the licence UI, the failure lines.

## NOT VERIFIED
- IS 5568's content (U5).

## By market
- **Israel:** reg. 35ה; s.2; REG-260.
- **EU grade:** REG-087 and REG-088.

## HALTs
CMP-026, CMP-081, CMP-120.
=== END ===

=== BEGIN B3/P14 G5 r3 ===
# P14 · G5 round 3 (delta only) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

- `OPS-600` and `OPS-601`: MARKED.
- The Garmin tile condition (CA-B3W2-04) and the `Sheet` and notices path in the SHARED BASE: no regulatory bearing.
- No new finding.

Verdict P14: BRIEFED. Blocking: none.
=== END ===

## Forks read for law, privacy or consent (DEC-155)
| Fork | My reading | Why |
|---|---|---|
| F-R3-1 A | non-legal | It carries RR-B2R3-6's condition: the line is never truncated. |
| FK-B2-1 A | **touches privacy → the owner's** | The interim omits RA-109's owner-confirmed `ready` rule (RR-B2R3-1). |
| FK-B2-2 A | non-legal; mooted by item 137 | It is an interim mechanism only. |
| FK-B2-3 A | non-legal | It holds only while there is no new stored field. B is (c). |
| FK-B3-1 A | non-legal | It holds only while it fails closed. |
| FK-B3-2 B | the location is non-legal; **the TTL value is the owner's** | OPS-603: T5 owner (b), T4 owner (c), with RA-145's floor. |

## Rows to file (the scribe takes the IDs; #317's next free is OPS-609)
**NEW:**
- RR-B2R3-1;
- RR-B2R3-5;
- RR-B2R3-8 together with RR-B3R3-1;
- RB2-R2-P2-2;
- RB2-R2-P3-2;
- RB2-R2-P4-1;
- RB2-R2-P4-2.

**Extend existing rows:**
- `OPS-587` (RR-B2R3-2);
- `OPS-588` (the definition of "readings");
- `OPS-589` (B2 charter lines 61 and 227);
- `OPS-590` (RR-B3R3-6);
- `OPS-591` (the order);
- `OPS-593` (RR-B3R3-5);
- `OPS-595` (RR-B3R3-4);
- `OPS-602` (RR-B3R3-3);
- `OPS-603` (the retention floor);
- `OPS-608` (RR-B3R3-2).

## Questions for the owner (only what no ruling answers; I recommend nothing)
1. **FK-B2-1, from the merge of L1 until C-P2-3.** The owner chooses:
   - (a) the interim adds "provider ready", if the code can read it;
   - (b) you accept the interim, which reaches only your account;
   - (c) L1 and C-P2-3 land as one PR.
2. **OPS-608 / item 140.** At renewal, is the "what changed" block consent text, and so inside the hash (item 120)? Or is it a transient notice outside the hash (item 140)?
3. **OPS-603, when its PR comes.** The tombstone's retention has a floor: the longest life of a grant request, without which RA-145 fails. Minimisation pushes it short. What period?

**בעברית:**

1. **FK-B2-1, מה־merge של L1 ועד C-P2-3:** ביניים מתג Live שמור ∧ אפליקציה בחזית, בלי "ספק מוכן" (RA-109, הכרעה שלך בפריט 135). כלומר, כש־Live דולק והספק לא מוכן, הדופק שלך יוצא מהטלפון. האפשרויות:
   - (א) להוסיף לביניים את התנאי "ספק מוכן", אם הקוד יכול לקרוא אותו;
   - (ב) אתה מקבל את הביניים. זה נוגע רק בחשבון שלך;
   - (ג) L1 ו־C-P2-3 ממוזגים כ־PR אחד.
2. **OPS-608, פריט 140:** בחידוש ההסכמה, האם בלוק "מה השתנה" הוא נוסח הסכמה, ולכן בתוך טביעת האצבע (פריט 120)? או הודעה זמנית שמחוץ לה (פריט 140)?
3. **OPS-603, כשה־PR שלה יגיע:** לתקופת השמירה של ה־tombstone יש רצפה: משך החיים הארוך ביותר של בקשת הסכמה. בלי הרצפה הזו RA-145 נכשל. צמצום המידע דוחף לתקופה קצרה. איזו תקופה?

## What I am not saying
- That any page is compliant.
- That any regime does not apply.
- That any proposed string is approved.
- That FK-B2-1's interim is unlawful.
- That a tombstone retention value is right.

## Verdicts
G1 B2: BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
G5 B2 r3: BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. P2, P3, P4 and P7 are BRIEFED, none lab-blocking. RR-B2R3-1 binds L1 and is the owner's.
G1 B3: BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
G5 B3 r3: BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. P5, P6, P8, P9 and P14 are BRIEFED, none lab-blocking. Round 2's blocking RR-B3R2-1, -2 and -10 are CLOSED.

VERDICT: BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (B2) · BRIEFED @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (B3)