## compliance-auditor
# P2 Session — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Charter and spec: `Kokonada-private/design-v2/B2_round1/` (P2). Sources re-read 2026-11-28, as in the covering note.

## External surfaces
- Socket wire: `emotion_update {taps, textPrompt, activity}`, `request_playlist`, `request_heart_playlist {reqId, heartRate}` (`mobile/KokonadaHealth/src/net/socketClient.ts:407-415`), `live_mode`.
- Server-side LLM receiving closed tags (BE-229, BE-261).
- Spotify in the provider notice actions and in the hand-off strip (P3's StripBinding):
  - the Spotify full logo, the cover, title and artist;
  - the locked labels;
  - `market://details?id=com.spotify.music`, then the Play web listing.
- The held `legal.aiDisclosure.short`.
- No OS permission, deep link, export or analytics.

## MUST
1. **The strip.**
   - Two rows (F-STRIP A) on a solid ground plate.
   - The full logo is white on the dark face and black on the light face. Its visible mark is at least 70 dp wide, with an exclusion zone of half the icon's height on every side. Spotify Design Guidelines: "never be smaller than 70px in digital"; "The exclusion zone is equal to half the height of the icon"; "The white logo should be used on dark colored backgrounds", "The black logo should be used on light colored backgrounds".
   - The cover is never cropped, overlaid or blurred, at radius 4 (8 at ≥ 600 dp).
   - The strip carries its own LinkBack (Developer Policy II.4.2, CMP-008, CMP-009).
2. **Notice actions.**
   - The not-installed action is exactly `GET SPOTIFY FREE`. It opens `market://details?id=com.spotify.music`, then `https://play.google.com/store/apps/details?id=com.spotify.music`, with no parameters (DEC-193; Design Guidelines: "the user should be directed to the app store so that they can install Spotify"; ruling 111).
   - Sign in is the only interactive authorize path (CMP-035).
3. **Overlays.** The Options sheet and its scrim stop at the strip slot's top. Cover, metadata and attribution stay visible: "Don't overlay images or text on top of the artwork… This includes applying overlays and blurring."
4. **A late reply never plays.** A READY after the 30 s settle, or one re-sent after the app was backgrounded, never starts playback (RA-60, CMP-034). P2-33 proves it.
5. **The grant decides three things** (ruling 108; charter §6; OD-10):
   - Heart, Live and the note render only while HealthStatePort reports a current grant.
   - `session.live.explain` says Live follows the state estimate. That is true only where the server estimates, which after ruling 108 means only with consent.
   - A rendered Live row without a grant would be a misleading capability claim: Play "Health Content and Services", "misleading or potentially harmful"; CMP-086.
6. **Server gates.** BE-264 and BE-266 land before any build reaches anyone but the owner (ruling 108). Record this in `gates.json` as a pre-distribution condition.
7. **Fixtures.** Grant fixtures are fake ports only. No "Agree" is tapped before 2026-12-18 (ruling 114).
8. **Fonts.** Bellefair (DEC-052) is used only for the voice line at `type.voice.m`. It is never used for labels, buttons, numbers or legal copy, and never above weight 400.
9. **Lab data.** Strip covers and metadata in the lab are synthetic (CMP-037; X6).

## MUST NOT
- A heart-rate number, a state label, a confidence or an inferred tint (ADR-0005, ADR-0013, CMP-086).
- The Spotify logo on the field, over artwork, or as the link itself. F-STRIP B is rejected: CMP-009 (SETTLED) requires a text link, and the labels must be one of the guideline strings.
- Any persistence of Spotify content (X7; Terms IV.3.2: "Do not locally cache any Spotify Content, except as strictly necessary").
- A tracking parameter on any Spotify or store URL (ruling 111).
- A consent prompt or nudge (item 58, REG-041).

## Findings
- **CA-B2-02 (P1, NEEDS CHANGE, open owner question 1).** Ruling 109 says live heart rate "is not sent to the server". P2's heart entry sends `heartRate` at `socketClient.ts:407-415`, and Live streams readings.
  - The Play Data safety section must declare the heart rate if it is sent. The User Data policy was not re-fetched today, so that clause is UNVERIFIED.
  - Fix: the owner rules the scope. Until then, heart and Live stay lab-only. If option (b) is chosen, they are removed from the cutover.
- **CA-B2-03 (P1, NEEDS CHANGE, spec).** The spec's well modes `heart` and `liveSentence` and the Options Live row are conditioned only on "lane open". Add "∧ HealthStatePort current grant" to match charter §6 and ruling 108.
- **CA-B2-04 (P1, ruling on the designer's forks).**
  - F-STRIP A is the only compliant option.
  - The designer's G5 question 1: row 1 opening P3 is COMPLIANT. The metadata is "accompanied by" the LinkBack in row 2 (Policy II.4.2), and truncation is allowed because P3 shows the full strings ("You may truncate metadata if space is limited… The user should always be able to view the entire metadata").
- **CA-B2-05 (P2, verify at G11e).**
  - 20 dp × (3432/940) = 73.0 dp holds only if the PNG has no built-in padding. Measure the visible mark at least 70 dp wide.
  - Measure the exclusion zone from the icon's own height, not from the PNG box.
  - X5 provenance is owed: record the SHA-256 against Spotify's official pack in `AttributionSlot/manifest.ts`.
- **CA-B2-13 (P2, ledger).** CMP-008 is added to P2's HALTs, because the strip on P2 carries Spotify metadata and a link-back.

## Locked strings
`GET SPOTIFY FREE`, `OPEN SPOTIFY` (on the strip), "Spotify", exact-string tested (DEC-053 is OPEN, so T9 fires).

## Reserved slots
- `legal.aiDisclosure.short` (held).
- consentSlot (lab dial only; nothing in app builds).
- The R keys as in the spec.

## Copy under a G5 condition
- `activity.*` are contexts, never states.
- `session.note.label` and `session.note.helper` invite no health or mood disclosure.
- `provider.*` wording.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Wire (emotion, playlist) | COMPLIANT |
| Heart and Live path | NEEDS CHANGE (CA-B2-02, CA-B2-03) |
| Strip (via P3) | NEEDS CHANGE (CA-B2-05 proof) + HALT CMP-008 |
| Provider notices | COMPLIANT (DEC-193, ruling 111) |
| Options sheet overlay | COMPLIANT |
| Claims and copy | HALT CMP-086 until G5 freezes the copy |

HALTs for `gates.json`: CMP-086, CMP-008 (strip).
## regulatory-researcher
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
## resilience-auditor
# P2 · Session: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3` (branch `design/v2-b1`).
- CH = `Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`.
- SP = `Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`.
- Rulings: DEC-194 items 1–6 and 21–107; items 108–115; DEC-195 to DEC-198; DEC-192 rulings 6 and 9–17.

This brief also holds the findings and tests for B2 §0, which P3, P4 and P7 take in by reference.

## 1. State matrix (QA ids)

| State | Trigger | Expected | QA | Proof tier |
|---|---|---|---|---|
| idle, first run | mount, empty cold lane | field, plate and AI line in the first frame; Well `none` (or `heart` per §4) | QA-126, DEC-032 | jest + G11e lab |
| idle, returning | mount with restored taps | beads shown; CTA shown and pressable at once; no Genesis | QA-017, QA-178 (proposed) | jest + cutover G11e (`am kill`) |
| 1–3 beads; 4th replaces; remove | PlateTouch | 0 packets on place, replace, remove or undo | QA-090 | jest (wire over FakeSocketServer) |
| list | PlateEntry, and TalkBack | same reducers and cap; focus returns to the plate node | QA-127, QA-033 | jest + G11e TalkBack log |
| context sheet, with grant | Options | activity chips; note field | OD-10, item 108 | jest |
| context sheet, no grant / unknown | Options | no note field; the stored note is cleared; **no note on any packet** | OD-10, item 108, RA-93 | jest (shadow.noteNeedsGrant) |
| loading (generating) | commit | CTA latched busy; Genesis line after 400 ms | QA-001, QA-009 | jest + G11e |
| slow (library building) | `LIBRARY_BUILDING` only | building line; Genesis stays | QA-009, RA-65 | jest table |
| in flight / warming | `IN_FLIGHT`, `WARMING_UP` | finding line, never "first set" | RA-65 | jest table |
| assembling (Live) | `ASSEMBLING` while local Live is on | assembling line; ignored while Live is off | RA-67 | jest table |
| served | READY(latest, emotion or heart) | release; strip; one `ready` announcement | QA-092 | jest |
| failed × {timeout, offline, noProvider, noPlayableProvider, noHeartRate, empty, generic} | closed `reason` | the line from codes; never `message` | QA-008, QA-146, RA-64 | jest + G11e |
| abandoned at the 30 s settle | settle | request abandoned in the runtime; a late READY plays nothing; no re-send on reconnect | QA-174 (proposed), RA-60 | jest (shadow.genesisEnds) + cutover G11e |
| superseded | a re-commit mid-run | the newest intent is served | QA-092, RA-66 | backend test |
| biometric READY during a manual Genesis | Live push | manual Genesis unchanged; no haptic | RA-67, RA-55 | jest table + shadow.noHapticOnPush |
| provider × {ready, noProvider, notInstalled, needsSignIn, cannotPlayHere, disconnected} | PlaybackPort | per §4; no commit, heart or Live outside {ready, disconnected}; 0 authorize | QA-122..125, RA-57 | shadow.p2WellTotality |
| lane × {closed, unknown, open without feed, open with reading, Live on, withdrawn at foreground} | HealthStatePort | heart and Live only while open; withdrawn → stored off; unknown → hidden, preference kept | QA-020, RA-61 | jest |
| HR stale | strap out of range | heart entry gone within the DEC-087 limit | QA-005, RA-62 | shadow.liveHrLiveness + G11P |
| offline | P1 banner | plate does not move | QA-006, QA-007 | G11e |
| blurred / background | tab change, Home | 0 field frames, 0 clock callbacks; server told Live off | QA-018, RA-59, RA-96 | jest + G11e gfxinfo + G11P Perfetto |
| reduced motion | OS setting | designed stills, 0 frame work | QA-010, QA-034 | jest + G11e |
| **battery saver** | OS power save | low-power tier within 1 s; restores on exit | **QA-011, QA-035 (missing, RA-102)** | jest + G11e |
| **thermal** | forced status | tier by the fixed table | **QA-012, QA-036 (missing, RA-102)** | G11P |
| 200% font; 1.3 and 1.5 | font scale | nothing essential truncates; voice box below the plate at ≥ 1.5 | QA-013 | G11e dump |
| RTL | locale | plate root LTR; quadrants equal to LTR | QA-014, QA-088 | jest + G11e (gesture half at G11P) |
| 320 dp; ≥ 600 dp, both orientations | window | no clipping; content bounded | QA-015, QA-016 | G11e |
| account switch | logout, then sign-in | no taps, note, Live, request or store of A's | QA-019 | jest sweep (RA-95) |

## 2. Stress and boundary cases (write these RED first)
- 10 CTA presses in 1 s with taps unchanged → 1 request. A press while latched → 0.
- READY(latest) after `failed` → ignored. READY with a reqId older than latest → ignored. READY{trigger:'biometric'} with the latest reqId → manual Genesis unchanged.
- The settle at 30 s with building retries in flight. The abandon is keyed to the reqId that began. A `begin()` from building (`mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:84`) re-arms the settle. A `begin()` from assembling (`:81`) never abandons a manual request it did not start.
- Transport drop and reconnect while backgrounded with Live stored on → the server is told `enabled:false` (RA-96).
- A grant that is `unknown` at a cold boot with a persisted note → no note on the first connect (RA-93).
- A quiet-zone presence of −0.01, 1+1e−9 or NaN, and a chrome rect absent → equal lengths ≤ 6, fixed slots, no switch to the fallback (RA-68).
- A builder throw mid-life switches FieldView to its fallback. New placements after that must still show the CTA (RA-58b, during the mount).
- The availability product of 6 values × lane 3 × reading 2 × taps 4 × live 2 × gen 6 resolves totally (shadow.p2WellTotality).
- Live is A's '1' in the KV, and a fresh module graph signs in as B → Live is off (RA-69).

## 3. Findings

### B2 §0 (common)

RA-93 S1 EXPOSED — `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:65-68`; `mobile/KokonadaHealth/src/net/socketClient.ts:187-192,379-389`; CH:228,280 — the free-text note reaches the server with no grant.
- What happens:
  - On every connect and reconnect, KokonadaSocket re-sends `emotion_update` with `textPrompt`, read straight from the cold store.
  - C-P2-3's refusal sits in the sessionAdapter's `setTextPrompt`, which this path never crosses.
  - So a note persisted in the cold lane, or typed before a withdrawal, leaves the phone while the grant is `unknown` at boot, or before the adapter clears it.
  - Ruling 108 stops the server using it (the server already gates storage at `backend/app/sockets/biometricHandler.js:1027-1033`), but it is still received. Invariant 11 (CH:280) cannot hold as drafted.
- fix:
  - `getEmotionIntent` in playbackServices sends `textPrompt: ''` unless the lane verdict is `open` (fail closed on `unknown`).
  - The cold lane's stored note is wiped at hydrate when the verdict is not `open`.
  - Add `playbackServices.ts` (wiring) to C-P2-3's file list.
  - BE-266 (ruling 108) stays the server gate.
- pin: `mobile/KokonadaHealth/src/__tests__/shadow.noteNeedsGrant.test.ts` (below); QA-019 amendment.

RA-94 S1 EXPOSED — `mobile/KokonadaHealth/src/health/bleHeartRate.ts:10`; `mobile/KokonadaHealth/src/health/biometricsWiring.ts:5`; `mobile/KokonadaHealth/src/net/socketClient.ts:407-417`; CH:133,250-251,362 — the drafted heart paths keep sending the live heart rate to the server, against the literal text of ruling 109.
- What happens:
  - BLE readings are pushed to `/api/integrations/watch/hr` (via `pushLiveHr`).
  - `request_heart_playlist` carries `heartRate`, and §0.2 pins that wire "byte-unchanged".
  - Live (P2-F) works only because the server sees the heart rate.
  - Ruling 109: "the live heart rate the phone reads is shown on Body and not sent to the server".
- fix: none can be chosen here. It waits on the owner's answer to the covering note's question.
  - Under (b), heart and Live leave P2, and `pushLiveHr` and the heartRate field are removed. That is T8, so the custodian reviews.
  - Under (c), the client sends a closed band only.
  - Under (a), the charter records the scope of 109 in §0.8.
- pin: under (b) or (c), a socket and REST capture test: 0 client packets carry a numeric heart value. It is written once the owner answers.

RA-95 S1 INTRODUCED — CH:153,632-637; `mobile/KokonadaHealth/src/experience/profile/profileServices.ts:26-44` — "the teardown resets every B2 store" has no landing PR.
- What happens:
  - The teardown composition is `profileServices.ts` with `sessionTeardown.ts` (J5).
  - Neither file is in any C-path. C-P7-2 lists only `pulseApi`, `pulseStateStore` and `apiClient`.
  - At 4bc06ef, `clearLocal` never calls `orchestrator.clear()` (only `clearSpotifyPlayback` does, at :50). It resets the track but not the cover pair (:38 against :52-53). It never touches `pulseStateStore` or `generationStatusStore`.
  - So RA-51 (S0) and RA-52 have no file to land in.
- fix: a new C-P0-T (to main; J5, J3) with `mobile/KokonadaHealth/src/experience/profile/profileServices.ts`, `.../sessionTeardown.ts` and their tests. It must:
  - call `orchestrator.clear()`;
  - set the cover pair to null;
  - reset pulse, generation status and setAims by epoch;
  - register every store in `APP_STORE_SINGLETONS`.
  - It deploys before C-P7-1.
- pin: `shadow.pulseCrossAccount.test.ts` (P7 brief), plus a QA-019 sweep: after logout, every registered store equals its initial state.

RA-84 S1 INTRODUCED — CH:128 — charter-closed (refcounted ports).
- pin, per port: subscribe and unsubscribe ×50 → every `APP_STORE_SINGLETONS` live count back at baseline.
- `subscribeSyncCounts` (`mobile/KokonadaHealth/src/health/healthSync.ts:42`) is one of the underlying subscriptions.
- The route fixtures need B1 RA-13 (NOT VERIFIED).

RA-87 S2 INTRODUCED — CH:151 — charter-closed. pin: `shadow.b2Closures.test.ts` (below).

RA-100 S2 INTRODUCED — CH:171; `backend/app/sockets/biometricHandler.js:1920,2094` — ruling 109(c) has no contract.
- What happens:
  - §0.6 still reads "removal is OQ-2(c)", but the owner has now ruled.
  - `biometric_ack {normalized}` and `recalibration_pending {delta}` still go to the client.
  - `backend/tests/biometricHandler.pipeline.test.js:2034-2044` pins `biometric_ack` carrying `heartRate: 90`.
- fix:
  - A new C-P2-6 (backend; J3, J13; a T8 removal, so the custodian reviews) drops both fields.
  - It retires that pin with a signed RETIRE entry (QA-041).
  - §0.6 records ruling 109(c).
- pin: `backend/tests/shadow.noRawHrToClient.test.js` (P7 brief), plus the C-path's own handler test: a reading goes in, and no number comes out.

RA-103 S2 INTRODUCED — CH:350,706; SP:287-294 — some evidence plans assume a grant can be made at will, which ruling 114 forbids.
- Ruling 114: "Agree" is tapped only after the final text (after 2026-12-18), and only on the emulator.
- The cutover G11e items that need a fresh grant (§4 below; P7's two-account and withdrawal runs) cannot run before then.
- fix: `gates.json` lists them as owed after 2026-12-18, emulator only. Before then:
  - the lab with fake ports;
  - backend tests that seed grants through the harness;
  - G11P on the owner's existing grant only.
- pin: `gates.json` rows.

RA-107 S2 NOT VERIFIED — CH:141; ruling 115 — if P5's AI line is `legal.aiDisclosure.short`, the key is in the health-consent hash.
- Any G5 rewording made for P2, P4 or P7 then re-versions the consent: every grant goes stale, and P7's numbers and P2's heart, Live and note vanish for everyone.
- fix: either a separate key for the consent screen's AI line, or §0.3 records the coupling.
- pin: a consent-hash test that names its inputs.

### P2

RA-57 S1 INTRODUCED — charter-closed (CH:264; SP:83). pin: `shadow.p2WellTotality.test.ts` (below, updated to the wave-1 lane shape).

RA-58 S1 INTRODUCED — part FIXED @ `mobile/KokonadaHealth/src/design/v2/components/CommitCTA/ctaState.ts:150-163`.
- `ctaInitial` returns hidden when `live` is empty (:155). In fallback and fieldOff no ledger supplies `live`, so the CTA stays hidden. The same happens after a mid-life switch to the fallback.
- C-P2-5 (CH:237) carries the JS twin.
- pin: E6 over {full, low, still, fallback, fieldOff, a mid-life switch to fallback} × {empty, restored}: "pressable within one show ramp of a mount, or a placement, with taps".

RA-59 S1 INTRODUCED — part FIXED @ `mobile/KokonadaHealth/src/design/v2/field/FieldView.tsx:106,121,258`.
- `active` defaults to `true` (:121). A P2 that forgets to pass it renders behind every tab, and a FieldView test stays green.
- pin: a P2 blur test through `src/testing/focus.tsx` that asserts the prop FieldView receives is `false` on blur and in the background. It counts the frame callbacks and the clock's under the QA-046 motion fake: 0, 0, and 0 at still.

RA-60 S1 INTRODUCED — charter-closed (CH:217). Still open at `mobile/KokonadaHealth/src/experience/generate/generationStatusStore.ts:28`, where the settle has no abandon. pin: `shadow.genesisEnds.test.ts` (below).

RA-61 S1 INTRODUCED — charter-closed (CH:234). pin: a QA-020 page test over the lane verdict.

RA-62 S1 EXPOSED — charter-closed (CH:235). pin: `shadow.liveHrLiveness.test.ts` (below). Under ruling 109 (b) or (c), "a stale value is sent as null" becomes "nothing is sent" (RA-94).

RA-64, RA-65 S2 INTRODUCED — charter-closed (CH:218,223-224).

RA-66 S2 EXPOSED — `backend/app/sockets/biometricHandler.js:848-889` (read at 306b746); SP:122 — no contract carries the fix.
- The spec claims "the latest reqId wins (RA-66)", but C-P2-2 (CH:222-225) does not include the backend change.
- fix: add it to C-P2-2. A newer reqId joins a running run only when the intent is identical; otherwise the run is queued, or aborted and restarted.
- pin: a backend test: emotion_update(A), request(1), emotion_update(B), request(2) mid-run → reqId 2's set is built from B.

RA-67, RA-68, RA-69 — charter-closed (CH:231,257,227).

RA-85 S2 — charter-closed (CH:327; SP:261).

RA-96 S1 INTRODUCED — CH:229-230; `mobile/KokonadaHealth/src/net/socketClient.ts:192-196,422-424`; `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:79` — the background and availability "Live off" is undone at the next reconnect.
- What happens:
  - C-P2-3 emits `live_mode {enabled:false}` once, from the sessionAdapter.
  - `handleConnect` re-asserts `getLiveMode()` (the stored preference) on every (re)connect.
  - So a transport drop while backgrounded, or while the provider is not ready, turns server pushes back on.
  - RA-54's fix (stop pushes at the source) and RA-57's fix then fail silently.
- fix:
  - One effective-mode function: stored ∧ foreground ∧ availability ∈ {ready, disconnected} ∧ lane open.
  - `getLiveMode` in playbackServices reads it, and every input change calls `syncLiveMode`.
  - Move `playbackServices.ts` (wiring) into C-P2-3.
- pin: `shadow.liveModeEffective.test.ts` (below).

RA-97 S2 INTRODUCED — SP:145-150 against CH:147 — the spec adds haptics the charter bans.
- What happens:
  - The spec fires `commit` on a press and `ready` on the person's own READY.
  - §0.4 allows only PlateTouch's place, replace and remove.
  - `ready` fires on a server event, not on input (QA-070's rule).
  - "While P2 is focused" cannot be known in `playbackServices.ts:69`, which fires on every `playlist_ready` today.
- fix: the orchestrator picks one. If `ready` stays, it fires from the SessionPort adapter only, for the latest manual reqId, while focused and active. Record the QA-070 amendment.
- pin: `shadow.noHapticOnPush.test.ts` (below), plus a haptic-recorder table: push 0; own READY blurred 0; own READY focused per the ruling.

RA-102 S2 INTRODUCED — CH:282-290 — battery saver (QA-011, QA-035) and thermal (QA-012, QA-036) are absent from P2's states.
- fix: add both. Battery saver → the low tier within 1 s; thermal → the fixed table.
- pin: a policy test through the lab's power-save source (`mobile/KokonadaHealth/src/design/lab/adapters/labPowerSaveSource.ts`), plus the G11e low-power still and frame count.

RA-105 S3 — CH:219 still lists RA-63 as C-P2-1 work. It is FIXED @ `mobile/KokonadaHealth/src/net/socketFactory.ts:15-37`. fix: strike the line. pin: none.

RA-109 S3 INTRODUCED — CH:250-251 against CH:264-267 and SP:81-82 — the heart entry and Live need availability `ready` in §3, but {ready, disconnected} in §4 and in the spec.
- fix: one rule.
- pin: `shadow.p2WellTotality` asserts whichever rule is chosen.

## 4. Required captures
- **jest:** every test in §5, plus:
  - the sessionMachine table (each stress case in §2);
  - the wire test (QA-090);
  - the quietZones property (QA-180);
  - the AI-line node test (QA-126);
  - the RTL plate test (QA-088 jest half).
- **G11e on the lab build, fake ports.** Each manifest names the AVD, its API level and its GPU renderer (DEC-192).
  - SP's capture list P2-01..P2-33, P2-Q and P2-AI;
  - the TalkBack log;
  - bounds at 1.3, 1.5 and 2.0;
  - 320 dp, and ≥ 600 dp in both orientations;
  - `adb shell input tap` at the four quadrants and the centre, with the fake SessionPort log equal in LTR and RTL;
  - the five field modes;
  - **battery saver on and off** (RA-102);
  - the QA-018 count: `dumpsys gfxinfo <pkg> reset`, then 10 s on P3 → no field frames. This is a necessary condition only.
- **G11e at the cutover, on a staging backend:**
  - A commit in airplane mode past the settle, then back online → no `request_playlist` in the backend log after the settle, and nothing plays (RA-60).
  - `am kill` with three beads, then relaunch → the CTA is pressable (RA-58).
  - Live on, Home, toggle airplane mode for 10 s → the backend `[live_mode]` log reads false after the reconnect (RA-96).
  - A note typed, grant `unknown` (backend down at boot) → no note in the backend's `emotion_update` handling (RA-93; read by the session from the staging log by length only).
  - An AVD without Spotify → the notInstalled notice opens the Play listing (RA-101).
  - **Owed after 2026-12-18, emulator only (ruling 114):** the A→B account switch with a grant on A; a withdrawal at foreground (RA-61).
- **G11P (owner's phone):**
  - field, ring, dither and never-red under the CTA, the strip plate and the sheet scrim;
  - P2-03's contrast (RA-85);
  - Perfetto frame timing and GPU cost (QA-029, QA-030);
  - the 10-minute soak and thermal (QA-036);
  - BLE heart and Live on the owner's own heart rate (item 62), with no vibration across band pushes (RA-55), and only if RA-94 keeps them;
  - the strap removed → the heart entry is gone within DEC-087's limit (RA-62);
  - the Spotify temporary path to the real strip cover;
  - the leak loop (QA-032);
  - QA-088 on a Hebrew-locale phone;
  - the rim-letter lead (item 104);
  - a cold start.

## 5. Proposed tests (mobile files in `mobile/KokonadaHealth/src/__tests__/`, backend files in `backend/tests/`)

Read them as untrusted. Where a planned export lands under another name, only the import or the binding may adapt; the assertions do not change.

```ts
// shadow.noteNeedsGrant.test.ts
// RA-93 (S1, EXPOSED) · ruling 108, DEC-190 OD-10, QA-019: no free-text note leaves the phone without a current
// health grant. KokonadaSocket re-sends the cold lane's intent on EVERY connect (socketClient.ts:187-192, :379-389),
// read straight from the cold store (playbackServices.ts:65-68), so the sessionAdapter's refusal (C-P2-3) never sees
// this path. Only the binding `setHealthVerdict` (C-P2-4's observable lane verdict) may adapt. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const MARKER = 'note-marker-7f3a';

function load() {
  jest.resetModules();
  mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
  return {
    authSession: require('../auth/session').authSession,
    store: require('../state/store').store,
    setTextPrompt: require('../state/cold/emotionSlice').setTextPrompt,
    services: require('../experience/playback/playbackServices'),
    setHealthVerdict: require('../health/healthLane').setHealthVerdict as (v: 'open' | 'closed' | 'unknown') => void,
  };
}
const notes = () => (mockServer.receivedOn('emotion_update') as Array<{ textPrompt?: string }>).map((p) => p.textPrompt ?? '');

describe('shadow · RA-93 · the note never reaches the wire without a current grant', () => {
  it.each(['unknown', 'closed'] as const)('verdict %s: connect, reconnect and commit all carry an empty note', async (verdict) => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.setHealthVerdict(verdict);
    w.store.dispatch(w.setTextPrompt(MARKER)); // restored from the cold lane, or typed before a withdrawal
    w.services.kokoSocket.connect(); mockServer.flush();
    mockServer.drop(); mockServer.flush();     // the transport drops; the manager reconnects the same socket
    w.services.playbackSocket.requestPlaylist();
    expect(notes().length).toBeGreaterThanOrEqual(3); // control: three intents were sent
    expect(notes().join('|')).not.toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });

  it('control: with a current grant the note rides the commit', async () => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.setHealthVerdict('open');
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes()).toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });
});
```

```ts
// shadow.liveModeEffective.test.ts
// RA-96 (S1, INTRODUCED) · CMP-034, QA-175 (proposed), RA-54, RA-57: the server is told the EFFECTIVE Live mode on
// every connect. C-P2-3 emits live_mode false once when the app leaves the foreground, but handleConnect re-asserts
// the STORED preference (socketClient.ts:192-196, :422-424; getLiveMode = liveModeStore, playbackServices.ts:79).
// Only the binding `setAppForeground` (C-P2-3's foreground input) may adapt. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const lastMode = () => {
  const m = mockServer.receivedOn('live_mode') as Array<{ enabled: boolean }>;
  return m[m.length - 1];
};

describe('shadow · RA-96 · a reconnect never turns Live back on behind the person', () => {
  it('stored on, backgrounded, transport drops and reconnects: false on the wire; the stored choice stays; foreground restores', async () => {
    jest.resetModules();
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../auth/session');
    const { kokoSocket } = require('../experience/playback/playbackServices');
    const { liveModeStore } = require('../experience/generate/liveModeStore');
    const { setAppForeground } = require('../app/adapters/sessionAdapter'); // planned (C-P2-3)
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    liveModeStore.getState().setLiveMode(true);
    kokoSocket.connect(); mockServer.flush();
    expect(lastMode()).toEqual({ enabled: true }); // control

    setAppForeground(false);
    expect(lastMode()).toEqual({ enabled: false });
    mockServer.drop(); mockServer.flush();
    expect(lastMode()).toEqual({ enabled: false });
    expect(liveModeStore.getState().liveMode).toBe(true);

    setAppForeground(true);
    expect(lastMode()).toEqual({ enabled: true });
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.p2WellTotality.test.ts
// RA-57 (S1, INTRODUCED) · QA-122, QA-125, CMP-035, CMP-034; P2 invariants 3-5 (CH:272-274): with a provider not
// ready (and not merely disconnected) no well mode plays or authorizes; heart and Live need an open lane. The fact
// names are the wave-1 charter's (CH:261-268). Only the import binding may adapt. RED until wellMode exists.
export {};

import { wellMode } from '../pages/P2/model/wellMode';

const AVAIL = ['ready', 'noProvider', 'notInstalled', 'needsSignIn', 'cannotPlayHere', 'disconnected'] as const;
const VERDICTS = ['open', 'closed', 'unknown'] as const;
const GENS = [
  { phase: 'idle' },
  { phase: 'generating', reqId: 4, trigger: 'emotion' },
  { phase: 'building', reqId: 4 },
  { phase: 'assembling' },
  { phase: 'served', trigger: 'emotion' },
  { phase: 'failed', reqId: 4, kind: 'timeout' },
] as const;
const MODES = ['none', 'commit', 'heart', 'liveSentence', 'providerNotice'];
const ACTS = new Set(['commit', 'heart', 'liveSentence']);

function facts(): any[] {
  const out: any[] = [];
  for (const taps of [0, 1, 2, 3])
    for (const live of [false, true])
      for (const verdict of VERDICTS)
        for (const reading of ['present', 'absent'])
          for (const availability of AVAIL)
            for (const gen of GENS) out.push({ taps, live, lane: { verdict, reading }, availability, gen });
  return out;
}
const ALL = facts();

describe('shadow · RA-57 · P2 well resolution is total and never offers an action that cannot act', () => {
  it("the space is the whole product of the charter's facts", () => {
    expect(ALL).toHaveLength(4 * 2 * 3 * 2 * 6 * 6);
  });

  it('every fact resolves to a named mode, deterministically, without mutating its input', () => {
    for (const f of ALL) {
      const frozen = Object.freeze(JSON.parse(JSON.stringify(f)));
      const m = wellMode(frozen);
      expect(MODES).toContain(m);
      expect(wellMode(f)).toBe(m);
    }
  });

  it('availability outside {ready, disconnected}: no mode plays, commits or authorizes', () => {
    for (const f of ALL) {
      if (f.availability === 'ready' || f.availability === 'disconnected') continue;
      expect(ACTS.has(wellMode(f))).toBe(false);
    }
  });

  it('heart needs an open lane, a present reading, no beads and Live off; liveSentence needs an open lane; commit needs beads', () => {
    for (const f of ALL) {
      const m = wellMode(f);
      if (m === 'heart') expect(f.lane.verdict === 'open' && f.lane.reading === 'present' && f.taps === 0 && !f.live).toBe(true);
      if (m === 'liveSentence') expect(f.lane.verdict).toBe('open');
      if (m === 'commit') expect(f.taps).toBeGreaterThan(0);
    }
  });
});
```

```ts
// shadow.genesisEnds.test.ts
// RA-60 (S1, INTRODUCED) · CMP-034, QA-174 (proposed): when Genesis ends at the 30 s auto-settle
// (generationStatusStore.ts:8,28), the request ends with it. At 4bc06ef the socket keeps it pending, re-sends it on
// every reconnect (socketClient.ts:200-205) and a late answer still matches latestReqId and plays (:242-245).
// Drives the REAL playbackServices wiring; only the socket factory is the Q3 fake. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

afterEach(() => { jest.useRealTimers(); });

describe('shadow · RA-60 · a request whose Genesis has ended is over', () => {
  it('after the 30 s settle: no re-send on reconnect, and a late answer plays nothing', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const { authSession } = require('../auth/session');
    const { playbackSocket, kokoSocket, orchestrator } = require('../experience/playback/playbackServices');
    const { generationStatusStore } = require('../experience/generate/generationStatusStore');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();

    const reqId = playbackSocket.requestPlaylist(); // the server never answers in time
    expect(generationStatusStore.getState().generating).toBe(true);
    await jest.advanceTimersByTimeAsync(30_000);
    expect(generationStatusStore.getState().generating).toBe(false); // control: Genesis ended

    const before = mockServer.receivedOn('request_playlist').length;
    mockServer.drop();
    mockServer.flush();
    expect(mockServer.receivedOn('request_playlist').length).toBe(before);

    mockServer.send('playlist_ready', { trigger: 'emotion', mode: 'live', reqId,
      tracks: [{ id: 'late', uri: 'spotify:track:late', title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    mockServer.deliver();
    await jest.advanceTimersByTimeAsync(0);
    expect(orchestrator.getQueueTracks()).toEqual([]);
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.liveHrLiveness.test.ts
// RA-62 (S1, EXPOSED) · QA-005, QA-102, QA-020: a live heart rate has an arrival time, and a feed error drops it.
// warmStore.liveHr has no timestamp (warmStore.ts:16,55-57) and the wiring passes only onHr (biometricsWiring.ts:23-25),
// so a strap out of range keeps its last value: P2 shows the heart entry and P7 labels it live. RED at 4bc06ef.
export {};

import { createWarmStore } from '../state/warm/warmStore';
import { startBiometrics } from '../health/biometricsWiring';
import type { LiveHrCallbacks } from '../health/bleHeartRate';

describe('shadow · RA-62 · a live reading carries its arrival time and dies with its feed', () => {
  it('setLiveHr stamps a finite arrival time a port can expire against', () => {
    const warm = createWarmStore();
    warm.getState().setLiveHr(72);
    const at = (warm.getState() as unknown as { liveHrAt?: unknown }).liveHrAt;
    expect(typeof at).toBe('number');
    expect(Number.isFinite(at as number)).toBe(true);
  });

  it('a feed error (the strap left range, BLE dropped) clears the reading and its source', async () => {
    const warm = createWarmStore();
    let cb: LiveHrCallbacks = {};
    await startBiometrics({ warm, start: async (c) => { cb = c; return { mode: 'ble', stop: () => {} } as any; } });
    cb.onHr?.(72);
    expect(warm.getState().liveHr).toBe(72); // control
    cb.onError?.(new Error('device disconnected'));
    expect(warm.getState().liveHr).toBeNull();
    expect(warm.getState().biometricSource).toBe('none');
  });
});
```

```ts
// shadow.noHapticOnPush.test.ts
// RA-55 (S1, EXPOSED) · QA-070: no haptic is reachable from a server push. onPlaylist fires fireHaptic('success')
// for every playlist_ready (playbackServices.ts:69), Live pushes (trigger 'biometric') included. Drives the REAL
// wiring; only the socket factory is the Q3 fake. RED at 4bc06ef.
export {};

import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));

const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

describe('shadow · RA-55 · a Live push never vibrates the phone', () => {
  it('ten pushed biometric sets with no user input: 0 haptic triggers', async () => {
    mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
    const haptics = require('react-native-haptic-feedback');
    const { authSession } = require('../auth/session');
    const { kokoSocket } = require('../experience/playback/playbackServices');
    await authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    kokoSocket.connect();
    mockServer.flush();
    expect(mockServer.latest().state).toBe('connected');
    (haptics.trigger as jest.Mock).mockClear();

    for (let i = 0; i < 10; i += 1) {
      mockServer.send('playlist_ready', { trigger: 'biometric', mode: 'live', reqId: 0, buffered: true,
        tracks: [{ id: `b${i}`, uri: `spotify:track:b${i}`, title: 't', artist: 'a', receipt: null, recordingKey: null }] });
    }
    const delivered = mockServer.deliver();
    await settle();

    expect(delivered).toHaveLength(10); // control
    expect(mockServer.dropped).toEqual([]);
    expect(haptics.trigger).not.toHaveBeenCalled();
    kokoSocket.disconnect();
  });
});
```

```ts
// shadow.b2Closures.test.ts
// RA-57, RA-87, H-B2-1, ruling 112 · QA-102, QA-134, QA-097, QA-146, CH §0.4: the B2 closures stay inside their seams.
// RED until those directories exist (vacuity guard), then RED on any offence.
export {};

import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource, moduleSpecifiers } from '../testing/guards/sourceFiles';

const PAGES = ['P2', 'P3', 'P4', 'P7'].map((p) => path.join(SRC_ROOT, 'pages', p));
const SEAMS = [path.join(SRC_ROOT, 'app', 'ports'), path.join(SRC_ROOT, 'app', 'adapters'), path.join(SRC_ROOT, 'playback', 'model')];
const files = (dirs: string[]) => dirs
  .flatMap((d) => (fs.existsSync(d) ? walkSources(d) : []))
  .filter((f) => !isTestFile(f) && !f.split(path.sep).includes('lab'));
const rel = (f: string) => path.relative(SRC_ROOT, f).split(path.sep).join('/');

function identifiers(file: string): Set<string> {
  const out = new Set<string>();
  const visit = (n: ts.Node): void => { if (ts.isIdentifier(n)) out.add(n.text); ts.forEachChild(n, visit); };
  visit(parseSource(readSource(file), file));
  return out;
}
function offencesIn(dirs: string[], banned: RegExp): string[] {
  const out: string[] = [];
  for (const f of files(dirs)) for (const m of moduleSpecifiers(readSource(f), f)) if (banned.test(m)) out.push(`${rel(f)}: ${m}`);
  return out;
}
function stringLiterals(file: string): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node): void => { if (ts.isStringLiteral(n)) out.push(n.text); ts.forEachChild(n, visit); };
  visit(parseSource(readSource(file), file));
  return out;
}

describe('shadow · B2 closures', () => {
  it('the page slices and the seams exist and hold production files (vacuity guard)', () => {
    for (const d of [...PAGES, ...SEAMS]) expect(fs.existsSync(d)).toBe(true);
    expect(files(PAGES).length).toBeGreaterThan(0);
    expect(files(SEAMS).length).toBeGreaterThan(0);
  });

  it('no page reaches a permission, a native module, the radio or Health Connect (CH §0.4)', () => {
    const BANNED_IDS = ['PermissionsAndroid', 'NativeModules', 'TurboModuleRegistry', 'requestPermission', 'requestMultiple'];
    const ids = files(PAGES).flatMap((f) => [...identifiers(f)].filter((i) => BANNED_IDS.includes(i)).map((i) => `${rel(f)}: ${i}`));
    expect([...ids, ...offencesIn(PAGES, /^(react-native-ble-plx|react-native-health-connect)$|\/health\//)]).toEqual([]);
  });

  it('ruling 112: no B2 adapter starts a Health Connect read', () => {
    const STARTS = ['syncMedicalProfile', 'fetchSixMonthHistory', 'readRecords', 'requestPermission'];
    const adapters = files([SEAMS[1]]);
    expect(adapters.flatMap((f) => STARTS.filter((s) => identifiers(f).has(s)).map((s) => `${rel(f)}: ${s}`))).toEqual([]);
  });

  it('P2 never names a heart-rate number (QA-102)', () => {
    const NUMBERS = ['liveHr', 'heartRate', 'restingHeartRate', 'bpm'];
    expect(files([PAGES[0]]).filter((f) => NUMBERS.some((n) => identifiers(f).has(n))).map(rel)).toEqual([]);
  });

  it('pages import no provider module, no runtime singleton, no adapter and no legalCopy (QA-134, the seam rule)', () => {
    const BANNED = /experience\/player\/spotify|experience\/playback\/playbackServices|state\/store|health\/consentStore|health\/healthLane|experience\/pulse\/pulseStateStore|app\/adapters\/|legal\/legalCopy/;
    expect(offencesIn(PAGES, BANNED)).toEqual([]);
  });

  it('nothing in the pages or seams persists (QA-097)', () => {
    expect(offencesIn([...PAGES, ...SEAMS], /react-native-mmkv|react-native-keychain|\/storage\/|AsyncStorage/)).toEqual([]);
  });

  it('H-B2-1: no page, port, adapter or model emits a listening event', () => {
    const out = files([...PAGES, ...SEAMS]).flatMap((f) => {
      const hits = [...identifiers(f)].filter((i) => i === 'emitPlaybackEvent')
        .concat(stringLiterals(f).filter((s) => s === 'playback_event' || s === 'track_skipped'));
      return hits.map((h) => `${rel(f)}: ${h}`);
    });
    expect(out).toEqual([]);
  });

  it('no page reads a `message` (QA-146): failures render from codes only', () => {
    const out: string[] = [];
    for (const f of files(PAGES)) {
      const visit = (n: ts.Node): void => {
        if (ts.isPropertyAccessExpression(n) && n.name.text === 'message') out.push(rel(f));
        ts.forEachChild(n, visit);
      };
      visit(parseSource(readSource(f), f));
    }
    expect(out).toEqual([]);
  });
});
```

## 6. False-green traps
- A port fake proves the page only. Each adapter needs a test over the real runtime singleton and the Q3 fakes (FakeSocketServer, installSpotifyFake, FakeApi).
- A FieldView test proves nothing about P2's blur, because `active` defaults to true (RA-59).
- A blur test that unmounts the page passes QA-018 vacuously, because tabs never unmount.
- A refusal test at the sessionAdapter misses the reconnect re-hydrate (RA-93).
- A live_mode test that never drops the transport misses RA-96.
- E6 run only from an empty store at full, low and still never sees RA-58b.
- `socketClient.test.ts`'s stale heart re-send pin, read at 306b746 at :139-147 and not re-checked, contradicts QA-005. It needs a signed RETIRE (QA-041).
- A quietZones test with all six rects present misses RA-68.
- Emulator contrast over the live field is never evidence (RA-85).

## 7. NOT VERIFIED
- RA-94 S1 EXPOSED: the scope of ruling 109. Needs the owner's answer, then the matching wire test.
- RA-93 S1 EXPOSED, on a device. Needs shadow.noteNeedsGrant green, then the cutover G11e row above.
- RA-96 S1 INTRODUCED, on a device. Needs the cutover G11e `[live_mode]` row.
- RA-58 S1 after process death. Needs the cutover G11e `am kill` row; the lab has no real activity (B1 RA-14).
- RA-59 S1, QA-018's device half. Needs G11e gfxinfo, then G11P Perfetto with 0 field frames over 10 s while blurred.
- RA-61 S1, a withdrawal at foreground. Owed after 2026-12-18 on the emulator (ruling 114), then G11P.
- RA-62 S1, expiry. Needs G11P with the strap removed.
- RA-107 S2: whether P5 binds the same AI-line key. Needs B3's charter.
- CMP-034 for a manual set that completes after "Back during Genesis exits", with the app in the background. Needs compliance.

QA P2: CHANGES
