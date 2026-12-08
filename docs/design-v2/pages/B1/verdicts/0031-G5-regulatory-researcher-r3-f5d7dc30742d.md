# B1 PK round 3 (targeted), wave 2: G5 regulatory delta on P1 and P11

Dispatch SHA (N4): f5d7dc30742d3819cb5cbc73bdbfa7321f48e460. I prepare the file; I decide nothing. Under DEC-190 the owner stands where counsel would.

- **Read in the worktree:** both `spec.md` files in full, `docs/design-v2/decisions/DEC-194.md` (items 91–101), `DEC-197.md`, verdicts 0022 and 0027, P1 `charter.md` §2 C10 and §7, and the charter lines cited below.
- **Not verified:** that the worktree's HEAD is N4. I have no shell, so I read the files as they stand there. Both specs' titles still say "at 2ff1630…".
- **Scope:** a delta. Unchanged text was not re-reviewed.
- **Copy rulebook:** I found no file under that name at N4 (two greps). The copy was checked against the rules the specs and my briefs cite: L7, L13 and DSN-048 as the spec quotes them, items 72, 95 and 99, P1-N1 to N4, P1-A-N1 to N6, P11-S-M8, M10 and N1 to N4.
- **Sources:** one fetch attempted, because P1 `spec.md:425` defers a point to this G5 (REG-P1-G5R3-6). It failed; see §4. Every other source is as dated in 0027.
- **Market and calendar:** unchanged. Israel is the only market of policy v1 (items 26, 27); EU texts are carried by his choice (item 49). B1 is lab-only; exposure begins at the cutover (M4, about 2026-12-18).

## 0. What fails a line

Nothing below fails a line, and no finding stops a lab-only build. The lab runs on fakes, recording is off until M4 (item 69), and every regulated slot is a ReservedSlot until his (c).

Conditions, not verdicts:
- Items marked [BINDS AT THE FIRST POLICY BUMP] do not bind at M4. At M4 the server's policy version equals the bundled one and no notice can show.
- REG-P1-G5R3-1 is a reading of items 92 and 96 that the owner has not made. It is owner question 1.
- REG-P1-G5R3-4 constrains whatever rule the architect states for RA-173. If that rule moves the exchange-failure case, item 101 is reopened and goes back to him.

## 1. Findings

Severity as in 0022: P1 must be carried before the date it names; P2 is a row. None is P0.

### P1

**REG-P1-G5R3-1 · items 92 and 96 · P2 now · [BINDS AT THE FIRST POLICY BUMP] · the owner's reading**
- The rule (`docs/design-v2/pages/B1/P1/charter.md:325`): show when S > B and (L absent or S > L). `spec.md:117` lists "S equal to B" as hidden.
- What follows: a person who updates the app before opening it has S equal to B. They get the new text in the reader and no notice that the policy changed, for that version or ever.
- Item 92 asked "איך מודיעים למשתמשים קיימים על שינוי?" on the premise of people who do not update. Item 96 answered "פעם אחת לכל גרסה". Neither was asked about a person who did update. `charter.md:616` reads the ruling as "the notice duty for older builds".
- Why it matters later: once builds are distributed through a store with automatic updates, most signed-in people are in this case.
- I proposed the S-against-B comparison myself in 0022 (REG-P1-G5R2-2 (d)) and did not name this consequence. This corrects that.
- Fix: owner question 1. No spec change in this round. The feasibility of each option is the architect's.

**REG-P1-G5R3-2 · item 92; REG-217; [IL-CPL] s.2(א) · P1 · [BINDS AT THE FIRST POLICY BUMP] · carries REG-P1-R3-3, STILL OPEN**
- The rule I asked for is in neither file: the PR that raises the server's policy version merges only after the hosted page shows that version.
- `spec.md:635-638` and `charter.md:791` hold three other checks. The third ("no disclosure-changing server change goes live before the hosted page and a release carrying that version are both live") is about changes to what is disclosed. Raising the version number is not one, and `charter.md:332` raises it at the commit that carries the bundled document, which a merge deploys.
- The designer's link makes the gap sharper: the notice now sends the person straight to the hosted address. If that page still shows the old text, the notice is false at the tap.
- Fix: one line in `spec.md` §10's cutover list and in G12F or the publication runbook.

**REG-P1-G5R3-3 · item 101 · P2 · a row and a run are owed**
- Item 101 accepted the 15 s residual "as chartered; it is carried as a TASKS row". Neither spec nor charter cites item 101, and no run records the accepted case. P1-X9 is the same leave ending in success; P1-X10 is a failure with no leave. P1-X11 is taken by the policy notice.
- Fix: a run P1-X12, "pass, choose an account, Home during the exchange, return before it fails, the exchange fails: sign-in with its error, the pass kept (item 101)", and the matching jest case by name. The TASKS row is the session's.

**REG-P1-G5R3-4 · items 94, 95, 99 and 101 · P1 · cutover-binding · the regulatory limits on the RA-173 answer**
- `spec.md:62-63` makes two outcomes depend on where the app is at the settle: the line shows only for a foreground settle, and an exchange failure resets only if a deferred background is still in force.
- No ruling carries that qualifier. Items 95 and 99 say the line shows after a cancel and after a Google-step error. Item 94 says an exchange failure keeps the pass. Item 101 accepted the exchange rule as chartered.
- If a chooser result can reach JS before the resume, an ordinary cancel could be classed as a background settle and show no line. That would be a build against items 95 and 99.
- What any rule must keep, as obligations:
  - a cancel or Google-step error by a person who never left shows the line (P1-X4 and the G11P item at `spec.md:650` prove it on the real activity; both stay NOT VERIFIED until run);
  - an exchange failure for a person who never left keeps the pass and shows P11's error (P1-X10).
- Branches, if the foreground test cannot be made reliable:
  - The line shown after every Google-step settle without a sign-in, wherever the app is: inside the words of items 95 and 99. It stays true on a later return. The next person on a shared phone would read that a sign-in was not completed; the line names no account and no threshold.
  - The exchange rule changed in either direction: always keeping the pass leaves a real leave of any length unreset, against item 81; always resetting after a reported background is the option item 101 declined. Either one is a new owner question.
- Fix: the architect's build note states the rule. I ask only that it say which of the two branches above it takes, so the record shows whether a ruling is touched.

**REG-P1-G5R3-5 · P2 · carries REG-P1-R3-6, STILL OPEN**
- `charter.md:899` still reads "G5 found no rule that requires a tappable contact (verdicts 0021 and 0022)". `charter.md:613-617` is closer but keeps the joint attribution. `spec.md:188` says "O-9 answered at G5".
- What 0022 said: on the s.11 text as reproduced in REG-252, the contact is content and not a link, so the regulatory side did not raise O-9. The official text after Amendment 13 is UNRETRIEVED.
- Fix: attribute the store and provider answers to 0021 alone, and state the regulatory side as "raised no objection on the reproduced s.11 text; the official text is unretrieved". A brief does not become a ruling by being cited.

**REG-P1-G5R3-6 · item 92; GDPR Arts. 12–13 by choice · P2 · [BINDS AT THE FIRST POLICY BUMP] · the point `spec.md:425` leaves to G5**
- The slot's intent says "never what changed unless G5 finds the duty".
- What I can report: no retrieved source of mine imposes that duty, and none excludes it. The WP260 paragraphs on changes to the information are still UNRETRIEVED (§4). No Israeli rule on notice of a policy change is among my retrieved sources.
- So the intent line should read as open, not as "G5 found no duty".
- A mechanism note for whoever decides: the key's text is fixed in the build, so an older build cannot say what changed in any later version. A dated summary of changes at the top of the hosted page would carry that content with no change to the mechanism. That is a proposal, not approved.

**REG-P1-G5R3-7 · classes and the two-action notice · no finding; the confirmations the spec asks for**
- `shell.notice.signInIncomplete`: class N, on the conditions of REG-P1-R3-5. `spec.md:398`, `:416` and `:267` meet them. The text equals the owner's own example in item 95. Carried: it stays outside the hash only on the three-text reading of item 83, which his (c) at M4 confirms.
- `shell.ending` "One moment…" / "רגע אחד…": N; a truth duty only, and it is true after every end.
- `legal.reader.version`: N.
- `PRIVACY_POLICY_HINT` on the notice's link: "Opens in your browser" is true there, since the link calls `openURL`. Its Hebrew twin is then needed on the held branch (item 73), because `spec.md:441` puts the hint back into use on v2.
- Deceptive-pattern check on §3.1 ([IL-CPL] ss.2 and 3, REG-262 open; EDPB 03/2022 by analogy, UNRETRIEVED):
  - the two actions are equal in size (48 each) and neither is styled as the expected choice;
  - "Dismiss" / "סגירה" is not an acceptance and the text never says continuing accepts;
  - nothing blocks use, no timer, no alert role, no second showing after a dismissal;
  - a failed open leaves the address printed and selectable;
  - a failed key write fails toward showing again.
  - One thing the person is not told on the notice: that Dismiss stores a value on the phone. Policy v1 names the key (owed at M4, REG-P1-R3-2). The REG-206 entry and the exception it claims remain his (c).
- Placement on the three tab roots only: inside item 100. REG-P1-R3-4 (a row for the G1 of P10 and P5) stands.

**REG-P1-G5R3-8 · item 84; GDPR Art. 7(3) and 12(1) by choice · P2 · M4 wording of `age.notice`**
- The re-cut at `spec.md:427` is about 303 EN characters by my count, inside 320. It carries every item of my intent, and "account" is absent.
- "To withdraw, see the privacy policy." has no object. "To withdraw your agreement, see the privacy policy." is about 318, still inside the budget, and plainer for a 16-year-old.
- An HE draft for the re-cut, not approved; the hash covers whichever text M4 approves:
  - "השאלה מופנית לכולם, כדי לבדוק שהאפליקציה פתוחה עבורך. מהתשובה שלך נשמרים רק כן או לא והתאריך של היום, אף פעם לא החודש או השנה: בטלפון הזה, ואחרי הכניסה גם אצל Kokonada. התשובה היא לבחירתך, אבל בלי תשובה אי אפשר להשתמש באפליקציה. לביטול ההסכמה, ראו את מדיניות הפרטיות."

**REG-P1-G5R3-9 · T9 · P2 · stale labels only**
- Items 99, 100 and 101 are in `docs/design-v2/decisions/DEC-194.md` at N4, and F-96K, F-ABANDON and F-93 are in `DEC-197.md`. The T9 note of 0027 on those is CLOSED.
- The specs still say "chartered A" for F-96K and F-ABANDON and "items 99 and 100 as the dispatch brief states them" (`P1/spec.md:7`, `:45`, `:456`; `P11/spec.md:7`, `:89`). I did not check that DEC-197 has its row in `docs/design-v2/DECISIONS.md`.
- T9 stands on DEC-050, DEC-075, DEC-044 and DEC-056 until item 85's records PR merges.

### P11

**REG-P11-G5R3-1 · REG-217; [IL-CPL] s.2(א) · P2 · carries REG-P11-R3-2 (P11-S-M10), not in the spec**
- The guard is absent from `docs/design-v2/pages/B1/P11/spec.md:100` ("Cannot be drawn here"). Every current string passes it: none says that nothing was saved or that no account was created.
- One wording point under the same truth duty: `error.malformed` and `error.echoMismatch` show `signIn.error.server`, "Kokonada isn't responding right now. Try again in a moment." (`:86-87`, `:146`). In both cases the server did respond and has already written the account, and a retry meets the same refusal. `signIn.error.generic` claims less.
- Fix: add the guard to `:100`; the mapping is the designer's and the architect's.

**REG-P11-G5R3-2 · item 93; item 33; REG-217 · P2 · M4 wording of `who`**
- The proposal at `:173` is about 347 EN characters by my count against 345. P11-10 measures it.
- It names the version and the language of the terms accepted, not the time, which item 33 also records.
- "with what you agreed to" stands for the age consent record (purpose, version, language, hash). My draft in 0027 was "with the record of your consent to it". Which wording is true enough is his (c) with the switches.

**REG-P11-G5R3-3 · P11-S-M8 · P2 · one word**
- `signIn.error.rateLimitedLater` now also serves a wait above 900 s (`:83`, `:145`). EN "a little later" can read as shorter than fifteen minutes or more. HE "מאוחר יותר" does not. "Try again later." matches the HE and promises nothing.

**REG-P11-G5R3-4 · P2 · carries REG-P11-R3-3, STILL OPEN, with a new instance**
- `docs/design-v2/pages/B1/P11/charter.md:299` still reads "Both are answered (verdicts 0021 and 0022; P1 §7). The in-app copies satisfy the duties".
- `spec.md:67` adds: "No store, provider or s.11 rule requires a tappable contact here". 0022 did not find that of s.11; see REG-P1-G5R3-5.
- Fix: as REG-P1-G5R3-5.

**REG-P11-G5R3-5 · [IL-PPL] s.11 recipients · P1 · cutover-binding · carries REG-P11-G5R2-4**
- The truth gate is in the intent (`:174`). The two facts are STILL OPEN and are the session's before M4: whether an exception message can carry a sign-in value to the error reporter, and whether the backend sends any mail. Neither was re-read in this dispatch.
- The proposal still names both recipients. A recipient that receives nothing is not named.

**Deceptive-pattern check on the delta**
- A cancel or Google-step error unmounts the page, so the terms tick is never carried into a new attempt.
- `wait.onReturn` (`:85`): a person arriving inside an earlier wait sees the wait hint with no notice. It is true of the server, names no person and no data, and the button returns by itself. No finding.
- `signIn.wait.hint` and `signIn.wait.over` no longer claim that sign-in will work. Class N stands.
- The first layer still precedes the button at 935 / 1,029 characters; the button is below the fold on most phones at 1.0.
- No further finding.

## 2. Status of my round-2 wave-2 findings (verdict 0022) at N4

| Finding | Status in the spec |
|---|---|
| REG-P1-G5R2-1 (item 91 errata) | CLOSED: `P1/spec.md:61-66`, `:166-171`, `:581-592`; P1-X4 flipped, P1-X7 added. Owner questions 1 and 2 answered by items 94, 95 and 99. Remainders: REG-P1-G5R3-3 and -4 |
| REG-P1-G5R2-2 (item 92, the notice) | CLOSED in the spec on (a) to (g): §3.1, `:117-122`, `:425`, `:456-459`, P1-30 to P1-30c, P1-X11. [CUTOVER-BLOCKING: the mechanism] stands. CHANGED by REG-P1-G5R3-1, -2 and -6 |
| REG-P1-G5R2-3 (withdrawal clause, budget) | CLOSED: `:427`, `:437`. Wording note: REG-P1-G5R3-8 |
| REG-P1-G5R2-4 ("only" scoped to the answer) | CLOSED: `:427` |
| REG-P1-G5R2-5 (mistake-line draft) | CLOSED: `:432`; true only once P1-X1 and P1-X3 pass |
| REG-P1-G5R2-6 (`legal.reader.online`) | CLOSED: `:283`, `:433` |
| REG-P1-G5R2-7 ("the app"; "with Kokonada") | CLOSED: `:427` |
| REG-P1-G5R2-8 (scope of the "account" rule) | CLOSED: `:448`; `P11/spec.md:143` |
| Row: legacy `koko.onboarding.seen` purge | CLOSED: `:454` |
| REG-P1-R2b-3 (stale charter lines) | CLOSED in the charter, per 0027 |
| REG-P11-G5R2-1 (item 91 errata) | CLOSED: `P11/spec.md:14-18`, `:47`, `:77-80`, `:301`; `inProgress` stated at `:78` |
| REG-P11-G5R2-2 (item 93, terms language) | CLOSED in the spec: `:56`, `:87`, `:96`, `:272`. Cutover-binding stands: T4 and his (c) on the LG-B1-1 PR, with the "language read" assumption DEC-197 leaves to him |
| REG-P11-G5R2-3 (bundled versions pinned) | CLOSED in the spec: `:264`, on the held branch. The hosted-page half is REG-P1-G5R3-2 |
| REG-P11-G5R2-4 (recipients, two facts) | CHANGED: the gate is in; the facts are STILL OPEN (REG-P11-G5R3-5) |
| REG-P11-G5R2-5 (one key name) | CLOSED: `:33`, `:195` |
| REG-P11-G5R2-6 ("receive this data") | CLOSED: `:174` |
| 0022's owner questions 1 to 4 | all answered: items 94 to 97 |

Round-3 brief findings (0027):
- REG-P1-R3-1: CLOSED by item 101; remainder REG-P1-G5R3-3.
- REG-P1-R3-2 (the REG-206 entry): STILL OPEN, as chartered: owed before the route enters navigation (`P1/spec.md:459`), J12 then his (c). REG-206's own re-verification falls due 2026-11-28.
- REG-P1-R3-3: STILL OPEN (REG-P1-G5R3-2).
- REG-P1-R3-4: stands as a row for the G1 of P10 and P5.
- REG-P1-R3-5: CLOSED in the spec.
- REG-P1-R3-6 and REG-P11-R3-3: STILL OPEN (REG-P1-G5R3-5, REG-P11-G5R3-4).
- REG-P11-R3-1: CLOSED in the spec; wording note REG-P11-G5R3-2.
- REG-P11-R3-2: STILL OPEN as a spec line (REG-P11-G5R3-1).

## 3. The counter-case on the one new reading (REG-P1-G5R3-1)

- The argument: a person who updated holds the current text in the app, labelled with its version and date, and the reader's top line points to the hosted page. Nothing they can read is out of date, so there is nothing to notify.
- What it must overcome: item 96's words are "once per version", with no limit to old builds. Holding the new text is not the same as being told it changed. Whether an EU-grade duty asks for the telling is in the paragraphs I could not read.

## 4. UNRETRIEVED

- **WP260 rev.01, the paragraphs on changes to Article 13 and 14 information.** Tried 2026-11-27: `edpb.europa.eu/system/files/2023-09/wp260rev01_en.pdf` returned 404; `ec.europa.eu/newsroom/article29/redirection/document/51025` returned a PDF that is not machine-readable here. It would settle REG-P1-G5R3-6 and bears on REG-P1-G5R3-1. A person opens the second address in a browser and reads the section headed "Changes to Article 13 and Article 14 information". From memory only, and good for raising and not for settling: that section speaks to actively communicating changes and to notices that tell people to check back.
- Everything else as listed in 0027 §10 of each block, unchanged: the PPL consolidation after Amendment 13, the Authority's consent paper and age-assurance draft, IS 5568, EDPB 03/2022, [IL-TRF] regs. 2(4) and 3, and PECR Sch. A1 at today's revision.

## 5. What I am not saying

- Not that either page or any text is compliant or approved. Every proposal waits for M4 under (c).
- Not that the S-against-B rule departs from item 92. It is a case he was not asked about.
- Not that a policy-change notice must say what changed, or need not. The source is unread.
- Not which rule answers RA-173. I state what his rulings leave room for.
- Not that the foreground-only line breaks items 95 and 99. It does only if an ordinary cancel can fall into the background branch, and the real-activity runs decide that.
- Not that "Kokonada isn't responding" is unlawful copy. It states a cause that is not the case in two states.

## 6. Verdict lines

- G5 P1: BRIEFED @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460 · blocking: none. Conditions: owner question 1 (REG-P1-G5R3-1) before the first policy bump; the RA-173 rule stays inside REG-P1-G5R3-4 or returns to the owner. Cutover-binding: REG-P1-G5R2-2 (the mechanism), REG-P1-R3-2 (the REG-206 entry), REG-P1-G5R3-4. Binds at the first policy bump: REG-P1-G5R3-1, -2, -6. Rows: REG-P1-G5R3-3, -5, -8, -9.
- G5 P11: BRIEFED @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460 · blocking: none. Cutover-binding: REG-P11-G5R2-2 (his (c) on LG-B1-1), REG-P11-G5R3-5 (the two facts). Rows: REG-P11-G5R3-1, -2, -3, -4.

## 7. שאלה לבעלים

1. **הודעה על שינוי המדיניות למי שכבר עדכן את האפליקציה.** קבעת שבפתיחה האפליקציה מודיעה שמדיניות הפרטיות השתנתה, פעם אחת לכל גרסה של המדיניות. לפי התכנון ההודעה מופיעה רק אצל מי שהאפליקציה המותקנת אצלו ישנה מהמדיניות החדשה. מי שעדכן את האפליקציה לפני שפתח אותה מקבל את הנוסח החדש בתוך האפליקציה, אבל לא רואה שום הודעה שהמדיניות השתנתה. המקרה הזה לא נשאל. כשההפצה תעבור לחנות עם עדכון אוטומטי, רוב המשתמשים יהיו במצב הזה. בגרסה הראשונה של המדיניות אין עדיין שינוי, ולכן זה לא משפיע על המעבר ב־18.12. מה עושים?
   - (א) משאירים כך. ההודעה מיועדת רק למי שלא עדכן את האפליקציה. מי שעדכן רואה את הנוסח החדש כשהוא פותח את המדיניות, בלי הודעה. שום דבר בתכנון לא משתנה.
   - (ב) מודיעים גם למי שעדכן, פעם אחת לכל גרסה. לשם כך האפליקציה צריכה לזכור בטלפון איזו גרסה האדם כבר ראה, גם אם לא סגר אף הודעה. זה משנה את מה שנרשם בטלפון, ולכן גם את הרישום שתתבקש לאשר.
   - (ג) מחליטים לפני השינוי הראשון במדיניות. עד אז נרשמת שורת משימה, והתכנון נשאר כמו שהוא.

Open HALTs by page (regulatory-researcher): P1 none · P11 none.

Every path above is relative to the repository root.

VERDICT: BRIEFED @ f5d7dc30742d3819cb5cbc73bdbfa7321f48e460
