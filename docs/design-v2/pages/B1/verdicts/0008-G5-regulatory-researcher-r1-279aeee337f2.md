# B1 PK round 1, wave 2: G5 regulatory pre-clearance on P1, P12, P11 and P10

Input SHA (D): 279aeee337f27ec994c0ab27ada417a7148289bc. I read every artefact at D, in `docs/design-v2/pages/B1/<Pn>/` (row.md, charter.md, brief.md and spec.md). The G1 brief I check against is the regulatory section of each brief.md. The owner's rulings (items 1–65) are in `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`. The copy rulebook is `docs/design-v2/research/2026-09-23/r_regulatory.md` §3b. I prepare the file; I do not decide. Under DEC-190 the owner stands where counsel would.

## 0. Calendar and sources

**Israel, the only market of policy v1 (items 26 and 27)**
- The Protection of Privacy Law with Amendment 13 has been in force since 14 Aug 2025. The date comes from commentary; the official consolidated text is UNRETRIEVED.
- The Consumer Protection Law and the Legal Capacity Law are in force.
- The Privacy Protection Authority's age-assurance paper (11 Jun 2026) is still a draft.

**EU, at EU grade by the owner's choice (item 49)**
- These texts are not live exposure. GDPR has applied since 25 May 2018. AI Act Art. 50 has applied since 2 Aug 2026.

**B1 itself**
- B1 is lab-only. Exposure starts at the cutover (about 2026-12-18), when M4 approves the copy and every publication gate has to be closed (item 16).

**Sources**

| Tag | Source | Status |
|---|---|---|
| IL-CPL s.2(א) | Consumer Protection Law s.2(א), opening: "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת, לרבות לאחר מועד ההתקשרות בעסקה" | REPRODUCTION. Nevo law00/70305.htm, version 30-09-2026, fetched 2026-11-26 |
| IL-CPL s.3(א) | "לא יעשה עוסק, במעשה או במחדל … דבר העלול לפגוע ביכולתו של צרכן לקבל החלטה אם להתקשר בעסקה עמו, באופן שיש בו שלילה של חופש ההתקשרות של הצרכן או פגיעה מהותית בחופש ההתקשרות שלו (להלן – הפעלת השפעה בלתי הוגנת)." | REPRODUCTION, same fetch. This is Israel's nearest deceptive-pattern test. Whether a free service is a "עסקה" at all is still open (REG-262). |
| IL-PPL s.11 | itemised in REG-252 | REPRODUCTION. Official text UNRETRIEVED |
| IL-PPA-AGE | the Authority's age-assurance draft | RETRIEVED 2026-11-24. The verbatim quotes are still owed |
| IL-CAP | Legal Capacity Law ss.3, 4 and 6 | REPRODUCTION, 2026-11-26 |
| US-FTC-FAQ | FTC COPPA FAQ D.7 and H.3 | RETRIEVED 2026-11-26 |
| EU-WP260 | WP260 ¶35–36 | RETRIEVED 2026-11-24 |
| EU-EDPB-AGE | EDPB Statement 1/2025 | RETRIEVED 2026-11-24 |
| EU-AIA guidance | Commission Art. 50 Guidelines, C(2026) 7702, ¶142 | RETRIEVED 2026-11-24 |
| EDPB 03/2022 | deceptive-design checklist | UNRETRIEVED. Its six categories are used here by analogy only |

## 1. Findings per page

Severity: P0 means stop; P1 must be fixed before this G5 passes, if the finding is marked blocking; P2 is non-blocking.

### P1: shell, system states and (under charter P1-I B) the age route

**1. REG-P1-G5-1 · owner ruling 2; G1 P1-M3; charter P1-K B · P1 · BLOCKING**
- The problem: spec P1 §1 says the end notice sits above the first pre-sign-in route, "the age step, or P11 if the attestation survived the end". Spec P11 §S.1 also designs `idle.reason`, with captures P11-02 and P11-02b.
- Why it matters: ruling 2 says the attestation is cleared at logout, so "every fresh sign-in asks again". A state where the attestation survives an end, and sign-in comes first, contradicts that.
- Fix:
  - Every end (logout, sessionEnded, accountDeleted) clears the attestation, and the age route is always first after an end (charter P1-K B).
  - Remove the "or P11" branch and P11's `idle.reason`.
  - Re-map P11-02 and P11-02b onto age-route captures (P11-A4 and P11-A5 already exist).
  - Whether clearing at an involuntary end is what ruling 2 means is my reading only. Owner question 2.

**2. REG-P1-G5-2 · ruling 2; G1 P1-Q2; REG-206; charter P1-J A · P1 · BLOCKING**
- The problem: spec P11 §A says "a pass → signIn, and AgePort keeps a yes-or-no result and today's date on the device", and its Data block says "a pass: one AgePort write".
- That is G1 branch "persisted before sign-in". It means a new device key before any account exists, it conflicts with the charter's "nothing touches disk before an account exists", and it leaves a pass behind for the next person on a shared phone (RA-4).
- Fix:
  - Follow charter P1-J A: the attestation stays in memory until `SIGNED_IN`, then lives inside the one session record.
  - Change "one AgePort write" to "one in-memory result; nothing written before sign-in".
  - If the owner instead wants a write at the pass, that is his ruling (owner question 1), and it adds a REG-206 entry and a teardown rule.

**3. REG-P1-G5-3 · charter §10 ("the word account" on the age route); G1 P1-N2 and P11-A-N2 · P1 · non-blocking**
- The problem: both end notices now render on the age route. `shell.notice.sessionEnded` HE "החיבור לחשבון הסתיים. אפשר להתחבר שוב." contains "account", and EN "Sign in to continue." names a step that is not the next one (the age question is).
- Fix: freeze the N key without "account":
  - EN: "You've been signed out."
  - HE: "נותקת מ-Kokonada."
- `shell.notice.accountDeleted` necessarily says "account". The charter's ban needs a scoped exception for the end notices. Owner question 7.

**4. REG-217, OD-8 · P2**
- The problem: the `shell.notice.accountDeleted` budget (EN ≤ 80) does not hold the G1 OD-8 branch text ("…If any part didn't finish, it is completed within a day.", about 82 characters).
- Fix: raise the budget to EN ≤ 96 and HE ≤ 100.
- The proposal "Your account was deleted." / "החשבון שלך נמחק." stays a proposal for M4. It matches the synchronous 2xx at D.

**5. Truth of "offline"; charter P1-N A · P2 (the architect's G4 is the main owner)**
- The problem: the spec still carries `shell.offline.title` "You're offline." / "אין חיבור לרשת." and `shell.offline.still`, which the charter removes. No network fact exists to make them true.
- Fix: one cause-neutral down copy (`shell.unreachable.*`).
- `shell.backOnline` EN "Back online." also implies the network. "Connected again." matches the neutral HE "החיבור חזר.".

**6. REG-206 (P1-M5) · P2**
- The spec does not list the device keys P1 creates or purges. Carry the G1 list (the session record, mmkvKey, the legacy jwt, and the onboarding keys) into the spec's data note.

**7. Deceptive-pattern check (IL-CPL ss.2 and 3; EDPB 03/2022 by analogy)**
- Banners are ink only, never red, never tinted by an inferred state.
- Back exits from roots, and errors offer Close.
- The deletion notice claims no more than the 2xx.
- No further finding.

### P12: splash, mark and icon

**1. REG-066 (G1 P12-M2) · P2**
- The problem: spec §4 records the DEC-090 marker (hideCalledAt, hideResolvedAt, the tier and the reason) but does not say it stays local.
- Fix: add "local, test-only evidence; never transmitted, never logged off-device".

**2. Checks that hold**
- P12-N1: no medical iconography. The mark is two plain discs (§1), so it holds.
- P12-N2: no splash text. Holds.
- The launcher label is R on J18 and does not change until the cutover's (c). This matches G1 P12-M1, with DEC-075 still to be recorded (T9).

**3. Nothing blocking on P12.**

### P11: the age step (P1's slice under charter P1-I B) and sign-in

**Where the age copy sits**
- Spec P11 says "the architect's charter puts the age screens in P11's slice". The charter at D says the opposite: the age step moved to P1, and every `age.*` key moved to P1.
- The age obligations apply word for word to whichever page draws the screen. I clear the age copy here and under P1 alike.
- Placement is the architect's G4 finding.

**1. REG-252, IL-PPL s.11 (G1 P11-A-M4) · P1 · BLOCKING**
- The problem: the `age.notice` intent and proposal drop two s.11 items.
  - Voluntariness: whether giving the data is a legal duty. "You don't have to answer" was removed.
  - The purpose.
- The budget (220 / 242) cannot hold them.
- Fix: put both into the intent, and raise the budget to EN ≤ 300 and HE ≤ 330 (8 and 9 lines at 1.0). Proposal, not approved:
  - EN: "Kokonada asks everyone this before sign-in, to check that Kokonada is open to you. It keeps only a yes-or-no result and today's date, never your month or year, on this phone. You don't have to answer, but without an answer Kokonada can't be used."
  - HE: "Kokonada שואלת את כולם לפני הכניסה, כדי לבדוק ש-Kokonada פתוחה עבורך. נשמרים רק תוצאה של כן או לא והתאריך של היום, אף פעם לא החודש או השנה, בטלפון הזה. אין חובה לענות, אבל בלי תשובה אי אפשר להשתמש ב-Kokonada."
- The account clause is added only once LG-B1-1 has landed.
- How to state a purpose without hinting at a threshold is a real tension between s.11 and neutrality (US-FTC-FAQ D.7, by choice; ruling 5). Owner question 5.

**2. Ruling 5; G1 P11-A-N1; US-FTC-FAQ D.7, by choice · P1 · BLOCKING**
- The problem: `age.invalid.year` prints "{min} to {max}" from `AgePort.yearBounds()`. If max were derived from the threshold (for example the current year minus 16), the screen would reveal it.
- Fix:
  - Pin max = the current year from the trusted clock, and min = a wide fixed floor that does not depend on the threshold.
  - Add a test that changing the threshold leaves `yearBounds()` unchanged.

**3. Ruling 4 (G1 P11-A-M5 and P11-A-N3) · holds**
- Blocked state: "Kokonada isn't available to you." / "Nothing you entered was kept." / the mistake line plus the bound `legal.privacyContact`.
- It is calm, with no retry, no threshold and no "yet". Close does exactly what back does. Holds.
- Two limits:
  - "was kept" is true only while QA-173 holds (0 writes, 0 requests, 0 log lines).
  - The mistake line's truth turns on P11-Q6 (owner question 11).

**4. REG-217 (G1 P11-S-M4) · P1 · BLOCKING**
- The problem: `firstLayer.who` reads "Signing in shares your Google name, email address and account ID with Kokonada". That is a "receives" statement. It leaves out the `picture` claim the ID token carries and the server discards (`backend/app/controllers/authController.js:22`).
- Fix: "keeps".
  - EN: "Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account."
  - HE: "האחראית על המידע שלך: ⟦controller⟧ · ⟦privacy contact⟧. בכניסה Kokonada שומרת את השם, כתובת האימייל ומזהה החשבון שלך ב-Google, כדי ליצור את החשבון שלך ולהגן עליו."

**5. Ruling 38; G1 P11-S-M1 (iv) and (vii); charter P11 §6 · P1 · BLOCKING**
- `firstLayer.use` has three problems:
  - **(a)** It carries a second, paraphrased AI sentence. Ruling 38 is "one sentence true for all", and it must be the same constant P10 uses, bound and never re-typed.
  - **(b)** It names only "hosting providers". G1 lists hosting, database, error reports and email. The charter adds "Sydney, no backup" (item 43).
  - **(c)** "health data is used only if you agree to it later" is true only if BE-264 lands with the cutover (item 37). Keep it optional and truth-gated.
- Fix: the slot is the recipients line plus the bound AI constant. Raise the budget to EN ≤ 310 and HE ≤ 340, so the first layer totals about 730 EN and 800 HE; the designer re-cuts.
- No undertaking claim appears in the line (item 40). That holds.

**6. G1 P11-S-M1 (v) and (vi); REG-217 · P2**
- `firstLayer.choice`: "at any time" claims more than is verified for correction. Drop it.
- Prefer "Signing in is your choice and no law requires it". That is the s.11 legal-duty item.

**7. The G1 pivot (16 and 17 year olds; IL-CAP s.4; ruling 32) · P1 · non-blocking**
- The problem: the spec forecloses any parental wording and reserves no slot for it, but branches A, B and C of the pivot each need one.
- Fix: reserve `signIn.parental` as an R slot that can collapse, with a budget of EN ≤ 90 and HE ≤ 100, placed between the first layer and the terms row. It renders nothing unless the owner's answer needs it. Owner question 4.

**8. Terms checkbox (items 30, 31 and 33; P11-S-M3, P11-S-N1 and P11-S-N2) · holds**
- It is separate, never pre-ticked, and its label names only the terms.
- The terms can be opened before ticking, the Google tap is not acceptance, and B1 records nothing (O-6).
- Proposal "I accept the terms of use." / "אני מקבל/ת את תנאי השימוש." stays for M4.

**9. REG-048, REG-043 and plain Hebrew; IL accessibility reg. 35 · P1 · non-blocking**
- The problem: the bound `PRIVACY_POLICY_LABEL`, `_HINT` and `_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`) exist only in English, and they render on the Hebrew face of the age and sign-in screens.
- Fix: add Hebrew twins on the held branch (J18, (c)), or the owner accepts English. Owner question 8.
- The same applies to `signIn.terms.openFailed`. Proposal:
  - EN: "We couldn't open a browser. The terms are at:"
  - HE: "לא הצלחנו לפתוח דפדפן. תנאי השימוש נמצאים בכתובת:"

**10. RA-121 and the cutover's (c) list · P2**
- The problem: key names differ between the charter and the spec.

| Charter | Spec |
|---|---|
| `signIn.terms.label` | `signIn.terms.accept` |
| `TERMS_OF_USE_URL` / `_LABEL` | `TERMS_URL` |
| `age.field.*` | `age.month.label` / `age.year.label` |

- Fix: one name each, because the regulated-slot guard and the owner's (c) list key on them.

**11. Deceptive-pattern check**
- Age screen:
  - empty fields, no default, autofill off, no hint of a threshold;
  - the blocked state looks the same as the ask state (no shaming);
  - no back-button retry inside the process.
- Sign-in:
  - the first layer sits above the button;
  - no bundling;
  - the conditional Google button (FY-1 A) is explained by the visible hint.
- No IL-CPL s.3 "unfair influence" pattern found. That does not mean s.3 applies (REG-262).
- EU-grade note: Art. 13(2)(b) and (d) (objection, portability, complaint) can sit in the policy under WP260 ¶36. That is a note, not a finding.

### P10: onboarding

**1. Ruling 38; G1 P10-M1; charter P10-E A · P1 · BLOCKING**
- The problem: spec §1 and §6 treat `legal.aiDisclosure.short` as "bound read-only… on Y it is `legalCopy.ts:15`". The charter makes it an R heldCopy slot and removes `legalCopy.ts` from the shared base. `legalCopy.ts:15` is not ruling 38's sentence.
- Fix: move the line into the R table with its own intent: the item-38 sentence, the same constant as P11's first layer. No build may fall back to `legalCopy.ts:15`.

**2. G1 P10-M2; EU-AIA guidance ¶142, by choice; QA-013 · P1 · BLOCKING**
- The problem: the budget of EN ≤ 120 and HE ≤ 132 does not hold the G1 proposal (about 129 characters EN):
  - EN: "An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong."
  - HE: "בינה מלאכותית בוחרת מוזיקה לפי הנקודות שסימנת, ואם שיתפת מידע בריאותי היא גם מעריכה את המצב הרגשי שלך; היא עלולה לטעות."
- Fix: raise the budget to EN ≤ 140 and HE ≤ 150. Re-run P10-D2 at that budget, and confirm the plate does not move.

**3. Step lines (G1 P10-N1; rulebook Rule 0) · hold as R, truth-gated**
- Steps 1 and 2 make no health claim.
- Step 3 ("Each time, Kokonada tunes the music to your points.") stays truth-gated at M4 on DAN-135, with Spotify dormant (item 34).
- `onboarding.plate.hint` and its a11y twin (N): no duty found.
- `plate.a11y.hint` is shared with P2, and P2's G1 classifies it. Proposal, if it is R:
  - EN: "Holds up to three points. Double-tap to pick from a list."
  - HE: "אפשר לסמן עד שלוש נקודות. הקשה כפולה פותחת רשימה לבחירה."

**4. Ruling 58; G1 P10-N2 · non-blocking question**
- The spec's consent slot has inert pill outlines with no role and no action.
- My reading only: inert outlines serve the ruling's purpose (no one can choose on unapproved text). Its words, "with no choice buttons", could also be read to forbid button-shaped outlines. Owner question 10.

**5. Ruling 14; G1 P10-Q1 (F-R3) · open, cutover-binding, not a B1 blocker**
- Does an app-build reserved place that renders nothing keep P10 out of navigation? Owner question 9.

**6. REG-206 · P2**
- `koko.onboarding.<uid>.seen` goes on the device-key record.

**7. Deceptive-pattern check**
- Skip on every step, no consent control, the CTA tinted only by the person's own placement, the AI line pinned on the first frame.
- No further finding.

## 2. Fork positions

Non-legal forks are for the orchestrator under DEC-142. Legal and privacy forks are the owner's.

| Fork | Kind | Position and reason |
|---|---|---|
| P1-A B′ | non-legal | support: the uid sits in one strictly necessary Keychain record (REG-206 entry) |
| P1-B B′ | non-legal | support: one bounded teardown with a Google sign-out |
| P1-C, P1-D, P1-H, P1-M, P11-G, FY-3 | non-legal | no regulatory position |
| P1-E C | non-legal | support: the payload is dropped at the boundary (minimisation) |
| P1-F B′ | non-legal | support: links carrying tokens are dropped (T2) |
| P1-I B | non-legal | support: one page's G5 owns all the age copy. Spec P11 must follow it |
| P1-J A | privacy, owner's | support A: nothing on disk before an account exists, and no inherited pass on a shared phone (question 1) |
| P1-K B | non-legal placement on a privacy premise | support B; the premise "every end clears the attestation" is the owner's (question 2) |
| P1-L B | non-legal for regulatory | support B; condition: the strip never covers a legal line (REG-048) |
| P1-N A | non-legal | support A: no claim the app cannot know |
| O-1, the boundary month | age assurance, owner's | the charter's conservative rule is coherent; its cost is up to one month's wrongful block for some 16-year-olds (question 6) |
| O-2, the recording switch | privacy, owner's | support "off until M4", flipped in the same PR as the approved `age.notice` (question 3) |
| O-6, TERMS_VERSION null until approval | owner (c) | support |
| P11-E A | shape non-legal; the field is T4 and owner (c) | support A, plus "required for new accounts at the cutover" (P11-S-M6) |
| P11-H / FY-1, A or B | non-legal | no regulatory preference; both keep the tick separate. Oppose C: it joins eligibility with the terms, against ruling 31 |
| FY-2 | non-legal | support three lines (WCAG 3.3.1 and 3.3.3; IL accessibility reg. 35), subject to finding P11-2 |
| FY-4, FY-6 | non-legal | support; PlateEntry keeps a text alternative |
| P10-A A | non-legal | support: no new server field (no T4); a REG-206 entry |
| P10-B, DEC-066 | consent, owner's | it stays the owner's, unrecorded (T9), with question 9 |
| P10-C | non-legal | support |
| P10-E A | legal copy | support A; whether v1 changes too is F-R5 and the owner's (question 12) |
| P12-A to E, G, H | non-legal | no regulatory position |
| P12-F, DEC-075 "Kokonada" | legal (REG-228), owner's | already ruled at M1; it needs recording, not asking (T9) |
| X1-B | non-legal | support: no lab code in a release |
| CTA wiring | non-legal | no position beyond REG-057: the tint comes only from the person's own placement, never from an inferred state |
| F-R1, F-R2, F-R4, F-R5 | owner's | unchanged from G1 (questions 3, 4, 12 and 13) |

## 3. UNRETRIEVED (each one unchanged from G1)

| Source | What it would settle | How to get it |
|---|---|---|
| The PPL consolidation after Amendment 13 | s.11's items, and whether the purpose and the result of refusing are statutory | the Knesset PDF, opened in a browser |
| IL-PPA-AGE, verbatim, and its final status | ¶29 and ¶34: notice and consent at the age step | gov.il |
| IL-PPA-CONSENT | bundling, and minors | gov.il, from an Israeli connection |
| The Authority's AI guidance | what Israel expects of the AI line | gov.il |
| IS 5568 | the field and checkbox requirements | paid, from the Standards Institution |
| EDPB 03/2022 v2 | the deceptive-pattern subtypes | edpb.europa.eu |

## 4. What I am not saying

- Not that any page, or any text, is compliant or approved. Every proposal waits for M4 under owner (c).
- Not that IL-CPL s.3 applies to a free app (REG-262 is open).
- Not that the age answer is, or is not, consent. The charter asked me to confirm "no consent"; I cannot (question 14).
- Not that EU law applies. On the owner's facts it does not, and EU grade is his choice.

## 5. Verdict lines

- G5 P1: BRIEFED @ 279aeee337f27ec994c0ab27ada417a7148289bc · blocking: REG-P1-G5-1, REG-P1-G5-2
- G5 P12: BRIEFED @ 279aeee337f27ec994c0ab27ada417a7148289bc · blocking: none
- G5 P11: BRIEFED @ 279aeee337f27ec994c0ab27ada417a7148289bc · blocking: P11-1 (age.notice s.11 items and budget), P11-2 (yearBounds threshold leak), P11-4 ("keeps"), P11-5 (AI constant, recipients, budget), REG-P1-G5-1 (idle.reason), REG-P1-G5-2 (AgePort write)
- G5 P10: BRIEFED @ 279aeee337f27ec994c0ab27ada417a7148289bc · blocking: P10-1 (AI line as R heldCopy), P10-2 (AI line budget)

VERDICT: BRIEFED @ 279aeee337f27ec994c0ab27ada417a7148289bc

## 6. שאלות לבעלים

1. אחרי שאדם עונה על שאלת הגיל ועובר, ולפני שהוא נכנס עם גוגל: האם התוצאה נשמרת רק בזיכרון של האפליקציה (אם האפליקציה נסגרת, השאלה תופיע שוב), או נכתבת לטלפון כבר ברגע המעבר? כתיבה לטלפון עלולה להשאיר את האישור גם לאדם הבא שמשתמש באותו טלפון.

2. קבעת שאישור הגיל נמחק מהטלפון ביציאה מהחשבון. האם הוא נמחק גם כשהחיבור מסתיים בלי שהמשתמש ביקש (השרת ניתק אותו) וגם אחרי מחיקת חשבון, כך שאחרי כל סיום שאלת הגיל מופיעה שוב?

3. בבדיקה על הטלפון שלך לפני האישור הסופי של הנוסחים ב־18.12: האם מותר לאפליקציה לרשום בשרת הייצור את אישור הגיל ואת קבלת תנאי השימוש? או שהרישום כבוי עד האישור, ונדלק רק יחד עם הנוסח המאושר?

4. משתמשים בני 16 ו־17 הם קטינים לפי החוק בישראל, וקבעת שהם משתמשים באפליקציה בהסכמת הורה. היום האפליקציה שומרת רק "16 ומעלה: כן או לא". האם זה מספיק, או שצריך שורה או תיבת סימון על הסכמת הורה במסך הכניסה, לכולם או רק לבני 16 ו־17?

5. החוק דורש לומר לאדם למה מבקשים ממנו מידע. במסך הגיל אסור לרמוז על סף גיל. האם לכתוב "כדי לבדוק ש-Kokonada פתוחה עבורך", שרומז שיש תנאי בלי לומר מה הוא, או לא לכתוב מטרה בכלל?

6. מי שנולד בחודש הנוכחי לפני 16 שנה יכול להיות בן 15 או בן 16. האם לחסום אותו (חלק מבני ה־16 ייחסמו לכל היותר חודש), או לאפשר לו להיכנס (חלק מבני ה־15 יעברו)?

7. ההודעות "החיבור הסתיים" ו"החשבון נמחק" מופיעות מעל מסך הגיל, ובמסך הזה נקבע שהמילה "חשבון" לא מופיעה. האם להתיר את המילה בהודעות האלה בלבד? להודעה על מחיקת החשבון אין נוסח בלעדיה.

8. הקישור "Privacy policy" והטקסטים שלידו קיימים היום רק באנגלית, והם מופיעים גם במסכים בעברית. האם להוסיף להם נוסח בעברית, או להשאיר אותם באנגלית?

9. במסך ההדרכה שמור מקום ריק להסכמה עתידית, ובאפליקציה עצמה הוא לא מציג כלום. קבעת שדף נכנס לניווט רק כשכל טקסט מפוקח בו מאושר, ושמקום שמור ריק נחשב לא מאושר. האם המקום הריק הזה מעכב את כניסת מסך ההדרכה לניווט?

10. במעבדה בלבד, המקום השמור להסכמה במסך ההדרכה מצייר שני קווי מתאר של כפתורים, בלי שום פעולה ובלי שאפשר לגעת בהם. קבעת שמסך הסכמה לפני הנוסח הסופי מוצג בלי כפתורי בחירה. האם קווי המתאר האלה מותרים?

11. במסך החסימה כתוב שאם התשובה הייתה טעות אפשר לכתוב לכתובת הפרטיות. מה עונים למי שכותב "טעיתי"? בלי תשובה ידועה, השורה מבטיחה משהו שאולי לא קורה.

12. שורת הבינה המלאכותית החדשה, משפט אחד שנכון לכולם: האם היא מחליפה גם את השורה שבגרסה הנוכחית של האפליקציה בזמן המעבר, או קיימת רק בממשק החדש?

13. במסך הגיל יש הודעה קצרה וקישור למדיניות הפרטיות. האם צריך לכתוב בו גם את שם האחראי על המידע ואת כתובת הפרטיות? או שמסך הכניסה, שבא מיד אחריו, צריך לציין שתוצאת הגיל תישמר בחשבון?

14. האם התשובה לשאלת הגיל נחשבת הסכמה לעיבוד מידע? אם כן, צריך פעולת הסכמה מפורשת נפרדת מכפתור "המשך". אם לא, מספיקה ההודעה במסך עם המשפט "אין חובה לענות".

Every path above is relative to the repository root, apart from the rulings file and the private G1 source paths, which are cited as `Kokonada-private/...`.
