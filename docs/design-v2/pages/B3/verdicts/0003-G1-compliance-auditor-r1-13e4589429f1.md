Input SHA: 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (`design/v2-b1`). Also read: the wave-1 charters and specs (`Kokonada-private/design-v2/B3_round1/architect_G0_at_4bc06ef.txt`, `Kokonada-private/design-v2/B3_round1/designer_G0_G4_at_4bc06ef.txt`), my draft `Kokonada-private/design-v2/B3_PK_compliance_G1_2026-11-25.md`, and Rounds 25 and 26 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`. I fetched two live sources on 2026-11-28, both because a ruling or the spec changed the question:
- **Item 109 → Google Play's Data safety help** (answer 10787469), § "Data collection": "Collect" means "transmitting data from your app off a user's device". § "Not in scope for data collection" covers "On-device access/processing".
- **The spec's new `about.garmin.tm` string → Garmin's published trademark notice** (the vívohub 2 manual page): "Garmin®, the Garmin logo, and ANT® are trademarks of Garmin Ltd. or its subsidiaries" and "Garmin Connect™ … are trademarks of Garmin Ltd. or its subsidiaries."

Garmin's Developer API Brand Guidelines PDF (modified 2025-06-30) still cannot be read here. Its clauses stay UNVERIFIED.

=== BEGIN P5 brief-compliance ===
# P5 Consent: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- The Kokonada backend consent routes (`backend/app/routes/consent.js:11-13`).
- Health Connect, as a source label only.
- The privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15`).
- The shared held AI line.
- No OS permission, mark, deep link or export.

## Must
1. No consent pair before M4 (DEC-192 ruling 8, DEC-194 item 58). Per item 114, an Agree is tapped in testing only on the M4-approved head, after 2026-12-18, on the emulator against the local backend. The charter's X-3 line meets this; keep it word for word.
2. The category list is exactly what a grant sends, one-to-one with the Health Connect sheet, history included (CMP-075). There are no Garmin categories and no `daily_readiness` (item 23, C-P5-2). This closes my draft's P5 Garmin items (separate section, Body Battery™, fence line): there is no Garmin surface on P5 while item 23 stands.
3. The v1 text (`mobile/KokonadaHealth/src/experience/profile/ConsentSheet.tsx:22-77`) is never rendered (item 58).
4. The privacy link shows only while `PRIVACY_POLICY_HOSTED`, at DEC-186's address (CMP-066, CMP-081).
5. Health Connect is named in Latin script and bidi-isolated. Never write "Connect to Health Connect".
6. Errors are neutral and never show a raw code.
7. P5 opens no OS sheet. Callers ask only on `proceed`, exactly once (QA-099, QA-182).

## Findings
- **CA-B3W1-03 (S1, NEEDS CHANGE; item 115).**
  - **Problem 1:** no copy key says that a Decline at renewal, after an unclear send, erases what the earlier grant collected. The spec has only `consent.error.submit` (spec P5 copy table) and `consent.decline`.
  - **Fix 1:** add an R key, for example `consent.decline.erases.renew`. It shows in `consent_stale` → `submit_error` before Decline is tapped and names the readings, the baseline and the learned taste.
  - **Problem 2:** item 115 puts the AI line in the consent's hash. C-P5-3 checks the hash only per (version, locale) against `consentText.ts`, while C-P5-4 keeps the AI line as a shared R key outside that file.
  - **Fix 2:** C-P5-3 defines its hash input as the AI line, the document and the locale, with a test where changing only the AI line changes the hash. This is the J12 held branch, owner (c).
  - **Compliance rule:** Play's User Data policy, prominent disclosure: what the screen says must match what the code does. I re-read this policy on 2026-11-25 and did not re-fetch it today.
- **CA-B3W1-04 (S1, NEEDS CHANGE; item 112).** P5-F is ruled as option B, but its wording falls short of the ruling in three ways.
  - **Gap 1:** the ruling says the withdrawal is retried at each launch until the server confirms there is no consent. Option B says "checked before every health-lane start", and the spec's own P5-F line still says "A … retried at the next foreground".
  - **Gap 2:** "No health read starts until then" must gate every place a Health Connect read starts. Those are C-P6-4's four sites (`healthSync.ts`, `fetchHistory.ts`, `restFallback.ts` and the lane start in `liveHr.ts`), plus the strap token mint and the Garmin Connect action, not only `healthLaneServices.ts`.
  - **Gap 3:** the flag is per account and joins C-P9-4's deletion list (already there). It needs a REG-206 entry (J12, (c)).
  - **Fix:** amend the charter and the spec to say all of the above.
- **CA-B3W1-05 (S3, drift).** The spec still has `capture_unavailable` and `consent.notice.unavailable`, settling `unavailable`. The charter has `preview_only`, settling `declined`. Align them before G9. Lab and X-3 only.

## Owner rulings applied
- 112: CA-B3W1-04.
- 114: Must 1.
- 115: CA-B3W1-03.
- 108: the AI line's claim is true only once BE-264 and BE-266 land (R-copy truth gate).

## Store and provider status
- CMP-066, CMP-067 and CMP-081 stay HALT. They close at the cutover: the policy hosted with every gate, the address moved in lockstep (J18, (c)), `PRIVACY_POLICY_HOSTED` on, the CMP-067 real-app capture, then the re-issue.
- **H-B3-1: CLOSED by X1-B.** The scenes live under `src/design/lab/pages/P5/`, which `mobile/KokonadaHealth/scripts/lab/importGraph.mjs:95` (isLabPath) and `mobile/KokonadaHealth/scripts/lab/assertLabExcluded.mjs:54,76` already cover. Condition: the G9 release-bundle sentinel check runs on the batch head.

## HALTs for gates.json
CMP-066 · CMP-067 · CMP-081

## Verdict
NEEDS CHANGE (CA-B3W1-03, CA-B3W1-04). Lab-only design may start (DEC-192 ruling 6).
=== END P5 brief-compliance ===

=== BEGIN P6 brief-compliance ===
# P6 Connect services: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- **Health Connect:** the logo on a MarkChip, the permission sheet, and Manage access.
- **The BLE strap:** `BLUETOOTH_CONNECT`, the companion chooser, and the live-HR token.
- **Garmin:** OAuth 2.0 with PKCE in the system browser, the `ct` on the URL, and the tile placeholder.
- **Spotify:** status and disconnect only.
- **YouTube:** status only.
- **Deep link:** `kokonada://integrations`.
- **Exported activity:** the Health Connect onboarding alias (C-P6-3, J6).

## Must (carried, re-checked against the wave-1 charter)
1. **The strap chooser is P6-B option B for any build beyond the owner:**
   - CDM with a 0x180D filter and `setSingleDevice(false)`;
   - a connection by address, with no scan;
   - `BLUETOOTH_CONNECT` on API 31+ right after the disclosure;
   - SCAN and FINE_LOCATION removed once nothing scans;
   - `disassociate()` on Disconnect, logout and deletion;
   - a Location-off state and a "not supported" state;
   - `rationaleManifest` and `uploadPermissions.mjs` amended.

   C-P6-2 and C-P6-3 meet this. The charter's option C (owner-only interim) is accepted only under that label.
2. **Health Connect:**
   - a disclosure Dialog when P5 short-circuits (B3D-11);
   - only the missing types requested on a partial grant;
   - "needs update" kept distinct from "not installed";
   - the onboarding alias (CMP-068);
   - `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME`, else the settings intent;
   - with the read switch off, no `readRecords` call (C-P6-4).
3. **Garmin:**
   - consent first (item 51);
   - the system browser, never a WebView (CMP-102);
   - absent from `connect` mode (B3D-10);
   - no history promised;
   - the tile stays a placeholder until Garmin's written word (item 60; this closes my OQ-3);
   - `connect.garmin.error` uses my wording (the spec has it).
4. **Marks:** only from LD's asset manifest. The Health Connect logo sits on a white chip on the dark face, hidden from TalkBack. Spotify and YouTube are names only. Never "YouTube Music" (CMP-038).
5. **Notifications:** never (DEC-064 as ruled).
6. **Lab and test data:** lab content is synthetic. X-3 uses test accounts and seeded fake grants only.

## Findings
- **CA-B3W1-01 (S1, NEEDS CHANGE plus an owner question; item 109).**
  - **The conflict:** the ruling reads "the live heart rate the phone reads is shown on Body and not sent to the server". The charter still streams the strap to the server (§5 step 2, the live-HR token) and recommends P6-G B (both lanes feed live heart rate). The spec says "kept as readings" (`connect.strap.desc`) and "keeps the readings" (`connect.strap.disclosure.body`).
  - **Two readings:**
    - (a) only the Body screen's displayed value stops round-tripping;
    - (b) phone-read live heart rate never leaves the phone.
  - **Rule:** Play Data safety, § "Data collection" (fetched today): "Collect" means "transmitting data from your app off a user's device". On-device processing is out of scope. The strap disclosure, `connect.hc.desc`, the P6-G line and the Data safety form must describe whichever reading the owner holds.
  - **Fix:** the owner names the reading (covering note, Q1). The charter's §5, P6-G and C-P6-2, and the spec's strap keys, then follow it.
- **CA-B3W1-02 (S2, NEEDS CHANGE).**
  - **Problem 1:** `connect.strap.disclosure.body` still says "only from the strap you choose", which P6-G B drops because Health Connect also feeds near-live heart rate.
  - **Problem 2:** "while a session plays" does not say whether streaming continues with the screen off or the app in the background, which CMP-078 requires.
  - **Fix:** drop or rescope the phrase, and add the background sentence that is true of the code at M4.
- **CA-B3W1-10 (S2, condition across batches).** Under item 109 Garmin values appear among the person's own numbers on B2's P7, so "Readings shown on Body" (`connect.garmin.desc`) is true only if P7 ships them.
  - Wherever Garmin data appears, P7 carries Garmin attribution and the "Body Battery™" form.
  - Garmin's API Brand Guidelines (per the search abstract; the PDF is unreadable, so the clause text is UNVERIFIED) require attribution in every expanded view or subscreen.
  - No Garmin surface passes G5 until those PDFs are read.
- **CA-B3W1-12 (S2).** J11 does not cover `src/pages/P6/**`, `src/design/lab/pages/P6/**` or `src/app/{ports,adapters}/**`. gates.json names compliance at G1, G5, G9 and G12 until the class (a) widening.

## Rulings applied
- 59 (CMP-023: the owner's production Spotify disconnect is the very last act; this closes my OQ-1 as option B).
- 60 (the tile).
- 109 (CA-B3W1-01).
- 110 (P6 sends no Spotify player event; nothing to change).
- 111 (not on P6).

## Store and provider status
- **Stay HALT:**
  - CMP-021 and CMP-046, through OPS-501's re-issue, which I owe in a PR of my own;
  - CMP-023, closed by item 59 at the end of G11P;
  - CMP-038, at captures P6-21 and P9's summary with TalkBack dumps;
  - CMP-066, CMP-067, CMP-081: at the cutover;
  - CMP-139, when BE-053 (P0) lands or DAN-135 drops Spotify. The `connect.disconnect.spotify.body` claim "deletes the Spotify data it holds" covers Kokonada-side disconnects only and never a revocation made on Spotify's side.
- **H-B3-1:** CLOSED by X1-B.

## HALTs for gates.json
CMP-021 · CMP-023 · CMP-038 · CMP-046 · CMP-066 · CMP-067 · CMP-139

## Verdict
NEEDS CHANGE (CA-B3W1-01, -02, -10). Lab-only design may start. HALT for any build beyond the owner until CMP-139 and P6-B option B land.
=== END P6 brief-compliance ===

=== BEGIN P8 brief-compliance ===
# P8 Archive: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- `GET /api/sessions` through the archive adapter, plus C-P8-1's `taps`.
- No provider is drawn, and there is no mark, permission, link or export.

## Must
1. **The adapter strip:**
   - it maps only `{id, createdAt, source, taps, erased}`;
   - it drops `tracks`, `trackCount`, `provider`, `contextPrompt`, `activity`, `activityLabel` and `skipCount`;
   - a static test pins the strip.

   This keeps Spotify metadata, the free-text note (item 108) and skip data (item 110) off the page.
2. No device cache (CMP-022, QA-097).
3. "From your points" shows only when real taps exist. Placeholder `{x:0,y:0}` rows get `taps:[]` (C-P8-1).
4. Beginning again goes through P2 (P8-A B). P8 emits nothing, so P2's AI line and estimate gate apply.

## Findings
- **CA-B3W1-08 (S3, NEEDS CHANGE to the HALT list).** CMP-008 is not a P8 surface. Under P8-B, with the strip test, P8 draws no Spotify content, no link and no attribution slot.
  - Fix: take CMP-008 off P8's list. It still closes through OPS-501 for P3.
  - Condition: if any track metadata ever returns to P8, CMP-008 returns with it.
- **Note.** The DTO still sends the decrypted note (`backend/app/controllers/sessionsController.js:45-57`). Item 108 makes server-side use without consent a P1 blocker (BE-266). The DTO minimisation row stays for G14. The adapter strip is the page-side guard.

## Rulings applied
- 108 (the note never reaches the page);
- 110 (no skip data shown);
- 111 (no links on P8).

## Store and provider status
- CMP-022 stays HALT. It closes on BE-021, BE-051, DAN-050's arming and a production count.
- CMP-086 closes at the cutover.
- H-B3-1: CLOSED by X1-B.

## HALTs for gates.json
CMP-022 · CMP-086

## Verdict
COMPLIANT for lab-only design under Must 1–4. The list is changed per CA-B3W1-08.
=== END P8 brief-compliance ===

=== BEGIN P9 brief-compliance ===
# P9 You and Vault: compliance G1 brief, round 2 (wave 1) @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

## Surfaces
- **Account:** `/me`, export (C-P9-1, C-P9-2 through SAF, no storage permission), and deletion (`DELETE /api/auth/account`).
- **Withdrawals:** the health-consent withdrawal and the age-consent withdrawal.
- **Google:** `signOut` and `revokeAccess`.
- **Health Connect:** the Manage access intent.
- **Mail:** the privacy contact through `mailto:`.
- **The policy and terms:** through P1's reader.
- **The connections summary row.**

## Must
1. **Export (C-P9-1):**
   - Garmin attribution travels with Garmin rows;
   - Spotify personal data is exported as stored, with no derived metric, cover art or audio;
   - compliance is named on the PR;
   - `you.export.desc` says "everything" only if Redis is covered (BE-041).

   Garmin's guidelines, per the search abstract (clause text UNVERIFIED), require that printouts and reports keep visible Garmin attribution. This supports H-B3-2.
2. **H-B3-2 stays (P0).** BLE rows and `wearableProvider` export as `garmin` (`backend/app/services/privacy/userDataExport.js:59`). BE-030 and BE-031 land before the export reaches anyone but the owner.
3. **The age-consent withdrawal (items 84, 106, 113):** one row opens one Dialog that explains and deletes in two taps, the same server-first deletion as Delete. The spec's `you.ageConsent.*` meets this. Play's account-deletion requirement is met by both paths. I re-read it on 2026-11-25 and did not re-fetch it today, because item 113 does not change the deletion surface.
4. **Deletion:**
   - Google `revokeAccess`;
   - CDM `disassociate()`;
   - the delete and withdraw copy is true only once DAN-050, BE-122 and BE-123 land.
5. The connections summary comes from C-P6-1's lanes, never `biometricProvider`.
6. Manage access is the per-app intent. There are no notification settings.

## Findings
- **CA-B3W1-09 (S2, truth gate; item 108).** `you.livingBackground.disclosure` ("If you allowed health data, it also responds to Kokonada's estimate") is true, and true only for a person who consented, once BE-264 and BE-266 stop server processing without consent. No build with this string reaches anyone but the owner before then.
- **CA-B3W1-11 (S3, HALT list).** This answers the charter's round-2 question: P9 shows the privacy-policy row (`openLegalDoc('privacy')`), so CMP-026 is added to P9's list. It closes with P14's.
- **CA-B3W1-12 (S2).** The J11 coverage gap also covers `src/pages/P9/**`.

## Store and provider status
- CMP-023 closes by item 59.
- CMP-043 closes on the owner's Pause & Guide (item 63; this closes my OQ-4 as a route). It stays open until it is done.
- CMP-038, CMP-081, CMP-139 and H-B3-2 stay HALT.
- H-B3-1: CLOSED.

## HALTs for gates.json
CMP-023 · CMP-026 · CMP-038 · CMP-043 · CMP-081 · CMP-139 · H-B3-2

## Verdict
NEEDS CHANGE (CA-B3W1-09 as a truth gate, CA-B3W1-11). Lab-only design may start.
=== END P9 brief-compliance ===

=== BEGIN P14 brief-compliance ===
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
=== END P14 brief-compliance ===

## Covering note

**Batch-wide findings**
- **CA-B3W1-07 (S2):** the charter's §0.9 says DEC-194 items 104–107 are not in the repo. Main at 5d36d02 now holds them, so `design/v2-b1` merges main before any PR presumes item 106 or 113. Items 108–115 are not in DEC-194 yet. A batch PR or gate verdict that presumes them waits for their record, the same as the charter's own rule for item 106.
- **Re-verification is due:** every CMP entry's re-verify-by date is today, 2026-11-28. I re-fetched only the Play Data safety page and Garmin's notice. Every other CMP entry on these pages is re-verified at G5.
- **My draft's owner questions are closed:**
  - OQ-1: item 59;
  - OQ-2: DEC-193;
  - OQ-3: item 60;
  - OQ-4: item 63.

**TASKS rows owed (the scribe takes the IDs):**
- CA-B3W1-01 to -12;
- removing CMP-008 from P8's list;
- adding CMP-026 to P9's list;
- the hash-input test for item 115;
- the launch retry and the full read gate for item 112.

My draft's other 28 rows stand, less those closed by rulings 59, 60 and 63, and H-B3-1 (closed by X1-B).

**שאלה לבעלים**

1. פריט 109 (מסך הגוף), דופק חי שהטלפון קורא.
   - קבעת שהדופק החי מוצג במסך הגוף ולא נשלח לשרת.
   - לפי התכנון של מסך החיבורים, הדופק מהרצועה עדיין נשלח לשרת בזמן ההאזנה. גם עדכוני ‏Health Connect הקרובים לזמן אמת נשלחים לשרת.
   - לפי הכללים של ‏Google Play, כל נתון שיוצא מהטלפון נחשב "נאסף". את זה חייבים להצהיר בטופס של החנות ובנוסח של המסך.
   - האפשרויות:
     - (א) רק המספר שמוצג במסך הגוף לא עובר דרך השרת. הדופק ממשיך להישלח לשרת כדי לבחור מוזיקה, כמו שכתוב בגילוי הנאות. (השינוי הקטן יותר)
     - (ב) דופק חי שהטלפון קורא לא יוצא מהטלפון בכלל. אז צריך לבנות מחדש את מסלול הרצועה, ולשנות את הנוסח ואת ההצהרה לחנות.
   - התשובה קובעת את הנוסח של הרצועה ושל ‏Health Connect במסך החיבורים.

**What I could not verify**
- The text of Garmin's Developer API Brand Guidelines and agreement PDFs (still unreadable here). The attribution duties above come from a search abstract.
- The Health Connect sheet's labels and how its name appears in Hebrew.
- The caller permissions of `ACTION_MANAGE_HEALTH_PERMISSIONS`.
- Whether ble-plx connects by address.
- Whether the companion chooser needs location services on some Android versions.
- The licences of Skia and of the Spotify AAR.
- Deletion immediacy against the sweep.

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

Lab-only design may start under DEC-192 ruling 6, with these HALTs in `docs/design-v2/pages/B3/gates.json`. The BLOCK binds the batch merge until the NEEDS CHANGE items are fixed, and the cutover until every HALT below is closed.

Open HALTs by page:
- **P5:** CMP-066, CMP-067, CMP-081
- **P6:** CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139
- **P8:** CMP-022, CMP-086
- **P9:** CMP-023, CMP-026, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2
- **P14:** CMP-026, CMP-081, CMP-120

Sources:
- [Google Play Data safety help](https://support.google.com/googleplay/android-developer/answer/10787469)
- [Garmin trademark notice (vívohub 2 manual)](https://www8.garmin.com/manuals/webhelp/vivohub2/EN-US/GUID-5F6DF630-449B-46C7-A38D-A88820545963.html)
- [Garmin Developer API Brand Guidelines PDF (unreadable)](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)
