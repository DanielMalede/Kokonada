## Covering note (outside the markers)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3` (`design/v2-b1`, worktree `.claude/worktrees/v2-b1`). Main is at `5d36d02`.

**What I reviewed:**
- the charters, `Kokonada-private/design-v2/B2_round2/architect_G0_R2_at_4bc06ef.txt`;
- the specs, `Kokonada-private/design-v2/B2_round2/designer_G4_R2_at_4bc06ef.txt`;
- my round-1 brief, `Kokonada-private/design-v2/B2_round1/compliance_G1_at_4bc06ef.txt`;
- rulings 108–123 in `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`.

I read all of them together, page by page.

**Sources fetched again this round.** Each fetch was needed because a spec change raised a new question.
- **Spotify Developer Policy** (https://developer.spotify.com/policy), "Effective as of 15 May, 2025". I fetched it for the new `provider.beta` wording, for ruling 117's reach, and because CMP-018's re-verify date is today.
  - II.1: "don't build an SDA which implies or suggests any endorsement, tie-in, co-branding or promotion by Spotify". VI.2 says the same.
  - III.13, in full: "Do not analyze the Spotify Content or the Spotify Service for any purpose, including without limitation, creating new or derived listenership metrics, benchmarking, functionality, usage statistics, user metrics, or building profiles of users, including for the purpose of targeting them with advertising or marketing."
- **Garmin API Brand Guidelines PDF, "V 6.30.2025"** (https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf). The text is now read, so CA-B2-12 is no longer UNVERIFIED.
  - Title-level and primary displays: "must include a 'Garmin [device model]' attribution… If the device model is not provided or unknown via the API, list Garmin as the data source." "Position the Garmin attribution directly beneath or adjacent to the primary title or heading of the data view. The listing must be placed above the fold".
  - Secondary screens: "This includes data views that display information such as heart rate, steps, Body Battery™ energy monitoring". "For multi-entry displays, you can apply the attribution globally — such as in a header".
  - Combined or derived data: "All uses of Garmin device-sourced data as an input to analytics, algorithms… must include a Garmin attribution. This includes any use where the output is influenced materially by Garmin device-sourced data."
  - Consequence: "NONCOMPLIANCE MAY RESULT IN SUSPENSION OR TERMINATION OF API ACCESS."
- **Google Play "User Data"** (https://support.google.com/googleplay/android-developer/answer/10144311), Prominent Disclosure. It applies when use "may not be within the reasonable expectation of the user of the product or feature in question". The disclosure "Must be within the app itself, not only in the app description or on a website;", "Must describe the data being accessed or collected;", "Must explain how the data will be used and/or shared;".

**Code I read at 4bc06ef for the G9 aims check (P4 MUST 2).** `backend/app/services/features/featureService.js:26-40,72` drops every Spotify recording before the measured third-party fetch, and stores none. So the aims are not built from Spotify audio data at this layer. That makes P4's aims COMPLIANT. The re-audit of the separate ReccoBeats HALT (`docs/plans/halts.md#spotify-track-ids-to-third-party`, TASKS `BE-043`) is still owed and is outside B2.

**For the scribe: registry date.** CMP-018 was due to be re-verified by 2026-11-28. The III.13 text matches today's fetch. Amend `re-verify by` and cite today's retrieval.

## Status of my round-1 findings

| ID | Status | Note |
|---|---|---|
| CA-B2-01 (H-B2-1) | CHANGED | Ruling 117 settles it: the Spotify player never emits a listening event. The HALT becomes a permanent ban with a static guard. It stays in `gates.json` as a standing guard and clears at G12F only when the guard is green at H. Two follow-ups: CA-B2-17 (the spec text) and CA-B2-15 (DEC-039 is not fully settled). |
| CA-B2-02 | CLOSED | Ruling 116 settles the scope. Two follow-ups: CA-B2-16, and the Data safety condition, which charter §0.7 records. |
| CA-B2-03 | CLOSED | The spec gates the heart well mode, Live, the Live sentence and the note on a current grant, and fails closed on `unknown`. Capture P2-36 covers it. |
| CA-B2-04 | CLOSED | F-STRIP A. Row 1 opens P3. |
| CA-B2-05 | CLOSED in the spec | It is in P2 §8 and P3 §2 and is captured by P2-16 and P3-21. The measurement and the SHA-256 proof are still owed at G11e. |
| CA-B2-06 | CLOSED in the spec | It is a G11P condition in both the charter and the spec. |
| CA-B2-09 | CHANGED | Still a TASKS row, owner class (a). Widen it to cover `src/pages/P7/**` and `src/app/adapters/bodyAdapter.ts`: the HC origin table and the Garmin fixture render there, outside J11. Name compliance at P7's G9 and G12 in `gates.json`; P7 charter §5 names only the security-auditor. |
| CA-B2-10 | CLOSED | Closed table, static pin, capture P7-18. One advisory row in CA-B2-21. |
| CA-B2-11 | CLOSED | `body.garmin.readiness` is removed. |
| CA-B2-12 | CHANGED | The PDF is now read. See CA-B2-21. |
| CA-B2-13 | CLOSED | CMP-008 is on P2 and P7. |
| CA-B2-14 | CLOSED | Rulings 115 and 120. P2, P4 and P7 consume the key and never reword it. |

## Findings

### P2
- **CA-B2-16 (P1, NEEDS CHANGE, fails the line).**
  - **The gap:** the heart entry has no disclosure that the heart rate goes to the server.
  - **The rule:**
    - Ruling 116 says "the copy and the Data safety form say so".
    - Charter P2 §3 (heart entry) says "Its R copy says the heart rate goes to the server to choose music". Charter §7 says "`session.heart.*` says the heart rate goes to the server to choose music".
    - The spec has only `session.heart.action` ("Play from your heart rate"). Its base rule points to `session.live.explain`, but that line sits in the Options sheet and covers Live only.
  - **Why it matters:** the one-shot heart press sends `request_heart_playlist {heartRate}` with no visible statement. Play's Prominent Disclosure clause (quoted above) supports this. Whether P5's consent screen already satisfies Play is for P5's G5. P2's charter requires the copy either way.
  - **Fix:**
    - Add `session.heart.explain` as an R key in `type.ui.meta`. It must be visible in the Well's heart mode next to the button, never only behind Options.
    - Intent: "your heart rate is sent to choose the music, only with the health consent". PROPOSAL: "Sends your current heart rate to choose the music." Budget about 60/66.
    - Re-size the heart mode (a ★ state, P2-14) and its capture.
  - **Why it fails the line:** it changes the drawn layout of a ★ state. A G8 SHIP on the current heart mode would be void.
- **Cross-notes (not compliance; for the architect and resilience co-signs):**
  - The spec gates heart and Live on availability `ready`. Charter R2 (§3, §4 rule 2, RA-96) says `{ready, disconnected}`. Stricter is compliance-neutral.
  - The spec drops the charter's `session.withdrawalOwed.*` notice in favour of the offline or generic failure line. That is for the regulatory-researcher to rule (REG-041).
  - The spec says the list opens only through PlateEntry, against the charter's "auto-opens under TalkBack".
- **Compliant as written:**
  - `session.live.explain`. It claims no state estimate, so the A7 code check is not triggered. Any added estimate clause needs that check at the build head.
  - The strip: logo 20 high, width about 73 at least 70, exclusion 10, and its own LinkBack (Policy II.4.2).
  - The provider notices: GET SPOTIFY FREE as an item-free export with no parameters (ruling 111). Sign in is the only interactive authorize.
  - The Options scrim stops at the strip.
  - Grant fixtures are fake ports (ruling 114).

### P3
- **CA-B2-17 (P2, NEEDS CHANGE, row only).**
  - Spec base rule: "`playbackEvents.ts` is pure, and a static test pins 'no emit'". That contradicts charter P3-B C, which strikes `playbackEvents.ts` and builds no listening-event model in v1.
  - Fix: "no listening-event model or emitter in v1; the static guard bans any `playback_event` or `track_skipped` emit".
  - P3-23 checks only "zero `playback_event`". Add "zero `track_skipped`".
- **CA-B2-18 (P3, copy, row only).**
  - `playing.restricted.body` reads "Spotify doesn't allow some controls for this song."
    - "For this song" is not reliably true: restrictions can be account-level, for example on Spotify Free.
    - It also speaks for Spotify.
    - Replace with "Some controls aren't available right now." / "חלק מהפקדים לא זמינים כרגע."
  - `provider.beta` EN, "Playing through Spotify is in testing.", is COMPLIANT. Its subject is Kokonada's act, and it implies no "endorsement, tie-in, co-branding or promotion by Spotify" (Policy II.1).
    - The HE twin is missing. Add "הניגון דרך Spotify נמצא בבדיקה." and keep the same subject.
- **CA-B2-19 (P3, row only).**
  - The charter puts attribution in the Up Next header. The spec puts it in the now-playing row.
  - Either is acceptable, but only if the now-playing row is pinned above the scrolling TrackRows. Spotify metadata must never sit in view without the attribution (Policy II.4.1, X2). State "pinned" in the spec and check it at G8.
- **CA-B2-15 (P0 ledger; I missed it in round 1).**
  - CMP-018 (NEEDS OWNER, P0, applies to P3 and P4) has `verify at: G1 — the P3 and P4 briefs record the ruling`. My round-1 brief left it out.
  - Ruling 117 settles only the listening-event half of DEC-039. The other half is still OPEN: the server's taste model from Spotify top artists and genres. The surface is `backend/app/services/musicProfileService.js` per CMP-018, under Policy III.13 "building profiles of users".
  - Fix:
    - Add CMP-018 and DEC-039 to P3's and P4's lists in `gates.json`, binding at the cutover.
    - Correct charter §0.8's "For Spotify, item 117 already settles DEC-039's answer (never)" so it covers listening events only.
  - It does not stop the lab batch. See the owner question below.

### P4
- **CA-B2-15, P4 side.**
  - `receipt.basis.favorites` (the v1 "From your favorites", `backend/app/sockets/biometricHandler.js:160-163`) and `receipt.kind.familiar` display outputs of the Spotify-derived taste model.
  - CMP-018's interim rule says that taste is "never displayed".
  - These lines presume DEC-039, so T9 fires. They stay lab-only until it is ruled. Row only.
- **CA-B2-20 (P2, copy, row only).**
  - `receipt.aim.energy`, `.acoustic` and `.instrumental` are given as "as v1", but no v1 source exists on the branch: a grep of `mobile/KokonadaHealth/src` returns 0 matches. G5 cannot pre-clear words that are not written. Write the EN and HE words.
  - CHANGED from round 1: plain-English labels such as "Energy" are acceptable. These are Kokonada's own targets, and no Spotify audio data feeds them at 4bc06ef (see the covering note). What stays banned is any per-track value, any match %, and any wording that presents a value as the song's measured or Spotify data.
- **CA-B2-21, P4 side (row only).**
  - Charter P4 §7 says "Cannot be drawn: Garmin credit". That holds only while ADR-0018's fence keeps Garmin Health API data out of music selection.
  - Once DEC-047 permission lands, the Garmin combined-data rule quoted above applies, and the readings line must name Garmin as a contributing source. Reword §7 to "while ADR-0018's fence holds".
  - UNVERIFIED: whether Garmin-origin data that arrives through Health Connect sync is "Garmin device-sourced data" under the program's guidelines. That is BE-245 RA-4.
- **Compliant:**
  - the item, its attribution and LinkBack (with CMP-008 still HALT);
  - the aims (code read above);
  - the confidence frame "It can be wrong" (CMP-086 stays HALT until the R copy freezes);
  - the HC link (CMP-070);
  - the held legal lines;
  - the readings line under a grant;
  - `activitySource`.

### P7
- **CA-B2-21 (P1, Garmin, verified; binds before any Garmin row leaves the lab; row only).**
  - Charter P7 §7, "the Garmin device model cannot be drawn", is wrong. The guidelines require "Garmin [device model]" when the API supplies the model, and "Garmin" otherwise.
  - Fix:
    - Strike that clause.
    - C-P7-1 adds an additive device-model fact beside `garminLinked` (T8, architect).
    - The spec's lab fixture renders one listing, "Garmin {model}" or "Garmin", directly beneath or beside the section heading and above the fold at 2.0. It does not use a separate meta line.
    - The section-header attribution covers every row, including Body Battery™ ("apply the attribution globally — such as in a header").
  - No logo (item 60) is compliant. App builds hide Garmin, so this is not a line failure.
  - Advisory: put "Garmin Connect" in C-P7-3's closed table, so a Garmin-origin Health Connect record reads "From Garmin Connect via Health Connect". The guidelines say: "Do not abbreviate, truncate or stylize the Garmin app name". This ties to BE-245 RA-4.
- **Compliant:**
  - the grant gate on server and client;
  - phone-only live heart rate (ruling 116);
  - the source line from the closed table, with no `QUERY_ALL_PACKAGES` or `<queries>`;
  - the insufficient-access state (CMP-071);
  - the HC link (CMP-070);
  - reservedPlace actions with no dead end;
  - Garmin values dropped at parse (RA-106).
  - CMP-086 stays HALT on the headline until the R copy freezes.

## Which findings fail a line
Only **CA-B2-16** (P2) fails a line. Everything else is a TASKS row or a `gates.json` ledger entry and does not stop a lab-only build (DEC-192 ruling 6).

## HALT and owner ledger for `gates.json`
- **P2:** CMP-086, CMP-008 (strip).
- **P3:** CMP-008, CMP-022, CMP-138, H-B2-1 (now a permanent guard), CMP-018/DEC-039 (NEEDS OWNER).
- **P4:** CMP-008, CMP-086, CMP-018/DEC-039 (NEEDS OWNER).
- **P7:** CMP-086, CMP-008 (strip). Garmin is a cutover condition (CA-B2-21).

All of them bind at the cutover's G1 refresh and at G12F.

## TASKS rows to file (scribe; next free IDs)
1. **P0:** CA-B2-15. Add CMP-018/DEC-039 to P3 and P4. Correct charter §0.8. Keep `receipt.basis.favorites` and `receipt.kind.familiar` lab-only until DEC-039 is ruled.
2. **P1:** CA-B2-16. `session.heart.explain` in P2's heart mode.
3. **P1:** CA-B2-21. Strike P7 §7's device-model clause. Add the C-P7-1 device-model fact and the one-listing fixture. Reword P4 §7. Add Garmin Connect to the closed table.
4. **P1:** CA-B2-09 widened to `src/pages/P7/**` and `bodyAdapter.ts`, owner (a). Add compliance to P7's G9 and G12.
5. **P2:** CA-B2-17. Align the P3 spec with P3-B C. Add `track_skipped` to P3-23.
6. **P2:** CA-B2-19. Pin the Up Next now-playing row.
7. **P2:** CA-B2-20. Write the aim labels.
8. **P3:** CA-B2-18. `playing.restricted.body` replacement and the HE twin of `provider.beta`.
9. **P3:** the CMP-018 re-verify date.

## Owner question (plain Hebrew)
**שאלה (DEC-039, טעם מתוך Spotify).**

פסקת שנגן ה-Spotify לא שולח אירועי האזנה לעולם (פריט 117). אבל השרת בונה היום טעם מוזיקלי גם מהאמנים והז'אנרים המובילים שלך ב-Spotify. התנאים של Spotify אוסרים "לבנות פרופילים של משתמשים" מהתוכן שלהם (מדיניות המפתחים, סעיף III.13).

מסך "למה המוזיקה הזו" מציג שורות שנשענות על הטעם הזה: "מהמועדפים שלך" ו"שיר שכבר מוכר לך". אין לזה השפעה על המעבדה. זה מחייב לפני המעבר.

- (א) מומלץ: הטעם מ-Spotify משמש רק אותך, כל עוד Spotify זמני (פריט 34). לפני ש-Spotify מגיע למישהו מלבדך, מבקשים מ-Spotify אישור בכתב או מכבים את זה. שתי השורות יוצגו רק לך.
- (ב) השרת מפסיק עכשיו לבנות טעם מנתוני Spotify. בחירת המוזיקה נשענת על הנקודות ועל הדופק בלבד, עד שיגיע ספק עתידי. שתי השורות יוסרו.
- (ג) מתייחסים להתאמה אישית לאותו אדם כמותרת, ורושמים את הסיכון. במקרה של הפרה, הגישה ל-Spotify עלולה להיחסם.

## Verdict lines
- G5 P2: NEEDS CHANGE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
- G5 P3: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
- G5 P4: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
- G5 P7: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

P3, P4 and P7 are COMPLIANT as lab-only pages under DEC-192 ruling 6, with the ledger above. The final verdict below is BLOCK for two reasons:
- CA-B2-16 (P2);
- the registry HALTs that are still open (CMP-008, CMP-022, CMP-086, CMP-138). They do not stop this lab-only batch, but they stop any app build.

Files relied on:
- `docs/design-v2/registry/CMP-008.md`, `CMP-018.md`, `CMP-022.md`, `CMP-086.md`, `CMP-138.md`
- `docs/design-v2/decisions/DEC-039.md`
- `docs/adr/0018-garmin-music-fence.md`
- `docs/plans/halts.md`
- `TASKS.md` (BE-043)
- `backend/app/services/features/featureService.js`, `backend/app/services/features/reccoBeatsAdapter.js`
- `backend/app/sockets/biometricHandler.js`
- `backend/app/controllers/integrationsController.js`
- `Kokonada-private/design-v2/B2_round2/architect_G0_R2_at_4bc06ef.txt`, `Kokonada-private/design-v2/B2_round2/designer_G4_R2_at_4bc06ef.txt`, `Kokonada-private/design-v2/B2_round1/compliance_G1_at_4bc06ef.txt`, `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`

Sources:
- [Spotify Developer Policy](https://developer.spotify.com/policy)
- [Garmin API Brand Guidelines PDF](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)
- [Google Play User Data](https://support.google.com/googleplay/android-developer/answer/10144311)

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
