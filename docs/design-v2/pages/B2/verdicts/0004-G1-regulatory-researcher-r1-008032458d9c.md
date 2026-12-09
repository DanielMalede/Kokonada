=== BEGIN P2 brief-regulatory ===
# P2 · Session (selection and Genesis) · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

**What this brief is.** I prepare the brief and the owner decides. Under DEC-190 there is no counsel, so the owner decides in counsel's place. BRIEFED is not APPROVE.

**Inputs.** I read these against wave 1:
- `Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt` and `Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`.
- My draft of 2026-11-24, which I updated rather than rewrote.
- DEC-194 at 4bc06ef.
- Items 108–115 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`.

**How to read the citations.** Code is cited at 4bc06ef where it says "(4bc06ef)". Citations not marked that way were carried from 306b746 and not re-read. I did not re-retrieve any source; no ruling changed a source question except item 110, and its EU-grade note is in UNRETRIEVED below.

## 0. B2 common part (P3, P4 and P7 incorporate this by reference)

### 0.1 In force now / applies from (the calendar is unchanged since 2026-11-24)
- **Exposure today.** Production holds only the owner's account (DEC-194 item 11 era; DEC-192). B2 is lab-only and runs on fakes. Every line below binds from the first build that reaches another person. Under items 16 and 37 that is the cutover build.
- **Israel, policy v1** (items 26 and 49). The Protection of Privacy Law as amended by Amendment 13 is in force since 14 Aug 2025. Status: REPRODUCTION (Nevo); the enacted text is UNRETRIEVED. Also binding:
  - the Consumer Protection Law s.2 (REPRODUCTION);
  - the Medical Equipment Law (REPRODUCTION);
  - the Privacy Protection Authority's AI guidance, a draft only (UNRETRIEVED).
- **EU (owner's build standard, item 49; not a market in v1).**
  - AI Act Art. 50(1), (3) and (5) apply since 2 Aug 2026 (Commission page, RETRIEVED 2026-11-24).
  - Art. 5 has applied since 2 Feb 2025. The points the Digital Omnibus added apply from 2 Dec 2026; I did not read which points they are (UNRETRIEVED).
  - Annex III 1(c) applies from 2 Dec 2027, so it is a plan, not a live exposure.
  - GDPR Arts 5(1) and 9: RETRIEVED.
- **UK and US.** Not engaged in v1, on the owner's statement in item 27 that every recipient is resident in Israel and none is a US citizen or resident, or in the EU or UK. Item 107 records that statement as unverified. If it is wrong:
  - the HBNR (16 CFR 318.1(a), RETRIEVED) attaches on any US citizen or resident;
  - the GDPR and AI Act attach on any tester located in the EU.

### 0.2 Jurisdiction matrix
| Market | Instrument | Test | v1 status | Source |
|---|---|---|---|---|
| Israel | PPL s.3 (special-sensitivity health information), s.11 notice, s.13/s.14 rights | the controller's seat; a business purpose | attaches at the cutover | REPRODUCTION |
| Israel | Consumer Protection Law s.2 | a "עסקה" (open, REG-262) | applies to copy | REPRODUCTION |
| Israel | Medical Equipment Law | the marketed purpose | P4 and P7 copy | REPRODUCTION; the medical-devices division's software guidance is UNRETRIEVED |
| Israel | Transfer Regulations 2001 | personal data sent abroad | the backend region and the LLM provider (REG-257; item 40) | REPRODUCTION |
| EU | GDPR, AI Act | Art. 3(2) / Art. 2(1) | EU-grade build standard only | RETRIEVED / REPRODUCTION |
| US | HBNR, FTC Act s.5, WA MHMDA | citizenship or residence / commerce / Washington consumers | not engaged on item 27 | RETRIEVED / registry / UNRETRIEVED |

### 0.3 What the owner's rulings settled since my draft (recorded here, not decided by me)
- **My old Q1 (the pivot) is answered by item 108.** Before any build reaches anyone but the owner, the server stops building the state estimate and stops using the note for a person without a current health grant (BE-264, BE-266).
  - Item 37 places that code in the cutover PR, with the consent-version bump.
  - The two items are consistent: no non-owner build exists before the cutover (item 16).
- **My old Q2 is answered by item 38:** one AI sentence, true for everyone.
- **My old Q3 is answered by item 109,** all three parts.
- **My old Q4 is answered by item 110:** skip, skip point and natural end, on the contract basis. The Spotify player sends no event until DEC-039 is decided.
- **My old Q5 is answered by item 27,** an unverified statement (item 107).
- **My old Q6 is answered by item 111:** no tracking parameter.
- **My 11-24 finding 7 is superseded** ("the tester stage is mood-only"). Testers receive only the cutover build or later builds (items 16 and 108). That build carries the final consent text and P5. So testers can hold a grant, and the grant branch reaches people other than the owner.

### 0.4 The pivot for B2 (one question, for the owner)
**What is the scope of item 109(b), "live heart rate is shown on the phone and not sent to the server"?**
- Does it govern only P7's display of the live number?
- Or does it bar the live heart rate from leaving the phone at all?

**Why it is the pivot.** At 4bc06ef the P2 heart entry sends `request_heart_playlist {reqId, heartRate}` to the server (`mobile/KokonadaHealth/src/net/socketClient.ts:407-415`, and the resend at `:204` and `:285` (4bc06ef)). Live depends on biometric pushes reaching the server.
- **Display-only reading:** P2's heart entry and Live stand under the health consent (item 35 already discloses heart-chosen play).
- **Broad reading:** both must be redesigned or dropped, and P4's "readings" basis loses its heart source.

Everything else in B2 lands the same way under either answer.

**The legal classification question that does not move B2: REG-001** (is the engine an emotion recognition system under Art. 3(39)?). It moves the EU calendar only, and the EU is not a v1 market.

### 0.5 Obligations that attach regardless (in Israel v1 and at EU grade; actionable now)
- **A1. No health-effect or treatment claim.** Sources: REG-070, REG-075, REG-208 (DMCC Sch. 20 para 19, RETRIEVED), REG-218, REG-226, REG-227, REG-260, REG-262.
- **A2. No overclaimed accuracy.** Confidence is one word, never a number, never coverage (REG-071, REG-209, REG-219).
- **A3. Inferred states read as the app's reading.** Explain lines describe the music (REG-082, REG-213; GDPR Art. 5(1)(d)).
- **A4. No condition, prediction, drift or alarm words.** Server strings pass a closed map that fails closed (REG-076 to REG-078, REG-081, REG-083).
- **A5. Health data is used or shown only under a current grant.** The server enforces it (item 108; C-P7-1) and the client fails closed (REG-026, REG-250; Art. 9(2)(a)).
- **A6. No inferred state changes any control** (REG-057; DEC-141).
- **A7. Every user-facing statement is true of the code at the build it ships in.** Sources: REG-217; Art. 5(1)(a); Consumer Protection Law s.2.
- **A8. Mood-only is a full, equal product.** No re-prompt and no dead end (REG-036, REG-041).
- **A9. No vital in a client log, analytics or device storage** (QA-096, QA-097). Static guard: charter §0.4.
- **A10. The AI line is the held key `legal.aiDisclosure.short`.**
  - It is on the first frame and in the accessibility tree.
  - It is untinted, never in a live region, at least 4.5:1, and not clipped at 2.0.
  - It holds item 38's single sentence (REG-005, REG-008, REG-009, QA-126).
- **A11. No real grant or attestation is written from a placeholder build.** Agree is tapped in testing only after the final text, on the emulator (item 114). Seeded fake grants on the local backend stay allowed (item 12).
- **I1–I5 (Israel).**
  - Health is special-sensitivity information (s.3).
  - The s.11 notice: purpose, controller, recipients, voluntariness, rights.
  - The policy is published before the cutover (items 15 and 16).
  - The transfer route (REG-257).
  - Hebrew twins of every legal line before navigation (items 10, 14 and 73; O1).

### 0.6 Findings common to B2
- **RB2-1 · High · binds at the cutover · charter.** The charters still carry OQ-1 as an open owner question.
  - Problem: item 108 is not in §0.8's presumed rulings, and it is not yet in DEC-194, so T9 fires on any line that presumes it.
  - Fix:
    - Add item 108 to P2 charter §0.8, §6 and §4 invariant 11.
    - Name BE-264 and BE-266 as cutover-PR conditions in `gates.json` beside the HALTs (with item 37).
    - Keep C-P2-3's client note fence as defence in depth.
- **RB2-2 · High · the pivot · charter and spec.** Item 109(b)'s scope is unresolved against P2's heart entry and Live (§0.4).
  - Fix: owner question ש1. Until it is answered, `session.heart.*` and `session.live.*` stay R ReservedSlots, and no capture or G11P item presumes either reading.
- **RB2-3 · Medium · charter.** Item 109(c) (the server stops sending raw heart rate in messages no screen uses) has no contract row.
  - Problem: §0.6 still reads "removal is OQ-2(c)".
  - Fix:
    - Add a backend C- row: drop `biometric_ack.normalized` and `recalibration_pending/cancelled.delta` from client-bound emits. This is a T8 removal, so custodian reviews too.
    - Record DEC-080 first (T9).
    - Timing is owner question ש2.
- **RB2-4 · Medium · cross-page · spec.** Item 115 puts the AI line above the health-consent text into that consent's text hash.
  - Problem: B3's spec renders the same shared key on P5 (`Kokonada-private/design-v2/B3_round1/designer_G0_G4_at_4bc06ef.txt:1027`). Any change to `legal.aiDisclosure.short`, in EN or HE and for any page's reason, would change the health-consent hash. That means a new consent version and re-consent for every grant holder (item 53; F-AC2's server hash check, item 87, by analogy).
  - Fix:
    - Add a test binding the key's EN and HE text hashes to the consent version.
    - B2's G5 may not reword the key on its own.
    - Owner question ש3.
- **RB2-5 · Info · fact at 4bc06ef.** Testers have no music provider in policy v1 (item 34).
  - Fact: for an account with no provider, the mood run returns at `backend/app/sockets/biometricHandler.js:1010-1011` (4bc06ef). That is before the note is read (`:1019`, `:1027`, `:1033`) and before targets are built (`:1067`).
  - But `emotion_update` still stores taps and the note in socket memory (`:2236-2239`).
  - I did not verify whether any other path builds `bio:affect:` from taps at 4bc06ef.
  - This does not discharge item 108: a provider change or Spotify's removal would reopen the path.
- **T9: still OPEN at 4bc06ef.**
  - DEC-039, 042, 045, 046, 053, 058, 059, 060, 061, 064, 065, 072, 080, 087, 089 and 092.
  - Items 108–115 are not in DEC-194.
  - Item 111 closes DAN-041 but is not recorded.

### 0.7 Counter-case (the strongest argument against exposure, and what it must overcome)
- **C1. Israel-only, so no foreign law applies.**
  - Argument: item 27 says every recipient is resident in Israel.
  - It must overcome:
    - the statement is unverified (item 107);
    - there is no Play account yet (item 29), so there is no country list, and direct installs are not geofenced;
    - the HBNR attaches on US citizenship wherever the person lives (318.1(a)).
- **C2. The engine is not an emotion recognition system.**
  - Argument:
    - the displayed outputs are physical and energetic;
    - Recital 18 excludes physical states (REPRODUCTION);
    - taps are not biometric data.
  - It must overcome:
    - Art. 3(39) tests what the system infers;
    - the taxonomy has an `emotional` domain;
    - item 38's own proposed sentence says the app "estimates your emotional state" (P10 spec §6, 4bc06ef);
    - C(2025) 5052 para 251 lists heartbeats among behavioural biometrics.
- **C3. It is wellness, not medical.**
  - Argument: raw numbers, no ranges, no alarms; MDR Recital 19.
  - It must overcome: intended purpose is read from the maker's own statements, and P4's why lines and aims legends are where a claim would be made.
- **C4. Showing the live heart rate on the device is not processing.**
  - Argument: under the display-only reading of item 109(b), the number never leaves the phone.
  - It must overcome: the PPL and GDPR definitions of processing include use by the controller's software. On-device display is still processing, under the grant.

### 0.8 Unretrieved (still open; what it would settle; the cheapest way to get it)
- **U1. The Art. 50 Guidelines PDF** (the reference number is still UNVERIFIED). It would settle REG-006, REG-008 and REG-012. Open it in a browser.
- **U2. The OJ texts of Reg. 2024/1689 and the Digital Omnibus** (the points that apply from 2 Dec 2026). EUR-Lex in a browser.
- **U3. The PPA's draft AI guidance PDF** (it is served, but binary here). It would settle REG-259.
- **U4. The enacted text of Amendment 13** (Reshumot).
- **U5. The FDA General Wellness text.**
- **U6. RCW 19.373** (Washington).
- **U7. MDCG 2019-11 rev.1.**
- **U8. The medical-devices division's software guidance** (Israel).
- **U9. EDPB 03/2022.**
- **U10. NEW: EDPB Guidelines 2/2019 on Art. 6(1)(b),** final version adopted 16 Oct 2019 (landing page RETRIEVED 2026-11-28; the PDF is binary here).
  - It would settle the EU-grade note on item 110: whether learning from skip point and completion is "necessary" for the contract or needs another basis.
  - The section on personalisation is the one to read. Open the PDF in a browser.

## 1. P2 facts from the code
- **The wire is unchanged:** `emotion_update {taps, textPrompt, activity}`, then `request_playlist` (charter §0.2; `socketClient.ts:379-402` (4bc06ef)).
- **The heart entry sends a heart-rate value to the server** (`socketClient.ts:407-415` (4bc06ef)). The log carries only `hasHr` (`:414`), so MB-023 is fixed.
- **The note** is kept only when `admitHealthProcessing` passes (`biometricHandler.js:1027`, `:1169` (4bc06ef)). It is passed on as `textPrompt` (`:1353`).
- **The `[gen.targets]` log** carries taps, activity and targets (`:1448` (4bc06ef)). Item 39 keeps such logs under the consent. RA-91 trims this one (C-P4-1).

## 2. MUST
- **P2-M1. The AI line** (A10). It is pinned above the scroll region (DEC-140), with item 38's sentence. It is never changed for P2's own reasons (RB2-4).
- **P2-M2. The note exists only with a current grant.**
  - The adapter refuses `setTextPrompt` without one and clears the stored note (`cold.emotion.<uid>`) when the grant is lost.
  - The server stops using a note without a grant before any non-owner build (item 108).
  - Sources: REG-250; Art. 9(2)(a) and 5(1)(c).
- **P2-M3. Heart entry and Live** appear only while the lane is open under a grant, and only as presence, never a number. Their existence is subject to ש1 (RB2-2).
- **P2-M4. The field receives `stress:0, confidence:null`** until P9's switch exists (DEC-141). Item 54's response to the estimate is P9's, and only for consenting people.
- **P2-M5. Mood-only is whole:** no consent prompt and no nudge (items 58 and 114; REG-041).
- **P2-M6. Failure and progress lines come from closed codes only,** never from `message` (C-P2-2; QA-146).

## 3. MUST NOT
- No state label, confidence or inferred tint.
- No therapy or "process" framing (REG-239, REG-244, REG-245).
- No work or study chips (Art. 5(1)(f), REPRODUCTION).
- No prompt timed by an inferred state (REG-017).

## 4. Findings specific to P2
- **RB2-P2-1 · Medium · spec §2 and §7.** `session.live.explain` cites item 54 as its authority. Item 54 governs the live background (the field, P9), not Live mode.
  - Fix:
    - Drop the item-54 citation.
    - Source the sentence under A7: it may say that new music also follows "how it reads your state" only if the Live push path builds its targets with the estimate for a grant holder. G5 verifies that against the code at the build head.
    - If ש1 is answered broadly, the key is retired.
- **RB2-P2-2 · Low · spec §7.** These are N with a G5 condition and pass provisionally against A1 and A3:
  - `session.note.label`/`.helper` ("A note for the music · Optional. Up to 500 characters.");
  - the six `activity.*` keys.

  `activity.windingDown` must stay a context, never a state word, in the Hebrew too.

## 5. Strings
- **Held R:** `legal.aiDisclosure.short`, with its HE twin (M4).
- **R ▢:**
  - `plate.rim.*`, `placement.*`, `session.voice.*`;
  - `session.heart.*` and `session.live.*` (subject to ש1);
  - `session.genesis.assembling`, `session.list.preset.*`.
- **N with a G5 condition:** `session.note.*`, `activity.*`.
- **N:** the rest of spec §7.
- **Locked:** GET SPOTIFY FREE, "Spotify".

## 6. Device storage (REG-206 record)
- `cold.emotion.<uid>`: it must clear the note when the grant is lost.
- `koko.liveMode`: per device. C-P2-3 forces it off when the owner uid does not match.

## 7. By market
- **Israel:** I1–I5, P2-M2, and the Hebrew AI line before navigation.
- **EU grade:** Art. 50(3)/(5), Art. 9(2)(a), Art. 25(2) (REG-058).
- **UK and US:** not engaged on item 27.

## 8. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-086.

**Pre-cutover legal conditions (not HALTs):**
- item 108 (BE-264, BE-266);
- ש1 answered;
- O1: final EN and HE text in every R slot.

## 9. What I am not saying
- I do not say P2 is compliant.
- I do not say whether taps are health data (REG-031 stays OPEN).
- I do not say which reading of item 109(b) is right.
- I do not say the proposed AI sentence is approved; it is M4 copy.
=== END P2 brief-regulatory ===

=== BEGIN P3 brief-regulatory ===
# P3 · Playing, Up Next and the strip · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts
- **No playback reaches testers in policy v1.** Spotify is dormant (item 34), so testers get `noProvider`. Only the owner's existing link plays.
- **No listening event is emitted by any build in policy v1.** `playback_event` is built pure and not emitted while H-B2-1 stands (charter §0.6, C-P3-4), and the Spotify adapter may not emit until DEC-039 (item 110).
- **The reward lane can learn from heart-rate data** ("the reward can come from the heart-rate slope", `backend/app/services/learning/rewardDispatch.js:30-34`, at 306b746). It has no consent check of its own (my 11-24 row 8, still open).
- **Outbound links:**
  - `spotify:track:<id>`;
  - `https://open.spotify.com/track/<id>`;
  - `market://details?id=com.spotify.music` and the Play web listing.

  No token and no query string (charter §6; item 111).

## 2. MUST
- **P3-M1. No health, mood or effect words in `playing.*`** (A1; Consumer Protection Law s.2).
- **P3-M2. Listening events are a processing activity on the contract basis** (item 110; item 36 for the library). Before any build emits one:
  - a record-of-processing entry (REG-059);
  - the policy describes skip, skip point and natural end;
  - learning from heart-rate data stays on the health row (DEC-190 round 7);
  - learning without a grant is keyed by time and activity only (item 46).
- **P3-M3. What an event may carry:**
  - no event for a foreign track (QA-104);
  - `positionMs` only on a skip (Art. 5(1)(c) at EU grade);
  - `complete` only within `END_EPSILON` of the end (RA-70).
- **P3-M4. No AI line while P3 shows no state word and no receipt line** (QA-126). If either appears, the line comes with it.
- **P3-M5. Nothing plays on its own, and no inferred state drives playback** (CMP-034, REG-017; `autoContinue` false, C-P3-2).
- **P3-M6. Links carry no tracking parameter** (item 111). DEC-193 supersedes DEC-112.

## 3. MUST NOT
- No visual synced to the music or to the heart rate (REG-016).
- No persistence of Spotify content (charter §0.4).

## 4. Findings
- **RB2-P3-1 · Medium · policy text (owner (c) at M4).** Item 110 rules what learning may use, but no v1 build performs it (§1). Policy v1 follows the code (DEC-190 round 6; item 25).
  - Fix: the policy author treats listening-event learning as owner question ש4. Any later switch-on is then a policy-version event.
- **RB2-P3-2 · Medium · backend row (carried, not new).** `rewardDispatch.js:78-130` (306b746) has no consent check of its own.
  - Under item 108, health-derived reward and estimate-keyed buckets must stop for a person without a grant before any non-owner build.
  - Check whether BE-264, BE-028 or BE-094 covers it. If none does, file a row.
- **RB2-P3-3 · Low · A7, for compliance at G5.** `provider.beta` ("Spotify playback is a beta for invited testers.") is not true of policy v1: under item 34 no tester gets Spotify playback.

## 5. OPEN
- **P3-O1. OD-10(3):** is a heart-shaped set played through Spotify a disclosure of health-derived data? Deferred to the Spotify DEC (DAN-135). Item 35 discloses the play command.
- **P3-O2. REG-012 (Art. 50(1)):** P2's line is the notice at the first interaction.

## 6. Strings
- **No R strings.**
- **N:** `playing.*`, under P3-M1.
- **Locked:** OPEN SPOTIFY, GET SPOTIFY FREE, "Spotify".
- **Compliance words:** `provider.beta`.

## 7. Device storage
- None.

## 8. By market
- **Israel:** Consumer Protection Law s.2; the s.11 notice covers listening-event learning when it starts.
- **EU grade:** Art. 6(1)(b) (U10 would settle whether it can carry this).

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-008
- CMP-022
- CMP-138
- H-B2-1

## 10. What I am not saying
- I do not say Art. 6(1)(b) carries completion and skip-point learning at EU grade.
- I do not say playing a heart-shaped set through Spotify is, or is not, a disclosure.
=== END P3 brief-regulatory ===

=== BEGIN P4 brief-regulatory ===
# P4 · Receipt, "why this music" · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts
- **`targets.healthInputs` is the wrong source for readings attribution.** It is true whenever `affect != null` (`backend/app/services/generation/targetsBuilder.js:138` (4bc06ef)). The charter correctly sources readings from `hrDriven || profileShaped` instead (C-P4-1).
- **The activity on a set may not be the person's chip.**
  - On the emotion path it is the chip, or else the watch-detected activity (`backend/app/sockets/biometricHandler.js:1057-1062` (4bc06ef)).
  - On the heart path it is always watch-detected.
  - The LLM path can also take an activity from the note (`backend/app/services/geminiEngine.js:189` (4bc06ef)).
  - The cadence lock follows the activity (`backend/app/services/biosonic/translate.js:277` (4bc06ef)).
- **Under item 108 the estimate is never built for a person without a grant,** so the Why block has no input on that branch.
- **After the cutover, testers can hold grants** (P2 brief §0.3). The Why, confidence and readings lines then reach people other than the owner.

## 2. MUST
- **P4-M1. Legal lines.** The held `legal.aiDisclosure.short` sits in view with the why line and the confidence word when they first appear. The held `legal.medical.disclaimer` and `legal.medical.consult` are never truncated at 2.0 (REG-005, REG-079, REG-082).
- **P4-M2. The Why block fails closed.** It shows only with a current grant, an estimate-shaped set, a non-null `confidenceWord` and a `whyKey` in the closed Map. Item 108 makes the server side true before any non-owner build.
- **P4-M3. Readings attribution comes only from `hrDriven || profileShaped`, plus watch-detected activity** (RB2-P4-1). Never from `healthInputs`. Health Connect is never called "live" (QA-136).
- **P4-M4. Why lines are written new for M4.** They describe tempo, energy, texture and shape only. No feeling, body, need or change of state (REG-070, REG-081, REG-082, REG-208, REG-227, REG-244). The server templates are not mirrored (11-24 §0.3).
- **P4-M5. Confidence is one word, never a number, never `targets.confidence`** (DEC-059 still OPEN, so T9 fires).
- **P4-M6. Aims.**
  - A readings-shaped set gets coarse codes only.
  - `targetBpm` is null on heart and Live sets (RA-56; I confirm the regulatory side of this at G5).
  - Brightness shows only on a set built from taps, as the person's own placement.
  - Tempo is never next to heart wording (REG-227).
- **P4-M7. Favorites claims nothing about mood or heart.**

## 3. MUST NOT
- No state ID or name.
- No inferred magnitudes.
- No TrajectoryFigure (an effect claim, REG-070 and REG-208).
- No caption.
- No match percentage.

## 4. Findings
- **RB2-P4-1 · Medium · charter C-P4-1 and spec §5.** `receipt.activity.driven` ("Shaped by the activity you chose.") and `.cadence` ("Tempo matched to your activity.") are N keys. The first is false whenever the activity was watch-detected or taken from the note (§1; A7; REG-217; Consumer Protection Law s.2). A watch-detected activity is also a reading that `shapedByReadings` omits.
  - Fix:
    - C-P4-1 adds `codes.activitySource: chip|watch|note|null`.
    - "you chose" renders only for `chip`.
    - `watch` sets `shapedByReadings` and falls under the grant display rule, with its own R wording in `receipt.readings.*`.
    - `note` gets its own R wording or no line.
    - Move `receipt.activity.*` to N with a G5 condition. Its watch variant is R.
- **RB2-P4-2 · Low · spec §5.** The confidence frame "How sure the reading was: {word}. It can be wrong." is R. G5 checks that it does not read as a second AI disclosure that diverges from item 38's sentence.

## 5. OPEN
- **REG-046 and REG-056 (Art. 22 is not engaged):** neither blocks.
- **REG-001:** EU calendar only.

## 6. Strings
- **Held R:**
  - `legal.aiDisclosure.short`, with the RB2-4 constraint;
  - `legal.medical.disclaimer`, `legal.medical.consult`;
  - HE twins at M4.
- **R ▢:**
  - `receipt.basis.*`, `receipt.why.*`, `receipt.confidence.*`, `receipt.readings.*`;
  - `receipt.aim.tempo`, `receipt.aim.tempoBand.*`;
  - `receipt.trust`;
  - the watch variant of `receipt.activity.*`.
- **N with a G5 condition:**
  - `receipt.section.*`, `receipt.legend.ceiling`;
  - `receipt.aim.brightness.fromPoints`;
  - `receipt.activity.driven|cadence` (RB2-P4-1).
- **N:** `receipt.title`, `receipt.kind.*`, `receipt.stale`, `receipt.partial.*`, `receipt.close`, `receipt.manageHc`.

## 7. Device storage
- None. `setAimsStore` is memory only.

## 8. By market
- **Israel:** Consumer Protection Law s.2, the Medical Equipment Law, REG-259.
- **EU grade:** Art. 50(3), Art. 5(1)(a) and (d), REG-071, REG-081, REG-082.

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-008
- CMP-086

## 10. What I am not saying
- I do not say the receipt is required by Recital 60.
- I do not say any proposed R wording is approved.
=== END P4 brief-regulatory ===

=== BEGIN P7 brief-regulatory ===
# P7 · Body · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts at 4bc06ef
- **The route still has no consent gate:** `router.get('/state', auth, getPulseState)` (`backend/app/routes/pulse.js:7`).
- **Drift is still sent** (`backend/app/controllers/pulseController.js:105`, `:171`).
- **The legacy labels** are remapped only on the client (`stateDisplayVocabulary.ts`, J18, at 306b746).
- **Item 109 rulings:**
  - (a) watch values are owner-only numbers;
  - (b) the live heart rate is shown on the phone and not sent;
  - (c) raw heart rate is removed from unused messages.
- **After the cutover, testers can hold grants** (P2 brief §0.3). P7's numbers then reach people other than the owner, each seeing only their own.

## 2. MUST
- **P7-M1. Enforcement in two places.** The server gate C-P7-1 plus fail-closed rendering on the client, before any non-owner build (REG-026, REG-250; item 108's principle). A consent-store failure gives a 5xx, never a 200 with data.
- **P7-M2. Drift is removed from the response** (DEC-072, still OPEN, so T9 fires). No alert of any kind (REG-077).
- **P7-M3. The headline.**
  - "Read as {word}" from a closed Map keyed from `affect` only.
  - The `emotional` domain and off-list values fall to the fallback.
  - No headline from the legacy status, never tinted, never the state ID (REG-076, REG-081, REG-083).
- **P7-M4. Legal lines.** The held AI line sits beside the headline. Each held medical line appears exactly once, and none is truncated at 2.0.
- **P7-M5. Confidence** is one word from `affect.confidence`, never coverage, and absent without `affect`.
- **P7-M6. Numbers** are plain, with units. No ranges, "normal", value colours, verdicts or trends. No morning buckets. No readiness (REG-078, REG-084, REG-226).
- **P7-M7. The live heart rate (item 109(b))** comes only from the phone, only with a current grant and an open lane, and within the DEC-087 limit.
  - It is never sent, logged or persisted (A9).
  - On-device display is still processing under the grant (counter-case C4).
- **P7-M8. The source line.** "From {app} via Health Connect" appears only for an origin this phone read. It is never on BLE or Garmin rows (REG-217; s.2).
- **P7-M9. No-grant and stale-grant states.** A neutral R explanation, with no action until P5 can record a grant. After the cutover, one plain action and no repeated prompting (REG-036, REG-041).
- **P7-M10. Garmin is hidden in B2.** When it is shown: a text credit, "Body Battery™" locked, its values owner-only under item 109(a). Its categories wait for a re-consent (item 23).

## 3. MUST NOT
- No SpO₂, respiration or stress.
- No "Open Garmin Connect" for someone who does not use Garmin.
- No history charts.
- No `%` node.

## 4. Findings
- **RB2-P7-1 · Medium · charter.** C-P7-1's prerequisites list DEC-080, DEC-072 and ADR-0019 but not item 109. Item 109 is the owner's answer that DEC-080 records.
  - Fix: record DEC-080 with item 109's three parts before C-P7-1 and the P7 batch PR (T9). Items (a) and (b) also constrain ADR-0019's text.
- **RB2-P7-2 · Low · spec §2.** The "Now" row exists only if ש1 does not bar the BLE feed's path. Under either reading, the P7 display itself sends nothing. Keep the row, and the P7-17 filmstrip, under P7-M7.

## 5. OPEN
- **P7-O1. REG-002** (is the nine-rule classifier an AI system?). Moot for display: the headline comes from `affect` only.
- **P7-O2. REG-221 (HBNR personal health record).** Not engaged on item 27; it attaches if item 27 proves wrong.
- **P7-O3. REG-260, REG-080, REG-211 (medical or not):** P7's copy sets the intended purpose.
- **P7-O4. P7-C option B (a server-side origin)** is a T4 change and the owner's (c) before any multi-device launch.

## 6. Strings
- **Held R:** `legal.aiDisclosure.short`, `legal.medical.*`, with HE twins at M4.
- **R ▢:**
  - `body.state.readAs`, `state.word.*` (no `emotional` domain), `state.fallback`;
  - `body.confidence.*`;
  - `body.consent.required.title`, `body.consent.stale.title`;
  - `body.garmin.readiness` (held).
- **Locked:** `body.garmin.bodyBattery`.
- **N with a G5 condition:** `body.empty.*`, `body.section.*`, `body.access.partial`.
- **N:** metric names, units, `body.refresh*`, `body.error.*`, `body.source.*` (under P7-M8).

## 7. Device storage
- None. Memory only (C-P7-2).

## 8. By market
- **Israel:** s.3 (special-sensitivity health information); s.13 access is consistent with showing a person their own data; no treatment claim (OD-3).
- **EU grade:** Art. 9(2)(a); REG-075 to REG-081 and REG-084.

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-086

**Pre-cutover legal conditions (not HALTs):** C-P7-1 deployed; DEC-080 and DEC-072 recorded; ADR-0019.

## 10. What I am not saying
- I do not say P7 is a personal health record, a medical device, or wellness.
- I do not say on-device display falls outside privacy law.
=== END P7 brief-regulatory ===

## Covering note

### Questions for the owner
Ordered by what they unblock. Each one is a choice; I do not decide.

**ש1 (עיקרית, פריט 109(ב)).** פסקת שהדופק החי שהטלפון קורא מוצג במסך הגוף ולא נשלח לשרת. האם זה חל רק על התצוגה במסך הגוף, או על הדופק החי בכלל? היום, במסך הבחירה, הכפתור "מהדופק" ומצב Live שולחים את הדופק לשרת כדי לבחור מוזיקה, וזה מכוסה בהסכמה הבריאותית (פריט 35).
- "רק התצוגה במסך הגוף (מומלץ)": מסך הגוף לא שולח כלום. הבחירה מהדופק ומצב Live ממשיכים לשלוח לשרת, בהסכמה.
- "הדופק החי לא יוצא מהטלפון בכלל": הכפתור "מהדופק" ומצב Live יתוכננו מחדש או יורדו.

**ש2 (מתי, פריט 109(ג)).** השרת מפסיק לשלוח לטלפון דופק גולמי בהודעות שאף מסך לא צורך. מתי זה קורה?
- "יחד עם המעבר (מומלץ)": באותו מועד שבו השרת מפסיק את הערכת המצב ואת ההערה (פריט 37), לפני שמישהו מלבדך מקבל גרסה.
- "אחרי המעבר": נרשם כשורת משימה.

**ש3 (שורת ה־AI וההסכמה, פריט 115).** שורת ה־AI זהה בכל המסכים, וקבעת שהיא נכללת בטביעת האצבע של ההסכמה הבריאותית. המשמעות: כל שינוי בה, גם בגלל מסך אחר, יוצר גרסת הסכמה חדשה, וכל מי שהסכים יתבקש להסכים שוב.
- "שורה אחת שננעלת עם ההסכמה (מומלץ)": בדיקה אוטומטית קושרת את הנוסח, באנגלית ובעברית, לגרסת ההסכמה. שינוי בשורה דורש את אישורך ויוצר גרסה חדשה.
- "שורה נפרדת למסך ההסכמה": שתי שורות לאישור ב־18.12. שינוי בשורה של שאר המסכים לא נוגע בהסכמה.

**ש4 (למידה מהאזנה במדיניות).** בגרסה הראשונה אף גרסה של האפליקציה לא שולחת אירועי האזנה: אצל הבודקים ספוטיפיי רדום, ואצלך הנגן לא שולח אירועים עד ההחלטה על DEC-039. האם מדיניות הפרטיות בגרסה 1 מתארת את הלמידה מדילוג ומסיום?
- "רק מה שפועל בגרסה 1 (מומלץ)": המדיניות תואמת לקוד. כשהלמידה תופעל, זו גרסת מדיניות חדשה.
- "לתאר כבר עכשיו, בתנאי": המדיניות אומרת שהלמידה פועלת כשהנגן פעיל.

### What I could not verify
- **EDPB Guidelines 2/2019** (Art. 6(1)(b)). Only the landing page was retrieved, on 2026-11-28; the PDF is binary here (U10).
- **The Art. 50 Guidelines reference number** is still UNVERIFIED (U1).
- **Whether any server path other than the mood run builds `bio:affect:` from taps** for an account with no provider, at 4bc06ef.
- **Whether P5 renders the same AI key.** I rely on one line of B3's spec (`Kokonada-private/design-v2/B3_round1/designer_G0_G4_at_4bc06ef.txt:1027`).
- **Main at 5d36d02.** I did not read it directly. I read DEC-194 at 4bc06ef, plus the private rulings file for items 104–115.
- **Backend lines marked 306b746** were not re-read: `rewardDispatch.js` and the state-taxonomy templates.

VERDICT: BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Open HALTs by page (the compliance-auditor's list, for gates.json):
- P2: CMP-086
- P3: CMP-008, CMP-022, CMP-138, H-B2-1
- P4: CMP-008, CMP-086
- P7: CMP-086

Pre-cutover legal conditions, alongside the HALTs:
- item 108 (BE-264, BE-266);
- C-P7-1;
- DEC-080 and DEC-072 recorded;
- ש1 answered;
- O1: final English and Hebrew text in every regulated slot;
- the policy published (items 15 and 16).
