## compliance-auditor
# P4 Receipt: G1 compliance brief, round 2 @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **Spotify:** metadata, the cover (64, the playing track only), AttributionSlot `.m` and LinkBack.
- **The wire:** `receipt.codes` and `aims` (C-P4-1); `setAimsStore` is memory only.
- **The Health Connect link** through HealthStatePort's `openHcPermissions()`.
- **Held lines:** the medical lines and the AI line.

## MUST
1. **The item** carries its own attribution and link-back (CMP-008; Policy II.4.1 and II.4.2; DEC-193). The modal keeps the strip and the playing cover visible.
2. **The aims are Kokonada's own targets, in plain words:** "Energy (Calm · Lively) · Acoustic (Less · More) · Instrumental (Less · More)", with the HE twins (CA-B2-20). There are no Spotify field names, per-track values or match %.
   - Code read in round 2: `backend/app/services/features/featureService.js:26-40,72` drops Spotify recordings before the measured fetch. The ReccoBeats HALT re-audit (`BE-043`) is outside B2.
3. **Display rule** (DEC-201 RA-113, E-P4-1, E-P4-2):
   - Why and the confidence word need grant ∧ `confidenceWord !== null` ∧ `whyKey ∈ Map`;
   - the readings line needs grant ∧ `shapedByReadings`;
   - every one fails closed on `unknown`.
4. **The confidence word** sits in the frame "It can be wrong". It is never "accurate", "certain" or "precise" (CMP-086; Play "Health Content and Services": "misleading or potentially harmful").
5. **The medical lines are held and never truncated.** The store description's not-a-medical-device sentence is a `docs/store/**` row, owner (c).
6. **The Health Connect link** opens when Health Connect shaped the set (CMP-070). Its exact target is checked at G9 and G11. No page imports `react-native-health-connect`.
7. **`setAimsStore`** is memory only, cleared on logout, on a Spotify disconnect and on a new set.

## MUST NOT
- A caption (DEC-061 OPEN), a state name, a coverage or confidence number, a TrajectoryFigure.
- Garmin credit while ADR-0018's fence holds. Once DEC-047's permission lands, the readings line names Garmin as a contributing source (CA-B2-21; Garmin combined-data rule, round-2 read, UNVERIFIED today).
- Scalar aims on a set the readings shaped.
- **`receipt.basis.favorites` or `receipt.kind.familiar` to anyone but the owner.** Neither to anyone once `OPS-587` merges (item 137).

## Open questions
- **CMP-018 / DEC-039** (item 137, `OPS-587`). See CA-B2R3-01.
- **DEC-061 captions:** OPEN, T9.

## Locked strings
"Spotify", `OPEN SPOTIFY`, `GET SPOTIFY FREE`.

## Reserved slots
- `receipt.basis.*`, the why line, `receipt.trust` and `receipt.aim.tempo` (R).
- `legal.medical.disclaimer` and `legal.medical.consult` (held).
- `legal.aiDisclosure.short` (held).

## HALTs on this page's surfaces
- CMP-008.
- CMP-086 (until the R copy freezes).
- CMP-018: HALT, BAN RISK (item 137 not yet built).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91.
## regulatory-researcher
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
## resilience-auditor
# P4 · Receipt: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
B2 §0 (P2 brief) applies.

## 1. State matrix
| State | Expected | QA | Proof tier |
|---|---|---|---|
| full, music-only | bars from validated aims | QA-135 | jest + G11e |
| readings-shaped | coarse words only; no scalar bar, no brightness | QA-177p, RA-56 | `shadow.aimsNoVital` |
| display rule | Why and confidence: grant current ∧ estimate-shaped (≡ `confidenceWord !== null`) ∧ `whyKey ∈ Map`; readings line: grant current ∧ `shapedByReadings`; fail closed on `unknown` (CH EDIT 8) | QA-020, RA-113 | receiptModel {current, none, unknown, mid-view flip} × {estimate, heart, music-only} |
| heart basis | readings line shown, no Why, no brightness | RA-121 | P4-18 |
| favorites / familiar | owner only while the codes arrive (FK-B2-2 A); absent once OPS-587's PR lands (item 137) | CMP-018, REG-082 | receiptModel + an OPS-587 backend test (RA-160) |
| partial; buffered payload written before C-P4-1 | each block it cannot prove is omitted | QA-004, QA-094, RA-121 | P4-19 + backend buffered test |
| stale (incl. after logout) | Item only | QA-005, QA-019 | jest |
| malformed, prototype keys, invalid aims | omitted; no NaN width | QA-146, QA-147, RA-80, RA-81 | seeded fuzz |
| manageHc | `openHcPermissions()` through HealthStatePort; no page imports `react-native-health-connect` | CMP-070 | b2Closures + G9/G11 target check |
| fonts; RTL; widths; modal ×50 | as G1·B2 | QA-013..016, QA-103, QA-136 | static + G11e + route fixture |

## 2. Stress and boundary cases
- Carried from G1·B2 P4 §2.
- `confidenceWord` present with no grant → no word and no Why.
- `basis: 'favorites'` on a set from a non-owner account → never drawn.

## 3. Findings
**RA-160 · S3 · INTRODUCED · SP:107 against CH:52-53 (FK-B2-2 A); DEC-194:327 (item 137) · The spec names a mechanism the ruled fork does not build, and the texts omit item 137.**
- What happens:
  - SP:107 shows `.familiar` "through the adapter's owner-only fact, the charter's mechanism". FK-B2-2 A builds no mechanism: only the owner's sets carry the code (item 34).
  - Item 137 then turns the taste model off by a code PR. The scribe reads it as both lines vanishing once that PR lands (DEC-194:336).
- Fix:
  - SP:107 reads "by construction (FK-B2-2 A)";
  - CH:52-53 and SP:81, :119 cite item 137: after OPS-587's PR, neither code is emitted.
- Pin: in OPS-587's PR, a backend ready-payload test: no `basis: 'favorites'` and no `kind: 'familiar'`.
- TASKS: UI P3 · RA-160 · P4 owner-only wording and item 137.

**Carried:**
- RA-56: charter-closed. NOT VERIFIED on `tempoBand`.
- RA-80 and RA-81: charter-closed.
- RA-113 and RA-121: CLOSED.
- RA-91: S0, PRE-EXISTING (C-P4-0).

## 4. Required captures
- jest and backend as G1·B2 P4 §4, plus P4-18 and P4-19.
- G11e: P4-01..19.
- G11P: a real receipt and its link-back.

## 5. Proposed tests
The round-1 source (`backend/tests/shadow.aimsNoVital.test.js`) stands.

## 6. False-green traps
- Carried.
- An owner-only test run only on the owner's own fixture.

## 7. NOT VERIFIED
- RA-56: `tempoBand` on a heart set. Needs the security-auditor and the regulatory-researcher.
- RA-91: the hosted log. Needs the security-auditor.
- CMP-070's exact target: needs G9/G11.

QA P4: OK (row RA-160)
