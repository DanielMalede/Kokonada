# B3 G5 compliance (round 2, wave 2): P5, P6, P8, P9 and P14

**What I read:**
- `Kokonada-private/design-v2/B3_round2/designer_G4_R2_at_4bc06ef.txt`, all of it.
- `Kokonada-private/design-v2/B3_round2/architect_G0_R2_at_4bc06ef.txt`, the parts covering C-P5-6, P5-G, P5-H, the owed marker and the lanes.
- My round-1 brief, `Kokonada-private/design-v2/B3_round1/compliance_G1_at_4bc06ef.txt`.
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, items 108–128.
- `docs/design-v2/registry/CMP-052.md` and `docs/design-v2/registry/CMP-060.md`.
- `backend/app/services/privacy/spotifyErasure.js`.

**What I fetched on 2026-11-28, and why:**
- **Google Play User Data policy (answer 10144311).** The spec changed my P5 Must 4, so I checked two clauses:
  - Privacy policy: "a privacy policy link or text within the app itself", plus "an active, publicly accessible and non-geofenced URL (no PDFs)" in the Play Console field.
  - Prominent disclosure: it "Must describe the data being accessed or collected", "Must explain how the data will be used and/or shared", and follows the format "[This app] collects/transmits/syncs/stores [type of data] to enable ["feature"], [in what scenario]".
- **Spotify Developer Policy.** Item 125 needed the clause text:
  - III.13: "Do not analyze the Spotify Content or the Spotify Service for any purpose".
  - I.1.2 (on disconnect): "you agree to delete and no longer request or process any of that user's personal data."
- **Garmin's API Brand Guidelines, page and PDF.** I tried again to verify CA-B3W1-06 and -10:
  - The PDF still cannot be read here, so its clause text stays UNVERIFIED.
  - The HTML page confirms only the scope: "requirements for Garmin attribution on title-level displays", plus secondary screens, exported data, derived data and social media.
  - A press report from 2026-09-14 says Garmin stopped taking new Connect Developer Program applications and is not processing the queue. Existing partners keep working. This is a secondary source and UNVERIFIED as a Garmin statement.

## Findings

### P5 Consent

**CA-B3W2-01 (S1, NEEDS CHANGE; item 127, which refines 115). The renewal erasure copy overstates what is erased.**
- **Problem:** item 127 keeps the learned taste at renewal. Only the readings and the baseline from the earlier period are erased, "and the copy says only that". The spec still says the taste goes, in three places:
  - `consent.error.submit.renew` reads "…deletes the readings, baseline and learned taste it kept from before".
  - The `declining` row says "At renewal, the withdrawal erases what was collected (item 115)".
  - The document-content row requires "a Decline at renewal after an unclear send erases what was collected (item 115)".
- **Rule:** Play prominent disclosure ("Must describe the data being accessed or collected"). A notice shown before a refusal that misstates what is deleted is an inaccurate disclosure.
- **Fix:**
  - The PROPOSAL reads "…If you choose Don't agree now, Kokonada also deletes the readings and baseline it kept from before."
  - The `declining` row reads "readings and baseline erased; learned taste kept (item 127)".
  - The document row changes the same way.
  - The charter's P5-H is now ruled as option A, so C-P5-6's condition gains "renewal included".
- **Line:** the R key is a ReservedSlot in the lab, so the copy alone does not stop a lab build. It is recorded as a row.

**CA-B3W2-02 (S1, NEEDS CHANGE; item 126, which refines 112). The owed-withdrawal rule contradicts the ruling and the charter. This finding fails the P5 line.**
- **Problem 1:** §0.11 says the flag is removed "on that confirmation, or on account deletion … and never otherwise".
- **Problem 2:** §1 still carries P5-G as open and recommends a `grantedAt` field on `GET /api/consent/status`.
- **The ruling and the charter:** item 126 rules that "the compensating withdrawal cancels only the grant it came to correct. If a newer grant exists, the server writes nothing and the flag is deleted." The charter implements that through C-P5-6: `compensates: <requestId>`, a `superseded` answer, the client removing the marker, and no change to the status DTO. The charter records that `grantedAt` was replaced.
- **Why it stops the lab build:** the lab builds this state machine and its pin, `shadow.owedWithdraw`. Built as specified, the pin would encode a rule the owner ruled against. A person who agreed on another phone would then be locked out of health reads and session start for good (item 119), since the flag could never clear. Or a newer consent gets withdrawn.
- **Fix:**
  - §0.11 Removal: "on the server's confirmation, on a `superseded` answer (item 126), or on account deletion".
  - §0.11 Retry: one compensating call carrying the ambiguous grant's `requestId` (C-P5-6).
  - §1 P5-G becomes "ruled A, item 126", and the `grantedAt` recommendation is struck.
  - The covering note's ש1 is closed.
  - Add X-3 and pin cases where `superseded` clears the flag and causes no withdrawal. The charter's two-emulator test already covers this.
  - The record is owed: items 108–128 are not yet in DEC-194 (CA-B3W1-07).

**Note (no finding): Must 4 changed, and I accept the change.**
- **What changed:** the in-app link now opens bundled text through `openLegalDoc`, rendering once its document is bundled at M4, with CMP-066 and CMP-081 holding it out of navigation.
- **Why it is compliant:** Play allows "a privacy policy link or text within the app itself".
- **Condition (CMP-081):** the bundled text equals the hosted policy at the same version. The Play Console field points to the hosted, public, non-geofenced, non-PDF URL.

### P6 Connect services

**CA-B3W2-03 (S2, NEEDS CHANGE; item 124. The spec and the charter do not cite it). The strap and Health Connect copy describe sending in the wrong scenario.**
- **The ruling:** item 124 rules that the phone sends heart rate only while Live is on, or on a "from your heart rate" press.
- **Problem:** the spec says heart rate goes out more broadly than that:
  - `connect.strap.desc`: "While you listen, it goes to Kokonada…"
  - `connect.strap.disclosure.body`: "While a session plays, it reads live heart rate, sends it to Kokonada…"
  - `connect.hc.desc`: "While a session plays, heart rate updates every few minutes."
- **Rule:** Play prominent disclosure, "[in what scenario]". The disclosure and the Data safety form must name the real trigger.
- **Fix:**
  - Rescope each line to "while Live is on, or when you start from your heart rate" (B2's term for Live).
  - The ⟦background⟧ slot states the same trigger.
  - The architect states in the charter whether item 124 also governs the history and baseline sync through Health Connect. If it does not, `connect.hc.desc` says separately that the history is synced.
- **Line:** R keys are slots in the lab, so this is recorded as a row.

**CA-B3W2-04 (S2, condition beyond the lab; CMP-060, re-verified against the registry's quote; CMP-052). A Garmin row without the tile.**
- **The rule:** CMP-060 quotes the guidelines (V 6.30.2025, "AUTHENTICATING APPLICATIONS"): "use the full app name and tile to display the connection". So no Garmin connection surface exists without the official tile.
- **Problem:** the `unconfigured` row ("Linking Garmin Connect isn't available…") is still a connection surface without the tile.
- **Context:** applications to Garmin's program are paused (secondary source). So `unconfigured` is the likely state in every non-owner build.
- **Fix:**
  - In every build beyond the lab that has no tile from the asset manifest, the "More readings" section and the Garmin block are absent. Do not show an `unconfigured` row.
  - `about.garmin.tm` (P14) follows that same condition.
  - CMP-052's 30-day notice still applies before any Garmin data appears, including the P9 export.
- **Line:** this does not stop the lab (the placeholder is a lab tile). Recorded as a row.

**CA-B3W2-05 (S2; item 125 against CMP-139; Spotify Developer Policy I.1.2). The Spotify disconnect keeps the skips.**
- **The code:** `backend/app/services/privacy/spotifyErasure.js:10` keeps "mood, taps, activity, skips" on disconnect.
- **Problem:** skips recorded during Spotify playback are plausibly "that user's personal data" under I.1.2. The confirm copy (`connect.disconnect.spotify.body`) is silent on skips.
- **Who it affects:** no build beyond the owner is affected (item 34 keeps Spotify dormant for testers). The owner's own production disconnect is the last act (item 59).
- **Fix:** erase skip fields on Spotify sessions at disconnect, or name them in the copy. This joins CMP-139's HALT. Owner question 1 below.

### P8 Archive
No new finding.
- RA-144's allowlist (`shadow.archiveAllowlist`) closes Must 1 more strongly than the strip I asked for.
- CMP-008 is off the list.

### P9 You and Vault

**CA-B3W2-06 (S3; item 125). The export and the taste lines.**
- **The ruling:** Spotify-derived taste serves the owner only until Spotify's written permission is obtained, or the taste is turned off.
- **The lines:** these stay true either way, because they make no claim that taste is built from Spotify:
  - `you.withdraw.confirm.body` ("what it learned about your taste");
  - the export's "what Kokonada inferred".
- **Condition:**
  - Item 125's record must exist before any export beyond the owner carries Spotify-derived taste rows. Until then, such rows are owner-only.
  - CMP-052 notice applies to Garmin rows in the export.
  - H-B3-2 still stands.
- **Line:** recorded as a row.

**The owed-withdrawal state** (P9-22, `you.withdrawing`) inherits CA-B3W2-02's fix through P5 §0.11. Nothing else changes on P9.

### P14 About
- **`about.garmin.tm`** now reads "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries." That matches Garmin's published notice.
- **Still UNVERIFIED:** whether the API Brand Guidelines require a different form. The PDF is still unreadable here.
- **Not lab-blocking:** the line shows only while a Garmin surface ships (CA-B3W2-04).

## Round-1 findings

| ID | Status |
|---|---|
| CA-B3W1-01 | CLOSED by item 116, then CHANGED by item 124 → CA-B3W2-03 |
| CA-B3W1-02 | Problem 1 CLOSED ("connects only to the strap you choose"). Problem 2 STILL OPEN as the marked ⟦background⟧ slot. It must be filled true of the M4 code (and item 124) before G12/cutover, not lab-blocking. |
| CA-B3W1-03 | Fix 2 CLOSED (§3 hashes the whole screen, the AI line is locked, and the server hashes the archive). Fix 1 CHANGED by item 127 → CA-B3W2-01 |
| CA-B3W1-04 | Gaps 1–3 CLOSED in the spec (§0.11: launch and foreground retry, every read site, the strap mint, Garmin `ct`, per account, the deletion list). The REG-206 entry is still owed (J12, (c)). CHANGED by item 126 → CA-B3W2-02 |
| CA-B3W1-05 | CLOSED (`preview_only` → `unavailable`) |
| CA-B3W1-06 | CLOSED in copy. The guideline form stays UNVERIFIED (see P14). |
| CA-B3W1-07 | STILL OPEN, now items 108–128 not in DEC-194 |
| CA-B3W1-08 | CLOSED |
| CA-B3W1-09 | CLOSED as a truth gate (RA-140 freeze on BE-264 and BE-266). The condition stands. |
| CA-B3W1-10 | STILL OPEN as a cross-batch condition. Item 128 gives B2 no third round, so P7's Garmin attribution and the "Body Battery™" form must arrive through the B2 build notes. Plus CA-B3W2-04. |
| CA-B3W1-11 | CLOSED (CMP-026 is on P9's list) |
| CA-B3W1-12 | STILL OPEN (J11 widening, class (a)) |

## Which findings fail a line
- **Only CA-B3W2-02 fails a line (P5).**
- Every other finding is a TASKS row and does not stop a lab-only build: CA-B3W2-01, -03, -04, -05, -06, the open slot in CA-B3W1-02, and CA-B3W1-07, -10, -12.

## HALTs (unchanged; they bind the cutover, not this gate)

| Page | Open HALTs |
|---|---|
| P5 | CMP-066, CMP-067, CMP-081 |
| P6 | CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139 (CA-B3W2-05 joins it) |
| P8 | CMP-022, CMP-086 |
| P9 | CMP-023, CMP-026, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2 |
| P14 | CMP-026, CMP-081, CMP-120 |

**Re-verification:** every CMP entry's re-verify-by date was 2026-11-28.
- **Re-fetched today:** Play User Data, the Spotify Developer Policy, and Garmin's brand page.
- **Still unverified:** the Garmin PDF, for CMP-051, CMP-052 and CMP-060. Their re-verify dates should be extended and marked UNVERIFIED.

## TASKS rows owed (the scribe assigns the IDs)
- CA-B3W2-01 to -06.
- The REG-206 entry.
- Garmin's program-pause status: confirm from a primary Garmin source.
- The `superseded` pin and X-3 case.

## שאלה לבעלים

1. **ניתוק Spotify והדילוגים (CA-B3W2-05).**
   - כשמנתקים את Spotify, השרת מוחק את נתוני Spotify, אבל משאיר את הדילוגים שנרשמו בזמן ההשמעה ב-Spotify.
   - התנאים של Spotify (סעיף I.1.2) מחייבים למחוק את המידע האישי של המשתמש כשהוא מתנתק. הדילוגים כנראה נכללים בזה.
   - כרגע זה נוגע רק לך, כי Spotify רדום אצל הבודקים, וההתנתקות שלך היא הצעד האחרון.
   - האפשרויות:
     - (א) למחוק גם את הדילוגים מסשנים של Spotify בזמן הניתוק. (מומלץ)
     - (ב) להשאיר אותם. אז נוסח חלון הניתוק אומר במפורש שהדילוגים נשארים, ואנחנו מקבלים את הסיכון מול Spotify.

## Verdict lines
- G5 P5: NEEDS CHANGE @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (fails on CA-B3W2-02. CA-B3W2-01 is a row.)
- G5 P6: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (lab-only. Rows CA-B3W2-03, -04, -05. HALTs stand for any build beyond the owner.)
- G5 P8: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
- G5 P9: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (lab-only. Row CA-B3W2-06. The §0.11 fix comes in through P5.)
- G5 P14: COMPLIANT @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3 (lab-only. The Garmin form is UNVERIFIED and gated by CA-B3W2-04.)

Sources:
- [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Spotify Developer Policy](https://developer.spotify.com/policy)
- [Garmin API Brand Guidelines page](https://developer.garmin.com/brand-guidelines/api-brand-guidelines/)
- [Garmin Developer API Brand Guidelines PDF (unreadable)](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)
- [Report: Garmin developer program applications paused (secondary)](https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/)

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
