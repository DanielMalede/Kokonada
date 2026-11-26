Covering note (outside the page markers)

Dispatch SHA (J2): ffc07a83436946ab6869fdee4f29a8140199e360. I checked the branch ref for `design/v2-b1`; it equals J2. I read three things at J2:
- the R2b charters `docs/design-v2/pages/B1/P1/charter.md` and `docs/design-v2/pages/B1/P11/charter.md`;
- `docs/design-v2/decisions/DEC-194.md` Rounds 12–14 (items 80–88, and Round 13's checked fact);
- items 89–90 in `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` Round 15.

My reply at I is `Kokonada-private/design-v2/B1_round2/regulatory_G1_at_118e7fd.txt`. Text from it is carried unchanged, and every change is marked "(R2b)". I prepare the file; I decide nothing. Under DEC-190 the owner stands where counsel would.

**P12 and P10:** both blocks in my reply at I are my own text, unchanged, and still valid at J2. Neither charter changed, and nothing in the R2b changes to P1 or P11 alters them.

What R2b closes:
- **Five of my six round-2 P1 findings are closed.**
  - REG-P1-R2-1: items 80, 83, 86, 87 and 90 (P1 §7 `:485-497`).
  - REG-P1-R2-2: item 81 (invariant 12 `:418-423`).
  - REG-P1-R2-3: item 82 (`:498-501`).
  - REG-P1-R2-4: P1 §8 `:552`.
  - REG-P1-R2-5: item 84 (`:502-504`). One part is still open: whether people are told about withdrawal before they tick, at EU grade.
  - REG-P1-R2-6 is changed rather than closed. Item 85 rules it, and it holds until the records PR merges.
- **All three round-2 P11 findings are closed:** REG-P11-R2-1, REG-P11-R2-2 and REG-P11-R2-3 (P11 §2, §3 and §6).
- **P11-Q5 is closed by a checked fact:** the backend runs on Railway in region `sfo` (US West), Sentry runs with `sendDefaultPii: false`, and no `setUser` call is made.

New findings (none P0, none lab-blocking):
- **REG-P1-R2b-1 (P1, the owner's): the deferral while the Google chooser is open.** This answers the reader question the coordinator raised.
  - Item 81 says the age state resets when the app goes "to the background". The deferral is an exception to those words. The owner was not asked about it. When he was asked about the one other way the app would go to the background (the policy links, item 88), he chose to stop the app going to the background rather than create an exemption.
  - It leaves a gap that item 81 was meant to close. If the person presses Home or Recents while the chooser is open, then comes back and cancels, the Google step settles in the foreground, so the pass survives. If instead someone picks an account, that person is signed in.
  - Whether this is a faithful reading of the ruling is his question to answer (owner question 1).
- **REG-P1-R2b-2 (P2): telling people about withdrawal before they tick, at EU grade.** GDPR Art. 7(3) says: "Prior to giving consent, the data subject shall be informed thereof." Item 49 chose EU grade for everything, so this attaches.
- **REG-P1-R2b-3 (P2): stale R2 lines in P1.** §7 `:484` still says O-7 is open. §6 `:469` still says the mistake line is "closing and reopening".
- **REG-P1-R2b-4 (P2): the word "account" on the age screen.** This also corrects my own proposals at I. Item 72's question, as it was asked, records that the word "account" does not appear on the age screen, and the owner allowed it only in the two end notices. P1 §10 `:581` bans it on the age route. But §8 `:552`, and my own `age.notice` proposal at I, put it into `age.notice`. The revised proposals below avoid the word altogether.
- **REG-P11-R2b-1 (P2): the bundled terms and the accepted version.** The bundled terms document and the policy must carry the same version as `TERMS_VERSION`. Otherwise a person can accept a version they did not read.
- **REG-P11-R2b-2 (P2): the error-report recipient on the first layer.** Whether `firstLayer.use` should name error reports at all depends on whether any sign-in data reaches Sentry. The checked fact makes that doubtful.
- **REG-P11-R2b-3 (P2, a note for the owner's (c) at the first version bump): the record is written once.** Under item 86 it never reflects a later version of the text.

Fork positions (non-legal, for the orchestrator under DEC-142):
- **F-EXIT (P1 §14): I support A.** It fails toward asking again, which is the privacy-safe direction that serves item 81's purpose, and it needs no J6 native change. It is not a legal fork: item 81 fixes what resets, and F-EXIT only decides how the build detects it. The deferral rides on both A and B and is the one legal question here (REG-P1-R2b-1). Under either option the six cutover runs (P1 §12 `:632-639`) are the evidence, and they stay NOT VERIFIED until they run.
- **F-WAIT (P11 §12): I support B, and C is also acceptable.** A promises a 15-second wait against a 15-minute server window, which is untrue copy (REG-217; [IL-CPL] s.2(א)). It is not a legal fork, provided the copy never promises a shorter wait than the server's (P11 §8 `:261`).

My positions on the G5 questions in P1 §7 (`:512-517`):
- **(a) Policy updates for builds that are not updated.** Branch map in P1 §5 below. How existing users learn of a change is privacy, so it is the owner's (question 2).
- **(b) Layered notice without tappable links.** s.11 asks for the notice's content, not for hyperlinks. The first layer carries that content, and the reader is the full text one tap away. Third-party policy addresses shown as selectable text are reachable. I make no finding. The WP260 paragraphs on changes and access, beyond ¶35–36, are UNRETRIEVED.
- **(c) The contact row resetting a pass on `signIn`.** This is the literal consequence of item 81. s.11 is met whether the address is shown as text or as a tapped link. The reset costs usability, not legality, so I see no legal reason to raise O-9.
- **(d) `PRIVACY_POLICY_HINT` on v2 surfaces.** Agreed: on v2 it becomes untrue (REG-217). A v2 hint key goes on the held branch as R; the proposal is in P1 §6.

Questions for the owner (plain Hebrew, each stands on its own):

1. **ההמתנה כשחלון הבחירה של Google פתוח (REG-P1-R2b-1).** קבעת שמצב הגיל מתאפס כשהאפליקציה עוברת לרקע. כשאדם לוחץ "כניסה עם Google", נפתח חלון בחירת החשבון, והאפליקציה עוברת לרקע. התכנון דוחה את האיפוס עד שהחלון נסגר, כדי שהאדם לא יישאל שוב על הגיל רק בגלל החלון. אבל אם האדם יוצא מהחלון למסך הבית, ואחר כך מישהו אחר חוזר לטלפון ומבטל, המעבר נשאר. אם הוא בוחר חשבון, הוא נכנס. מה עושים?
   - (א) דוחים את האיפוס כמתוכנן, ומקבלים את הפער הזה.
   - (ב) כל סגירה של החלון שאינה כניסה מוצלחת (ביטול או שגיאה) מאפסת את מצב הגיל. מי שמבטל נשאל שוב על הגיל.
   - (ג) דוחים את האיפוס רק לזמן מוגבל, למשל דקה. אם החלון נשאר פתוח יותר מזה, מאפסים כשהוא נסגר.

2. **עדכון מדיניות הפרטיות (פריט 89).** קבעת שהמדיניות והתנאים נארזים בתוך האפליקציה. מי שלא מעדכן את האפליקציה ימשיך לראות את הנוסח הישן גם אחרי ששינית את המדיניות. איך מודיעים למשתמשים קיימים על שינוי?
   - (א) כל שינוי במדיניות יוצא רק עם גרסה חדשה של האפליקציה, וגרסה ישנה לא יכולה להיכנס עד שמעדכנים. זה דורש מסלול עדכון מחייב, שעדיין לא תוכנן.
   - (ב) בפתיחה, האפליקציה מציגה הודעה קצרה שהמדיניות השתנתה, עם הכתובת שלה באתר. ההודעה נשענת על מספר גרסה שהשרת מחזיר, בלי ספק חדש.
   - (ג) שולחים לכל המשתמשים מייל מכתובת הפרטיות.

Regulatory-researcher HALTs by page: P1 none · P12 none · P11 none · P10 none. Nothing I mark blocks the lab-only batch, and the items marked [CUTOVER-BLOCKING] bind at the cutover. The compliance HALTs are compliance's, as P1 §0.7 (`:131-135`) lists them for `docs/design-v2/pages/B1/gates.json`:
- P1: CMP-008, CMP-026, CMP-081;
- P12: CMP-120;
- P11: CMP-026, CMP-081, CMP-099;
- P10: CMP-086.

No source was fetched for this dispatch. Every source is as dated in my reply at I. GDPR Art. 7(3) is quoted from the OJ text retrieved 2026-11-24.

=== BEGIN P1 brief-regulatory ===
# P1 · Shell, system states and (R2) the age route: regulatory G1 brief, round 2
(R2b) Input SHA ffc07a83436946ab6869fdee4f29a8140199e360 (J2; at I: 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · (R2b) charter R2b at J1b 2b1d03a, read at J2 · sources dated per line · prepares, never decides; under DEC-190 the owner stands where counsel would.
(R2) Under P1-I B (DEC-195) P1 owns `age` and `ageBlocked`. The age obligations from round 1's P11 §4a are carried here as §4b, word for word except where marked.

## R2 · Disposition of round-1 items
| Item | Status | Closed by, or what remains |
|---|---|---|
| G1 P1-M1 (accountDeleted after a 2xx) | STILL OPEN (cutover) | charter §4 `:341` keeps "only after a 2xx"; the text waits for M4 |
| G1 P1-M2 (no age, id or value in logs) | STILL OPEN (a standing rule) | charter §0.4 `:63` |
| G1 P1-M3 (every end clears the attestation) | CLOSED | item 67; charter C9 `:262`; `TEARDOWN_DONE` `:342` |
| G1 P1-M4 (under-16: 0 writes, 0 sends) | CLOSED in charter | invariant 10 `:359` |
| G1 P1-M5 (REG-206 device keys) | STILL OPEN | the entries are owed under DAN-032, and the spec's data note is owed (G5 P1 #6) |
| G1 P1-M6, M7, M8 | STILL OPEN (standing rules) | P1-M7 is also DEC-195 P1-L B's condition |
| G1 P1-N1, N3 | STILL OPEN (standing rules) | — |
| G1 P1-N2 ("account" before sign-in) | CHANGED | item 72: allowed in the two end notices only; `sessionEnded` is worded without it (charter §8 `:432`, `:437`) |
| G1 P1-Q1 = F-R4 (production writes before M4) | CLOSED | item 69; charter `:339` |
| G1 P1-Q2 (pass in memory before sign-in) | CLOSED, but see REG-P1-R2-2 | item 66; charter `:313`, `:337` |
| G5 REG-P1-G5-1 ("or P11", `idle.reason`) | CLOSED in charter | machine rule 3 `:328`; P11 charter §1 `:13`. The spec re-cut is owed (the specs at I carry no R2 marks) |
| G5 REG-P1-G5-2 (AgePort write) | CLOSED in charter | invariant 10 `:359`; `AgePort` has no write (`:378`). Spec re-cut owed |
| G5 REG-P1-G5-3 (`sessionEnded` wording) | CLOSED | item 72, charter `:432`. My proposal "You've been signed out." / "נותקת מ-Kokonada." stands for the designer |
| G5 #4 (accountDeleted budget) | STILL OPEN (spec, P2) | — |
| G5 #5 ("offline") | CLOSED | DEC-195 P1-N A; charter §8 `:450`. Remainder (P2): `shell.backOnline` "Back online." still implies a network; "Connected again." matches the neutral HE |
| G5 #6 (device keys in the spec) | STILL OPEN (spec, P2) | — |
| Round-1 P11 §4a, the age route | MOVED here (§4b) | dispositions are inline |
| G5 P11-1 (`age.notice` s.11 items, budget) | CLOSED in charter | item 71; charter §8 `:439-445` |
| G5 P11-2 (`yearBounds` leak) | CLOSED in charter | `:279` |
| G5 P11-3 (blocked state) | CHANGED | item 76: the mistake line now says close and reopen. Its truth is REG-P1-R2-2 |
| G5 P11-10 (key names, age half) | CLOSED | charter `:435` ("These names are final") |

(R2b) The line references in the table above are to the R2 charter at G, as they stood at I. The R2b charter at J2 has renumbered them; R2b references below are at J2.

## (R2b) Disposition of round-2 findings
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P1-R2-1 (item 80 not carried) | CLOSED | items 80, 83, 86, 87 and 90. Charter §0.8 `:147`, `:151-155`; C1 `:237` (the device keeps `{over16, on}`); age-consent wiring `:316-321`; §7 `:485-497`; §15 `:686-689`. Owner question 3 is answered by item 83 (everything on the screen). Stale line `:484`: REG-P1-R2b-3 |
| REG-P1-R2-2 (what "close" resets) | CLOSED by item 81; CHANGED in one part | `PRE_SIGNIN_EXIT` `:390-394`; invariant 12 `:418-423`; §9 `:568`; six cutover runs `:632-639`, NOT VERIFIED until run. The `signInPending` deferral (`:394`, invariant 16 `:427`) is a reading the owner was not asked about: REG-P1-R2b-1 |
| REG-P1-R2-3 (items 58 and 61 versus the age consent) | CLOSED | item 82; §7 `:498-501`; §12 `:601`, `:647` |
| REG-P1-R2-4 (recipients of the account copy) | CLOSED in charter | §8 `:552` (both the notice and the first layer). The wording must avoid "account": REG-P1-R2b-4 |
| REG-P1-R2-5 (withdrawal) | CLOSED by item 84; remainder STILL OPEN (P2) | §7 `:502-504`. §8 `:553` leaves the EU-grade question to G5: REG-P1-R2b-2 |
| REG-P1-R2-6 (DEC statuses, T9) | CHANGED | item 85; §0.8 `:148-149`. T9 on DEC-050, DEC-044, DEC-056 and DEC-075 stands until the records PR merges |

## R2 · New findings
- **REG-P1-R2-1 · item 80; T4 · P1 · cutover-binding, not lab-blocking** (R2b: CLOSED, see the table above)
  - The problem: charter §0.8 (`:127`) records DEC-194 items 1–6 and 21–79 only. §7 (`:412`) says "Whether the age consent also needs a consent record on the account once recording is on is O-7", and §15 (`:519`) keeps O-7 open. Item 80 (`DEC-194.md:190`) ruled it: "once recording is on (M4), the age consent is recorded on the account as a full consent record: purpose, text version, language and text hash (as item 53)".
  - Fix:
    - (a) §15: O-7 is closed by item 80, and §7 says so.
    - (b) §0.8 adds item 80.
    - (c) `SIGNED_IN`'s exchange carries the consent's text version, its language and its text hash, as well as `{over16:true, on}`. The server-side half is P11's REG-P11-R2-1.
    - (d) The language is the language of the catalog actually rendered on the age screen, not the device's setting (item 53 refines DEC-120).
    - (e) An age-consent text version constant, null until M4, flips with `AGE_ATTESTATION_RECORDING` in the same PR as the approved copy (item 69).
  - The device copy in the session record stays `{over16, on}`. Item 80 speaks of "the account", and ruling 2 of a yes/no and a date on the device. Which text the hash covers is owner question 3.
- **REG-P1-R2-2 · items 66 and 76; REG-217; [IL-CPL] s.2(א) · P1 · cutover-binding** (R2b: CLOSED by item 81, with REG-P1-R2b-1 remaining)
  - The problem: item 76's line, "closing and reopening the app asks again, since nothing was kept", and item 66's premise, "if the app closes, the question appears again" (`DEC-194.md:160`), are true only if the person's "close" ends the process.
    - Invariant 12 (`:361`) keeps `blocked` and `passed` in a module-level store for the life of the process.
    - The charter makes Close do what Back does, and makes Back on a root "exit the app" (§9 `:453`).
    - [AND-12] says that from Android 12, Back on a root launcher activity "moves the activity and its task to the background instead of finishing the activity", which "matches the current behavior when navigating out of an app using the Home button or gesture".
    - `mobile/KokonadaHealth/android/app/src/main/java/com/kokonadahealth/MainActivity.kt` overrides no back handling (grep at I).
  - Consequences, each UNVERIFIED until captured:
    - on API 31 and above, Back, Close or Home followed by reopening shows `ageBlocked` again, so the line would be false;
    - a pass stays in memory for whoever next picks up the phone (round 1's RA-4 concern, now in memory rather than on disk);
    - on API 26–30, Back finishes the activity, but whether the JS module graph survives inside the process is also UNVERIFIED.
  - Fix:
    - Lab and real-activity evidence on API 30, 34 and 36 of exactly which actions reset `blocked` and `passed`: Back, Close, Home, swipe from Recents, `am force-stop`, and process death in the background. This is owed at the cutover's G11e, since the lab cannot capture process behaviour (RA-14).
    - Then either the line names the action that resets, or the machine resets on an action the person will take. That choice touches the premise of his rulings, so it is owner question 1.
  - Context, by choice and not a v1 market: [US-FTC-FAQ] D.7 advises against letting a person go back and enter a different age, and item 76 publishes the way to do it. The owner chose it knowingly; ruling 4 asks to revisit before any US launch.
- **REG-P1-R2-3 · items 58 and 61; DEC-192 ruling 16; item 79 · P1 · constrains the evidence plan** (R2b: CLOSED by item 82)
  - The problem: ruling 16 (`DEC-192.md:139-144`, "before M4 no consent grant is made at G11P"), extended by item 61 to the cutover merge, and item 58 (the consent screen before the final text shows "only the proposed text, marked 'not in force', with no choice buttons") were asked about the health consent.
  - Item 79 makes the age answer a consent, with a checkbox. The charter's lab states include "date valid and ticked" (§6 `:397`), and G11P passes the age route to reach sign-in (§12 `:499-505`; P11 §10 `:189`). On their face, both rulings could reach the age checkbox. Nothing is recorded either way while item 69 holds.
  - Fix: owner question 2. Until he answers, `age.consent.label` stays `proposed` (RA-121), and the lab marks it "not in force".
- **REG-P1-R2-4 · [IL-PPL] s.11 (recipients); item 80 · P2** (R2b: CLOSED in charter)
  - The problem: the content list for `age.notice` (§8 `:439-445`) names everyone asked, the purpose, voluntariness, what is kept and where. Once recording is on, the account copy goes to the account database (Atlas, Sydney, item 43). s.11 also asks for the recipients and the purposes of transfer.
  - Fix: either `age.notice`'s "where" names the account copy's place, or P11's first layer lists the age consent record among what is kept (REG-P11-R2-2), so its recipients line covers it. Approve it with the switch (item 69).
- **REG-P1-R2-5 · item 79; [IL-PPA-CONSENT] UNRETRIEVED; GDPR Art. 7(3), by choice · P2** (R2b: CLOSED by item 84; the EU-grade remainder is REG-P1-R2b-2)
  - The problem: a consent is ordinarily withdrawable. Item 80 creates a consent record that can be withdrawn, but no ruling says what withdrawing the age consent does. At EU grade (item 49), Art. 7(3) also asks that the person be told, before consenting, that they may withdraw.
  - Fix: owner question 4. The policy and, at EU grade, the label or the notice follow his answer.
  - Context only: an IDI comment letter of March 2025 opposed the Authority's draft adding a right to withdraw consent. Whether the final paper keeps it is UNRETRIEVED.
- **REG-P1-R2-6 · T9 · P2** (R2b: CHANGED, item 85)
  - The problem: DEC-194 records the age rulings, and its own scribe line says rounds 1 and 2 "refine DEC-050". But its `refines` line does not name DEC-050, and `docs/design-v2/DECISIONS.md:83` still shows DEC-050 OPEN. A batch PR that presumes the age step therefore still fires T9 on DEC-050. The same holds for DEC-044 (`:77`; DEC-147 interim) and DEC-056 (DEC-148 interim; item 26).
  - Fix: the owner updates the status (a DEC on law: J18, owner (c)). Owner question 5.
- Note, not a finding: charter `:280` says the regulatory-researcher reviews `ageGate.ts` at G5 although no jurisdiction row requires it. Widening a row is class (a) and the owner's. (R2b) The charter records this (`:314`).
- (R2) Position on P1-O (the order of the controls; non-legal): no objection to "notice, controller line, privacy row, fields, invalid line, consent box, Well". The condition is that the consent box sits after the notice and the controller line it rests on, and that at font 2.0 the label is never separated from its box. (R2b) Recorded at `:659`.

## (R2b) New findings
- **REG-P1-R2b-1 · item 81 · P1 · cutover-binding, not lab-blocking; the owner's**
  - The problem: item 81 resets the age state on "going to the background" (`DEC-194.md:196`). The charter defers a `background` exit while `signInPending` and applies it only "if the app is still in the background then" (`:394`; invariant 16 `:427`; P11 §7 `:257`).
    - The deferral serves the ruling's purpose: the chooser and the Play services dialog put the app in the background while the person has not left.
    - But the owner was not asked about it. When asked about the other way the app goes to the background (the links, item 88), he chose to remove the cause rather than exempt it ("no exemption to item 81").
    - Residual: Home or Recents pressed while the chooser is open, followed by a return and a cancel, settles in the foreground, so the pass survives. A real leave is then not reset, which is the risk item 81's question named. If an account is picked instead, whoever picked it is signed in.
    - Cutover run 4 (`:636`) proves only the cancel path without a leave.
  - Fix: owner question 1. Until he answers, the deferral is chartered but not ruled. The six runs gain a seventh: "Pass, open the chooser, Home, return, cancel: the observed outcome is recorded."
- **REG-P1-R2b-2 · item 84; item 49; GDPR Art. 7(3), by choice (RETRIEVED, OJ, 2026-11-24) · P2**
  - Art. 7(3): "Prior to giving consent, the data subject shall be informed thereof. It shall be as easy to withdraw as to give consent." Item 49 keeps everything at EU grade, so the person is told of withdrawal before the tick. §8 `:553` leaves this to G5.
  - Fix: `age.notice` carries a short withdrawal clause that points to the policy, where item 84's answer (withdrawal leads to an offer to delete the account) is written out. That keeps the word "account" off the age screen (REG-P1-R2b-4). Proposal in §6.
  - "As easy as giving" is met only if the deletion offer is reachable in the app (P9) as well as by email. That is P9's G1.
- **REG-P1-R2b-3 · P2 · stale R2 lines**
  - §7 `:484` still reads "Whether the age consent also needs a consent record … is O-7".
  - §6 `:469` still reads "the mistake line says that closing and reopening the app asks again", beside the R2b note that its intent changed.
  - Fix: strike both R2 phrases, so the charter states only item 81's intent (§8 `:559`).
- **REG-P1-R2b-4 · item 72; P1-A-N2 · P2 (it corrects my own proposals at I)**
  - The problem: item 72's question records that the word "account" does not appear on the age screen, and the owner allowed it in the two end notices only (`DEC-194.md:172`). §10 `:581` bans "account" on the age route outside the end notices. But §8 `:552` asks `age.notice` to "name the account copy", and my proposal at I wrote "with your account once you sign in". P1-A-N2 at I allowed that one use, which item 72 then narrowed.
  - Fix: `age.notice` says where the copy goes without the word: "and, after sign-in, also with Kokonada" / "ואחרי הכניסה גם אצל Kokonada". The withdrawal clause points to the policy (REG-P1-R2b-2). The proposals in §6 are revised.

## 0. Sources (status)
- [IL-PPL] Protection of Privacy Law 5741-1981, s.11 (notice at a request for data), with ss.13 and 14. Amendment 13 has been in force since 14 Aug 2025.
  - The text is REPRODUCTION (Nevo, via `docs/design-v2/registry/REG-252.md:23`, retrieved 2026-09-29).
  - The official consolidation (`fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf`) was fetched on 2026-11-26 but is not machine-readable here, so it is UNRETRIEVED.
- [IL-CPL] Consumer Protection Law 5741-1981, s.2(א): "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת…", and item (4): "השימוש שניתן לעשות בנכס או בשירות, התועלת שניתן להפיק מהם והסיכונים הכרוכים בהם". Nevo (law00/70305.htm, version 30-09-2026), REPRODUCTION, fetched 2026-11-26.
- [US-FTCA] 15 U.S.C. §45(a)(1). REPRODUCTION, LII (REG-217).
- [EU-WP260] WP260 rev.01 ¶35. RETRIEVED 2026-11-24, not re-fetched. (R2b) Its paragraphs on changes to the information and on access to it are UNRETRIEVED.
- [UK-PECR] PECR Sch. A1, inserted 5 Feb 2026. RETRIEVED 2026-11-24, not re-fetched.
- [EU-ePD] Dir. 2002/58 Art. 5(3). REPRODUCTION (REG-066); the OJ text is UNRETRIEVED.
- (R2, moved from P11) [IL-PPA-AGE] the Privacy Protection Authority's draft "הגנת פרטיות בשימוש באמצעים לאימות גיל", 11 June 2026.
  - RETRIEVED 2026-11-24: ¶14, ¶26(ד), ¶29, ¶34 and fn 23.
  - Re-fetched 2026-11-26: not machine-readable, so the verbatim quotes are owed.
  - Final status UNVERIFIED. (R2) ¶34 (explicit consent where assurance rests on consent) now bears directly on item 79.
- (R2, moved from P11) [IL-PPA-CONSENT] the Authority's consent paper: UNRETRIEVED.
  - 403 on 2026-11-24.
  - (R2) 403 again on 2026-11-26 at `https://www.gov.il/he/pages/consent-2026`, a page a search attributes to the Authority. I did not verify that attribution.
- (R2, moved from P11) [IL-CAP] Legal Capacity and Guardianship Law, ss.3, 4 and 6: REPRODUCTION (Nevo, 2026-11-26).
- (R2, moved from P11) [US-FTC-FAQ] FTC "Complying with COPPA: FAQs", D.7 and H.3: RETRIEVED 2026-11-26 (ftc.gov).
- (R2, moved from P11) [EU-EDPB-AGE] EDPB Statement 1/2025, ¶20, ¶24, ¶29 and ¶36: RETRIEVED 2026-11-24.
- (R2, moved from P11) [EU-GDPR] Arts. 7, 8, 12 and 13: RETRIEVED (OJ) 2026-11-24, not re-fetched. (R2b) Art. 7(3) is quoted in REG-P1-R2b-2.
- (R2, new) [AND-12] Android Developers, "Behavior changes: all apps" (Android 12), § "Root launcher activities are no longer finished on Back press": "In Android 12, the system now moves the activity and its task to the background instead of finishing the activity. The new behavior matches the current behavior when navigating out of an app using the Home button or gesture." RETRIEVED 2026-11-26 (developer.android.com). It is the platform vendor's documentation, a source of fact and not of law.

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27). Every Israeli source above is in force now; none is deferred.
  - [IL-PPL] and Amendment 13 since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED).
  - [IL-CPL] and [IL-CAP] are in force.
  - [IL-PPA-AGE] is draft guidance, not law.
- **EU, UK, US: no market of v1.** The owner's stated fact (item 27) is that no recipient is in the EU, the UK or the US. Their texts are carried at "EU grade" by his choice (item 49), not as live exposure.
  - GDPR has applied since 25 May 2018.
  - PECR Sch. A1 since 5 Feb 2026.
- **B1's own calendar:**
  - B1 is lab-only: fakes only, and no build reaches anyone but the owner (DEC-192 ruling 6).
  - Exposure begins at the cutover (M4, about 2026-12-18), when the pages enter navigation and builds can reach testers resident in Israel.
  - (R2) Recording of the age consent and of the terms stays off until M4 and flips in the same PR as the approved copy (item 69). From then on, item 80's record attaches.
  - (R2b) Items 89 and 90 are ruled but not yet in `docs/design-v2/decisions/DEC-194.md` (charter §0.8 `:152-155`). A batch PR or a gate verdict that presumes them waits until they are recorded.

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11, ss.13–14 | the controller's seat and the users (item 27); (R2) the age route is a request for data that enters the account (ruling 2, item 80) | REPRODUCTION; official text UNRETRIEVED |
| IL | (R2) PPA age-assurance draft | age-assurance practice; ¶34 consent | RETRIEVED 11-24 (draft) |
| IL | (R2) PPA consent paper | the age answer as consent (item 79) | UNRETRIEVED (403 twice) |
| IL | Consumer Protection Law s.2 | a "עוסק" in a "עסקה" (whether a free service is a transaction is open: REG-262); (R2b) the truth of bundled policy text on older builds | REPRODUCTION |
| EU, by choice | GDPR Arts. 7, 12–13, WP260, (R2) EDPB 1/2025 | Art. 3(2): no EU user on item 27 | RETRIEVED 11-24 |
| UK, by choice | PECR Sch. A1 (device storage) | no UK user | RETRIEVED 11-24 |
| US, by choice | FTC Act §5 (truth); (R2) COPPA FAQ D.7, H.3 | no US user | REPRODUCTION / RETRIEVED |

Finding for the owner:
- "Israel only" is held by hand distribution. There is no Play developer account and no country list (item 29).
- No technical control limits where a build is used.

## 3. THE PIVOT
- **The shell (carried).** P1's shell draws no regulated content except one string. Its pivot is factual:
  - **Is `shell.notice.accountDeleted` ever shown before the deletion it reports has finished, and does its text claim more than the deletion completes?**
  - At Y, DELETE `/api/auth/account` answers 2xx only after `eraseUserChildData` and `User.deleteOne` (`backend/app/controllers/authController.js:216-238`).
  - What stays elsewhere:
    - server logs at Railway, for a retention UNVERIFIED (DEC-190 facts);
    - Sentry events;
    - provider-side copies.
  - Atlas M0 has no backup (DEC-190 facts).
- **(R2) The age route.** The question of fact on which the truth of items 66 and 76 turns:
  - **On the release build, which of the actions a person uses to "close" the app (Back, Close, Home, swipe from Recents, force-stop) ends the process, and so resets `blocked` and `passed`?**
  - Everything about the age route's honesty follows from it (REG-P1-R2-2).
  - (R2b) Item 81 answered it: every pre-sign-in exit resets, whether or not the process ends. The remaining question, of law and of the owner's intent, is whether the Google step's background counts as an exit (REG-P1-R2b-1).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now)

### 4a. The shell (carried)
MUST
- P1-M1 (REG-217; [IL-CPL] s.2(א)(4); [EU-WP260] ¶35):
  - `accountDeleted` shows only after a 2xx DELETE (charter: `ACCOUNT_DELETED` is accepted only after a 2xx).
  - Its text states only what that 2xx completes.
  - [CUTOVER-BLOCKING: its approved text]
- P1-M2 (T1; REG-066): no log line, crash report or console line carries:
  - an age input or age result;
  - a uid, token or email;
  - a reading value.
- P1-M3 (owner ruling 2; (R2) item 67): every end (logout, server end, account deletion) clears the age attestation with the session record, and the age route is always first after an end. CLOSED in charter.
- P1-M4 (owner ruling 4): an under-16 result routes only to the blocked screen, writes nothing and sends nothing (invariant 10; QA-173).
- P1-M5 (REG-206, EU grade by item 49; [UK-PECR] Sch. A1): every device key P1 creates or purges has its storage exception on record, under DAN-032.
  - Keychain `com.kokonadahealth.session` (`mobile/KokonadaHealth/src/auth/session.ts:11`): tokens, the uid and the attestation. Sch. A1 4(2)(e)(i), strictly necessary.
  - Keychain `com.kokonadahealth.mmkvKey` (`mobile/KokonadaHealth/src/platform/mmkvBackend.ts:11`).
  - Legacy Keychain `com.kokonadahealth.jwt` (`mobile/KokonadaHealth/src/experience/profile/profileServices.ts:24`), purged at the first v2 boot.
  - MMKV `koko.onboarding.<uid>.seen`.
  - Legacy `koko.onboarding.seen` (`mobile/KokonadaHealth/src/onboarding/onboardingStore.ts:16`), purged.
- P1-M6 (REG-057): the chrome, the banner and the strip never change colour, order, wording or prominence because of an inferred state.
- P1-M7 (REG-048): the banner, the strip and the chrome rects never cover a LegalLinks row or a legal line on any page. (R2b) Nor the reader (`:461`).
- P1-M8 (REG-066; DEC-030): no analytics, telemetry or crash SDK.
- (R2b, new) P1-M9 (items 88 and 89; T3; REG-217): the in-app reader.
  - It makes no request (`:508`).
  - It shows each bundled document's version and date at its top, and the hosted address as selectable text.
  - It shows only approved text, under the RA-121 gate (`:64`).
  - The lab uses only the marked sample (`:510`).
  - [CUTOVER-BLOCKING: the documents]

MUST NOT
- P1-N1 (REG-217): `accountDeleted` never says "all your data", "everything" or "permanently erased everywhere". Logs, Sentry and provider copies are outside the 2xx.
- P1-N2 (owner rulings 1 and 4; (R2) item 72): no route, notice or string says "account" to a person who has not signed in, except `shell.notice.accountDeleted`. `shell.notice.sessionEnded` is worded without it. No string says "yet", or names or hints at an age threshold.
- P1-N3: the deep-link hold never carries an age fact.

### 4b. (R2, moved from round-1 P11 §4a) The age route
MUST
- P1-A-M1 (owner ruling 1; [US-FTC-FAQ] H.3, by choice; [IL-PPA-AGE] ¶14):
  - the age screen comes before the Google step;
  - no account, no request and no write before a passing result. (R2) Also none after a pass until `SIGNED_IN` (item 66; invariant 10).
  - (R2b) The sign-in adapter also refuses before the Google step without a pass (invariant 15 `:426`).
- P1-A-M2 (ruling 3; [US-FTC-FAQ] D.7, H.3):
  - month and year from everyone;
  - the fields are empty, with no default, no example and no placeholder date;
  - autofill is off.
  - (R2) The boundary month blocks (item 68; charter `:277`), and `yearBounds()` never reveals the threshold (`:279`).
- P1-A-M3 (rulings 2 and 3; [IL-PPA-AGE] ¶26(ד); [EU-EDPB-AGE] ¶20, ¶36):
  - only `{over16:true}` and a date are kept;
  - the month and year are cleared on submit and never logged (T1).
  - (R2) On the account, once recording is on, the item-80 consent record also holds the purpose, the text version, the language and the text hash. It never holds the month or the year.
  - (R2b) It is a User subdocument written once, at creation or at an existing account's first valid sign-in after recording is on, and erased with the account (items 86 and 90; §7 `:485-497`).
- P1-A-M4 ([IL-PPL] s.11, as [IL-PPA-AGE] ¶29 applies it; [EU-EDPB-AGE] ¶24):
  - the result enters the account database (ruling 2), so the notice on the age screen states: what is asked and why (with no threshold); what is kept and where; that answering is voluntary and what follows from not answering; and a link to the policy;
  - (R2) the purpose is "to check that the app is open to you" (item 71);
  - (R2) the controller and the privacy address are on this screen (item 78; `age.controller`);
  - (R2) the recipients of the account copy are covered once recording is on (REG-P1-R2-4). (R2b) Without the word "account" (REG-P1-R2b-4).
  - (R2b) The policy link opens the in-app reader (item 88), so following it keeps the fields, the tick and the age state (invariant 17 `:428`).
- (R2, new) P1-A-M4b (item 79; [IL-PPA-AGE] ¶34; GDPR Art. 7(2) and 4(11), by choice):
  - a separate explicit consent action, the F10 Checkbox, before Continue;
  - never pre-ticked, page memory only, cleared on submit and on unmount (charter `:302`);
  - its label is R and approved at M4 under (c);
  - the adapter ignores a submit without `consented` (`:303`).
  - (R2b) Tickable in the lab and at G11P, with nothing recorded before M4 (item 82).
  - (R2b) The hash covers `age.notice`, `age.controller` and `age.consent.label` as rendered (item 83), so any change to them bumps the version.
  - (R2b) The person is told before the tick that they may withdraw (REG-P1-R2b-2).
- P1-A-M5 (ruling 4; [EU-EDPB-AGE] ¶29):
  - the blocked screen is calm and stores nothing;
  - it has one line pointing to privacy@kokonada.com (item 22) in case the answer was a mistake.
  - (R2) CHANGED by item 76: the mistake line says that closing and reopening the app asks again, since nothing was kept. It is true only per REG-P1-R2-2. The contact row stays as the s.11 contact.
  - (R2b) CHANGED by item 81: the line's intent is that leaving this screen and coming back asks again, since nothing was kept (§8 `:559`). It must be true on every Android level shipped, which cutover runs 1 and 3 prove (`:633`, `:635`).
- P1-A-M6 (REG-217; [IL-CPL] s.2(א)):
  - every claim on these screens is true of the code at the cutover;
  - "with your account once you sign in" only once LG-B1-1 has landed and recording is on (item 69). (R2b) Worded per REG-P1-R2b-4.
- P1-A-M7 (REG-043, by choice; GDPR Art. 12(1)): 16- and 17-year-olds read these screens, so the language is plain enough for them, in English and in Hebrew.
- P1-A-M8 ([IL-ACC]; IS 5568 UNRETRIEVED):
  - the fields are named by their visible labels;
  - the invalid line is announced politely;
  - there is no time limit.
  - (R2) The checkbox's accessible name is its visible label.

MUST NOT
- P1-A-N1 ([US-FTC-FAQ] D.7; ruling 5):
  - no number, "minimum", "yet", "old enough" or "under/over";
  - no statement that features are unavailable below an age;
  - no threshold on the age screen or the blocked screen. (R2) That includes the consent label and the purpose line (item 71's wording names no threshold);
  - the age line on P11 is removed (ruling 5).
- P1-A-N2 (ruling 1; (R2) item 72): the word "account" never appears on the blocked screen, and appears on the age screen only in `accountDeleted` and to say where the result goes after sign-in.
  - (R2b) CHANGED by item 72's premise and §10 `:581`: on the age screen it appears only in the two end notices.
- P1-A-N3: no retry control and no "change your answer" (ruling 4). (R2) Item 76's line is the owner's chosen exception, as text only, with no control.
- P1-A-N4 (REG-057): nothing on these screens is tinted.
- (R2, new) P1-A-N5 (item 79; REG-035): the age consent box is never bundled with the terms, the privacy policy or any other consent. Ticking it is never taken as acceptance of anything on P11.

OPEN (each the owner's)
- (R2) P1-Q1 to P1-Q2 of round 1 are closed (items 69 and 66).
- (R2) P1-Q3 = REG-P1-R2-2: what resets the age state (owner question 1). (R2b) CLOSED by item 81.
- (R2) P1-Q4 = REG-P1-R2-3: do items 58 and 61 reach the age consent (owner question 2)? (R2b) CLOSED by item 82.
- (R2) P1-Q5 = REG-P1-R2-1: which text the hash covers (owner question 3). (R2b) CLOSED by item 83.
- (R2) P1-Q6 = REG-P1-R2-5: withdrawal of the age consent (owner question 4). (R2b) CLOSED by item 84.
- (R2b) P1-Q7 = REG-P1-R2b-1: the deferral while the chooser is open (covering note question 1).
- (R2b) P1-Q8: how existing users learn of a policy change, given the bundled text (item 89; covering note question 2).

## 5. BRANCH MAP
- (R2) P1-Q2 is closed (item 66, memory only). The branch "persisted before sign-in" is not taken.
- (R2) **P1-Q3, the reset (owner question 1):**
  - (a) The line names the action that resets: the line changes, the machine does not. It is true only where the evidence shows that action ends the process on API 30, 34 and 36. The shared-phone pass in memory remains.
  - (b) The machine resets on leaving the age route: ruling 4's "until the app closes" becomes "until you leave the screen". The pass cannot be inherited. Item 76's line is then true for Close and Back.
  - (c) A pass resets on leaving, and a block lasts until a real process end: the line names that end.
  - In every branch, P1-A-N3 holds: there is no retry control.
  - (R2b) Ruled: (b), by item 81.
- (R2) **P1-Q4, consent in the lab and at G11P (owner question 2):**
  - (a) Health consent only: the lab captures the ticked state with `age.consent.label` marked `proposed`, and G11P ticks the box. Nothing is recorded while item 69 holds.
  - (b) Every consent: the lab shows the box inert and marked "not in force", and the ticked state is proved in jest only. G11P stops at the age route until the cutover merges, so P11's G11P items (`charter P11 §10 :189`) and every later page's G11P wait for the merge.
  - (R2b) Ruled: (a), by item 82.
- (R2) **P1-Q5, the hash (owner question 3):**
  - (a) The label only: the record proves the sentence ticked, not what the person was told.
  - (b) The label plus `age.notice` and `age.controller`: the record proves the s.11 notice too, and any change to the notice bumps the version.
  - (R2b) Ruled: (b), by item 83. Its form is fixed in P11 C7, and the server refuses a mismatch (item 87).
- (R2) **P1-Q6, withdrawal (owner question 4):**
  - (a) Withdrawal leads to deletion of the account: the policy states it.
  - (b) An appended `withdrawn` row, and the next sign-in asks again.
  - (c) None offered: the policy states that the check is a condition of use. At EU grade this sits uneasily with Art. 7(3); see §9.
  - (R2b) Ruled: (a), by item 84. The pre-tick information is REG-P1-R2b-2.
- **The age screen's placement:** settled as P1 (P1-I B).
- (R2b) **P1-Q7, the chooser deferral (covering note question 1):**
  - (a) Defer as chartered: the reset waits for the Google step's outcome, and the residual (a leave from inside the chooser, then a cancel) is accepted.
  - (b) Any non-success outcome applies the deferred reset: no residual; every cancel asks the age question again, and cutover run 4's expectation becomes "age".
  - (c) A time bound on the deferral: a new DEC-087 value, the orchestrator's once the owner picks (c).
  - In every branch, a successful sign-in leaves the age state as `SIGNED_IN` already sets it (`:396`).
- (R2b) **P1-Q8, policy updates for older builds (item 89; covering note question 2):**
  - (a) Every policy version ships with an app version, and older builds are refused at sign-in: this needs a forced-update path (P1-G is not drawn; DEC-195's TASKS row). It is the only branch in which the bundled text is never out of date at sign-in.
  - (b) A launch notice driven by a policy version the server already returns (for example in `/me`), naming the hosted address: no new recipient, but the old text stays in the reader until the app is updated.
  - (c) Email from the privacy address: outside the app; a mailing duty and a record of who was told.
  - In every branch, the reader shows the document's own version and date (P1-M9), so it never presents old text as current without saying so ([IL-CPL] s.2(א); REG-217).

## 6. REGULATED SLOTS (OPS-522) and owner (c)
| Key | Duty | Held branch (F3-B) | On the cutover (c) list |
|---|---|---|---|
| `shell.notice.accountDeleted` | a data statement (REG-217, OD-8); (R2) "account" allowed (item 72) | yes, heldCopy, never collapses | yes |
| `shell.notice.sessionEnded` | none found; (R2) worded without "account" (item 72) | no (N) | listed as N, for completeness |
| `shell.notice.readingsRejected` | none found: it names no value, condition or state | no (N) | listed as N |
| (R2) `shell.unreachable.*`, `shell.offline.body`, `.retry`, `shell.reconnecting`, `shell.backOnline`, `shell.ending`, `shell.error.*`, `shell.nav.*`, `shell.link.notConnected` | none found (a truth duty about connectivity, not a privacy statement) | no (N) | no |
| (R2, moved) `age.title` | a neutral question (FTC D.7; PPA ¶29) | R | yes |
| (R2, moved) `age.notice` | the s.11 notice at the age step; item 71's purpose | R; budget EN ≤ 300, HE ≤ 330. (R2b) Proposed EN ≤ 320, HE ≤ 350 with the withdrawal clause; in the hash | yes |
| (R2, new) `age.controller` | s.11 controller and contact (item 78) | R. (R2b) In the hash | yes |
| (R2, new) `age.consent.label` | item 79's consent action; item 80's hashed text | R; `proposed` until M4. (R2b) In the hash; tickable in the lab (item 82) | yes |
| (R2, moved) `age.blocked.title`, `.body`, `.mistake` | neutrality; truth; redress; (R2) item 76. (R2b) `.mistake` per item 81 | R | yes |
| (R2, moved) `legal.privacyContact` = privacy@kokonada.com | s.11 contact | R (a new constant in `mobile/KokonadaHealth/src/legal/legalLinks.ts`, J18) | yes |
| (R2, moved) `age.hint`, `age.invalid.month`, `.year`, `.future`, `age.field.*`, `age.continue`, `age.blocked.close` | neutrality only | N | yes, so the owner sees the whole age screen |
| (R2b) the bundled documents `src/legal/documents/**` | the policy and the terms (items 88 and 89) | R, J18, (c); each an R key under the gate (`:64`) | yes |
| (R2b) the v2 privacy hint key (§7 `:517`) | truth: `PRIVACY_POLICY_HINT` "Opens in your browser" becomes false on v2 | R | yes |
| (R2b) `legal.reader.close`, the lab's sample document | none found | N (the sample is lab only and marked) | no |

Proposal, not approved, for the owner at M4 (carried):
- accountDeleted EN: "Your account was deleted."
- accountDeleted HE: "החשבון שלך נמחק."
- Once BE-122/BE-123's daily completion job exists (OD-8) and the 2xx can come before every part has finished, the true text adds: "If any part didn't finish, it is completed within a day." / "אם חלק כלשהו לא הסתיים, הוא יושלם תוך יום."
- At Y the 2xx is synchronous, so the short text is the one that matches.

(R2) PROPOSALS for the age route, none approved, all for M4 (EN / HE):
- `age.title`
  - EN: "When were you born?"
  - HE: "מתי נולדת?"
- `age.notice`, the recording-on build that M4 approves together with the switch (item 69). (R2b) Revised for REG-P1-R2b-2 and REG-P1-R2b-4, with no "account":
  - EN: "Kokonada asks everyone this before sign-in, to check that the app is open to you. Only a yes-or-no and today's date are kept, never your month or year: on this phone and, after sign-in, also with Kokonada. You don't have to answer, but Kokonada can't be used without one. You can withdraw later; the privacy policy explains how."
  - HE: "Kokonada שואלת את כולם לפני הכניסה, כדי לבדוק שהאפליקציה פתוחה עבורך. נשמרים רק כן או לא והתאריך של היום, אף פעם לא החודש או השנה: בטלפון הזה, ואחרי הכניסה גם אצל Kokonada. אין חובה לענות, אבל בלי תשובה אי אפשר להשתמש ב-Kokonada. אפשר לבטל בהמשך; מדיניות הפרטיות מסבירה איך."
  - The designer re-cuts against the proposed budget.
- `age.controller`
  - EN: "Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com"
  - HE: "Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com"
- `age.consent.label` (budget proposal EN ≤ 120, HE ≤ 130)
  - EN: "I agree that Kokonada uses my answer for this check and keeps the result as described above."
  - HE: "אני מסכים/ה ש-Kokonada תשתמש בתשובה שלי לבדיקה הזו ותשמור את התוצאה כמתואר למעלה."
- `age.blocked.title`
  - EN: "Kokonada isn't available to you."
  - HE: "Kokonada אינה זמינה עבורך."
- `age.blocked.body`
  - EN: "Nothing you entered was kept."
  - HE: "שום דבר ממה שהזנת לא נשמר."
- `age.blocked.mistake` (R2b: item 81; true once cutover runs 1 and 3 pass)
  - EN: "If your answer was a mistake, leave this screen and open Kokonada again: it will ask again, because nothing was kept."
  - HE: "אם התשובה שלך הייתה טעות, אפשר לצאת מהמסך ולפתוח את Kokonada שוב: השאלה תופיע שוב, כי שום דבר לא נשמר."
- (R2b) the v2 privacy hint
  - EN: "Opens here in the app"
  - HE: "נפתח כאן באפליקציה"

## 7. LOCKED STRINGS
None of P1's own strings is locked. Bound read-only (J18):
- `PRIVACY_POLICY_LABEL`, `PRIVACY_POLICY_HINT`, `PRIVACY_POLICY_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`), wherever P1's error fallback, chrome or (R2) age route hosts them. (R2) Their Hebrew twins come on the held branch (item 73). (R2b) On v2 surfaces `_HINT` and `_OPEN_FAILED` are unused and `PRIVACY_POLICY_URL` is shown as text in the reader (`:562`). v1 keeps its own hint until the cutover.
- (R2) privacy@kokonada.com (item 22), and the controller line's shape (item 28).

## 8. T9: open DECs and unrecorded rulings P1 presumes
- (R2) DEC-194 (items 1–6 and 21–80) is recorded at I: rulings 1–4 and items 66–80 no longer fire T9 by themselves.
- (R2b) Items 81–88 are recorded at J1b. Items 89–90 are ruled and await recording (`:152-155`).
- (R2) DEC-050 is still OPEN at `docs/design-v2/DECISIONS.md:83`, although DEC-149 and DEC-194 answer it (REG-P1-R2-6). (R2b) Item 85 rules that the records PR updates DEC-050, DEC-075, DEC-044 and DEC-056; T9 stands until that PR merges.
- DEC-087, OPEN: the thresholds and timeouts.
- DEC-088, OPEN: the seam set.
- DEC-090, OPEN: the splash budget through the handoff.
- DEC-094, OPEN: no touch-target exemptions.
- Non-legal entries may be ruled by the orchestrator under DEC-142. DEC-050 is the owner's.

## 9. THE COUNTER-CASE
- **The argument (carried):** B1 is lab-only and runs on fakes; no person's data is requested, so no s.11 duty and no truth duty attaches to anything P1 shows now.
  - What it must overcome:
    - The cutover is the same code, fed real ports, and the owner's ruling 12 lets a page into navigation only with final approved text in every regulated slot.
    - So the strings are written now for the moment they become live.
    - The duties above are design constraints today and binding at the cutover.
- **(R2) The argument (REG-P1-R2-2):** "close" in ordinary speech means swiping the app away, and most people who want to retry will do that, so the line is true enough.
  - What it must overcome:
    - Close on the blocked screen is the app's own control, and it does what Back does;
    - [AND-12] makes Back the same as Home on Android 12 and above;
    - a line that tells the person their own Close button resets, when it does not, is a statement about "השימוש שניתן לעשות … בשירות" ([IL-CPL] s.2(א)(4), REG-262 open on whether a free app is a transaction).
  - (R2b) Moot: item 81 made the machine reset on leaving.
- **(R2) The argument against item 79's basis, at EU grade only (item 49):** the age check would rest better on a legal obligation or a legitimate interest than on consent. GDPR Art. 7(4), with recital 43, presumes consent is not freely given where a service is made conditional on it, and the age step is a condition of use.
  - What it must overcome: Israeli law carries no such presumption (the owner's own framing of item 21, `DEC-194.md:62`). [IL-PPA-AGE] ¶34 contemplates consent where assurance rests on it. The owner chose consent knowingly (item 79). This is a note for a future EU version, not a v1 exposure.
- **(R2b) The argument for the deferral (REG-P1-R2b-1):** item 81's purpose is the next person on a shared phone. A person looking at Google's chooser has not left, so reading "background" as "leaving" is the ruling's own sense, and a literal reading would make sign-in impossible: every chooser would reset the pass it needs.
  - What it must overcome: the owner was asked about the one other background cause (item 88) and chose to remove it rather than exempt it. The residual leave from inside the chooser is exactly the harm item 81 named. A reading that keeps a pass across a real leave is his to accept, not the build's.
- **(R2b) The argument against a policy-update duty (P1-Q8):** the policy is published at its hosted address, which the reader names. Whoever wants the current text can read it, and the bundled copy is labelled with its version and date.
  - What it must overcome: s.11's notice ties to each request for data, and a returning user signs in again (ruling 2). If the bundled text is the only text the sign-in screen offers, an outdated copy is what the person is told at that request. At EU grade, Art. 13(3) asks for information before any further processing for a new purpose.

## 10. UNRETRIEVED
- The official PPL consolidation after Amendment 13. It would settle s.11's exact items. Open the Knesset PDF in a browser and search "פניה לאדם".
- Railway's log retention period. It would settle what the deletion leaves behind. The owner reads the Railway plan page.
- (R2) [IL-PPA-CONSENT], the gov.il page `consent-2026` (403 on 2026-11-24 and 2026-11-26). It would settle three things: consent as the basis for an age check, conditioning a service on consent, and withdrawal (P1-Q6). Open it in a browser from an Israeli connection. (R2b) It would also settle whether withdrawal through account deletion meets the Authority's position.
- (R2) [IL-PPA-AGE], verbatim and with its final status. It would settle ¶34 for item 79. gov.il, the age-assurance PDF in a browser.
- (R2) Emulator and real-activity evidence of which close actions end the process (REG-P1-R2-2). This is a fact, not a source: a capture on API 30, 34 and 36, owed at the cutover's G11e. (R2b) Now the six runs (`:632-639`) plus REG-P1-R2b-1's seventh.
- (R2b) The WP260 paragraphs on changes to the information and on its accessibility. They would settle the EU-grade notice duty for a policy update (P1-Q8) and for selectable-text links (G5 question b). edpb.europa.eu.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
(R2) P1-Q3 to P1-Q6 and REG-P1-R2-6. Their Hebrew text is in the covering note's questions 1 to 5. (R2b) All answered by items 81–85. Open now: P1-Q7 and P1-Q8, the covering note's questions 1 and 2 at J2.

## 12. WHAT I AM NOT SAYING
- Not that P1 is compliant.
- Not that the UK or EU rules "do not apply". On the owner's stated fact they have no market in v1, and he chose EU grade.
- Not that "Your account was deleted." is approved. It is a proposal for M4.
- (R2) Not that item 76's line is false. On API 31 and above it may be false for Back, Close and Home, and the evidence decides that.
- (R2) Not that consent is the wrong basis for the age step. Item 79 is the owner's ruling, and §9 states what it must overcome at EU grade only.
- (R2) None of the age proposals is approved text.
- (R2b) Not that the chooser deferral is unfaithful to item 81. It is a reading he has not made.
- (R2b) Not that a bundled policy breaks s.11. The duty attaches to its truth at each request, and P1-Q8 is how that truth is kept.
=== END P1 brief-regulatory ===

=== BEGIN P11 brief-regulatory ===
# P11 · Sign-in: regulatory G1 brief, round 2
(R2b) Input SHA ffc07a83436946ab6869fdee4f29a8140199e360 (J2; at I: 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · (R2b) charter R2b at J1b 2b1d03a, read at J2 · prepares, never decides; the owner decides in counsel's place (DEC-190).
(R2) Scope: the `signIn` route only (P11 charter §1 `:13`). The age step, round 1's §4a, is now P1's brief §4b.

## R2 · Disposition of round-1 items
| Item | Status | Closed by, or what remains |
|---|---|---|
| P11-Q1, the pivot (16–17) | CLOSED | item 70: a line for everyone, `signIn.parental`, required (charter §3 `:106`, §6 `:156`). It is round 1's branch C, as a line and not a checkbox |
| P11-Q2 = F-R1 | CLOSED | item 78; P1's `age.controller` |
| P11-Q3 = O-1 | CLOSED | item 68; P1 charter `:277` |
| P11-Q4 = F-R4 | CLOSED | item 69; charter C7 `:51`, LG-B1-1 `:74-75` |
| P11-Q5 (Railway region; Sentry content) | STILL OPEN (fact) | the database is now stated as Sydney with no backup (item 43; charter `:153`). (R2b) CLOSED by fact: DEC-194 Round 13 (`DEC-194.md:194`); charter §6 `:244` |
| P11-Q6 (the mistake reply) | CLOSED, moved | item 76; its truth is REG-P1-R2-2 |
| §4a, the age step | MOVED to P1 §4b | — |
| P11-S-M1 (i)–(vii), the first layer | CLOSED in charter | §6 `:152-155`. (iv) stays truth-gated on P11-Q5 |
| P11-S-M2 (links; DEC-186 URL) | CLOSED in charter [CUTOVER-BLOCKING] | `:113`; `legalLinks.test.ts` pins the two equal |
| P11-S-M3 (separate terms box; version and time) | CLOSED in charter [CUTOVER-BLOCKING] | `:107`, LG-B1-1 `:73` |
| P11-S-M4 ("keeps") | CLOSED in charter | `:152`. The `configure` pin (`:50`) leaves the library's default scopes, so whether the ID token carries `picture` stays UNVERIFIED; "keeps" is true either way |
| P11-S-M5 (avatarUrl, push tokens, declarations) | STILL OPEN [CUTOVER-BLOCKING] | BE-277 (b) purge and BE-278 (c) named at `:78`, `:80` |
| P11-S-M6 (no v2 account without the fields) | CLOSED in charter [CUTOVER-BLOCKING] | `REQUIRE_SIGNUP_ATTESTATION` `:77`; BE-256 for `/signup` and `/login` `:95` |
| P11-S-M7, P11-S-N1 to N4 | STILL OPEN (standing rules) | — |
| G5 P11-4, P11-5, P11-6 | CLOSED in charter | `:152-154` |
| G5 P11-7 (`signIn.parental` slot) | CHANGED | item 70: required, not collapsible; budget EN ≤ 90, HE ≤ 100 |
| G5 P11-9 (Hebrew twins) | CLOSED | item 73; `:113`, `:148` |
| G5 P11-10 (key names) | CLOSED in charter | `signIn.terms.label`, `TERMS_OF_USE_*` (`:107-108`); the spec re-cut is owed |

(R2b) The line references in the table above are to the R2 charter at G, as they stood at I. R2b references below are at J2.

## (R2b) Disposition of round-2 findings
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P11-R2-1 (item 80's record) | CLOSED | items 80, 83, 86, 87 and 90. C7 `:69-74`, `:81`; LG-B1-1 `:111-123`, `:130-141`; G7 on MongoMemoryServer with raw reads `:143-163`. Fix (b)'s "409 like terms" is `age_consent_mismatch` `:113-116`; (g) deletion `:139`, `:162` |
| REG-P11-R2-2 (the "keeps" list once recording is on) | CLOSED in charter | §6 `:242`, with my proposal as the starting text |
| REG-P11-R2-3 (`signIn.parental` guard) | CLOSED | §3 `:181` |

## R2 · New findings
- **REG-P11-R2-1 · item 80; T4; J4, J12, J13; owner (c) · P1 · cutover-binding, not lab-blocking** (R2b: CLOSED)
  - The problem: LG-B1-1 records `ageAttestation{over16:true, at}` and echoes `{over16:true}` (charter `:74`, `:85`). Item 80 (`DEC-194.md:190`) requires a full consent record on the account: purpose, text version, language and text hash.
  - `backend/app/models/ConsentRecord.js:16-19` allows only the purpose `health_biometric_processing` and has no text-hash field, so either a new purpose or a new path is a reviewed schema change.
  - Fix:
    - (a) The exchange carries the age consent's version, language and text hash with the attestation.
    - (b) The server holds the age-consent version constant (null until M4) beside `TERMS_VERSION` in `config/terms.js`. It refuses an unknown or mismatched version with 409, exactly as it refuses terms (`:72`).
    - (c) It records purpose, version, language, hash and a server `at`.
    - (d) The echo-and-refuse rule (`:52`) extends to it.
    - (e) The G7 contract test (`:82-89`) adds an equal case, a mismatch case and an off case.
    - (f) The export (`userDataExport.js`) and `docs/PRIVACY_DECLARATIONS.md` add it.
    - (g) Account deletion erases it.
  - The month and the year are still never accepted (`:76`).
- **REG-P11-R2-2 · [IL-PPL] s.11; REG-217 · P2** (R2b: CLOSED in charter)
  - The problem: once recording is on, `firstLayer.who`'s "keeps" list (`:152`) names the Google name, email and account ID only. The account then also keeps the terms acceptance (version and time, item 33) and the age consent record (item 80).
  - Fix: a truth-gated clause, approved with the switches (item 69).
    - EN: "…and, from when you sign in, the terms version you accepted and your age check's yes-or-no".
    - HE: "…ומרגע הכניסה גם את גרסת תנאי השימוש שקיבלת ואת תוצאת הכן או לא של בדיקת הגיל".
  - Alternatively, P1's `age.notice` carries the age half (REG-P1-R2-4).
- **REG-P11-R2-3 · item 70; ruling 5; [IL-CAP] s.4 · P2 (a guard on the wording)** (R2b: CLOSED)
  - `signIn.parental` names 18, never 16 (ruling 5 dropped the 16+ line from this screen).
  - It is a statement of a condition. It is never phrased as a representation the person makes, and never implies that Kokonada checks for a parent's consent.
  - It is never joined to the terms box (P11-S-N1).

## (R2b) New findings
- **REG-P11-R2b-1 · items 31, 33, 88 and 89; REG-217 · P2**
  - The problem: the terms are read in the reader from the bundled document (`:183`), while the exchange sends `TERMS_VERSION` (`:106-107`). `shadow.termsVersionParity` (`:90`) keeps the client and server constants equal, but nothing ties the bundled terms document's own version to `TERMS_VERSION`. Without that tie, a person can accept a version they were not shown.
  - Fix: a pin that the bundled terms document's version (shown at its top, P1 §7 `:511`) equals `TERMS_VERSION` in each language, and that the bundled policy's version equals the version the hosted page publishes. It joins `shadow.termsVersionParity` or sits beside it.
- **REG-P11-R2b-2 · [IL-PPL] s.11 (recipients); REG-217 · P2**
  - The problem: the checked fact (`DEC-194.md:194`) is that Sentry runs with `sendDefaultPii: false`, events are scrubbed by `beforeSend`, and `setUser` is never called (`backend/app/config/sentry.js`). If no sign-in datum reaches Sentry, then "error-report providers process it", in a line about the sign-in data, claims more than is true.
  - Fix: a check, the session's to make, that no sign-in field reaches Sentry: request bodies, headers and breadcrumbs on `/api/auth/google`. If none does, `firstLayer.use` drops error reports, and the policy names Sentry for technical data. If one does, the line names it with its place (event data in Frankfurt, metadata in the US, per DEC-190's facts).
- **REG-P11-R2b-3 · items 86, 87 and 90; owner (c) · P2 (a note for the first version bump, not M4)**
  - Under item 86 the record is written once and never overwritten (`:121`). Each later sign-in asks again and ticks again (ruling 2) and is checked against the current hash (item 87), but only the first text is stored. After a material change to the age texts, the stored record proves only the earlier version.
  - The charter already makes any server version bump wait for a forced-update path, with the old-version window an owner (c) question (`:132`). This note joins that question: whether a material change also rewrites the record.

## 0. Sources (status)
- **[IL-PPL] s.11.** REG-252 itemises the notice:
  - whether giving the data is a legal duty or depends on consent;
  - the purpose;
  - the controller's name and contact details;
  - to whom the data is transferred, and for what purposes;
  - the rights of access (s.13) and correction (s.14).

  Its opening reads: "פניה לאדם לקבלת מידע אישי לשם עיבודו במאגר מידע תלווה בהודעה שיצויינו בה". REPRODUCTION (Nevo, 2026-09-29). The official text after Amendment 13 is UNRETRIEVED (the Knesset PDF fetched 2026-11-26 is not machine-readable here).
- (R2) [IL-PPA-AGE], [EU-EDPB-AGE] and [US-FTC-FAQ]: moved to P1's brief with the age step.
- [IL-PPA-CONSENT] the Authority's consent paper: UNRETRIEVED. (R2) 403 on 2026-11-24 and on 2026-11-26 (`gov.il/he/pages/consent-2026`).
- [IL-CAP] Legal Capacity and Guardianship Law 5722-1962. Nevo law00/70325.htm, version 19-01-2026, REPRODUCTION, fetched 2026-11-26.
  - s.3: "אדם שלא מלאו לו 18 שנה הוא קטין; אדם שמלאו לו 18 שנה הוא בגיר."
  - s.4: "פעולה משפטית של קטין טעונה הסכמת נציגו; ההסכמה יכולה להינתן מראש או למפרע לפעולה מסויימת או לסוג מסויים של פעולות."
  - s.6: "פעולה משפטית של קטין שדרכם של קטינים בגילו לעשות כמוה, וכן פעולה משפטית בין קטין לבין אדם שלא ידע ולא היה עליו לדעת שהוא קטין, אינה ניתנת לביטול כאמור בסעיף 5, אף שנעשתה שלא בהסכמת נציגו, אלא אם היה בה משום נזק של ממש לקטין או לרכושו."
- [IL-CPL] s.2(א) and item (4). REPRODUCTION, fetched 2026-11-26 (as in P1).
- [IL-TRF] the Transfer of Data to Databases Abroad Regulations 2001, reg. 2(4) and reg. 3 (OD-11): not re-fetched, so UNRETRIEVED today.
- [IL-ACC] Service accessibility regulations 35, 35ג and 35ה: REPRODUCTION (REG-261). IS 5568 is UNRETRIEVED (a paid standard).
- [EU-GDPR] Arts. 7(2), 8(1), 12(1), 13(1)(a)(c)(e)(f) and 13(2). RETRIEVED (OJ) 2026-11-24, not re-fetched.
- [EU-WP260] ¶35 and ¶36 with fn 29 (the layered first layer). RETRIEVED 2026-11-24.
- (R2b) [FACT-INFRA] the production backend's region and Sentry settings, as the session checked them on 2026-11-26 and DEC-194 Round 13 records them (`DEC-194.md:194`). This is a fact, not a source of law. I have not re-verified it.

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27):
  - [IL-PPL] with Amendment 13 has been in force since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED);
  - [IL-CAP], [IL-CPL] and [IL-ACC] are in force;
  - [IL-PPA-CONSENT] is final guidance (per commentary; its text is UNRETRIEVED).
- **EU, by choice** (item 49): GDPR has applied since 25 May 2018.
- **US, not a v1 market:** COPPA and the FTC FAQ are current. California AB 1043 is operative from 1 Jan 2027 (REG-240). Texas SB 2420 is enforceable pending appeal, after SCOTUS 25A1390 (6 Jul 2026, RETRIEVED 11-24; REG-241). Ruling 4 asks to revisit the block before any US launch.
- **The product's calendar:**
  - Policy v1 describes the v2 interface; the owner approves it with all copy at M4 (about 2026-12-18).
  - It goes live just before the cutover merge and takes effect right after it (item 25).
  - Every publication gate closes before the cutover merges (DEC-192 ruling 14).
  - (R2) `termsVersion` and `ageAttestation` are sent and recorded only from M4 (item 69). `REQUIRE_SIGNUP_ATTESTATION` flips in the cutover PR (`:77`).
  - (R2b) `ageConsent` with them, and `AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES` flip in the same M4 PR (`:112`). The bundled documents arrive with the held branch (items 88 and 89).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11 (notice), ss.13–14 (rights) | a request for personal data for a database: sign-in, and (R2) the terms record and the age consent record once recording is on | REPRODUCTION; official UNRETRIEVED |
| IL | Legal Capacity Law ss.3–6 | the terms of use as a minor's legal act (16–17); (R2) `signIn.parental` (item 70) | REPRODUCTION |
| IL | PPA consent paper | bundling; minors | UNRETRIEVED |
| IL | Consumer Protection Law s.2 | misleading statements about use, benefit or risk; (R2b) the rate-limit wait (F-WAIT) | REPRODUCTION |
| IL | Transfer regulations 2001 | storage outside Israel (Atlas Sydney, the US providers); (R2b) hosting in the US (`sfo`) | UNRETRIEVED today |
| IL | Accessibility regulation 35 / IS 5568 | the app as a service | REPRODUCTION / UNRETRIEVED |
| EU, by choice | GDPR Arts. 7, 8, 12, 13; WP260 | Art. 3(2): no EU user (item 27) | RETRIEVED 11-24 |

Findings for the owner:
- "Israel only" rests on hand distribution: there is no Play account and no country list (item 29).
- The policy's controller name must match the Play account once it exists (item 29).

## 3. THE PIVOT
- (R2) Round 1's pivot (16–17) is closed by item 70.
- (R2) The remaining pivot is factual:
  - **Where does sign-in data go: Railway's region, and whether Sentry events carry the email or the uid?**
  - That fact decides whether `firstLayer.use`'s recipients line ("in ⟦the countries policy v1 names⟧") is true (P11-Q5).
  - (R2b) Settled in part by the checked fact: hosting is in the US, and Sentry gets no id or email. What remains is whether any sign-in field reaches Sentry at all (REG-P11-R2b-2).
- Downstream: REG-263 (a 16- or 17-year-old's consent to health data) is P5's. Item 70's line does not settle it.

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now; for the copy, at the cutover)

### 4a. (R2) The age step
Moved to P1's brief §4b (P1-I B, DEC-195).

### 4b. Sign-in and the first layer
At Y:
- sign-in writes a User with ssoProvider, ssoId, email and displayName (`backend/app/controllers/authController.js:62-68`), and an Identity with the email and lastLoginAt (`:82-86`);
- the mobile client gets a token pair (`:90-97`);
- `picture` is never read (`:22`).

MUST
- P11-S-M1 ([IL-PPL] s.11; GDPR Art. 13(1)(a)(c)(e)(f), by choice; [EU-WP260] ¶36 with fn 29; REG-252, REG-044, REG-201): above the Google button, before the tap, the first layer gives:
  - (i) the controller, "Kokonada, operated by ⟦his full name⟧", in Latin and Hebrew script (item 28), and the contact privacy@kokonada.com (item 22);
  - (ii) what is kept: the Google name, email address and Google account ID; (R2) and, once recording is on, the terms acceptance and the age consent record (REG-P11-R2-2);
  - (iii) the purpose: to create and protect the account;
  - (iv) the recipients by category, with where they store data: hosting, database (Sydney, no backup, item 43), error reports and email (P11-Q5). (R2b) Hosting in the US (`sfo`). Error reports only per REG-P11-R2b-2. Email (Gmail) in the US;
  - (v) the rights to see and correct the data (ss.13, 14), and deletion, which the app offers through DELETE `/api/auth/account` (`backend/app/routes/auth.js:22`);
  - (vi) voluntariness and the result of refusing: no law requires it, and there is no Kokonada without an account;
  - (vii) the AI line of item 38, as the most impactful processing, word for word the same constant as P10 uses. (R2) `legal.aiDisclosure.short`, bound (charter `:153`); v1 keeps its own line until the cutover (item 77).
- (R2, new) P11-S-M1b (item 70; [IL-CAP] s.4): `signIn.parental`, for everyone, required, between the first layer and the terms row, under REG-P11-R2-3's guard.
- P11-S-M2 (REG-048):
  - the "Privacy policy" link and, from the cutover, the "Terms of use" link (item 30) sit next to the first layer;
  - both open the hosted pages of policy v1 and terms v1.
  - [CUTOVER-BLOCKING] At Y, `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6` hold `https://kokonada.github.io/privacy/`. DEC-186 moved the policy to `https://kokonada.com/privacy/`. Both files change together, under J18 and (c).
  - (R2) Hebrew twins for `PRIVACY_POLICY_*` and `TERMS_OF_USE_*` (item 73).
  - (R2b) CHANGED by items 88 and 89: both open P1's in-app reader over the bundled, approved documents of policy v1 and terms v1, never `openURL` (`:183`, `:188`). The hosted address stays the store's and the OAuth consent screen's, so the DEC-186 change still binds. Whether the in-app copy meets Google's link duties is compliance's G5 question (`:226`).
- P11-S-M3 (items 30, 31 and 33): a separate terms checkbox.
  - It is unticked by default.
  - It must be ticked before the Google step starts.
  - Its label names only the terms of use.
  - The terms are openable before ticking. (R2b) In the reader, which keeps the tick (`:182`).
  - The terms version and the acceptance time are stored with the account (T4, owner (c)).
  - (R2b) The version accepted is the version the reader showed (REG-P11-R2b-1).
- P11-S-M4 (REG-217): "keeps", not "receives". The Google ID token may carry a `picture` claim that the backend discards (`authController.js:22`), so "Kokonada receives your name, email, ID" would leave that out.
  - Whether the client asks for the `profile` scope is UNVERIFIED. (R2) The `configure` pin leaves the library's defaults in charge.
- P11-S-M5 (ruling 44; REG-217):
  - before publication the owner's stored avatarUrl and push tokens are deleted, under a class (b) plan;
  - `docs/PRIVACY_DECLARATIONS.md:50` and the export field (`backend/app/services/privacy/userDataExport.js:56`) are reconciled. [CUTOVER-BLOCKING]
- P11-S-M6 (rulings 1 and 33): the server must not create a v2 account that skips the age step or the terms record. At Y:
  - POST `/api/auth/signup` and `/login` (`backend/app/routes/auth.js:15-16`) create accounts with neither;
  - `/google` accepts no attestation and no terms.
  - Making both required at the cutover is T4 and owner (c). (R2) The charter now does it (`:77`, `:95`).
- (R2, new) P11-S-M6b (item 80): the age consent is recorded as a full consent record (REG-P11-R2-1). [CUTOVER-BLOCKING] (R2b) Written once (items 86 and 90); the server refuses a hash other than the approved one (item 87); refusals write nothing (`:124-128`).
- P11-S-M7 (OD-11, item 40):
  - the first layer makes no claim about written undertakings by providers;
  - a transfer statement says only where the data is stored.
- (R2b, new) P11-S-M8 (REG-217; [IL-CPL] s.2(א)): no copy promises a shorter wait than the server's (F-WAIT; `:261`).

MUST NOT
- P11-S-N1 (REG-035; GDPR Art. 7(2), by choice; [IL-PPA-CONSENT] UNRETRIEVED):
  - the terms checkbox never bundles acceptance of the privacy policy, health consent, or any other consent; (R2) that includes the age consent and the parental line;
  - sign-in is never consent to health processing.
- P11-S-N2: the Google tap never counts as acceptance of the terms.
- P11-S-N3 (REG-070, REG-075, REG-262): the tagline makes no health-effect, calming or therapeutic claim.
- P11-S-N4 (DEC-104):
  - the Google button's label is never translated;
  - the image is never altered (the compliance rules).

OPEN (all the owner's)
- P11-Q5, a fact: Railway's region, and whether Sentry events carry sign-in data (DEC-190 facts: Sentry event data in Frankfurt, its metadata in the US; Atlas in Sydney; Gmail in the US). Covering note question 6. (R2b) Closed by the checked fact. Its remainder is REG-P11-R2b-2, a fact for the session.
- (R2) P11-Q1 to P11-Q4 and P11-Q6 are closed (items 70, 78, 68, 69 and 76).
- (R2b) The chooser deferral that P11 §7 `:257` relies on is P1-Q7 (P1's brief).

## 5. BRANCH MAP
- (R2) **The round-1 pivot:** item 70 took branch C as a line for everyone, kept binary. Branches A and B are not taken. Branch C's consequences hold: the line must not bundle with the terms (P11-S-N1), and it is a line, not a checkbox.
- (R2) **P11-Q5:**
  - Railway in the US: the recipients line names the US for hosting.
  - Railway in the EU: it names the EU.
  - Unknown: the slot stays `proposed` and the cutover's (c) cannot approve it.
  - (R2b) The US branch is the one taken (`sfo`).
- (R2) **Item 80's record (REG-P11-R2-1):**
  - ConsentRecord with a new purpose: the health-consent readers filter by purpose (`ConsentRecord.latestFor`), and the architect confirms no reader is unfiltered;
  - a User subdocument: the export and the deletion paths must name it.
  - Either way, the fields are the same four plus `at`.
  - (R2b) Ruled: a User subdocument (item 86). The export (`:140`) and deletion (`:139`) name it.
- (R2b) **REG-P11-R2b-2:**
  - no sign-in field reaches Sentry: drop error reports from `use`;
  - one does: name it with its place.
- **Attaches in every branch:** §4b.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
Each "R" key below is a heldCopy slot on F3-B, with the text approved at M4.

| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| (R2) the `age.*` keys and `legal.privacyContact` | moved to P1's table | — | — |
| `signIn.notice.firstLayer.who`, `.use`, `.choice` | s.11; Art. 13 (by choice) | R, required, never collapses | yes |
| ⟦controller⟧ = "Kokonada, operated by ⟦his full name⟧" (item 28) | s.11 controller | R | yes |
| `signIn.terms.label` and the `TERMS_OF_USE_*` constants | the terms (items 30, 31) | R | yes |
| (R2) `signIn.parental` | [IL-CAP] s.4; item 70 | R, required; budget EN ≤ 90, HE ≤ 100 | yes |
| `signIn.tagline` | truth (REG-070, REG-262; DAN-135) | R, collapsible | yes |
| `legal.aiDisclosure.short` (bound) | item 38 | R (P10's key, shared) | yes |
| `PRIVACY_POLICY_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED` | a provider-required and store-required link (REG-048) | bound, J18; (R2) Hebrew twins | yes (the URL changes) |
| `signIn.google.a11y` "Sign in with Google" | provider-required | locked | yes |
| `signIn.error.*`, `signIn.busy`, (R2) `signIn.terms.openFailed` | none found | N | no |
| (R2b) `signIn.error.termsOutdated`, `signIn.error.attestationRequired` | a truth duty only: "this version cannot sign in; update it" names no legal fact. The class N is confirmed, provided neither claims the terms changed, because `recording_off` and `age_consent_mismatch` map to the same kind (`:85`) | N | listed as N |
| (R2b) the terms hint (the Well's text while the box is unticked) | none found, provided it never implies that pressing anything accepts the terms (P11-S-N2) | N | no |
| (R2b) `signIn.terms.openFailed` | retired (`:237`, `:251`) | — | — |
| (R2b) the bundled terms and policy | items 88 and 89 | R, J18, (c), P1's gate | yes |

PROPOSALS, none approved, all for M4 (EN / HE):
- `firstLayer.who`
  - EN: "Responsible for your data: Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account." (R2) Plus REG-P11-R2-2's clause once recording is on.
  - HE: "האחראית על המידע שלך: Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com. בכניסה Kokonada שומרת את השם, כתובת האימייל ומזהה החשבון שלך ב-Google, כדי ליצור את החשבון שלך ולהגן עליו."
- `firstLayer.use`
  - EN: "Kokonada's hosting, database, error-report and email providers process it only to run Kokonada, in ⟦the countries policy v1 names⟧. ⟦the item-38 AI line, verbatim⟧"
  - HE: "ספקי האחסון, מסד הנתונים, דיווחי התקלות והדואר של Kokonada מעבדים אותו רק כדי להפעיל את Kokonada, ב⟦המדינות שבמדיניות גרסה 1⟧. ⟦שורת ה-AI של סעיף 38, מילה במילה⟧"
  - (R2b) On the checked fact, if REG-P11-R2b-2 finds no sign-in field in Sentry:
    - EN: "Kokonada's hosting, database and email providers process it only to run Kokonada, in the United States and Australia. ⟦the item-38 AI line, verbatim⟧"
    - HE: "ספקי האחסון, מסד הנתונים והדואר של Kokonada מעבדים אותו רק כדי להפעיל את Kokonada, בארצות הברית ובאוסטרליה. ⟦שורת ה-AI של סעיף 38, מילה במילה⟧"
- `firstLayer.choice`
  - EN: "Signing in is your choice and no law requires it, but Kokonada can't be used without an account. You can ask to see, correct or delete your data; the privacy policy explains how."
  - HE: "הכניסה היא לבחירתך ואין חובה חוקית לבצע אותה, אבל בלי חשבון אי אפשר להשתמש ב-Kokonada. אפשר לבקש לעיין במידע שלך, לתקן אותו או למחוק אותו; מדיניות הפרטיות מסבירה איך."
- (R2) `signIn.parental`
  - EN: "If you are under 18, use Kokonada with a parent's consent."
  - HE: "מי שמתחת לגיל 18 משתמש/ת ב-Kokonada בהסכמת הורה."
- `signIn.terms.label`
  - EN: "I accept the Terms of use."
  - HE: "אני מקבל/ת את תנאי השימוש."
- `signIn.links.terms` (the `TERMS_OF_USE_LABEL` constant)
  - EN: "Terms of use"
  - HE: "תנאי השימוש"
- (R2, carried from G5) `signIn.terms.openFailed`
  - EN: "We couldn't open a browser. The terms are at:"
  - HE: "לא הצלחנו לפתוח דפדפן. תנאי השימוש נמצאים בכתובת:"
  - (R2b) Withdrawn: the key is retired (item 89).
- (R2b) `signIn.error.termsOutdated`
  - EN: "This version of Kokonada can't sign you in. Update the app, then try again."
  - HE: "הגרסה הזו של Kokonada לא יכולה להכניס אותך. צריך לעדכן את האפליקציה ולנסות שוב."

(R2) The first layer now totals about 730 EN and 800 HE characters (charter `:153`), plus `signIn.parental`. Re-cutting it is the designer's.

## 7. LOCKED STRINGS
- "Sign in with Google" (DEC-104), never translated (DEC-051).
- "Kokonada" (the wordmark).
- privacy@kokonada.com (item 22).
- The controller line's shape, "Kokonada, operated by ⟦his full name⟧", in Latin and Hebrew script, with no postal address (item 28).
- `PRIVACY_POLICY_LABEL` "Privacy policy", `PRIVACY_POLICY_HINT` "Opens in your browser", `PRIVACY_POLICY_OPEN_FAILED` "We couldn’t open a browser. It’s at:" (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`). (R2) The Hebrew twins are added on the held branch (item 73). (R2b) On v2 surfaces the hint and the open-failed string are unused; v1 keeps them until the cutover (P1 §7 `:517`).
- The AI line's content (item 38). Its wording is not locked until M4.

## 8. T9: open DECs and unrecorded rulings P11 presumes
- (R2) Recorded at I in DEC-194: rulings 1–6; items 22, 26, 28, 30–33, 38, 43, 44, 49 and 66–80. DEC-194 refines DEC-190's OD-15 by item 38, so the contradiction is closed.
- (R2b) Items 81–88 are recorded at J1b. Items 89 and 90, which this page's reader and its write rule presume (`:120`, `:183`), await recording (P1 §0.8 `:152-155`).
- (R2) Still OPEN in the index although answered: DEC-044 (`DECISIONS.md:77`; DEC-147 interim, item 28) and DEC-056 (DEC-148, item 26). Covering note question 5. (R2b) Item 85: the records PR points them at their interim rulings, under (c) at its merge.
- DEC-149 and DEC-104 are DECIDED.

## 9. THE COUNTER-CASE
- **The argument (16–17, carried; now about item 70's line):** under [IL-CAP] s.6, signing up for a free music app is "פעולה … שדרכם של קטינים בגילו לעשות כמוה". Such an act cannot be voided for lack of a parent's consent unless it causes "נזק של ממש". On that reading, a binary attestation and a statement in the terms are enough. (R2) The owner chose a visible line as well.
  - What it must overcome:
    - s.6 shields the act from voiding; it does not make the representative's consent under s.4 unnecessary;
    - s.6's second limb ("לא ידע ולא היה עליו לדעת") is weak, because Kokonada asks for month and year and could compute the age;
    - processing health data under the health consent is a separate act, which is REG-263's question.
    - (R2) The line tells 16- and 17-year-olds about the condition. It does not record that a parent consented.
- **The argument (the first layer):** s.11 can be met by a linked policy (layering), so the rights and voluntariness need not be on screen.
  - What it must overcome: s.11's "תלווה בהודעה" ties the notice to the request itself; the owner already ruled the items onto the first layer.
- **The argument (postal address):** none is needed. What it must overcome, at EU grade: WP260 favours several channels of contact. The owner ruled none (item 28).
- **(R2b) The argument (an in-app copy instead of the hosted page):** the reader is the same approved text, needs no network, and keeps the age state, so it serves the person better than a browser.
  - What it must overcome: Google's sign-in and OAuth terms and Play's policy name a hosted address (compliance's G5 question). An installed copy can fall behind the published one (P1-Q8). The version shown at the top is what keeps it honest.

## 10. UNRETRIEVED
- The PPL consolidated after Amendment 13. It would settle s.11's statutory items, including whether "the result of refusing" is statutory. Open the Knesset PDF in a browser.
- [IL-PPA-CONSENT]. It would settle bundling of the terms with consent, and minors. (R2) `gov.il/he/pages/consent-2026`, from an Israeli connection (403 twice).
- The Authority's AI guidance. It would settle what is expected of the AI line in Israel. gov.il.
- [IL-TRF] reg. 2(4) and reg. 3. It would settle the transfer sentence. Nevo or gov.il. (R2b) It now bears on hosting in the US as well as on Atlas in Sydney.
- IS 5568. It would settle the fields and the checkbox. The Standards Institution (paid).
- EDPB Guidelines 05/2020 §7.1 and 2/2019 ¶26. They would settle consent by children and the contract basis. edpb.europa.eu.
- Policy v1 and terms v1, which do not exist yet. They would settle every cross-reference in the first layer. They are drafted for M4.
- (R2b) Sentry's own event payload for `/api/auth/google`. It would settle REG-P11-R2b-2. The session inspects a scrubbed test event in Sentry, or the `beforeSend` code path, without quoting values.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
(R2) P11-Q5 (covering note question 6) and REG-P11-R2-1's storage shape, which is the architect's and goes to the owner's (c) on the PR. Covering note question 3 decides the hash. (R2b) All answered: P11-Q5 by the checked fact, the storage shape by item 86, the hash by item 83. Open on this page: the chooser deferral (P1-Q7) and policy updates (P1-Q8), the covering note's questions 1 and 2 at J2. REG-P11-R2b-3 waits for the first version bump.

## 12. WHAT I AM NOT SAYING
- Not that item 70's line makes the use of the app by 16- and 17-year-olds lawful, or unlawful.
- Not that the first layer meets s.11.
- Not that GDPR does not apply: no market of v1 is in the EU on the owner's fact, and he chose EU grade.
- None of the proposals is approved text.
- (R2b) Not that an in-app copy meets Google's or Play's link duties. That is compliance's question.
- (R2b) Not that Sentry receives no personal data. The checked fact covers the id and the email; REG-P11-R2b-2 covers the rest.
=== END P11 brief-regulatory ===

VERDICT: BRIEFED @ ffc07a83436946ab6869fdee4f29a8140199e360

Open HALTs by page (regulatory-researcher): P1 none · P12 none · P11 none · P10 none.