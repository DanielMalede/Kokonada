# P14 · About, legal, licences and support (spec.md v2, round 2, B3, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Say, in one quiet place, what Kokonada is and is not, which version this is, who runs it, whose work it is built on, and how to reach a person.

Common rules: B1 charter §0 and `docs/design-v2/pages/B3/P5/spec.md` §0. "(v2)" marks a change since the 2026-11-24 draft. "(R2)" marks a round-2 change.

## 1. Forks
- P14-A A; P14-B A.
- **(v2) P14-C is answered:** privacy@kokonada.com (DEC-194 item 22). The contact slot never collapses.
- **P14-D:** the licence list is a pushed route, `P14.licences` (architect; it needs a ROUTE_FIXTURE, RA-123).
- **(v2) The AI line is not placed:** no inferred state shows here (regulatory P14-N2).

## 2. Layout at 360 dp (pushed: TopBar back + `about.title`; P1's strip at the bottom)

| Zone | Content |
|---|---|
| Header | 32 · BrandMark (`brand.mark.page` 80, centred, decorative; P12's mark) · 16 · `about.version` (`ui.body`, `text.secondary`, centred, tabular, selectable) · 4 · `about.buildId` (the same; collapses before P14-B lands) |
| What Kokonada is | 32 · label · 8 · `about.whatItIs` (R; `ui.body`, `text.primary`) · 12 · MedicalDisclaimer, content variant (`ui.body`, `text.primary`): `MEDICAL_DISCLAIMER`, 8, `MEDICAL_CONSULT_REMINDER` |
| Contact | 32 · label · 8 · `about.contact.line` (R) with the address as a mailto Link: exactly the bound `legal.privacyContact`, nothing appended |
| Accessibility | 32 · label · 8 · `about.accessibility.statement` (R; DEC-069; reg. 35ה contents; item 55's coordinator role) |
| Legal | 32 · label · 8 · Privacy policy (reader) · Terms of use (reader, `openLegalDoc('terms')`; v2, items 30 and 89) · Delete your account on the web (R link; `openURL` to the hosted page, shown only while hosted; CMP-082) · `about.controller` (R; `ui.legal`, `text.secondary`). (R2, regulatory P14-M5; P5 §0.8) The privacy and terms rows render once their documents are bundled (M4). Before that, and the web-deletion row until the page is hosted, each is a ReservedSlot at its row's height in the lab. |
| Credits | 32 · label · 8 · "Open-source licences" (chevron → `P14.licences`) · 12 · `about.garmin.tm` (R; `ui.legal`, `text.secondary`; only while a Garmin surface ships, and beyond the lab a Garmin surface needs the official tile from the asset manifest: R3, CA-B3W2-04) · 24 + the inset |

**`P14.licences`** (pushed: back + `about.licences.title`):
- A virtualised SectionList with three sections:
  - Fonts: Heebo and Bellefair, per-family OFL texts (CMP-117). No General Sans (CMP-120).
  - Packages: generated from the release bundle's sources, byte-identical on every run (RA-122; QA-163).
  - Android libraries: curated and never empty at the cutover. It lists at least the Spotify App Remote SDK 0.8.0 (Apache-2.0), the AndroidX/Kotlin NOTICE, rxandroidble, Play services and Skia.
- The notices module loads only when the route opens (RA-123).
- Row: name and version (`ui.body`, `text.primary`, LTR-isolated) / the licence id (`ui.legal`, `text.secondary`) + chevron.
- Tap → a Sheet (P5 §0.5):
  - the name in `ui.title` weight 500, with close;
  - the copyright lines;
  - the full licence text (`ui.legal`, `text.primary`, selectable), an LTR block, left-aligned in both directions.

**≥ 600 dp:** the 560 column; the Sheet takes the column's width.

## 3. States
- The page is static and always loaded.
- **Privacy policy and terms** open the LegalReader and cannot fail.
- **The web-deletion link** opens the browser, or fails: `about.link.openFailed` + the address, selectable. (R2, RA-139a) `about.link.openFailed` is kept for this link only, because it is the one row that uses `openURL`.
- **Mail** opens, or `openURL` rejects: `about.mail.none` + the address, selectable. `canOpenURL` is never called (RA-121).
- **Licences:** a long, virtualised list; one licence opens in the Sheet.
- **R slots:** hatched at their budgets in the lab. In a release, the approved text. Before approval the page does not enter navigation (DEC-192 ruling 12); Contact never collapses.
- **Unreachable:** affects only the web link; the browser reports it.

## 4. Motion, haptics and RTL
- **Motion:** the Sheet's scrim and body fade over `motion.respond` (150 ms reduced), with no slide; failed-open lines fade in.
- **Haptics:** none.
- **RTL:**
  - text is right-aligned and the back arrow mirrors; the mark never mirrors;
  - the version and build ID are LTR-isolated;
  - licence texts are LTR blocks;
  - the Garmin™ forms are bidi-isolated and never translated. (R2, CA-B3W1-06) Their ® and ™ symbols stay attached inside the isolate.

## 5. Accessibility
- **Order:** back → title (header) → [mark hidden] → version (`about.version.a11y`) → "What Kokonada is" (header) → statement → disclaimer and reminder → "Contact" (header) → line and mail link → "Accessibility" (header) → statement → "Legal" (header) → Privacy policy, Terms of use (hint `legal.reader.hint`) → web deletion (hint "Opens in your browser") → controller → "Credits" (header) → licences (button) → Garmin™ line.
- **Licence rows** are buttons (`about.licences.row.a11y`). The Sheet focuses its heading, and close returns focus to the row.
- **Font 2.0:** legal text is never truncated, and never uses `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` (DSN-037).
- **Targets:** rows 56/72; links 48.

## 6. Copy
**N keys.**

| Key | EN | HE | Budget · @2.0 |
|---|---|---|---|
| about.title | About Kokonada | אודות Kokonada | 20 · 2/2 |
| about.version (ICU) | Version {name} ({code}) | גרסה {name} ({code}) | 18 · 1/2 |
| about.buildId (ICU) | Build ID {commit} | מזהה בנייה {commit} | 18 · 1/2 |
| about.version.a11y | Version {name}, build {code}, build ID {commit} | גרסה {name}, בנייה {code}, מזהה בנייה {commit} | — |
| about.section.what / .contact / .accessibility / .legal / .credits | What Kokonada is / Contact / Accessibility / Legal / Credits | מה זה Kokonada / יצירת קשר / נגישות / מידע משפטי / קרדיטים | 24 · 2/2 |
| about.licences.label / .title | Open-source licences | רישיונות קוד פתוח | 24 · 2/2 |
| about.licences.section.fonts / .packages / .native | Fonts / Packages / Android libraries | גופנים / חבילות / ספריות Android | 20 · 1/2 |
| about.licences.row.a11y | {name}, {licence} licence | {name}, רישיון {licence} | — |
| about.link.openFailed / about.mail.none | The link didn't open. The address is: / No mail app opened. The address is: | הקישור לא נפתח. הכתובת: / לא נפתחה אפליקציית דואר. הכתובת: | 48 · 3/3 |
| about.link.browserHint | Opens in your browser | נפתח בדפדפן | — |

**R keys.**

| Key | Intent | PROPOSAL | Role | Budget · @2.0 |
|---|---|---|---|---|
| about.whatItIs (R3: wording owner, M4, OPS-600) | a capability statement; no health, therapy, effect, work or study claim; true after BE-264. (R2, item 108; RA-140; compliance P14 Must 3) It is true only once BE-264 and BE-266 are green. | Kokonada chooses music from the points you place and, if you allow it, your heart-rate readings. | body | 140 · 8/9 |
| about.contact.line (v2, item 22; also misuse reports) | how to reach a person | Questions about your data or this app, or to report misuse: ⟦privacy contact⟧ | body | 120 · 7/8 |
| about.accessibility.statement (v2, item 55; reg. 35ה; R3: wording owner, M4, OPS-601) | the adjustments made, true of the G11e/G12 evidence; "Kokonada's accessibility coordinator" (a role, no name) with the address; a way to report gaps; the reference standard as the regulatory-researcher sets it | Kokonada works with TalkBack, large text up to twice the size, and reduced motion. To report a barrier, write to Kokonada's accessibility coordinator at ⟦privacy contact⟧. | body | 320 · 18/19 |
| about.controller (v2, item 28) | Latin and Hebrew; no postal address. (R2, item 29; RR-B3W1-19) It equals the name on the Play developer account once that account exists. | Kokonada, operated by ⟦controller⟧. | legal | 80 · 4/5 |
| about.garmin.tm | Garmin's own notice form (CMP-052, CMP-060). (R2, CA-B3W1-06) It keeps Garmin's symbols; in Hebrew both marks stay in Latin script, bidi-isolated, with their symbols. G5 re-checks it against Garmin's API Brand Guidelines (UNVERIFIED). | Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries. | legal | 150 · 8/9 |
| about.terms.label / .webDeletion.label | CMP-048, CMP-082 | Terms of use / Delete your account on the web | link | 24; 40 · 3/3 |

**Bound:** `MEDICAL_DISCLAIMER` and `MEDICAL_CONSULT_REMINDER` (their Hebrew is R, OD-3); `PRIVACY_POLICY_LABEL`; `legal.privacyContact`. (R2, RA-139b) The disclaimer and the reminder are held R slots. A held-branch test proves the catalog strings equal `MEDICAL_DISCLAIMER` and `MEDICAL_CONSULT_REMINDER` until G14 retires the v1 file, as the charter says. No `legalSingleSource.test.ts` importer amendment is needed, which replaces round 1's condition.

## 7. Components
- BrandMark (P12).
- MedicalDisclaimer, content variant (B3D-24).
- LegalNotice, Link and ReservedSlot.
- ListRow, Sheet (R3, AG4-B3-21: `Sheet/Sheet.tsx` is in P14's SHARED BASE) and TopBar.
- Heading, Text, Icon, ScreenFrame and Announcer.
- The LegalReader through `openLegalDoc`.
- No new component. Lab scenes live in `mobile/KokonadaHealth/src/design/lab/pages/P14/`.
- (R3, AG4-B3-20, RA-151) The generated notices file `notices.generated.ts` stays in P14's PAGE SLICE, as the charter says. RA-143 is withdrawn: `package-lock.json` is COMMON, so any dependency PR already makes every page stale.

## 8. Evidence
- **G8:**
  - G8-5: MedicalDisclaimer (content variant), LegalNotice;
  - G8-3: the Sheet with an 11k-character text at 2.0.
- **G8d:** about in Base; the licence list `-D1`; one licence `-L2`.
- **G11e (lab):**
  - P14-01 about ★⊕
  - P14-02 the licence list
  - P14-03 one licence (Heebo OFL) ★
  - P14-04 the web link failing to open
  - P14-05 mail: opens on an emulator with a mail client; the address shown on one without
  - P14-06 `-N320`
  - P14-07 `-W600`
  - P14-08 RTL with LTR licence blocks ★. (R2) Also the Garmin line in Hebrew, with the symbols inside the isolate.
  - P14-09 the R slots at budget
  - P14-10 the privacy and terms readers opened from P14, with the strip (v2)
- **At the cutover:**
  - the version line against `aapt dump badging` (QA-164);
  - the built bundle is not the stub;
  - the bundle-subset licence check.
- **G11P:** none.

## 9. HALTs
From `docs/design-v2/pages/B3/gates.json`: CMP-026, CMP-081, CMP-120. (R2) H-B3-1 is closed by X1-B and leaves the list.
