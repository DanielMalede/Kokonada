## compliance-auditor
# P14 About: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- **The Garmin trademark line.**
- **Licence notices:** npm (generated), the curated native list, and the OFL texts.
- **Fonts:** Heebo and Bellefair. No General Sans.
- **Content:** the medical disclaimer, the controller line, and the contact through `mailto:`.
- **Links:** the policy and terms through P1's reader, and the web-deletion slot.
- **Version and build info.**

## Must
1. **The curated native list is never empty at the cutover (C-P14-1):**
   - the Spotify App Remote SDK 0.8.0 (Apache-2.0), with a LICENSE file beside the AAR;
   - the AndroidX and Kotlin NOTICE;
   - rxandroidble;
   - Play services;
   - Skia.

   Separately, the bundle-subset CI step fails on any unlisted package.
2. Per-family OFL texts for Heebo and Bellefair (CMP-117). No General Sans anywhere (CMP-120).
3. `about.whatItIs` makes no health, therapy or effect claim. It is true only once BE-264 lands (item 108).
4. `about.contact.line` invites misuse reports (the spec has it). The `mailto:` is exactly the bound constant.
5. The Garmin line shows only while a Garmin surface ships.

## Findings
- **CA-B3W1-06 (S2, NEEDS CHANGE).**
  - **Problem:** `about.garmin.tm` reads "Garmin and Garmin Connect are trademarks of Garmin Ltd. or its subsidiaries." That drops Garmin's own symbols.
  - **Rule:** Garmin's published notice (fetched today) uses "Garmin®" and "Garmin Connect™ … are trademarks of Garmin Ltd. or its subsidiaries."
  - **Fix:** use "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries." In Hebrew, keep both marks in Latin script, bidi-isolated, with their symbols.
  - **UNVERIFIED:** whether Garmin's API Brand Guidelines require a different form. The PDF is unreadable, so this is a G5 item.

## Store and provider status
- CMP-026 and CMP-081 close at the cutover (the policy hosted, the address moved, J18 and (c)).
- CMP-120 closes on the CI run id and a release APK listing, then the re-issue.
- H-B3-1: CLOSED.

## HALTs for gates.json
CMP-026 · CMP-081 · CMP-120

## Verdict
NEEDS CHANGE (CA-B3W1-06). Lab-only design may start.
## regulatory-researcher
# P14 · About · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Rulings applied
- Item 22: the contact.
- Item 28: the controller line.
- Item 29: the name must match the Play account once it exists.
- Item 55: the coordinator as a role, without a name.
- Items 30, 31, 88 and 89: the terms, and the in-app reader.

## MUST
- **P14-M1.** The disclaimer and the reminder are held R slots, never truncated. The Hebrew is OD-3's text.
- **P14-M2.** `about.whatItIs` makes no health, therapy, treatment or effect claim, and no work or study framing.
- **P14-M3.** The contact is exactly `legal.privacyContact`, and the mailto carries nothing else.
- **P14-M4. The accessibility statement is true of the G11e and G12 evidence.** If reg. 35ה applies, it carries:
  - the adjustments made;
  - "פרטי רכז נגישות ודרכי ההתקשרות עמו";
  - a way to report gaps.
  - The Israeli reference standard is IS 5568 (UNRETRIEVED).
- **P14-M5.** The terms and web-deletion rows show only once their documents are bundled or hosted (CMP-048; CMP-082).

## MUST NOT
- No General Sans (CMP-120).
- No AI line is needed: no inferred state shows here.

## Findings
- **RR-B3W1-18 · reg. 35ה (REPRODUCTION) · P3, residual.** Item 55's role without a name may not meet "פרטי רכז נגישות", if the regulations reach this app at all (REG-261; C3 in the counter-case below).
  - Fix: none. The owner ruled. It is recorded as a residual exposure.
- **RR-B3W1-19 · item 29 · P2.** `about.controller` must equal the name on the Play developer account once that account exists.
  - Fix: a TASKS row that ties the account to this line.

## OPEN
- P14-O1: REG-254 (the DPO, s.17ב1).
- P14-O2: REG-087 and REG-088 (the EAA), as EU-grade notes.

## Regulated slots
- **Bound:** `PRIVACY_POLICY_LABEL` and its twin; `legal.privacyContact`.
- **R:**
  - the disclaimer and reminder slots;
  - `about.whatItIs`, `about.contact.line` and `about.controller`;
  - `about.accessibility.statement`;
  - `about.garmin.tm`;
  - `about.terms.label` and `about.webDeletion.label`.
- **N:** the version lines, the licence UI, and the failure lines.

## T9
- DEC-069 `:102`.
- DEC-045 and DEC-046, and DEC-063, per the charter.

## Build now
The layout, the licence generator, the version line and the N strings, with the R strings as ReservedSlots.

## Waits for (c)
- Every R string, and the Hebrew of the held constants.
- The `legalSingleSource.test.ts` amendment.

## By market
- **Israel:** reg. 35ה; Consumer Protection Law s.2; REG-260.
- **EU grade:** REG-087 and REG-088.

## HALTs
CMP-026, CMP-081, CMP-120.
## resilience-auditor
# P14 · About, legal, licences and support · resilience G1 brief (B3, wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Path roots, citation marks, origin labels and ids are as in the P5 resilience brief's opening section. Its section S binds here. P14's ranking:
- S2: RA-121, RA-122, RA-140.
- S3: RA-123, RA-139, RA-143.

## 1. P14 findings
- **RA-139 S3 INTRODUCED · Two contradictions between the charter and the spec.**
  - **(a) The failed-open key:**
    - The charter drops `about.link.openFailed` (CH:1349: "the documents open in the in-app reader").
    - The spec still uses it for the web-deletion link, which opens through `openURL` and can fail (SP:922, :956).
  - **(b) The disclaimer pin:**
    - The charter says the `legalSingleSource` importer pin no longer applies to P14 (CH:1296).
    - The spec says the disclaimers "render only after the `legalSingleSource.test.ts` importer amendment" (SP:970).
  - **Fix:** keep `about.link.openFailed` for the web link only. State one rule for the disclaimer: held R slots with the equality test (CH:1296), with no importer amendment.
  - **Pin:** the about port table (a web-link rejection → the address shown); the held-branch equality test.
- **RA-143 S3 INTRODUCED · CH:1215 (`notices.generated.ts` in P14's PAGE SLICE), J15 · Every dependency bump makes P14 stale.**
  - Every dependency bump regenerates the notices, so every dependency PR touches P14's PAGE SLICE.
  - Once P14 is in navigation, each such PR re-opens P14's G7-G12 re-checks (J15). That is review cost on PRs that do not touch the page.
  - **Fix:** move the generated notices out of the slice, for example to `m/src/generated/licences/notices.generated.ts`, guarded by C-P14-1's freshness and bundle-subset tests. The view stays in the slice.
  - **Pin:** the J15 path list for P14 names no generated file.
- **RA-140 (section S):** `about.whatItIs` is true only after BE-264 and BE-266 (ruling 108).
- **Carried from DRAFT, adopted, pins owed:**
  - RA-121 S2: CH:86 and SP:923.
  - RA-122 S2: CH:1302-1305 and SP:908.
  - RA-123 S3: CH:1208, :1214, :1306 and SP:910.

## 2. P14 state matrix
| QA id | Dimension | Expected | Pin or capture |
|---|---|---|---|
| QA-P14-01 | loading | none: static and local; the licences module loads lazily on route open | lazy-load test |
| QA-P14-02 | empty | the curated native list is never empty at the cutover | generateNotices test |
| QA-P14-03 | partial | the commit line collapses before P14-B; the stub never ships (built-bundle check) | stub check on the bundle |
| QA-P14-04 | stale | notices byte-identical on a regeneration; a bundled but unlisted package fails CI | generateNotices; bundle-subset step |
| QA-P14-05 (QA-005) | offline | only mail and the web link are affected; a rejection → the address, selectable | about port table; P14-04, P14-05 |
| QA-P14-06 | error | no `canOpenURL`; a rejection is mapped (RA-121) | b3Closures; about port |
| QA-P14-07 | slow | an 11k-character licence opens without a JS-thread stall | G11e P14-03 frame log |
| QA-P14-08 | reduced motion | the Sheet fades at 150 ms, no slide | P14-03-LM |
| QA-P14-09 | battery saver | low tier | P14-01-DB |
| QA-P14-10 | 200% font | legal text never truncated (no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier`) | static test; P14-03 at 2.0 |
| QA-P14-11 | RTL | licence blocks LTR; version and build ID isolated | P14-08 |
| QA-P14-12 | width 320 | nothing clipped | P14-06 |
| QA-P14-13 | large screen | 560 column; the Sheet at column width | P14-07 |
| QA-P14-14 (QA-103) | route parity | `P14.licences` pushed and popped ×50 → listeners at baseline | ROUTE_FIXTURE test |
| QA-P14-15 (QA-114) | mailto | exactly the bound contact; nothing appended | about port equality |
| QA-P14-16 (QA-164) | version | equals `aapt dump badging` at the cutover | cutover capture |

## 3. P14 stress and boundary cases
- A mail client present, then absent; `openURL` rejects; `openURL` resolves.
- A planted import of an unlisted package → CI fails.
- A package with no licence text → the generator fails unless the curated list supplies it.
- Two generations → byte-identical output (no timestamps, sorted).

## 4. Required captures for P14
- **Jest and CI:**
  - the about port;
  - `generateNotices`;
  - the bundle-subset step;
  - the built-bundle stub check;
  - the legal Text static test;
  - RTL licence blocks;
  - the `P14.licences` fixture ×50;
  - `shadow.b3Closures`.
- **G11e:** P14-01..10 on one emulator with a mail client and one without (an emulator without one agrees with RA-121's bug).
- **At the cutover:** `aapt dump badging` and the bundle checks.
- **G11P:** none.

## 5. False-green traps for P14
- An emulator with no mail app.
- A freshness test that only re-reads the lockfile.
- A stub check that reads the source file.

## 6. PROPOSED TESTS (P14)
- **`m/src/__tests__/shadow.b3Closures.test.ts`:** full source as DRAFT lines 1504-1575, with two changes:
  - (1) In the account-adapter case, `/[\\/]account\.tsx?$/` becomes `/[\\/]accountAdapter\.tsx?$/` (CH:1003).
  - (2) In the BANNED regex of the page-import case, append `|legal\/documents\/|LegalReader` (CH:1025: pages call `openLegalDoc` and import neither).
  - Everything else is unchanged, including the vacuity guard.
