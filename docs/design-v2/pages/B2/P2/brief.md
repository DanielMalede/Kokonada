## compliance-auditor
# P2 Session: G1 compliance brief, round 2 (replaces round 1) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **Socket wire:**
  - `emotion_update {taps, textPrompt, activity}`, `request_playlist`, `request_heart_playlist {reqId, heartRate}` and `live_mode`;
  - the heart-rate push `/watch/hr` with the `whr_` mint, now gated by item 124.
- **Spotify on the hand-off strip:** the full logo, the cover, title and artist, the link-back, and the store listing through `PlaybackPort.openStoreListing()`.
- **Held keys:** `legal.aiDisclosure.short`, which is in the health-consent hash (items 115 and 139).
- **Not on this page:** OS permissions (they are P6's), exports, analytics.

## MUST
1. **Heart rate leaves the phone only while the effective Live mode is on, or once on a heart press, under a current grant.**
   - Source: DEC-194 items 116 and 124; DEC-201 item-124 row; charter C-P2-3 and C-P2-4.
   - Item 130 keeps item 124 to the live channel.
   - The Play Data safety form declares the heart rate as collected and stored (Play User Data: "Must describe the data being accessed or collected"; "Must explain how the data will be used and/or shared"). TASKS: the existing Data safety row (charter §0.7), J11/J18, owner (c).
2. **Disclosure beside every sending control.**
   - `session.heart.explain` sits in the Well's heart mode next to the button, never only behind Options. `session.live.explain` sits beside the Live control.
   - Source: DEC-201 CA-B2-16. Play: "Must be within the app itself… displayed in the normal usage of the app and not require the user to navigate into a menu or settings."
   - Wording is the owner's at M4 (item 134). G5 pre-clears the frozen words against item 124's code at the build head.
3. **Availability rule** (DEC-201 RA-109): heart, Live and the effective Live mode need `ready`; a commit accepts `{ready, disconnected}`. Under `disconnected` nothing authorizes (CMP-035).
4. **Grant gates** (item 108; charter §6):
   - heart, Live and the note render only on `grantCurrent ∧ ¬owedWithdrawal` and fail closed on `unknown`;
   - the note is wiped on `none` and held, never sent, on `unknown` (RA-112).
   - Play "Health Content and Services": no misleading capability claim (CMP-086).
5. **Owed withdrawal** (RA-111, item 119): it renders only `session.failure.offline` or `.generic`, with the CTA as the retry. No consent wording and no nudge (REG-041).
6. **The strip** (CMP-008, CMP-009):
   - two rows on a solid plate;
   - the visible logo mark at least 70 dp, with an exclusion zone of half the icon's height (Design Guidelines: "never be smaller than 70px in digital"; "The exclusion zone is equal to half the height of the icon");
   - the white logo on dark, the black logo on light;
   - its own link-back (Policy II.4.2: "Metadata, cover art… must be accompanied by a link back");
   - the X5 SHA-256 provenance in `manifest.ts` (CA-B2-05, measured at G11e).
7. **Not installed:** exactly `GET SPOTIFY FREE`, item-free, with no parameter. It opens `market://details?id=com.spotify.music`, then the Play web listing (DEC-193, item 111; Design Guidelines: "the user should be directed to the app store"). Only the playback adapter imports `openSpotifyStoreListingAlone()`.
8. **Overlays:** the Options sheet and its scrim stop at the strip's top. The artwork is never overlaid ("Don't overlay images or text on top of the artwork").
9. **A late READY never plays** (RA-60, CMP-034).
10. **Lab fixtures are fake ports.** No Agree is tapped before 2026-12-18 (item 114). Lab covers and metadata are synthetic (CMP-037).
11. **Fonts:** Bellefair only for the voice line at weight 400 or below (DEC-052).

## MUST NOT
- A heart-rate number, a state label, a confidence or an inferred tint (ADR-0005, ADR-0013, CMP-086).
- The Spotify logo on the field or over artwork, or used as the link itself (CMP-009).
- Any persistence of Spotify content. Developer Terms IV.3.2 is cited from the round-1 read; it was not re-fetched today.
- A tracking parameter on any Spotify or store URL (item 111).
- Any heart-rate send with Live off, other than one heart press. Any `whr_` mint at boot or at pairing (item 124; AG4-B3-11).

## Open questions
- **F-R3-1 A** (DEC-202, to be recorded): the band height under font scaling. See CA-B2R3-02.
- **The M4 wording** of `session.heart.explain` and `session.live.explain`: owner (c), item 134. It has no TASKS row yet (CA-B2R3-03).
- **DEC-087 `T_timeout` and the `LIVE_HR_MAX_AGE` limit:** OPEN, T9.

## Locked strings
`GET SPOTIFY FREE`, `OPEN SPOTIFY`, "Spotify" (DEC-053 OPEN, so T9 fires).

## Reserved slots
- `legal.aiDisclosure.short` (held).
- `session.heart.explain` and `session.live.explain` (R, owner M4).
- `strip.minHeight` band in `useSessionLayout`.
- consentSlot (lab dial only).

## HALTs on this page's surfaces (DEC-192 ruling 6: lab-only passes with them listed)
- CMP-086 (claims copy).
- CMP-008 (strip link-back, MB-201 device proof).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. Round-1 CA-B2-02 and CA-B2-03 are closed (items 116 and 124; spec §3). CA-B2-04 and CA-B2-13 are closed. CA-B2-05 is owed at G11e.
## regulatory-researcher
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
## resilience-auditor
# P2 · Session: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

This replaces my wave-1 section (G1·B2) and takes in CS·B2. It holds B2 §0, which P3, P4 and P7 take in by reference. Inputs: CH and SP at H, AR3 and DS3, DEC-194 items 108–140, DEC-201, DEC-203, and the round-3 forks F-R3-1 A, FK-B2-1 A, FK-B2-2 A and FK-B2-3 A.

## 1. State matrix
| State | Trigger | Expected | QA | Proof tier |
|---|---|---|---|---|
| idle, first run | mount, empty cold lane | field, plate and AI line in the first frame; Well `none` or `heart` | QA-126, DEC-032 | jest + P2-01 |
| restored after process death | `am kill` with beads | beads restore; CTA shown and pressable at mount; no Genesis | QA-017, QA-178p, RA-58 | E6 + P2-38 + cutover `am kill` |
| 1–3 beads; 4th replaces; remove | PlateTouch | 0 packets per place, replace, remove or undo | QA-090 | wire jest |
| list | PlateEntry; screen reader on at P2's first focus in an app session | auto-opens once; Close returns focus to PlateEntry; no auto-open on a later focus (AG4-B2-01 A, CH:253, SP:111) | QA-127, QA-033 | jest + P2-05 TalkBack log |
| Options | grant current / none / unknown | chips always; note field only with a current grant; Live row only while armed ∧ `ready` (SP:99-100) | OD-10 | jest |
| note | grant {current, none, unknown} × lane {open, closed{withdrawn, stale, noOptIn}, unknown} | current: held and sent; none: wiped at hydrate; unknown: held, never shown or sent. The lane verdict never decides the note (RA-153) | QA-019, RA-93, RA-112 | `shadow.noteNeedsGrant` + `shadow.noteHeldUnderGrant` |
| generating / building / in flight / assembling | commit; codes | CTA latched busy; VoiceText in the voice box after 400 ms (CH:259); building only on LIBRARY_BUILDING | QA-001, QA-009, RA-65, RA-67 | jest table + P2-42 |
| served / failed ×7 / abandoned at the settle / superseded | READY, codes, 30 s | one announcement; lines from codes only; a late READY plays nothing; latest reqId wins | QA-008, QA-146, QA-174p, RA-60, RA-64, RA-66 | `shadow.genesisEnds` + backend RA-66 test |
| owed withdrawal | {send ok, fails, times out at T_timeout} × {commit, heart, Live on, reconnect, P3 More, end-of-queue} | sent first. On failure: 0 start packets, the offline or generic line, CTA as the retry (CH:199-206). Any of the four confirmations, `superseded` included, lets the start go (RA-154) | QA-189p, item 119 | sessionAdapter table + P2-35 |
| provider × 6 | PlaybackPort | commit accepts {ready, disconnected}; heart, Live and the effective mode need `ready` (CH:278, SP:73); 0 authorize outside sign-in | QA-122..125, RA-53, RA-57, RA-109 | `shadow.p2WellTotality` + P2-43, P2-44 |
| effective Live | stored, foreground, availability, armed, grant, owed | `live_mode` is the effective mode on every (re)connect, and the same value is the lane's push demand (CH:193-198) | RA-96, item 124 | `shadow.liveModeEffective` + P2-45 |
| interim push demand, L1 to C-P2-3 (FK-B2-1 A) | v1 Live preference ∧ foreground | sends only for this uid's own Live choice; one writer of `setPushDemand` once C-P2-3 lands (RA-157) | item 124 | `shadow.pushDemandSingleWriter` + an interim row |
| heart press | {strap reading fresh, Health Connect only, nothing} × Live off | exactly 1 `request_heart_playlist` carrying `oneShot()`'s value; 0 `/watch/hr`; a Health Connect sample past the limit is no value (RA-156) | items 116, 124; RA-115 | `shadow.heartNeedsGrant`, `shadow.liveHrSendsOnlyWhenLive`, `shadow.heartOneShotAge`, P2-45 |
| heart mode with `session.heart.explain` | fonts 1.0, 1.3, 1.5, 2.0; RTL; 320 dp | never truncated; the Well has one height in every mode at each font scale; plate centre fixed (RA-155) | CA-B2-16, QA-013 | P2-14, P2-32, `shadow.wellHeightConstant` |
| lane | closed, unknown, armed without a reading, armed with an on-phone reading, Live on, withdrawn at foreground | per SP:129; `open` means armed (CH:217) | QA-020, RA-61 | jest + P2-41 |
| HR stale | strap out of range | heart entry gone within `LIVE_HR_MAX_AGE` (CH:226) | QA-005, RA-62 | `shadow.liveHrLiveness` + P2-40 + G11P |
| blurred or background | tab change, Home | 0 field frames and 0 clock callbacks; `live_mode` false; push demand false | QA-018, RA-59, RA-96 | jest + P2-39 + G11P Perfetto |
| reduced motion / battery saver / thermal | OS | stills / low tier within 1 s / fixed table | QA-010, QA-011, QA-012, QA-034..036, RA-102 | jest + G11e + G11P |
| 200% font; RTL; 320 dp; ≥ 600 dp | OS | as CH and SP; voice box below the plate at ≥ 1.5 | QA-013..016, QA-088 | G11e |
| account switch | logout, then B | none of A's taps, note, Live, request, push demand or stores; interim included | QA-019, RA-69, RA-95 | C-B2-T sweep |

## 2. Stress and boundary cases (write these RED first)
- **Carried from G1·B2 §2:** CTA storms; READY ordering; the settle and `begin()` re-arms; quiet-zone NaN and absent rects; the availability product.
- **Live off at t:**
  - 0 pushes start after t, judged on a monotonic clock;
  - `jest.setSystemTime(±1 h)` never re-enables a push;
  - a push already in flight may finish.
- **Demand storms:** `setPushDemand` toggled 100 times in 1 s → at most 1 `whr_` mint in flight, and 0 pushes after the last `false`.
- **Push failures:** 401 then 401 → refused. 403 `consent_*` → lane closed. A 429 or 5xx on `/watch/hr` → backoff with jitter and `Retry-After` honoured, never a tight loop.
- **Availability flapping** between ready and disconnected 10 times a second → `live_mode` packets are coalesced, and each one carries the effective mode.
- **`oneShot()` sample age:** limit − 1 s → returned; limit + 1 s → null and no number sent; a future-dated sample → null.
- **Heart mode at 2.0:** the explain line at its full budget (4/5 lines, SP:210), in RTL and at 320 dp.
- **The owed send** never answers → T_timeout ends Genesis and 0 start packets leave.

## 3. Findings

### New in round 3
**RA-153 · S2 · INTRODUCED · CH:188 against SP:99 · The note's wipe is keyed on the lane in the charter and on the grant in the spec.**
- What happens:
  - CH:188 wipes the stored note "when the verdict is `closed`".
  - SP:99 (r3, "the charter's rule") wipes it on grant `none` and holds it on `unknown`.
  - A person with a current grant whose lane is `closed{noOptIn}` (mood plus a note, no heart lane) loses the note at every hydrate under the charter, and keeps and sends it under the spec.
  - Invariant 11 (CH:290) ties the note to the grant.
- Fix: CH:188 reads "when the grant is `none`".
- Pin: `shadow.noteHeldUnderGrant.test.ts` (§5).
- TASKS: MB P2 · RA-153 · align C-P2-3's note wipe to the grant.

**RA-154 · S2 · INTRODUCED · SP:123 against CH:291 and B3 P5 CH:188 · The spec keeps "until the server confirms no consent".**
- What happens:
  - Under item 126, `superseded` leaves a newer grant standing, and `settleOwed()` resolves `clear`.
  - Read as written, SP:123 holds every session start for good on that phone.
  - CH:291 ("until the withdrawal is confirmed") and B3's port agree with each other.
- Fix: SP:123 reads "until `settleOwed()` resolves `clear` on any of the four confirmations".
- Pin: a `superseded` row in the sessionAdapter table (CH:206) → the start packets go.
- TASKS: UI P2 · RA-154 · the P2 owed row follows item 126.

**RA-155 · S2 · INTRODUCED · SP:32, :61-71, :79; fork F-R3-1 A (DS3 FORKS) · The fixed explain band is sized at font 1.0, and the spec does not carry the ruling yet.**
- What happens:
  - A reserves "8 + two `type.ui.meta` lines at font 1.0" [≈40] in every mode.
  - `session.heart.explain`'s budget is 4/5 lines at 2.0 (SP:210), and it is "never truncated".
  - At 1.3 and above, the pinned Well must grow in heart mode only. Its geometry then changes with the mode, and the plate, fixed in the scroll content (SP:63), sits partly under the pinned Well. That is B's clip, which A was chosen to avoid.
  - At H, SP:79 still says "geometry: fork F-R3-1", the zone table (SP:32) still shows `well.height` 56, and the D predictions (SP:67-71) are unchanged.
- Fix:
  - Apply A. The band is reserved at the current font scale in every mode: 8 + the heart line's line budget at that scale × the `ui.meta` line height.
  - Update SP:32, the H_free definition (SP:61) and the predictions.
  - P2-14 asserts that the Well has equal bounds across modes at each scale.
- Pin: `shadow.wellHeightConstant.test.ts` (§5), plus P2-14 and P2-32.
- TASKS: UI P2 · RA-155 · write F-R3-1 A into the P2 spec at every font scale.

**RA-156 · S2 · INTRODUCED · CH:222-223, :269, :276; SP:79 · The Health Connect branch of `oneShot()` is unreachable, and its sample has no age bound.**
- Unreachable:
  - The heart mode needs `reading: present` (CH:276).
  - With Live off, `restFallback.ts` never ticks (CH:222), so a Health Connect-only person never has a reading.
  - Heart also needs `¬live` (CH:276), so this person never sees the heart entry, and `oneShot()`'s Health Connect `readRecords` is dead code.
- No age bound: CH:223 bounds the strap's reading by DEC-087's limit, but "one Health Connect `readRecords`" has none. A sample hours old would be sent as the heart rate and choose the music.
- Fix:
  - the lane's `reading` fact gains "obtainable once": strap fresh, or Health Connect read granted and armed;
  - `oneShot()` returns a Health Connect sample only within `LIVE_HR_MAX_AGE` (or a named Health Connect limit), otherwise null, and no number is sent (`session.failure.noHeartRate`).
- Pin: `shadow.heartOneShotAge.test.ts` (§5), plus a `shadow.p2WellTotality` row: Health Connect only, armed, Live off → `heart`.
- TASKS: MB P2 · RA-156 · `oneShot()`'s Health Connect branch: reachability and an age bound.

**RA-157 · S2 · INTRODUCED · fork FK-B2-1 A (AR3 FORKS); CH:184, :195, :430 · The interim push demand has three gaps.**
- What happens:
  - v1's Live preference is not per account (RA-69 is fixed only in C-P2-3, CH:184). On a shared phone, B inherits A's Live on, and B's heart rate leaves the phone without B's choice (item 124).
  - It ignores availability. Pushes run with Spotify not `ready`, against DEC-201 RA-109 (owner, item 135).
  - Once C-P2-3 lands, two writers of `setPushDemand` race. The last write wins, so the interim's `true` can override the effective `false`.
  - The armed gate still covers grant and owed (CH:217).
- Fix:
  - the interim demand reads the Live preference only when its stored owner uid equals the session uid, and also requires availability `ready` when the playback adapter exposes it;
  - C-P2-3's PR deletes the interim wire in the same diff.
- Pin: `shadow.pushDemandSingleWriter.test.ts` (§5), plus an L1 row: A's Live on, logout, B signs in → demand false.
- TASKS: MB P2 · RA-157 · FK-B2-1 interim: per-uid Live, `ready`, one writer.

### Carried (status at H; FIXED only at G7/G9)
- **RA-93:** CLOSED in text (CH:186-190). Pin `shadow.noteNeedsGrant`, with the grant-fact binding (CS·B2).
- **RA-94:** CLOSED (item 116, then item 124).
- **RA-95:** CLOSED (CH:236-244).
- **RA-96:** CLOSED (CH:193-198).
- **RA-97:** CLOSED (P2-I A; CH:214; SP EDIT 11).
- **RA-109 and RA-111:** CLOSED (DEC-201, owner item 135). Residual of RA-111: RA-154.
- **RA-110:** overruled by AG4-B2-01 A.
- **RA-112:** superseded by RA-153.
- **RA-115:** CLOSED (CH:208-212, C-P2-1 abandon on `closed`).
- **RA-116 and RA-117:** CLOSED (P2-38..45; the SP G11P list).
- **RA-120:** CLOSED (CH:430-431, wiring order).
- **Open in code, charter-closed:** RA-51..69, RA-84, RA-85, RA-87, RA-100 (C-P2-6), RA-102, RA-103, RA-107 (ruling 120).
- **RA-66:** charter-closed (CH:180-182).
- **RA-91:** S0, PRE-EXISTING, carried by C-P4-0. Not re-read at H. It reaches the owner under /review-pr step 4 and /page G13.

## 4. Required captures
- **jest:**
  - §5 here, plus the round-1 and round-2 proposed tests;
  - the sessionAdapter table at CH:206, with a `superseded` row;
  - the lane rows at CH:218-225;
  - `shadow.healthReadGateCoverage`.
- **G11e, lab, fake ports, manifest naming the AVD, API level and GPU renderer (DEC-192):**
  - P2-01..45, with P2-05's auto-open log and P2-14 at 1.0, 1.3, 1.5 and 2.0;
  - P2-39 gfxinfo;
  - P2-45's send log.
- **Cutover G11e, staging:** the settle in airplane mode (RA-60); `am kill` (RA-58); `[live_mode]` after a reconnect in the background (RA-96); the note under `unknown` (RA-93).
- **Owed after 2026-12-18, emulator only:** the account switch with a grant; a withdrawal at foreground.
- **G11P:** frame timing; thermal; the 10-minute soak; the leak loop; BLE heart and Live on the owner's own heart rate, with no vibration across pushes; strap removal → heart gone; Live off for 10 minutes → 0 `/watch/hr`; the Spotify temporary path; a cold start.

## 5. Proposed tests
The round-1 sources (G1·B2 §5) and the round-2 source (CS·B2: `shadow.heartNeedsGrant`) stand. Add these five:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.noteHeldUnderGrant.test.ts
// RA-153 (S2, INTRODUCED) · OD-10, invariant 11 (CH:290): the note follows the grant, never the lane verdict.
// CH:188 wipes the note on lane `closed`; SP:99 wipes it on grant `none`. A current grant with the lane closed{noOptIn}
// (or unknown) keeps the note, and it rides the commit. Only the bindings `setGrant` and `setLaneVerdict` (the
// C-P2-3/C-P2-4 adapters) and the module paths may adapt. RED until the adapters exist.
export {};
import { FakeSocketServer } from '../testing/socket';

let mockServer: FakeSocketServer;
jest.mock('../net/socketFactory', () => ({ createBackendSocket: (token: string) => mockServer.createSocket(token) }));
const MARKER = 'note-marker-153';

function load() {
  jest.resetModules();
  mockServer = new FakeSocketServer({ validTokens: ['access-1'] });
  return {
    authSession: require('../auth/session').authSession,
    store: require('../state/store').store,
    setTextPrompt: require('../state/cold/emotionSlice').setTextPrompt,
    services: require('../experience/playback/playbackServices'),
    health: require('../app/adapters/healthStateAdapter') as {
      setGrant: (g: 'current' | 'none' | 'unknown') => void;
      setLaneVerdict: (v: 'open' | 'closed:withdrawn' | 'closed:noOptIn' | 'unknown') => void;
    },
  };
}
const notes = () => (mockServer.receivedOn('emotion_update') as Array<{ textPrompt?: string }>).map((p) => p.textPrompt ?? '');

describe('shadow · RA-153 · the note follows the grant, not the lane', () => {
  it.each(['closed:noOptIn', 'unknown'] as const)('grant current, lane %s: the note is kept and sent', async (lane) => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant('current');
    w.health.setLaneVerdict(lane);
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes()).toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });

  it('control: grant none, lane open: nothing carries the note', async () => {
    const w = load();
    await w.authSession.setSession({ access: 'access-1', refresh: 'krt-1' });
    w.health.setGrant('none');
    w.health.setLaneVerdict('open');
    w.store.dispatch(w.setTextPrompt(MARKER));
    w.services.kokoSocket.connect(); mockServer.flush();
    w.services.playbackSocket.requestPlaylist();
    expect(notes().length).toBeGreaterThan(0);
    expect(notes().join('|')).not.toContain(MARKER);
    w.services.kokoSocket.disconnect();
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.pushDemandSingleWriter.test.ts
// RA-157 (S2, INTRODUCED) · FK-B2-1 A, item 124, CH:195, :220: exactly one production module writes the lane's push demand,
// outside src/health. Before C-P2-3 it is the interim in prodBootstrap.ts; once effectiveLiveMode.ts exists, the one
// writer imports it (the interim is gone). Static over the production sources. RED until L1 lands.
export {};
import * as fs from 'fs';
import * as path from 'path';
import ts from 'typescript';
import { SRC_ROOT } from '../testing/guards/productionImports';
import { walkSources, isTestFile, parseSource, readSource, moduleSpecifiers } from '../testing/guards/sourceFiles';

const prod = walkSources(SRC_ROOT).filter((f) => !isTestFile(f) && !f.split(path.sep).includes('lab'));
function callsSetPushDemand(file: string): boolean {
  let hit = false;
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setPushDemand') hit = true;
    ts.forEachChild(n, visit);
  };
  visit(parseSource(readSource(file), file));
  return hit;
}

describe('shadow · RA-157 · one writer of the push demand', () => {
  it('vacuity: the lane exposes setPushDemand', () => {
    const lane = path.join(SRC_ROOT, 'health', 'healthLane.ts');
    expect(fs.existsSync(lane)).toBe(true);
    expect(readSource(lane)).toContain('setPushDemand');
  });

  it('exactly one production caller, never under src/health', () => {
    const callers = prod.filter(callsSetPushDemand);
    expect(callers).toHaveLength(1);
    expect(callers[0].split(path.sep)).not.toContain('health');
  });

  it('the writer is the interim before C-P2-3, and the effective mode after it', () => {
    const [writer] = prod.filter(callsSetPushDemand);
    const effective = path.join(SRC_ROOT, 'app', 'adapters', 'effectiveLiveMode.ts');
    if (fs.existsSync(effective)) {
      expect(moduleSpecifiers(readSource(writer), writer).some((m) => /effectiveLiveMode$/.test(m))).toBe(true);
    } else {
      expect(path.basename(writer)).toBe('prodBootstrap.ts');
    }
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.heartOneShotAge.test.ts
// RA-156 (S2, INTRODUCED) · items 116 and 124, CH:223: a heart press sends a heart rate only if it is recent. oneShot()'s
// Health Connect branch has no age bound in the charter. Only `createLiveHrLane`, its `hc`/`now` injections and the
// limit's export name may adapt. RED until C-P2-4 (L1) lands.
export {};
import { createLiveHrLane } from '../health/liveHr';
import { LIVE_HR_MAX_AGE_MS } from '../health/liveHrLimits';

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const lane = (bpm: number, at: number) =>
  createLiveHrLane({ now: () => NOW, hc: { latestHeartRate: async () => ({ bpm, at }) }, strap: null } as any);

describe('shadow · RA-156 · a one-shot Health Connect reading is recent or absent', () => {
  it('inside the limit: returned', async () => {
    await expect(lane(64, NOW - LIVE_HR_MAX_AGE_MS + 1_000).oneShot()).resolves.toBe(64);
  });
  it.each([
    ['older than the limit', NOW - LIVE_HR_MAX_AGE_MS - 1_000],
    ['in the future', NOW + 60_000],
    ['not a time', Number.NaN],
  ])('%s: null, so no number is sent', async (_l, at) => {
    await expect(lane(64, at).oneShot()).resolves.toBeNull();
  });
});
```

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.wellHeightConstant.test.ts
// RA-155 (S2, INTRODUCED) · F-R3-1 A, CA-B2-16, P2-32: the Well reserves its explain band in every mode at every font scale,
// so a mode change never resizes the pinned Well and the plate never sits under it. Only the pure helper's name and
// argument shape may adapt. RED until P2's layout exists.
export {};
import { wellHeight } from '../pages/P2/layout/useSessionLayout';

const MODES = ['none', 'commit', 'heart', 'liveSentence', 'providerNotice'] as const;

describe('shadow · RA-155 · one Well height per window, locale and font scale', () => {
  it.each([1.0, 1.3, 1.5, 2.0])('font %s', (fontScale) => {
    for (const locale of ['en', 'he'] as const) {
      for (const windowWidth of [320, 360, 600]) {
        const hs = MODES.map((mode) => wellHeight({ mode, fontScale, locale, windowWidth }));
        expect(new Set(hs).size).toBe(1);
        expect(hs[0]).toBeGreaterThan(0);
      }
    }
  });
  it('the band grows with the font scale, so the heart line fits without truncation', () => {
    expect(wellHeight({ mode: 'heart', fontScale: 2.0, locale: 'en', windowWidth: 360 }))
      .toBeGreaterThan(wellHeight({ mode: 'heart', fontScale: 1.0, locale: 'en', windowWidth: 360 }));
  });
});
```

## 6. False-green traps
- **Carried:** every trap in G1·B2 §6.
- A lane test that never toggles Live, or that toggles it only through the stored preference, misses item 124's demand.
- An effective-mode test run with the interim wire still present (RA-157).
- A Health Connect fake whose samples default to "now" (RA-156).
- A P2 layout test or capture at font 1.0 only (RA-155).
- A note test that varies only the grant, never the lane (RA-153).

## 7. NOT VERIFIED
- RA-93, RA-96, RA-58, RA-60: the cutover G11e rows.
- RA-61 and RA-51: owed after 2026-12-18, on the emulator only.
- RA-62, frame timing, Perfetto and BLE: G11P.
- RA-157 on a device: an L1 build, with Live off on B after A's Live on, → 0 `/watch/hr` in the release network log. Needs a G11P or cutover capture.

QA P2: CHANGES (RA-153, RA-154, RA-155; rows RA-156, RA-157). No S0 or S1 is INTRODUCED or EXPOSED.
