# B1 PK round 2, wave 2: G5 regulatory delta on P1, P12, P11 and P10

Dispatch SHA (K4): 1f483b367914756974e4e412c53fe9703a2de6ac. I prepare the file; I decide nothing. Under DEC-190 the owner stands where counsel would.

- **Read at K4:** the four `spec.md` files, `docs/design-v2/decisions/DEC-194.md` (items 81–93), `DEC-195.md`, `DEC-196.md`, my own record (0008, 0015, 0016), and the charter lines cited below.
- **Scope:** a delta. Unchanged text was not re-reviewed.
- **Sources:** none fetched for this dispatch. Every source is as dated in 0008, 0015 and 0016. GDPR Art. 7(3) is quoted from the OJ text retrieved 2026-11-24.
- **Market:** Israel is the only market of policy v1 (items 26 and 27). EU texts are carried at EU grade by the owner's choice (item 49), not as live exposure.
- **Calendar:** B1 is lab-only. Exposure begins at the cutover (M4, about 2026-12-18).

## 0. What fails a line

Nothing below fails a line. No finding stops a lab-only build: the lab runs on fakes, recording is off until M4 (item 69), and every regulated slot is a ReservedSlot until the owner's (c).

Three things are conditions on that, not verdicts:
- **Item 91 outranks the spec lines it contradicts.** The document map puts decisions above the specs. A build made to those spec lines as written is a build against a decided privacy ruling. The lines are listed in REG-P1-G5R2-1 and REG-P11-G5R2-1.
- **Item 91's reach is unruled in one case** (owner question 1). Until he answers, whichever reading the lab builds is chartered, not ruled.
  - The affected captures and runs stay NOT VERIFIED: P11's error states, P11-17 and P1-X4.
  - No gate verdict may pass them as final.
- **Items marked [CUTOVER-BLOCKING] bind at the cutover.**

## 1. Findings per page

Severity: P1 must be carried before the cutover; P2 is a row. None is P0.

### P1: shell, age route, legal reader

**REG-P1-G5R2-1 · item 91 · P1 · errata owed before G7; cutover-binding; the owner's in one part**
- Item 91 (`docs/design-v2/decisions/DEC-194.md:215`): the reset stays deferred while the Google step is in flight, and any settle other than a successful sign-in (cancel or error) resets the age state.
- Lines that contradict it:
  - `docs/design-v2/pages/B1/P1/spec.md:56`: "a background exit is deferred until it settles", with no reset on a non-success settle.
  - `spec.md:481`: the jest case "deferred while `signInPending`, then applied at the outcome".
  - `spec.md:509`: P1-X4 "pass, the Google chooser, cancel: still sign-in".
  - `docs/design-v2/pages/B1/P1/charter.md:394`: applies the deferred exit only "if the app is still in the background then".
- Fix:
  - The rule: on any settle of the Google step other than success, dispatch the pre-sign-in exit, whether or not the app went to the background.
  - P1-X4 becomes "cancel: age, asked again".
  - Add the seventh run from 0016: pass, chooser, Home, return, cancel: age.
  - The jest pin becomes: cancel and error each reset; success never resets (DEC-196's RA-163 condition).
- Open, the owner's: whether a failure of Kokonada's own exchange, after Google returned an account, is "a settle other than a successful sign-in" (question 1).
- Open, the owner's: what the person sees after such a reset (question 2).
  - `spec.md:210` says a return "draws nothing new".
  - A person who cancels is then sent to an empty age question with no reason given.
  - By analogy only: EDPB 03/2022 has a "left in the dark" category. That document is UNRETRIEVED, so the category name is unconfirmed.
  - If a line is added, it carries no threshold hint and not the word "account" (item 72).

**REG-P1-G5R2-2 · item 92 · P1 · not lab-blocking · [CUTOVER-BLOCKING: the mechanism]**
- The spec has no state, key, capture or contract for the launch notice.
- Why it binds at the cutover: the builds that never update are the ones the notice is for. A cutover build without the mechanism can never show it.
- Fix, as obligations:
  - **(a) The key.** A new R key on the held branch (J18, (c)), for example `shell.notice.policyChanged`. Proposal, not approved:
    - EN: "Kokonada's privacy policy has changed. The current version is at {url}."
    - HE: "מדיניות הפרטיות של Kokonada השתנתה. הנוסח העדכני נמצא בכתובת {url}."
    - Budget: EN ≤ 110, HE ≤ 120.
  - **(b) Not an acceptance.** It never says or implies that continuing accepts the new policy (P11-S-N1). It is ink only, with no alert role, and it never blocks use: he chose a notice, not a forced update.
  - **(c) No new request before sign-in.** Invariant 10 (`charter.md:416`) allows 0 requests before `SIGNED_IN`. The version therefore rides on a response the app already gets: the exchange, the refresh or /me. A new response field is T8.
  - **(d) The comparison.** The server's version is compared with the bundled document's own version. That makes REG-P11-R2b-1's pin load-bearing (REG-P11-G5R2-3).
  - **(e) Any "already shown" memory.** A device key needs a REG-206 entry. A server field is T4, owner (c). Which one is question 3.
  - **(f) The address.** On `main` it may be a link. On a pre-sign-in root it is selectable text only (item 88's logic).
  - **(g) Captures.** The notice in both faces at 2.0 and RTL, and its precedence against the banner and the readings notice.
- Scope note: item 92 speaks of the policy only. A terms change reaches a signed-in person only at their next sign-in, through `termsOutdated`. That is unruled, and joins REG-P11-R2b-3's note for the first version bump.
- UNRETRIEVED: the WP260 paragraphs on changes to the information. They would settle the EU-grade content of such a notice, for example whether it must say what changed.

**REG-P1-G5R2-3 · item 84; item 49; GDPR Art. 7(3) · P2 · carries REG-P1-R2b-2, STILL OPEN in the spec**
- `spec.md:361` leaves the withdrawal clause to this G5.
- Art. 7(3): "Prior to giving consent, the data subject shall be informed thereof." Item 49 keeps everything at EU grade.
- Fix:
  - The intent of `age.notice` adds a short withdrawal clause that points to the policy and does not use the word "account".
  - The budget becomes EN ≤ 320, HE ≤ 350.
  - P1-A6 and P1-A15 are captured at that budget, so the fix lands before those captures.
  - The proposal text is in 0016 §6.

**REG-P1-G5R2-4 · REG-217; item 80 · P2 · M4 wording; the text is in the hash**
- The `age.notice` proposal says "Only a yes-or-no result and today's date are kept".
- Once recording is on, the account also keeps the consent record's purpose, text version, language and text hash (item 80).
- Fix: scope the "only" to the answer.
  - EN: "From your answer, only a yes-or-no and today's date are kept…"
  - HE: "מהתשובה שלך נשמרים רק כן או לא והתאריך של היום…"
- This corrects my own proposals in 0015 and 0016.

**REG-P1-G5R2-5 · item 81 · P2 · the draft the spec asks for (`spec.md:366`)**
- My proposal in 0016 runs to about 116 EN characters against a budget of 100.
- A draft inside 100 / 110, not approved:
  - EN: "If your answer was a mistake, leave and come back: Kokonada asks again, because nothing was kept."
  - HE: "אם התשובה הייתה טעות, אפשר לצאת ולחזור: Kokonada תשאל שוב, כי שום דבר לא נשמר."
- It is true only once P1-X1 and P1-X3 pass on every API level shipped.

**REG-P1-G5R2-6 · REG-217; item 92 · P2 · the class of the reader's two meta keys (`spec.md:350-351`)**
- `legal.reader.version`: no duty found beyond accuracy; N.
- `legal.reader.online` "Also online at {url}": "also" says the online text is the same text, which stops being true after a policy update on an old build.
- Fix: a wording that stays true, listed as R on the (c) list.
  - EN: "The current version is always at {url}"
  - HE: "הנוסח העדכני נמצא תמיד בכתובת {url}"
- It needs no request, so it also serves a person who has not signed in (question 4).

**REG-P1-G5R2-7 · item 71; REG-217 · P2 · two wording points for M4**
- The ruled purpose is "כדי לבדוק שהאפליקציה פתוחה עבורך", "the app". `spec.md:361` writes "that Kokonada is open to you".
- "on Kokonada's servers": the account copy sits with a database provider (item 43). "also with Kokonada" claims less.

**REG-P1-G5R2-8 · P2 · a correction to my own brief**
- P1-N2 in 0016 bans "account" for anyone "who has not signed in".
- Item 72 and `charter.md` §10 ban it on the age route only.
- P11's first layer and `signIn.error.noEmail` use the word, as do my own P11 proposals.
- The rule's scope is `age` and `ageBlocked`.

**Rows carried**
- REG-P1-R2b-3 (stale charter lines): STILL OPEN at `charter.md:484` and `:469`.
- The spec's device-key list (`spec.md:378-382`) omits the legacy `koko.onboarding.seen` purge named in my brief's P1-M5.

**Deceptive-pattern check on the delta** ([IL-CPL] ss.2 and 3, REG-262 open; EDPB 03/2022 by analogy)
- Consent row: never pre-ticked, a horizontal pair, and it sits after the notice it rests on.
- Continue appears only on a valid date and a tick, and the hint explains that.
- Reader: nothing looks tappable that is not.
- Blocked state: unchanged in look.
- No further finding beyond REG-P1-G5R2-1's silent return.

### P12: splash, mark and icon

- Round-1 finding 1 (the DEC-090 marker stays local) is in the spec (`docs/design-v2/pages/B1/P12/spec.md:53`).
- Item 92 note: the launch notice never draws on the native splash or delays its hide (P12-N2: no splash text). It appears on the first routed screen.
- No new finding. P12-M1 stays [CUTOVER-BLOCKING]: DEC-075 is still OPEN at `docs/design-v2/DECISIONS.md:108`.

### P11: sign-in

**REG-P11-G5R2-1 · item 91 · P1 · errata owed before G7; cutover-binding**
- Lines that contradict item 91 in `docs/design-v2/pages/B1/P11/spec.md`:
  - `:11`: "deferred, not exits".
  - `:66`: "cancelled … back to idle silently". A cancel now lands on P1's age route.
  - `:38`: the tick "survives a cancelled or failed attempt". After a reset the page unmounts and the tick clears.
  - `:76`.
  - `:212`: "settling as cancel after the return to the foreground: still sign-in".
  - `:247`: G11P's "a silent cancel".
- `inProgress` is not a settle, so it stays silent with no reset. The spec should say so.
- Even on the narrow reading, a Google-side error (`error.playServices`, the `DEVELOPER_ERROR` kind) resets. Its notice then cannot show on this page (`:67`: "focus stays on the Google button"). It moves to the age route or is lost.
- On the broad reading, every error state moves, including F-WAIT B's wait (`:69-71`). Question 1 decides which.
- P11-S-M8 holds either way: no copy promises a shorter wait than the server's.

**REG-P11-G5R2-2 · item 93; T4; owner (c) · P1 · cutover-binding, not lab-blocking**
- `termsAcceptance` is `{version, at}` in `docs/design-v2/pages/B1/P11/charter.md:107` and `:135`. The spec's exchange and echo carry no language (`spec.md:73`, `:80`).
- Fix:
  - The exchange carries the terms language.
  - The server records `{version, at, language}` and echoes it.
  - The echo-mismatch state, `shadow.signInAttestation`, the export and `docs/PRIVACY_DECLARATIONS.md` add it.
- An assumption for the owner's (c), not a ruling: "the language read" is the catalog language the sign-in page rendered, which is the language the reader opens in. A person may tick without opening the reader.
- The lab's fake port should carry the field now, so the contract is not cut twice.

**REG-P11-G5R2-3 · items 89 and 92; REG-217 · P1 · carries REG-P11-R2b-1, STILL OPEN**
- Neither spec's jest list pins the bundled document's own version.
- Fix:
  - the bundled terms' version equals `TERMS_VERSION` in each language;
  - the bundled policy's version equals the version the server returns for the build's own policy.
- Item 92's comparison rests on this pin.

**REG-P11-G5R2-4 · [IL-PPL] s.11 recipients; REG-217 · P2 · carries REG-P11-R2b-2, STILL OPEN, with two facts read at K4**
- `spec.md:148`: "error reports and email receive it".
- **Sentry:**
  - `backend/app/config/sentry.js:84` deletes the request body, and `:134` sets body capture to none.
  - `backend/app/controllers/authController.js` makes no `captureException` call.
  - One path is UNVERIFIED: an exception message that quotes a sign-in value. I did not trace it.
- **Email:** a grep of `backend/package.json` and `backend/app/**` finds no mail-sending module. On that reading Kokonada sends no mail, and the mailbox provider gets data only when a person writes in. UNVERIFIED beyond the grep.
- Fix: the intent marks both recipients truth-gated. The session settles the two facts before M4. The 0016 §6 proposal without error reports stands, and loses "email" too if the grep's reading holds.

**REG-P11-G5R2-5 · P2 · key name (round 1's P11-10 class)**
- `charter.md:243` names `signIn.notice.firstLayer.use`. `spec.md:25` and `:148` name `.recipients`.
- The regulated-slot guard and the (c) list key on names. One name is needed.

**REG-P11-G5R2-6 · P2 · wording**
- In `recipients`, "receive it" has no antecedent now that the line is its own key. "receive this data" reads alone.

**Notes, not findings**
- The first layer now totals 920 / 1,012 characters. The Google button is below the fold on most phones at 1.0. The notice still precedes the button.
- `signIn.error.termsOutdated` and `.attestationRequired`: class N stands, as in 0016. Neither claims the terms changed.
- O-9: on the s.11 text as reproduced in REG-252, the contact is content, not a link. The regulatory side does not raise O-9. Whether a provider needs a tappable contact is compliance's question.
- REG-P11-R2b-3 stands as a note for the first version bump.

**Deceptive-pattern check**
- The terms box is separate and never pre-ticked.
- The hidden Google button is explained by the hint.
- The parental line never shares a row with the box.
- The wait is never understated.
- No further finding.

### P10: onboarding

- The spec is unchanged since R2, and no item from 81 to 93 changes it.
- Item 92 note: if the notice lives only in `main`'s notice slot, a new person on an old build sees it after onboarding, in the same launch. That is a placement point for the designer.
- No new finding. Carried: the BE-264 pivot [CUTOVER-BLOCKING]; DEC-066 for P10 and DEC-065 are still OPEN (T9).

## 2. Status of my round-1 wave-2 findings (0008)

| Round-1 finding | Status at K4 |
|---|---|
| REG-P1-G5-1 ("or P11", `idle.reason`) | CLOSED: P1 `spec.md:34-36`; P11 `spec.md:82`, `:188` |
| REG-P1-G5-2 (AgePort write) | CLOSED: P1 `spec.md:124` |
| REG-P1-G5-3 (`sessionEnded` wording) | CLOSED: `spec.md:334`; item 72 |
| P1 #4 (accountDeleted budget) | CLOSED: 96 / 100 |
| P1 #5 ("offline") | CLOSED: `shell.unreachable.*`; "Connected again." |
| P1 #6 (device keys) | CLOSED, with one row: the legacy onboarding key is missing |
| P12 #1 (marker stays local) | CLOSED: P12 `spec.md:53` |
| P11-1 (`age.notice` s.11 items, budget) | CLOSED; CHANGED by REG-P1-G5R2-3 and -4 |
| P11-2 (`yearBounds`) | CLOSED: P1 `spec.md:185` |
| P11-3 (blocked state) | CHANGED by items 76 and 81; the draft is REG-P1-G5R2-5 |
| P11-4 ("keeps") | CLOSED |
| P11-5 (AI constant, recipients, budget) | CLOSED on (a) and (c); (b) CHANGED: REG-P11-G5R2-4 |
| P11-6 (`choice`) | CLOSED |
| P11-7 (`signIn.parental`) | CLOSED: item 70, required |
| P11-8 (terms box) | holds; CHANGED by item 93 (REG-P11-G5R2-2) |
| P11-9 (Hebrew twins) | CLOSED: item 73; `openFailed` retired |
| P11-10 (key names) | CLOSED for the three named; STILL OPEN as REG-P11-G5R2-5 |
| P10-1, P10-2 (AI line slot and budget) | CLOSED |
| P10-4, P10-5, P10-6 | CLOSED: items 75 and 74; P10 `spec.md:9` |
| Owner questions 1–14 | all answered: items 66–79 |

Round-2 G1 findings (0015, 0016):
- REG-P1-R2b-1: CLOSED by item 91; errata owed.
- REG-P1-R2b-2: STILL OPEN in the spec.
- REG-P1-R2b-3: STILL OPEN.
- REG-P1-R2b-4: CLOSED in the spec.
- REG-P11-R2b-1 and REG-P11-R2b-2: STILL OPEN.
- P1-Q8: CLOSED by item 92.
- T9 stands on DEC-050, DEC-075, DEC-044 and DEC-056 (`docs/design-v2/DECISIONS.md:83`, `:108`, `:77`) until item 85's records PR merges.

## 3. UNRETRIEVED (unchanged)

- The PPL consolidation after Amendment 13.
- The Authority's consent paper and its age-assurance draft, verbatim.
- IS 5568.
- EDPB 03/2022.
- The WP260 paragraphs on changes. They now bear on item 92.
- [IL-TRF] regs. 2(4) and 3. They bear on US hosting.
- How to get each is in 0016 §10.

## 4. What I am not saying

- Not that any page or text is compliant or approved. Every proposal waits for M4 under (c).
- Not which reading of item 91 is right.
- Not that Sentry or the mailbox receives no sign-in data. Two code facts were read, and one path is untraced.
- Not that item 92's notice meets a notice-of-change duty. The EU-grade source is unretrieved.

## 5. Verdict lines

- G5 P1: BRIEFED @ 1f483b367914756974e4e412c53fe9703a2de6ac · blocking: none. Conditions: the errata of REG-P1-G5R2-1 before G7; REG-P1-G5R2-3 before P1-A6 is captured. Cutover-binding: REG-P1-G5R2-1, -2, -4.
- G5 P12: BRIEFED @ 1f483b367914756974e4e412c53fe9703a2de6ac · blocking: none.
- G5 P11: BRIEFED @ 1f483b367914756974e4e412c53fe9703a2de6ac · blocking: none. Conditions: the errata of REG-P11-G5R2-1 before G7; error states, P11-17 and P1-X4 are NOT VERIFIED until question 1 is answered. Cutover-binding: REG-P11-G5R2-1, -2, -3, -4.
- G5 P10: BRIEFED @ 1f483b367914756974e4e412c53fe9703a2de6ac · blocking: none.

## 6. שאלות לבעלים

1. **כשל אחרי שבחרו חשבון ב-Google.** קבעת שכל סגירה של חלון Google שאינה כניסה מוצלחת (ביטול או שגיאה) מאפסת את שאלת הגיל. מקרה אחד לא נשאל: האדם בחר חשבון ב-Google בהצלחה, אבל אחר כך השרת של Kokonada לא השלים את הכניסה (אין רשת, השרת לא עונה, יותר מדי ניסיונות, או גרסה ישנה של האפליקציה). האם גם אז שאלת הגיל מתאפסת?
   - (א) כן. כל מה שאינו כניסה מוצלחת מאפס. האדם חוזר למסך הגיל, והודעת השגיאה (כולל "אפשר לנסות שוב בעוד כמה דקות") מופיעה במסך הגיל ולא במסך הכניסה.
   - (ב) לא. רק ביטול או שגיאה של חלון Google עצמו מאפסים. אם Google הצליח והשרת נכשל, האדם נשאר במסך הכניסה, רואה שם את השגיאה, ויכול לנסות שוב בלי לענות שוב על הגיל.

2. **מה רואים אחרי איפוס בגלל ביטול.** מי שלוחץ "ביטול" בחלון של Google יחזור למסך הגיל עם שדות ריקים. לפי התכנון היום המסך לא מסביר למה. מה מציגים?
   - (א) שורה קצרה ונייטרלית מעל השאלה, למשל "הכניסה לא הושלמה, ולכן השאלה מופיעה שוב". בלי המילה "חשבון" ובלי רמז לגיל.
   - (ב) כלום. המסך נראה בדיוק כמו בפתיחה ראשונה.

3. **כמה זמן מופיעה ההודעה על שינוי המדיניות.** קבעת שבפתיחה האפליקציה מודיעה שמדיניות הפרטיות השתנתה. מתי ההודעה מפסיקה להופיע?
   - (א) פעם אחת לכל גרסת מדיניות. אחרי שהאדם סוגר אותה היא לא חוזרת. לשם כך נשמר בטלפון מספר הגרסה האחרונה שהוצגה, וזה רישום חדש במכשיר.
   - (ב) בכל פתיחה, עד שהאדם מעדכן את האפליקציה. שום דבר חדש לא נשמר.
   - (ג) עד שהאדם לוחץ "הבנתי", והלחיצה נרשמת בחשבון שלו בשרת. זה שדה חדש בחשבון, והוא גם הוכחה שהודעת לו.

4. **ההודעה על שינוי המדיניות למי שעדיין לא נכנס.** כדי לדעת שהמדיניות השתנתה, האפליקציה צריכה לשאול את השרת. קבעת שלפני שלב הגיל והכניסה האפליקציה לא פונה לשרת בכלל. לכן מי שמתקין גרסה ישנה ונכנס בפעם הראשונה יקרא את הנוסח הישן, ויראה את ההודעה רק אחרי הכניסה. מה עושים?
   - (א) משאירים כך. ההודעה מופיעה מיד אחרי הכניסה. בנוסף, בראש המסמך שבתוך האפליקציה כתוב תמיד "הנוסח העדכני נמצא תמיד בכתובת…", בלי פנייה לשרת.
   - (ב) מתירים פנייה אחת לשרת לפני שלב הגיל. היא מחזירה רק את מספר גרסת המדיניות ולא שולחת שום פרט על האדם. זו חריגה מהכלל "אין פנייה לשרת לפני הכניסה".

Open HALTs by page (regulatory-researcher): P1 none · P12 none · P11 none · P10 none.

Every path above is relative to the repository root.

VERDICT: BRIEFED @ 1f483b367914756974e4e412c53fe9703a2de6ac
