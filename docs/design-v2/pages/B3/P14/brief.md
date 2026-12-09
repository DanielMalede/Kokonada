## compliance-auditor
# P14 About: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **The Garmin trademark line.**
- **Licence notices:** the generated `notices.generated.ts`, in the PAGE SLICE; the curated native list; the OFL texts.
- **Fonts:** Heebo and Bellefair.
- **Content:** the medical disclaimer, the controller line, and the contact through `mailto:`.
- **Links:** the policy and terms through P1's reader.
- **The Sheet.**

## MUST
1. **The curated native list is never empty at the cutover:** Spotify App Remote SDK 0.8.0 (Apache-2.0, with a LICENSE beside the AAR), the AndroidX and Kotlin NOTICE, rxandroidble, Play services and Skia. The bundle-subset CI step fails on any unlisted package.
2. **Per-family OFL texts** (CMP-117). No General Sans (CMP-120).
3. **`about.whatItIs`** makes no health or effect claim, and is true once BE-264 lands (OPS-600).
4. **`about.garmin.tm`:** "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries."
   - It shows only while a Garmin surface ships, and beyond the lab only with the official tile (CA-B3W2-04).
   - Whether the API Brand Guidelines require another form is UNVERIFIED; the PDF is unreadable today.
5. **The `mailto:`** is exactly the bound constant.

## MUST NOT
- A health, therapy or effect claim.
- The Garmin line with no Garmin surface shipping.

## Open questions
- OPS-600 and OPS-601 (owner, M4 and G12F).

## Locked strings
`about.garmin.tm` as above, with both marks in Latin script, bidi-isolated, in HE.

## Reserved slots
- `about.whatItIs`, `about.accessibility.statement` and `about.garmin.tm` (R).

## HALTs on this page's surfaces
- CMP-026.
- CMP-081.
- CMP-120.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-06 is closed in copy; the guideline form is UNVERIFIED.
## regulatory-researcher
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
## resilience-auditor
# P14 · About, legal, licences and support: G1 resilience brief, round 2 (B3) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
Section S applies.

## 1. State matrix
G1·B3's QA-P14-01..16 stand, with one addition:
- **QA-P14-17:** `about.garmin.tm` shows beyond the lab only with the official tile from the asset manifest, otherwise it is absent (CA-B3W2-04).
  - Pin: an about port row over {lab, app with tile, app without tile}.

## 2. Stress and boundary cases
As G1·B3 P14 §3.

## 3. Findings
None new.
- RA-139 and RA-151: CLOSED.
- RA-143: WITHDRAWN.
- RA-121..123: adopted.

## 4–6
- Captures as G1·B3 P14 §4, plus the QA-P14-17 row.
- Proposed tests as G1·B3 (`shadow.b3Closures` with its two changes).

## 7. NOT VERIFIED
None beyond G1·B3.

QA P14: OK
