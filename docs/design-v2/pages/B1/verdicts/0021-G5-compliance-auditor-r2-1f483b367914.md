B1 PK round 2, wave 2 — G5 compliance pre-clearance of each spec.md (delta review) @ 1f483b367914756974e4e412c53fe9703a2de6ac

All four pages are COMPLIANT for the lab-only batch at K4. No finding below fails a line, and no new HALT is opened. Every finding is a row with a fix; the open HALTs stay listed and bind at the cutover.

## Input

Read at K4:
- `docs/design-v2/pages/B1/<P1|P12|P11|P10>/spec.md`
- `docs/design-v2/pages/B1/P1/charter.md` §7 and §8, and `docs/design-v2/pages/B1/P11/charter.md` §5 and LG-B1-1
- `docs/design-v2/decisions/DEC-194.md` (items 80–93), `DEC-195.md`, `DEC-196.md`
- `docs/design-v2/pages/B1/gates.json` (the `halts` block)
- `TASKS.md:1235-1238` (MB-059)
- my verdicts 0007, 0013 and 0014

Web research: one fetch only, the Play User Data policy (https://support.google.com/googleplay/android-developer/answer/10144311), 2026-11-26, for two clauses my record did not hold:
- "Clear labeling as a privacy policy (for example, listed as "privacy policy" in title)."
- the policy must include "Developer information and a privacy point of contact or a mechanism to submit inquiries."

The fetched section does not say the in-app copy must be a link rather than text. Every other quote is from my 2026-11-26 fetches recorded in 0003, 0007 and 0014.

## 1. Findings per page

### P1 · Shell, age step and the legal reader

**P1-D1 · DEC-194 item 91 (CMP-027 and CMP-094 posture) · P1 · not absorbed**
- Problem: the spec still treats a cancel as harmless.
  - §1 session-facts row: "While the Google step is in flight, a background exit is deferred until it settles."
  - §10 jest: "a background exit is deferred while `signInPending`, then applied at the outcome".
  - P1-X4: "pass, the Google chooser, cancel: still sign-in".
- Rule: item 91 says any settle other than a successful sign-in, a cancel or an error, resets the age state.
- Fix:
  - Any non-success settle lands on `age` unasked, whether or not the app went to the background.
  - P1-X4 expects `age`.
  - The jest exit cases gain "cancel resets" and "each error kind resets".
  - A successful sign-in with a deferred background is kept (DEC-196, RA-163).
  - Any message shown after such a reset is drawn by the age page and obeys my N5: no "account", no provider blame.
- Lab-only build: not blocked on compliance grounds, because no provider or store rule is engaged. Amend it before the G7 tests pin the old behaviour.
- The ruling tightens the age gate, which helps the carried Spotify III.8 risk (R2-5).

**P1-D2 · DEC-194 item 92 (CMP-098; Play User Data consistency; T8) · P1 · not absorbed**
- Problem: the spec has no state, key or capture for the launch notice that the policy changed.
- Fix:
  - Add a state: shown at launch only when the policy version our server returns is newer than the bundled document's version.
  - The copy is an R key (legal copy, J18, owner (c)). It claims only that the policy changed and gives the hosted address.
  - On the pre-sign-in roots the address is selectable text. A tappable link there would put the app in the background and reset the pass (item 81).
  - The version comes from our own backend only: no new recipient (T3 does not fire; T8 does).
  - If it is requested before sign-in, the request carries no identifier and no age data, and QA-173's zeros for the age answer still hold.
  - Captures use a fake port in the lab, with the sample marker.
- Lab-only build: not blocked. It is a cutover condition: only a build that carries the mechanism can ever show the notice, so it must be in the first build anyone receives.
- I add one item to CMP-026's closure evidence: a G11e capture of the notice with a server version above the bundled one.

**P1-D3 · CMP-098 · P2 · `shell.ending`**
- Problem: §7 keeps "Signing out…" / "מתנתקים…". Charter §8 (`charter.md:540`) says this is not true after an involuntary end, and my G1 M9 said the same.
- Fix: a cause-neutral wording, for example "One moment…". The designer words it.
- Lab-only build: not blocked.

**P1-D4 · CMP-110 (my M4, R2b) · P1 · the reader has no API 36 capture**
- Rule: Android 16, "your app can't opt-out of going edge-to-edge".
- Problem: P1-R1 is ★ and P1-R4 is `-D2`, `-L2`, `-DR`, all on API 34.
- Fix: add `-D2@36`, with 3-button and gesture navigation, to P1-R1 (top line and Close) and to P1-R3 (the last line above the inset).
- Lab-only build: not blocked. It is owed before the reader's G8d.

**P1-D5 · CMP-122 (R2b-2) · P2 · CHANGED**
- Closed in design: §B.1 uses only `ui.title`, `ui.body` and `ui.legal`, which are Heebo.
- Still owed: the static pin is missing from §10 jest.
- Fix: a jest pin that the LegalReader's closure renders no voice-role text, with a planted control.

**P1-D6 · Play User Data, one text (R2b-3) · P1 at the cutover · partly absorbed**
- Rule: "The information in this section must consistently match your app's privacy policy disclosures."
- Absorbed: charter §7 says the hosted page is published "from the same source".
- Missing from the spec's cutover list:
  - G12F compares the bundled version and date with the hosted page;
  - the server's policy version (item 92) equals the bundled version in the build at upload;
  - no disclosure-changing server change goes live before the hosted page and a release carrying that version are both live.
- Fix: add the three to §10 "Owed at the cutover".

**P1-D7 · Play User Data, labelling · P2 · new**
- Rule: "Clear labeling as a privacy policy (for example, listed as "privacy policy" in title)."
- Problem: the reader's title comes from the document (§B.1), and nothing pins it.
- Fix: the bundled privacy document's title contains "Privacy policy" (and its Hebrew twin), pinned by a jest test on the held branch.
- The contact duty ("a privacy point of contact or a mechanism to submit inquiries") sits inside the policy text. A selectable address meets it.

**P1-D8 · CMP-098 and CMP-089 · P2 · the `age.notice` proposal**
- Problem: the proposal says "Only a yes-or-no result and today's date are kept". Once recording is on, the account also keeps the purpose, text version, language and text hash (item 80).
- Fix: the regulatory-researcher words it so that "only" covers the answer and the consent record is named, as P11's `who` does ("with what you agreed to"). The Data safety answers must match.
- It is an R slot approved at M4. Lab-only build: not blocked.

**P1-D9 · R2b-1 · P2 · STILL OPEN**
- `docs/design-v2/pages/B1/P1/charter.md:484` still ends "…is O-7". Strike the sentence.

**P1-D10 · CMP-098 · P2 · the lab sample's address**
- Problem: `legal.reader.online` says "Also online at {url}" over a document marked SAMPLE.
- Fix: the sample uses a reserved example address, never the real hosted one.

**The in-app LegalReader: COMPLIANT in design**
- Bundled offline text meets Play's "a privacy policy link or text within the app itself", and "display" under Spotify Terms V.12 (Spotify is dormant).
- Selectable and not tappable is acceptable: the fetched Play text sets no link duty for the in-app copy.
- The Play Console field and the OAuth consent screen keep the hosted URL.
- The spec carries the rest: no network module, no WebView, no `Linking`, the top line with version, date and address, the sample marker on every frame (P1-R11), and `legal.reader.hint` replacing the false "Opens in your browser".
- Conditions: P1-D4 to P1-D7.
- R2b-4 stays UNVERIFIED and dormant: whether selectable text meets a provider's "link" duty (YouTube III.A, Garmin CMP-065). Re-check before YouTube is unsealed or the Garmin keys open.

**Charter §7 questions**
- In-app duty: met, as above.
- CMP-026 does not close on hosting alone. It needs:
  - hosting at the DEC-186 address;
  - the bundled copy equal to the hosted page in version and date;
  - the reader captures in EN and HE;
  - the item-92 notice capture (P1-D2).
- Notice duty to people on older builds: ruled by item 92. See P1-D2.
- The v2 hint key: CLOSED (`legal.reader.hint`, "Opens in Kokonada.", which is true).

### P11 · Sign-in

**P11-D1 · DEC-194 item 91 · P1 · not absorbed**
- Problem, in five places:
  - "Reached": "The chooser and the Play services dialog are deferred, not exits."
  - S.2: "cancelled, inProgress: back to idle silently".
  - S.1 item 4: the tick "survives a cancelled or failed attempt".
  - P11-17, third bullet: "settling as cancel after the return to the foreground: still sign-in".
  - G11P: "a silent cancel".
- Fix: the architect lists the exact state changes. My conditions on whatever is ruled:
  - A message for an error that resets is drawn on the age route under N5. `signIn.error.noEmail` says "This Google account", so it cannot show there as written.
  - Google stays in locked Latin, and no provider is blamed.
  - If exchange errors also reset, the F-WAIT B wait must outlive the reset. The deadline lives in the port, not the page, so a press inside the wait still makes 0 Google calls after the person passes the age step again (my M21).
  - CMP-099 is unaffected: the image is absent, never dimmed.
- Lab-only build: not blocked on compliance grounds. Amend before G7.

**P11-D2 · DEC-194 item 93 (CMP-089) · P1 at M4 · not absorbed**
- Problem: charter LG-B1-1 (`charter.md:107`, `:135`) records `termsAcceptance{version, at}`.
- Fix:
  - add `language` (en or he, the catalog language rendered);
  - carry it in the exchange body, with a strict echo;
  - add it to the export and to `docs/PRIVACY_DECLARATIONS.md`;
  - add it to the Data safety list at the first upload.
- It is T4 and owner (c) on the PR. The wording of `who` is the regulatory-researcher's.
- Lab-only build: not blocked. The fake port records nothing, and recording is off until M4.

**P11-D3 · R2b-5, the legacy Google Sign-In API · P1 for any release build · STILL OPEN**
- At K4, three things are unchanged:
  - MB-059 is still P2 and unamended;
  - charter §5 (`charter.md:216`) still asks for a new MB- row;
  - no `play-services-auth` pin exists under `mobile/KokonadaHealth/android/`.
- The spec's "Obligations carried" says "the MB- row".
- Fix:
  - cite and amend MB-059, and file no duplicate;
  - pin `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, with a dependency-report guard.
- Lab-only build: not blocked.

**P11-D4 · CMP-098 · P2 · `signIn.wait.over` after the 60 s default hold**
- Problem: with no usable Retry-After, the server's real window is unknown, so "You can sign in again." is not known to be true.
- Fix: word it "You can try again.", or announce nothing in the `rateLimitedLater` case.

**O-9, the contact row on sign-in: answered**
- No store or provider rule requires a tappable contact on this page.
- Play's contact duty is inside the policy document. Selectable text complies.
- Compliance does not ask for the third LegalLinks item.

**COMPLIANT on P11**
- The refusal copy names no store and blames no provider (M20).
- The wait copy never promises less than the server's wait: it rounds up to whole minutes (M21).
- The Google image rules, the `configure` pin, the voice guard and the API 36 captures are in the spec.

### P12 · Splash, mark and icon

No new finding. The spec is unchanged by R2b.
- R2-8 stays carried (P2): the custodian removes the legacy launcher PNGs before the first Play upload.
- CMP-137 is open (owner).
- CMP-120 is listed.

### P10 · Onboarding

No new finding.
- The AI line proposal names no provider, keeps the health clause conditional and says it can be wrong. It is re-cleared at M4 against Policy II.1 and CMP-086.
- Step 3 stays truth-gated on DAN-135.

## 2. Status of my round-1 wave-2 findings (0007)

| Finding | Status | Where |
|---|---|---|
| P1-C1 | CLOSED | spec §2, §3, P1-21b/c/d, the composition-root jest |
| P1-C2 | CLOSED | the down states; the offline keys removed |
| P1-C3 | CLOSED in plan | §10 jest; proof at G13 |
| P1-C4 | CLOSED | §2: slot only |
| P1-C5 | CLOSED | item 72; A.4 |
| P1-C6 | CLOSED | §A is in P1's spec |
| P11-C1 | COMPLIANT | unchanged |
| P11-C2 | CLOSED | S.1 item 6; P11-14 |
| P11-C3 | CLOSED in plan | the HALTs stay listed |
| P11-C4 | CHANGED, STILL OPEN | now P11-D3 |
| P11-C5 | CLOSED in plan | jest |
| P11-C6 | CLOSED in plan | P11-01, P11-01b, P1-A0, P1-A3 |
| P11-C7 | CLOSED | P1 A.4 and the jest pin |
| P11-C8 | CLOSED | jest |
| P11-C9 | CLOSED | — |
| P10-C1 | CLOSED | §1 item 2 |
| P10-C2 | CLOSED | the reserved consent place |
| P10-C3 | CLOSED in plan | jest |
| P10-C4 | CLOSED in plan | P10-D `-D2@36` |
| P10-C5 | CLOSED in plan | jest |
| P12 | stays COMPLIANT | — |

My round-2 G1 items:

| Item | Status |
|---|---|
| R2-1 | CLOSED |
| R2-2 | CLOSED: `gates.json` holds the `halts` block at K4 |
| R2-3 / R2b-5 | STILL OPEN (P11-D3) |
| R2-4 | CLOSED |
| R2-5 | CHANGED: item 91 narrows it; still carried |
| R2-6, R2-7, R2-8 | carried |
| R2b-1 | STILL OPEN (P1-D9) |
| R2b-2 | CHANGED (P1-D5) |
| R2b-3 | CHANGED, partly absorbed (P1-D6) |
| R2b-4 | UNVERIFIED, dormant |

## 3. Verdict lines

G5 P1: COMPLIANT @ 1f483b367914756974e4e412c53fe9703a2de6ac
G5 P12: COMPLIANT @ 1f483b367914756974e4e412c53fe9703a2de6ac
G5 P11: COMPLIANT @ 1f483b367914756974e4e412c53fe9703a2de6ac
G5 P10: COMPLIANT @ 1f483b367914756974e4e412c53fe9703a2de6ac

## 4. What fails a line

Nothing. No finding stops a lab-only build, so each is recorded as a row.

- **Items 91, 92 and 93** (P1-D1, P1-D2, P11-D1, P11-D2) are gaps against binding owner rulings. None blocks the lab-only build on compliance grounds.
  - Items 91 and 93 should be in the specs before G7 pins behaviour.
  - Item 92 is a cutover condition.
  - Whether item 91 fails a co-sign line is the architect's and the regulatory-researcher's call, not mine.
- **Open HALTs,** binding at the cutover's G1 refresh and G12F, before anyone but the owner receives a build:
  - P1: CMP-008, CMP-026, CMP-081.
  - P12: CMP-120.
  - P11: CMP-026, CMP-081, CMP-099.
  - P10: CMP-086.
- **Also still binding:** no Play upload while CMP-093 is open, and the Data safety answers are owed at the first upload. They must now cover `ageConsent`, `ageAttestation` and `termsAcceptance` with its language.

Rows for the scribe, after checking for an existing row: P1-D1 to P1-D10 and P11-D1 to P11-D4. P11-D3 is an amendment of MB-059, not a new row.

VERDICT: APPROVE @ 1f483b367914756974e4e412c53fe9703a2de6ac
