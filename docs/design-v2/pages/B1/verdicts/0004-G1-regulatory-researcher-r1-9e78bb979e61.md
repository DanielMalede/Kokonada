Covering note (outside the page markers)

Changes since my 11-24 draft, which I am updating against Y = ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 rather than rewriting:
1. #310 is at Y. `backend/app/controllers/authController.js:22` no longer reads Google's `picture`, and `:67` stores no avatarUrl. So the first layer no longer names the picture (ruling 6's "until it lands" has run out).
   - Residue 1: `publicUser` still returns the key (`:38`).
   - Residue 2: the export still carries it (`backend/app/services/privacy/userDataExport.js:56`).
   - Residue 3: `docs/PRIVACY_DECLARATIONS.md:50` still declares "Name / avatar … `avatarUrl`". That line is now false of the code for new accounts (REG-217; J12 and J18). The owner's own stored value is to be deleted before publication under a class (b) plan (item 44).
2. Items 21–63 now bind. The main ones: one consent; privacy@kokonada.com; policy v1 for Israel only; the controller line "Kokonada, operated by ⟦his full name⟧"; terms of use behind a separate checkbox, with the version and time stored; 16+, with a parent's consent under 18; Spotify dormant; the AI line (item 38).
3. Item 38 conflicts with what is recorded at Y.
   - `docs/design-v2/decisions/DEC-190.md:77` (OD-15) still says "An AI system infers your emotional state" stays.
   - `mobile/KokonadaHealth/src/legal/legalCopy.ts:15` still holds that sentence, and P10 binds it read-only.
   - Item 38 is later in time, but it is not recorded as a DEC- entry at Y. That is a T9 exposure, and it needs a DEC- entry that refines OD-15.
4. None of rulings 1–6 (the age step) or items 21–63 is a DEC- entry at Y. Among the entries they touch, DEC-050, DEC-044, DEC-056, DEC-065 and DEC-075 are OPEN, and DEC-066 is open for P10 (`docs/design-v2/DECISIONS.md:77,83,89,98,99,108`). DEC-192 records only items 7–19.
5. There is a placement fork, and I brief it wherever it lands:
   - the 11-24 charter (P1-I A) has P11 draw the age route;
   - the 11-24 spec puts it in P1 as "P1·AGE".
   The age obligations are written out in full in P11's brief; P1's brief applies them verbatim if P1 draws the screen.
6. New pivot (P11, and P1 by routing): ruling 32 (16+, with a parent's consent under 18) against rulings 2 and 3 (only a yes/no for 16+ is kept). The product cannot tell a 16- or 17-year-old from an adult.

Forks I name, for G2. Each is privacy, so each is the owner's (DEC-155):
- F-R1: does the age screen carry the controller and contact itself, or does P11's first layer name the age result before it is stored?
- F-R2: how 16–17 is handled (the pivot).
- F-R3: does an empty `reservedPlace` count under ruling 12?
- F-R4: may an age attestation or a terms acceptance be written to production at G11P before M4?
- F-R5: the AI line as a new v2 constant, or a replacement of v1's `AI_DISCLOSURE_SHORT` (J18; owner (c)).

What I could not verify today (2026-11-26):
- the Knesset consolidation PDF of the Privacy Protection Law, and the Privacy Protection Authority's age-assurance PDF: both fetched, neither machine-readable here;
- the Authority's consent paper (not retried after 11-24's 403);
- Railway's region;
- whether the client asks Google for the `profile` scope, which decides whether the ID token carries `picture` at all;
- the 13635c2 changes in `.claude/worktrees/v2-hero-lab`, which I did not read: they are layout and TalkBack, not copy.

Several registry entries I cite (REG-042, 048, 201, 252, 261, 262, 263) carry "re-verify by: 2026-11-28". When DAN-032 updates them, this verdict goes stale under page.md's staleness rule.

=== BEGIN P1 brief-regulatory ===
# P1 · Shell and system states: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · sources dated per line · prepares, never decides; under DEC-190 the owner stands where counsel would.

## 0. Sources (status)
- [IL-PPL] Protection of Privacy Law 5741-1981, s.11 (notice at a request for data), with ss.13 and 14. Amendment 13 has been in force since 14 Aug 2025.
  - The text is REPRODUCTION (Nevo, via `docs/design-v2/registry/REG-252.md:23`, retrieved 2026-09-29).
  - The official consolidation (`fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf`) was fetched on 2026-11-26 but is not machine-readable here, so it is UNRETRIEVED.
- [IL-CPL] Consumer Protection Law 5741-1981, s.2(א): "לא יעשה עוסק דבר – במעשה או במחדל, בכתב או בעל פה או בכל דרך אחרת…", and item (4): "השימוש שניתן לעשות בנכס או בשירות, התועלת שניתן להפיק מהם והסיכונים הכרוכים בהם". Nevo (law00/70305.htm, version 30-09-2026), REPRODUCTION, fetched 2026-11-26.
- [US-FTCA] 15 U.S.C. §45(a)(1). REPRODUCTION, LII (REG-217).
- [EU-WP260] WP260 rev.01 ¶35. RETRIEVED 2026-11-24, not re-fetched.
- [UK-PECR] PECR Sch. A1, inserted 5 Feb 2026. RETRIEVED 2026-11-24, not re-fetched.
- [EU-ePD] Dir. 2002/58 Art. 5(3). REPRODUCTION (REG-066); the OJ text is UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27). Every Israeli source above is in force now; none is deferred.
  - [IL-PPL] and Amendment 13 since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED).
  - [IL-CPL] is in force.
- **EU, UK, US: no market of v1.** The owner's stated fact (item 27) is that no recipient is in the EU, the UK or the US. Their texts are carried at "EU grade" by his choice (item 49), not as live exposure.
  - GDPR has applied since 25 May 2018.
  - PECR Sch. A1 since 5 Feb 2026.
- **B1's own calendar:**
  - B1 is lab-only: fakes only, and no build reaches anyone but the owner (DEC-192 ruling 6).
  - Exposure begins at the cutover (M4, about 2026-12-18), when the pages enter navigation and builds can reach testers resident in Israel.

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11, ss.13–14 | the controller's seat and the users (item 27) | REPRODUCTION; official text UNRETRIEVED |
| IL | Consumer Protection Law s.2 | a "עוסק" in a "עסקה" (whether a free service is a transaction is open: REG-262) | REPRODUCTION |
| EU, by choice | GDPR Arts. 12–13, WP260 | Art. 3(2): no EU user on item 27 | RETRIEVED 11-24 |
| UK, by choice | PECR Sch. A1 (device storage) | no UK user | RETRIEVED 11-24 |
| US, by choice | FTC Act §5 (truth) | no US user | REPRODUCTION |

Finding for the owner:
- "Israel only" is held by hand distribution. There is no Play developer account and no country list (item 29).
- No technical control limits where a build is used.

## 3. THE PIVOT
P1 draws no regulated content except one string. Its pivot is factual:
- **Is `shell.notice.accountDeleted` ever shown before the deletion it reports has finished, and does its text claim more than the deletion completes?**
- At Y, DELETE `/api/auth/account` answers 2xx only after `eraseUserChildData` and `User.deleteOne` (`backend/app/controllers/authController.js:216-238`).
- What stays elsewhere:
  - server logs at Railway, for a retention UNVERIFIED (DEC-190 facts);
  - Sentry events;
  - provider-side copies.
- Atlas M0 has no backup (DEC-190 facts).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now)
MUST
- P1-M1 (REG-217; [IL-CPL] s.2(א)(4); [EU-WP260] ¶35):
  - `accountDeleted` shows only after a 2xx DELETE (charter: `ACCOUNT_DELETED` is accepted only after a 2xx).
  - Its text states only what that 2xx completes.
  - [CUTOVER-BLOCKING: its approved text]
- P1-M2 (T1; REG-066): no log line, crash report or console line carries:
  - an age input or age result;
  - a uid, token or email;
  - a reading value.
- P1-M3 (owner ruling 2):
  - every session end clears the device copy of the age attestation (the teardown removes the single record);
  - logout makes the next sign-in ask again.
- P1-M4 (owner ruling 4): an under-16 result routes only to the blocked screen, writes nothing and sends nothing (invariant 10; QA-173).
- P1-M5 (REG-206, EU grade by item 49; [UK-PECR] Sch. A1): every device key P1 creates or purges has its storage exception on record, under DAN-032.
  - Keychain `com.kokonadahealth.session` (`mobile/KokonadaHealth/src/auth/session.ts:11`): tokens, the uid and the attestation. Sch. A1 4(2)(e)(i), strictly necessary.
  - Keychain `com.kokonadahealth.mmkvKey` (`mobile/KokonadaHealth/src/platform/mmkvBackend.ts:11`).
  - Legacy Keychain `com.kokonadahealth.jwt` (`mobile/KokonadaHealth/src/experience/profile/profileServices.ts:24`), purged at the first v2 boot.
  - MMKV `koko.onboarding.<uid>.seen`.
  - Legacy `koko.onboarding.seen` (`mobile/KokonadaHealth/src/onboarding/onboardingStore.ts:16`), purged.
- P1-M6 (REG-057): the chrome, the banner and the strip never change colour, order, wording or prominence because of an inferred state.
- P1-M7 (REG-048): the banner, the strip and the chrome rects never cover a LegalLinks row or a legal line on any page.
- P1-M8 (REG-066; DEC-030): no analytics, telemetry or crash SDK.

MUST NOT
- P1-N1 (REG-217): `accountDeleted` never says "all your data", "everything" or "permanently erased everywhere". Logs, Sentry and provider copies are outside the 2xx.
- P1-N2 (owner rulings 1 and 4): no route, notice or string says "account" to a person who has not signed in. No string says "yet", or names or hints at an age threshold.
- P1-N3: the deep-link hold never carries an age fact.

OPEN (each the owner's)
- P1-Q1 = F-R4: may the owner's G11P pass at the cutover head write an age attestation (and, under P11, a terms acceptance) to production before M4 approves the text they rest on?
- P1-Q2: does P1-J A (the attestation in memory until sign-in, then in the session record) implement ruling 2's "kept on the device … cleared at logout"? My reading only:
  - after sign-in, A meets all three clauses;
  - before sign-in it keeps the result in memory, on the device but not on disk;
  - ruling 2 does not speak to that period.

## 5. BRANCH MAP
- **P1-Q2, if A is accepted:**
  - the age notice says "on this phone" (true);
  - a process death before sign-in asks again;
  - nothing else changes.
- **P1-Q2, if the owner wants it persisted before sign-in:** a new device key written before any account exists.
  - It conflicts with the charter's "before sign-in nothing is persisted" (§0.4).
  - It needs a REG-206 entry and a teardown rule for a shared phone (RA-4).
- **The age screen's placement (P1 or P11): either way,** P11's §AGE items apply verbatim to whichever page draws it.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
| Key | Duty | Held branch (F3-B) | On the cutover (c) list |
|---|---|---|---|
| `shell.notice.accountDeleted` | a data statement (REG-217, OD-8) | yes, heldCopy, never collapses | yes |
| `shell.notice.sessionEnded` | none found | no (N) | listed as N, for completeness |
| `shell.notice.readingsRejected` | none found: it names no value, condition or state | no (N) | listed as N |
| `shell.offline.*`, `shell.unreachable.*`, `shell.ending`, `shell.error.*`, `shell.nav.*`, `shell.link.notConnected` | none found (a truth duty about connectivity, not a privacy statement) | no (N) | no |

Proposal, not approved, for the owner at M4:
- accountDeleted EN: "Your account was deleted."
- accountDeleted HE: "החשבון שלך נמחק."
- Once BE-122/BE-123's daily completion job exists (OD-8) and the 2xx can come before every part has finished, the true text adds: "If any part didn't finish, it is completed within a day." / "אם חלק כלשהו לא הסתיים, הוא יושלם תוך יום."
- At Y the 2xx is synchronous, so the short text is the one that matches.

## 7. LOCKED STRINGS
None of P1's own strings is locked. Bound read-only (J18):
- `PRIVACY_POLICY_LABEL`, `PRIVACY_POLICY_HINT`, `PRIVACY_POLICY_OPEN_FAILED` (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`), wherever P1's error fallback or chrome hosts them.

## 8. T9: open DECs and unrecorded rulings P1 presumes
- DEC-050, OPEN: the age route and its order, which rulings 1–4 rule but are unrecorded.
- DEC-087, OPEN: the thresholds and timeouts.
- DEC-088, OPEN: the seam set.
- DEC-090, OPEN: the splash budget through the handoff.
- DEC-094, OPEN: no touch-target exemptions.
- Non-legal entries may be ruled by the orchestrator under DEC-142. DEC-050 is the owner's.

## 9. THE COUNTER-CASE
- **The argument:** B1 is lab-only and runs on fakes; no person's data is requested, so no s.11 duty and no truth duty attaches to anything P1 shows now.
- **What it must overcome:**
  - The cutover is the same code, fed real ports, and the owner's ruling 12 lets a page into navigation only with final approved text in every regulated slot.
  - So the strings are written now for the moment they become live.
  - The duties above are design constraints today and binding at the cutover.

## 10. UNRETRIEVED
- The official PPL consolidation after Amendment 13. It would settle s.11's exact items. Open the Knesset PDF in a browser and search "פניה לאדם".
- Railway's log retention period. It would settle what the deletion leaves behind. The owner reads the Railway plan page.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
P1-Q1 and P1-Q2. Their Hebrew text is in the covering note's questions 3 and 8.

## 12. WHAT I AM NOT SAYING
- Not that P1 is compliant.
- Not that the UK or EU rules "do not apply". On the owner's stated fact they have no market in v1, and he chose EU grade.
- Not that "Your account was deleted." is approved. It is a proposal for M4.
=== END P1 brief-regulatory ===

=== BEGIN P12 brief-regulatory ===
# P12 · Splash, mark and icon: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · prepares, never decides.

## 0. Sources (status)
- [IL-CPL] s.2(א)(4), REPRODUCTION, fetched 2026-11-26 (as in P1).
- REG-228: 21 CFR 801.4, RETRIEVED 2026-09-29 (US, not a v1 market).
- REG-075: MDR Art. 2(1), 2(12) and Recital 19. REPRODUCTION (EU, not a v1 market).
- REG-260: Israel's Medical Equipment Law definition, REPRODUCTION. The AMAR software guidance is UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- Israel: [IL-CPL] is in force; the medical-device question (REG-260) is open.
- EU and US: EU-grade only (item 49).
- The launcher label changes at the cutover (J18; owner (c)).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | Consumer Protection Law s.2 (a misleading name or mark) | the service offered | REPRODUCTION |
| IL | Medical Equipment Law (intended use from a claim) | REG-260 | REPRODUCTION; guidance UNRETRIEVED |
| US, by choice | 21 CFR 801.4 (labelling claims) | REG-228 | RETRIEVED |
| EU, by choice | MDR Art. 2(12) (intended purpose from promotional material) | REG-075 | REPRODUCTION |

## 3. THE PIVOT
- **Does the name the person sees under the icon ("KokonadaHealth" at Y, `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:2`) signal a health or medical intended use?**
- The owner ruled "Kokonada" at M1 (DEC-075). That ruling is unrecorded: DEC-075 is OPEN at Y (`docs/design-v2/DECISIONS.md:108`).

## 4. OBLIGATIONS THAT ATTACH REGARDLESS
MUST
- P12-M1 (REG-228, REG-075, REG-260): the label that ships at the cutover is the one the owner approves under (c), with DEC-075 recorded first (T9). [CUTOVER-BLOCKING]
- P12-M2 (REG-066): the splash and handoff send nothing and record nothing. The `hideCalledAt` marker is local, test-only evidence and is never transmitted.

MUST NOT
- P12-N1 (REG-075, REG-070, [IL-CPL] s.2(א)(4)): no medical or health iconography in the mark, the splash or the icons: no heart, pulse line, ECG trace, cross or caduceus. (Compliance's "no rings, arcs or waves" is a separate rule.)
- P12-N2: no text in the splash.

OPEN
- P12-Q1: CMP-137, the desk search, is compliance's. It is not a regulatory question.

## 5. BRANCH MAP
- **If DEC-075 is recorded as "Kokonada":**
  - REG-228 has nothing left to bite on in the label;
  - the store listing (P13) still carries the medical disclaimer (OPS-446).
- **If "KokonadaHealth" stays:**
  - REG-228 stays open in the US, UK and Israel;
  - [IL-CPL] s.2(א)(4) asks whether the name misleads about use or benefit.

## 6. REGULATED SLOTS (OPS-522)
| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| `app_name` (`strings.xml:2`) | a name claim (REG-228) | yes (J18) | yes |
| `brand.mark.a11y` "Kokonada" | none found | no (N) | listed as N |

## 7. LOCKED STRINGS
- "Kokonada" (the wordmark and the accessible name), once DEC-075 is recorded.

## 8. T9
- DEC-075, OPEN: the ruling is made but unrecorded.
- DEC-090, OPEN: non-legal.
- DEC-024 is DECIDED.

## 9. THE COUNTER-CASE
- **The argument:** "Health" in a brand name is descriptive, and the app disclaims medical use everywhere (`mobile/KokonadaHealth/src/legal/legalCopy.ts:18-19`).
- **What it must overcome:**
  - the intended-use tests read "labeling" and "promotional" material as a whole (21 CFR 801.4; MDR Art. 2(12));
  - the launcher label is the most-seen string the app has.

## 10. UNRETRIEVED
- AMAR's software guidance (Israel). It would settle whether a name can tip the classification. The Ministry of Health site, from Israel.

## 11. QUESTIONS FOR COUNSEL (the owner)
None new. DEC-075 needs recording, not asking.

## 12. WHAT I AM NOT SAYING
- Not that "KokonadaHealth" is a medical claim.
- Not that "Kokonada" is clear of trade-mark risk (that is CMP-137).
=== END P12 brief-regulatory ===

=== BEGIN P11 brief-regulatory ===
# P11 · Sign-in and the age step: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · prepares, never decides; the owner decides in counsel's place (DEC-190).

## 0. Sources (status)
- **[IL-PPL] s.11.** REG-252 itemises the notice:
  - whether giving the data is a legal duty or depends on consent;
  - the purpose;
  - the controller's name and contact details;
  - to whom the data is transferred, and for what purposes;
  - the rights of access (s.13) and correction (s.14).

  Its opening reads: "פניה לאדם לקבלת מידע אישי לשם עיבודו במאגר מידע תלווה בהודעה שיצויינו בה". REPRODUCTION (Nevo, 2026-09-29). The official text after Amendment 13 is UNRETRIEVED (the Knesset PDF fetched 2026-11-26 is not machine-readable here).
- [IL-PPA-AGE] Privacy Protection Authority, draft "הגנת פרטיות בשימוש באמצעים לאימות גיל", 11 June 2026, a draft for public comment.
  - RETRIEVED on 2026-11-24: ¶14 (self-declaration is the lowest-impact method), ¶26(ד) (keep only the result), ¶29 (the s.11 notice at the age step), ¶34 (explicit consent where assurance rests on consent), fn 23.
  - Re-fetched on 2026-11-26: not machine-readable, so the verbatim quotes are owed.
  - Final status UNVERIFIED. Commentary of 22 and 28 June 2026 still calls it a draft; that is context only.
- [IL-PPA-CONSENT] the Authority's position paper on consent (final, 25 Feb 2026, per commentary): UNRETRIEVED (403 on 2026-11-24).
- [IL-CAP] Legal Capacity and Guardianship Law 5722-1962. Nevo law00/70325.htm, version 19-01-2026, REPRODUCTION, fetched 2026-11-26.
  - s.3: "אדם שלא מלאו לו 18 שנה הוא קטין; אדם שמלאו לו 18 שנה הוא בגיר."
  - s.4: "פעולה משפטית של קטין טעונה הסכמת נציגו; ההסכמה יכולה להינתן מראש או למפרע לפעולה מסויימת או לסוג מסויים של פעולות."
  - s.6: "פעולה משפטית של קטין שדרכם של קטינים בגילו לעשות כמוה, וכן פעולה משפטית בין קטין לבין אדם שלא ידע ולא היה עליו לדעת שהוא קטין, אינה ניתנת לביטול כאמור בסעיף 5, אף שנעשתה שלא בהסכמת נציגו, אלא אם היה בה משום נזק של ממש לקטין או לרכושו."
- [IL-CPL] s.2(א) and item (4). REPRODUCTION, fetched 2026-11-26 (as in P1).
- [IL-TRF] the Transfer of Data to Databases Abroad Regulations 2001, reg. 2(4) and reg. 3 (OD-11): not re-fetched, so UNRETRIEVED today.
- [IL-ACC] Service accessibility regulations 35, 35ג and 35ה: REPRODUCTION (REG-261). IS 5568 is UNRETRIEVED (a paid standard).
- [EU-GDPR] Arts. 7(2), 8(1), 12(1), 13(1)(a)(c)(e)(f) and 13(2). RETRIEVED (OJ) 2026-11-24, not re-fetched.
- [EU-WP260] ¶35 and ¶36 with fn 29 (the layered first layer). RETRIEVED 2026-11-24.
- [EU-EDPB-AGE] EDPB Statement 1/2025: ¶20 and ¶36 (minimisation), ¶24 (notice at the age step), ¶29 (redress). RETRIEVED 2026-11-24.
- [US-FTC-FAQ] FTC "Complying with COPPA: FAQs", RETRIEVED 2026-11-26 (ftc.gov):
  - D.7: "ask age information in a neutral manner, making sure the data entry point allows users to enter their age accurately";
  - H.3: "An example of a neutral age-screen would be a system that allows a user freely to enter month and year of birth";
  - D.7 also: "using technical means, such as a cookie, to prevent children from back-buttoning to enter a different age".

## 1. IN FORCE NOW / APPLIES FROM
- **Israel, the only market of policy v1** (owner items 26 and 27):
  - [IL-PPL] with Amendment 13 has been in force since 14 Aug 2025 (the date is from commentary; the enacted text is UNRETRIEVED);
  - [IL-CAP], [IL-CPL] and [IL-ACC] are in force;
  - [IL-PPA-AGE] is draft guidance, not law;
  - [IL-PPA-CONSENT] is final guidance (per commentary).
- **EU, by choice** (item 49): GDPR has applied since 25 May 2018.
- **US, not a v1 market:** COPPA and the FTC FAQ are current. California AB 1043 is operative from 1 Jan 2027 (REG-240). Texas SB 2420 is enforceable pending appeal, after SCOTUS 25A1390 (6 Jul 2026, RETRIEVED 11-24; REG-241). Ruling 4 asks to revisit the block before any US launch.
- **The product's calendar:**
  - Policy v1 describes the v2 interface; the owner approves it with all copy at M4 (about 2026-12-18).
  - It goes live just before the cutover merge and takes effect right after it (item 25).
  - Every publication gate closes before the cutover merges (DEC-192 ruling 14).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11 (notice), ss.13–14 (rights) | a request for personal data for a database: sign-in, and the age result once it enters the account (ruling 2) | REPRODUCTION; official UNRETRIEVED |
| IL | PPA age-assurance draft | guidance on age-assurance practice | RETRIEVED 11-24 (draft) |
| IL | Legal Capacity Law ss.3–6 | the terms of use as a minor's legal act (16–17) | REPRODUCTION |
| IL | Consumer Protection Law s.2 | misleading statements about use, benefit or risk | REPRODUCTION |
| IL | Transfer regulations 2001 | storage outside Israel (Atlas Sydney, the US providers) | UNRETRIEVED today |
| IL | Accessibility regulation 35 / IS 5568 | the app as a service | REPRODUCTION / UNRETRIEVED |
| EU, by choice | GDPR Arts. 7, 8, 12, 13; WP260; EDPB 1/2025 | Art. 3(2): no EU user (item 27) | RETRIEVED 11-24 |
| US, by choice | FTC COPPA FAQ D.7, H.3; 16 CFR 312 | no US user | RETRIEVED |

Findings for the owner:
- "Israel only" rests on hand distribution: there is no Play account and no country list (item 29).
- The policy's controller name must match the Play account once it exists (item 29).

## 3. THE PIVOT
- **The question:** for a user aged 16 or 17, a minor under [IL-CAP] s.3, does Kokonada need to know at sign-in that the person is under 18? Or is a binary "16 or over" attestation enough, together with the terms' own statement that a user under 18 uses the app with a parent's consent (ruling 32)?
- **Why it is the pivot:**
  - rulings 2 and 3 keep only a yes/no for 16+;
  - ruling 32 makes parental consent a condition for 16–17;
  - so the product cannot tell a 16- or 17-year-old from an adult, and cannot show the parental condition to the people it binds;
  - the answer decides the age step's result set, the account schema (LG-B1-1, T4) and whether P11 carries a parental line or checkbox.
- **Downstream:** REG-263 (a 16- or 17-year-old's consent to health data) is P5's, but it turns on the same fact.

## 4. OBLIGATIONS THAT ATTACH REGARDLESS (actionable now; for the copy, at the cutover)

### 4a. The age step (wherever it is drawn: P11 under the charter's P1-I A, or "P1·AGE" in the spec)
MUST
- P11-A-M1 (owner ruling 1; [US-FTC-FAQ] H.3, by choice; [IL-PPA-AGE] ¶14):
  - the age screen comes before the Google step;
  - no account, no request and no write before a passing result.
- P11-A-M2 (ruling 3; [US-FTC-FAQ] D.7, H.3):
  - month and year from everyone;
  - the fields are empty, with no default, no example and no placeholder date;
  - autofill is off.
- P11-A-M3 (rulings 2 and 3; [IL-PPA-AGE] ¶26(ד); [EU-EDPB-AGE] ¶20, ¶36):
  - only `{over16:true}` and a date are kept;
  - the month and year are cleared on submit and never logged (T1).
- P11-A-M4 ([IL-PPL] s.11, as [IL-PPA-AGE] ¶29 applies it; [EU-EDPB-AGE] ¶24):
  - the result enters the account database (ruling 2), so the notice on the age screen states: what is asked and why (with no threshold); what is kept and where; that answering is voluntary and what follows from not answering; and a link to the policy;
  - whether the controller and contact must also sit on this screen is F-R1 (P11-Q2).
- P11-A-M5 (ruling 4; [EU-EDPB-AGE] ¶29):
  - the blocked screen is calm and stores nothing;
  - it has one line pointing to privacy@kokonada.com (item 22) in case the answer was a mistake.
- P11-A-M6 (REG-217; [IL-CPL] s.2(א)):
  - every claim on these screens is true of the code at the cutover;
  - "with your account once you sign in" only once LG-B1-1 has landed (P11-E A).
- P11-A-M7 (REG-043, by choice; GDPR Art. 12(1)): 16- and 17-year-olds read these screens, so the language is plain enough for them, in English and in Hebrew.
- P11-A-M8 ([IL-ACC]; IS 5568 UNRETRIEVED):
  - the fields are named by their visible labels;
  - the invalid line is announced politely;
  - there is no time limit.

MUST NOT
- P11-A-N1 ([US-FTC-FAQ] D.7; ruling 5):
  - no number, "minimum", "yet", "old enough" or "under/over";
  - no statement that features are unavailable below an age;
  - no threshold on the age screen or the blocked screen;
  - the age line on P11 is removed (ruling 5).
- P11-A-N2 (ruling 1): the word "account" never appears on the blocked screen. On the age screen it is used only to say where the result will go after sign-in.
- P11-A-N3: no retry control and no "change your answer" (ruling 4).
- P11-A-N4 (REG-057): nothing on these screens is tinted.

### 4b. Sign-in and the first layer
At Y:
- sign-in writes a User with ssoProvider, ssoId, email and displayName (`backend/app/controllers/authController.js:62-68`), and an Identity with the email and lastLoginAt (`:82-86`);
- the mobile client gets a token pair (`:90-97`);
- `picture` is never read (`:22`).

MUST
- P11-S-M1 ([IL-PPL] s.11; GDPR Art. 13(1)(a)(c)(e)(f), by choice; [EU-WP260] ¶36 with fn 29; REG-252, REG-044, REG-201): above the Google button, before the tap, the first layer gives:
  - (i) the controller, "Kokonada, operated by ⟦his full name⟧", in Latin and Hebrew script (item 28), and the contact privacy@kokonada.com (item 22);
  - (ii) what is kept: the Google name, email address and Google account ID;
  - (iii) the purpose: to create and protect the account;
  - (iv) the recipients by category, with where they store data: hosting, database, error reports and email (P11-Q5);
  - (v) the rights to see and correct the data (ss.13, 14), and deletion, which the app offers through DELETE `/api/auth/account` (`backend/app/routes/auth.js:22`);
  - (vi) voluntariness and the result of refusing: no law requires it, and there is no Kokonada without an account;
  - (vii) the AI line of item 38, as the most impactful processing, word for word the same constant as P10 uses.
- P11-S-M2 (REG-048):
  - the "Privacy policy" link and, from the cutover, the "Terms of use" link (item 30) sit next to the first layer;
  - both open the hosted pages of policy v1 and terms v1.
  - [CUTOVER-BLOCKING] At Y, `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6` hold `https://kokonada.github.io/privacy/`. DEC-186 moved the policy to `https://kokonada.com/privacy/`. Both files change together, under J18 and (c).
- P11-S-M3 (items 30, 31 and 33): a separate terms checkbox.
  - It is unticked by default.
  - It must be ticked before the Google step starts.
  - Its label names only the terms of use.
  - The terms are openable before ticking.
  - The terms version and the acceptance time are stored with the account (T4, owner (c)).
- P11-S-M4 (REG-217): "keeps", not "receives". The Google ID token may carry a `picture` claim that the backend discards (`authController.js:22`), so "Kokonada receives your name, email, ID" would leave that out.
  - Whether the client asks for the `profile` scope is UNVERIFIED.
- P11-S-M5 (ruling 44; REG-217):
  - before publication the owner's stored avatarUrl and push tokens are deleted, under a class (b) plan;
  - `docs/PRIVACY_DECLARATIONS.md:50` and the export field (`backend/app/services/privacy/userDataExport.js:56`) are reconciled. [CUTOVER-BLOCKING]
- P11-S-M6 (rulings 1 and 33): the server must not create a v2 account that skips the age step or the terms record. At Y:
  - POST `/api/auth/signup` and `/login` (`backend/app/routes/auth.js:15-16`) create accounts with neither;
  - `/google` accepts no attestation and no terms.
  - Making both required at the cutover is T4 and owner (c) (charter §6 items 14 and 42).
- P11-S-M7 (OD-11, item 40):
  - the first layer makes no claim about written undertakings by providers;
  - a transfer statement says only where the data is stored.

MUST NOT
- P11-S-N1 (REG-035; GDPR Art. 7(2), by choice; [IL-PPA-CONSENT] UNRETRIEVED):
  - the terms checkbox never bundles acceptance of the privacy policy, health consent, or any other consent;
  - sign-in is never consent to health processing.
- P11-S-N2: the Google tap never counts as acceptance of the terms.
- P11-S-N3 (REG-070, REG-075, REG-262): the tagline makes no health-effect, calming or therapeutic claim.
- P11-S-N4 (DEC-104):
  - the Google button's label is never translated;
  - the image is never altered (the compliance rules).

OPEN (all the owner's)
- P11-Q1: the pivot (16–17).
- P11-Q2 = F-R1: the controller and contact on the age screen itself, or a mention of the age result in P11's first layer before the result is stored.
- P11-Q3 = the charter's O-1: the boundary month. Someone born in this month, 16 years ago, may be 15 or 16.
- P11-Q4 = F-R4: may the owner's G11P pass before M4 write an attestation and a terms record to production?
- P11-Q5, a fact: Railway's region, and whether Sentry events carry sign-in data (DEC-190 facts: Sentry event data in Frankfurt, its metadata in the US; Atlas in Sydney; Gmail in the US).
- P11-Q6 (REG-217): what the operator answers someone who writes "my answer was a mistake". The blocked line implies a remedy.

## 5. BRANCH MAP (the pivot)
- **A. A binary 16+ is enough**, with the terms' statement:
  - the age step is unchanged; LG-B1-1 is unchanged;
  - the first layer or the checkbox optionally carries "If you are under 18, use Kokonada with a parent's consent" (R);
  - the steelman is [IL-CAP] s.6's first limb (§9).
- **B. Three results (under 16 / 16–17 / 18+)**, storing "16–17" and showing 16–17 a parental line or checkbox before sign-in:
  - this changes ruling 2's "only yes/no" and ruling 3's minimisation;
  - it is a new account field (T4, (c));
  - it brings in REG-263 for P5 directly.
- **C. A parental line for everyone** ("I am 18 or over, or I have a parent's consent"), kept binary:
  - the checkbox label grows;
  - it must not bundle with the terms (P11-S-N1), so it is a second checkbox or a line.
- **Attaches in every branch:** §4a and §4b.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
Each "R" key below is a heldCopy slot on F3-B, with the text approved at M4.

| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| `age.title` | a neutral question (FTC D.7; PPA ¶29) | R | yes |
| `age.notice` | the s.11 notice at the age step | R | yes |
| `age.blocked.title`, `.body`, `.mistake` | neutrality; truth; redress | R | yes |
| `legal.privacyContact` = privacy@kokonada.com (item 22) | s.11 contact | R (a new constant in `mobile/KokonadaHealth/src/legal/legalLinks.ts`, J18) | yes |
| `age.hint`, `age.invalid.month`, `.year`, `.future`, `age.field.*`, `age.continue`, `age.blocked.close` | neutrality only | N (T11 does not fire) | yes, so the owner sees the whole age screen |
| `signIn.notice.firstLayer.who`, `.use`, `.choice` | s.11; Art. 13 (by choice) | R, required, never collapses | yes |
| ⟦controller⟧ = "Kokonada, operated by ⟦his full name⟧" (item 28) | s.11 controller | R | yes |
| `signIn.terms.checkbox` (new) and `signIn.links.terms` | the terms (items 30, 31) | R | yes |
| `signIn.parental` (new, branches A optional, B and C) | [IL-CAP] s.4 | R | yes, if it exists |
| `signIn.tagline` | truth (REG-070, REG-262; DAN-135) | R, collapsible | yes |
| `PRIVACY_POLICY_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED` | a provider-required and store-required link (REG-048) | bound, J18 | yes (the URL changes) |
| `signIn.google.a11y` "Sign in with Google" | provider-required | locked | yes |
| `signIn.error.*`, `signIn.busy` | none found | N | no |

PROPOSALS, none approved, all for M4 (EN / HE):
- `age.title`
  - EN: "When were you born?"
  - HE: "מתי נולדת?"
- `age.notice`
  - EN: "Kokonada asks everyone this before sign-in. It keeps only a yes-or-no result and today's date, never your month or year: on this phone, and with your account once you sign in. You don't have to answer, but without an answer Kokonada can't be used."
  - HE: "Kokonada שואלת את כולם לפני הכניסה. נשמרים רק תוצאה של כן או לא והתאריך של היום, אף פעם לא החודש או השנה: בטלפון הזה, ואחרי הכניסה גם בחשבון שלך. אין חובה לענות, אבל בלי תשובה אי אפשר להשתמש ב-Kokonada."
  - If P11-Q2 puts the controller on this screen, add (EN / HE): "Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com" / "Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com".
- `age.blocked.title`
  - EN: "Kokonada isn't available to you."
  - HE: "Kokonada אינה זמינה עבורך."
- `age.blocked.body`
  - EN: "Nothing you entered was saved."
  - HE: "שום דבר ממה שהזנת לא נשמר."
- `age.blocked.mistake`
  - EN: "If your answer was a mistake, you can write to Kokonada:"
  - HE: "אם התשובה שלך הייתה טעות, אפשר לכתוב ל-Kokonada:"
  - Truth turns on P11-Q6.
- `firstLayer.who`
  - EN: "Responsible for your data: Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account."
  - HE: "האחראית על המידע שלך: Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com. בכניסה Kokonada שומרת את השם, כתובת האימייל ומזהה החשבון שלך ב-Google, כדי ליצור את החשבון שלך ולהגן עליו."
- `firstLayer.use`
  - EN: "Kokonada's hosting, database, error-report and email providers process it only to run Kokonada, in ⟦the countries policy v1 names⟧. ⟦the item-38 AI line, verbatim⟧"
  - HE: "ספקי האחסון, מסד הנתונים, דיווחי התקלות והדואר של Kokonada מעבדים אותו רק כדי להפעיל את Kokonada, ב⟦המדינות שבמדיניות גרסה 1⟧. ⟦שורת ה-AI של סעיף 38, מילה במילה⟧"
- `firstLayer.choice`
  - EN: "Signing in is your choice and no law requires it, but Kokonada can't be used without an account. You can ask to see, correct or delete your data; the privacy policy explains how."
  - HE: "הכניסה היא לבחירתך ואין חובה חוקית לבצע אותה, אבל בלי חשבון אי אפשר להשתמש ב-Kokonada. אפשר לבקש לעיין במידע שלך, לתקן אותו או למחוק אותו; מדיניות הפרטיות מסבירה איך."
- `signIn.terms.checkbox`
  - EN: "I accept the Terms of use."
  - HE: "אני מקבל/ת את תנאי השימוש."
- `signIn.links.terms`
  - EN: "Terms of use"
  - HE: "תנאי השימוש"

The budgets grow past the spec's 640 / 704 characters once ⟦controller⟧ and the AI line are counted. That is the designer's to re-cut.

## 7. LOCKED STRINGS
- "Sign in with Google" (DEC-104), never translated (DEC-051).
- "Kokonada" (the wordmark).
- privacy@kokonada.com (item 22).
- The controller line's shape, "Kokonada, operated by ⟦his full name⟧", in Latin and Hebrew script, with no postal address (item 28).
- `PRIVACY_POLICY_LABEL` "Privacy policy", `PRIVACY_POLICY_HINT` "Opens in your browser", `PRIVACY_POLICY_OPEN_FAILED` "We couldn’t open a browser. It’s at:" (`mobile/KokonadaHealth/src/legal/legalLinks.ts:18,21,25`).
- The AI line's content (item 38). Its wording is not locked until M4.

## 8. T9: open DECs and unrecorded rulings P11 presumes
- DEC-050, OPEN: rulings 1–5 are unrecorded.
- DEC-044, OPEN: the controller identity; item 28 is an interim individual.
- DEC-056, OPEN: item 26, Israel only, is unrecorded.
- DEC-190 OD-13, OD-14 and OD-15: items 22, 28 and 38 refine them, unrecorded. Item 38 contradicts OD-15 as recorded.
- Items 30–33, the terms: unrecorded.
- DEC-149 and DEC-104 are DECIDED.
- Every batch PR or gate verdict that presumes these fires T9 until L0 records them.

## 9. THE COUNTER-CASE
- **The argument (16–17):** under [IL-CAP] s.6, signing up for a free music app is "פעולה … שדרכם של קטינים בגילו לעשות כמוה". Such an act cannot be voided for lack of a parent's consent unless it causes "נזק של ממש". On that reading, a binary attestation and a statement in the terms are enough.
  - What it must overcome:
    - s.6 shields the act from voiding; it does not make the representative's consent under s.4 unnecessary;
    - s.6's second limb ("לא ידע ולא היה עליו לדעת") is weak, because Kokonada asks for month and year and could compute the age;
    - processing health data under the health consent is a separate act, which is REG-263's question.
- **The argument (the first layer):** s.11 can be met by a linked policy (layering), so the rights and voluntariness need not be on screen.
  - What it must overcome: s.11's "תלווה בהודעה" ties the notice to the request itself; [IL-PPA-AGE] ¶29 itemises it at the point of collection; the owner already ruled the items onto the first layer.
- **The argument (postal address):** none is needed. What it must overcome, at EU grade: WP260 favours several channels of contact. The owner ruled none (item 28).

## 10. UNRETRIEVED
- The PPL consolidated after Amendment 13. It would settle s.11's statutory items, including whether "the result of refusing" is statutory. Open the Knesset PDF in a browser.
- [IL-PPA-AGE], verbatim, and its final status. It would settle ¶14, ¶26, ¶29 and ¶34. gov.il, the age-assurance PDF.
- [IL-PPA-CONSENT]. It would settle bundling of the terms with consent, and minors. gov.il, from an Israeli connection.
- The Authority's AI guidance. It would settle what is expected of the AI line in Israel. gov.il.
- [IL-TRF] reg. 2(4) and reg. 3. It would settle the transfer sentence. Nevo or gov.il.
- IS 5568. It would settle the fields and the checkbox. The Standards Institution (paid).
- EDPB Guidelines 05/2020 §7.1 and 2/2019 ¶26. They would settle consent by children and the contract basis. edpb.europa.eu.
- Policy v1 and terms v1, which do not exist yet. They would settle every cross-reference in the first layer. They are drafted for M4.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
P11-Q1 to P11-Q6. Their Hebrew text is in the covering note's questions 1 to 7.

## 12. WHAT I AM NOT SAYING
- Not that a binary 16+ is lawful, or unlawful, for 16- and 17-year-olds.
- Not that the first layer meets s.11.
- Not that GDPR does not apply: no market of v1 is in the EU on the owner's fact, and he chose EU grade.
- None of the proposals is approved text.
=== END P11 brief-regulatory ===

=== BEGIN P10 brief-regulatory ===
# P10 · Onboarding: regulatory G1 brief
Input SHA ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3 · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · prepares, never decides.

## 0. Sources (status)
- [EU-AIA] AI Act Art. 50(3) and 50(5); Art. 113 (Art. 50 applies from 2 Aug 2026).
  - The text is REPRODUCTION (the AI Act Service Desk consolidation as at 27 Jul 2026); the OJ text is UNRETRIEVED.
  - The Commission's Art. 50 Guidelines, C(2026) 7702 final, 5.11.2026, ¶142 ("clear and distinguishable"): RETRIEVED 2026-11-24.
  - The registry's "C(2026) 5054" is SUPERSEDED or misidentified.
- [IL-CPL] s.2(א)(4): REPRODUCTION, 2026-11-26.
- REG-070, REG-075, REG-057, REG-066, REG-031 and REG-043 as registered.
- The Authority's AI guidance: UNRETRIEVED.

## 1. IN FORCE NOW / APPLIES FROM
- Israel: [IL-CPL] is in force. There is no AI-specific statute; the Authority's AI guidance is UNRETRIEVED.
- EU, by choice (item 49): Art. 50 has applied since 2 Aug 2026. Annex III high-risk applies from 2 Dec 2027 (Digital Omnibus, Reg. 2026/1744; REPRODUCTION).
- The AI line changes at the cutover with F3-B (rulings 9 and 15).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | Consumer Protection Law s.2 (truth of use and benefit) | the step lines and the AI line | REPRODUCTION |
| IL | PPL s.11 | none on P10: the taps stay in page state, never written or emitted (charter: "never written to the cold lane, never emitted and never persisted") | REPRODUCTION |
| EU, by choice | AI Act Art. 50(3) and 50(5) | the deployer of emotion recognition (B2/B3's lanes); P10 shows the line before any exposure | REPRODUCTION / Guidelines RETRIEVED |
| EU, by choice | GDPR Art. 12(1) (child-readable) | 16–17 users | RETRIEVED 11-24 |

## 3. THE PIVOT
- **Is the AI line of item 38 true on the cutover build for every user?** It reads: the AI chooses music from the points marked, also infers the state with health data, and can be wrong.
- It is true only if BE-264 lands with the cutover (item 37): no state estimate without consent (DEC-190 OD-7 and round 6).
- Until BE-264 lands, the code builds a taps-only estimate without consent, and the "with health data" clause is false.

## 4. OBLIGATIONS THAT ATTACH REGARDLESS
MUST
- P10-M1 (item 38; REG-217; [IL-CPL] s.2(א)(4)):
  - the AI line is the one item-38 sentence, the same constant P11's first layer uses;
  - it is an R heldCopy slot, no longer a bound read-only constant.
  - At Y, `mobile/KokonadaHealth/src/legal/legalCopy.ts:15` holds "An AI system infers your emotional state. It can be wrong.", and v1's `ONBOARDING_LEGAL_LINES` and `PULSE_LEGAL_LINES` use it (`:35-40`). Either a new v2 constant, or a replacement in both v1 and v2 at the cutover (F-R5; J18; T11; owner (c)). [CUTOVER-BLOCKING]
- P10-M2 ([EU-AIA] Art. 50(5); Guidelines ¶142; QA-126):
  - the line is on step 1's first frame;
  - it is not truncated at font 2.0;
  - 4.5:1 contrast over the worst field frame at G12.
- P10-M3: the AI line is framed as a statement about Kokonada, not as happening now. Nothing is inferred on P10: the taps never leave the page.
- P10-M4 (REG-066; DEC-065 OPEN): no analytics and no shader-failure report.
- P10-M5 (REG-043, by choice):
  - the step lines are plain enough for 16- and 17-year-olds;
  - the Hebrew is not a literal translation.
- P10-M6 (REG-206, by choice): `koko.onboarding.<uid>.seen` goes on the device record.

MUST NOT
- P10-N1 (REG-070, REG-075, REG-262): no step line or rim word claims calming, regulating, reducing stress or any health effect.
  - Step 3, "Kokonada tunes the music to your points", is truth-gated at M4 on the music provider (DAN-135; Spotify dormant, item 34).
- P10-N2 (DEC-192 rulings 8 and 10; DEC-066 not ruled for P10):
  - no consent control and no grant on P10;
  - the reserved place records nothing.
- P10-N3 (REG-057): the CTA's tint comes only from the person's own local placement, never from an inferred state.
- P10-N4 (CMP-079): no permission request.

OPEN (the owner's)
- P10-Q1 = F-R3: ruling 12's selected option counts "an empty reserved slot" as text that is not approved.
  - Does an app-build `reservedPlace` that renders nothing (the charter's DEC-066 slot) keep P10 out of navigation?
  - The charter asked me to confirm it does not; I cannot. On its face, the owner's chosen option names an empty reserved slot.
- P10-Q2, with F-R5: the AI line as a new v2 constant, or a change to v1's.

## 5. BRANCH MAP
- **P10-Q1:**
  - (a) the empty place counts: P10 enters navigation only once DEC-066 for P10 is ruled and its slot is filled or removed;
  - (b) it does not count: P10 enters with the space empty, with the owner's ruling recorded.
- **The pivot:**
  - BE-264 lands with the cutover: item 38's sentence is true;
  - it slips: the "with health data" clause is false (REG-217), and the line or the cutover waits (ruling 14's logic; the owner's).

## 6. REGULATED SLOTS (OPS-522)
| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| AI line (item 38) | AI transparency; truth | R | yes |
| `onboarding.step.1.line`, `.2.line`, `.3.line` | truth; health claims | R | yes |
| `plate.rim.*` and the shared P2 keys | REG-031 (open); REG-057 | R (P2's) | yes |
| `onboarding.plate.hint`, `.continue`, `.begin`, `.skip`, `.pager.a11y` | none found | N | no |
| the DEC-066 reserved place | ruling 12 | P10-Q1 | yes |

PROPOSAL for the AI line (item 38), EN / HE, not approved:
- EN: "An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong."
- HE: "בינה מלאכותית בוחרת מוזיקה לפי הנקודות שסימנת, ואם שיתפת מידע בריאותי היא גם מעריכה את המצב הרגשי שלך; היא עלולה לטעות."
- Its truth is checked at M4 against the selection pipeline (history and learned taste also shape the choice: OD-4 round 7; item 46).

## 7. LOCKED STRINGS
- The AI line's content (item 38). Its wording is not locked until M4.

## 8. T9
- DEC-066 for P10, OPEN: M1's reserved slot is unrecorded.
- DEC-065, OPEN: M1's "no report" is unrecorded.
- DEC-190 OD-15 as recorded contradicts item 38, which is unrecorded.
- DEC-087, OPEN (non-legal).
- DEC-174 and DEC-025 are DECIDED.

## 9. THE COUNTER-CASE
- **The argument:** P10 processes nothing, so neither the AI line nor Art. 50 has anything to attach to on this page.
- **What it must overcome:** the owner placed the line here as product policy (item 38; QA-126), and any statement the page shows must be true ([IL-CPL]; REG-217). So the duty is truth, not Art. 50.

## 10. UNRETRIEVED
- The AI Act OJ text. It would settle Art. 50's exact wording. EUR-Lex, in a browser.
- The Authority's AI guidance. It would settle Israel's expectations for AI notices. gov.il.

## 11. QUESTIONS FOR COUNSEL (the owner)
P10-Q1 and P10-Q2. Their Hebrew text is in the covering note's question 4 and in F-R5.

## 12. WHAT I AM NOT SAYING
- Not that the taps are, or are not, health data (REG-031 stays OPEN).
- Not that Art. 50 attaches to P10.
- Not that the proposal is approved.
=== END P10 brief-regulatory ===

Questions for the owner (plain Hebrew, each one stands on its own):

1. גיל 16–17: קבעת שהמינימום הוא 16, ושמשתמש מתחת ל־18 משתמש באפליקציה בהסכמת הורה. קבעת גם שנשמר רק "מעל 16: כן או לא". לכן האפליקציה לא יודעת מי בן 16 או 17, ולא יכולה להציג לו את תנאי ההסכמה של ההורה. לפי החוק הישראלי, מי שמתחת ל־18 הוא קטין. מה עושים?
   - (א) משאירים "כן או לא", והמשפט על הסכמת ההורה מופיע רק בתנאי השימוש. זה הכי פשוט, וזה לא משנה את מה שכבר קבעת.
   - (ב) שלב הגיל מחזיר שלוש תוצאות: מתחת ל־16, 16–17, 18 ומעלה. נשמר "16–17", ומי שבגיל הזה רואה שורה או תיבת סימון על הסכמת הורה לפני הכניסה. זה משנה את ההחלטה שלך לשמור רק כן או לא.
   - (ג) כולם רואים שורה נפרדת: "אני בן או בת 18 ומעלה, או שיש לי הסכמת הורה". נשמר רק כן או לא.

2. חודש הגבול: מי שנולד בחודש הנוכחי לפני 16 שנה יכול להיות היום בן 15 או בן 16, לפי היום בחודש. איך מתייחסים אליו?
   - (א) עדיין לא בן 16. אף בן 15 לא נכנס, ובן 16 מחכה לכל היותר עד החודש הבא.
   - (ב) כבר בן 16. חלק מבני ה־15 נכנסים, לכל היותר חודש לפני הזמן.

3. הבדיקה בטלפון שלך לפני האישור הסופי: הבדיקה רצה מול שרת הייצור לפני שאישרת את הנוסחים (18.12). בכניסה, האפליקציה תשמור בחשבון שלך את אישור הגיל ואת קבלת תנאי השימוש, כשהנוסח שלהם עוד לא אושר. מה עושים?
   - (א) מותר, כי זה החשבון שלך.
   - (ב) לא שומרים כלום בייצור עד האישור: הבדיקה מדלגת על השמירה הזו, כמו שקבעת להסכמה הבריאותית.
   - (ג) שומרים, ומוחקים מיד אחרי הבדיקה.

4. מקום שמור ריק: קבעת שדף נכנס לניווט רק כשכל נוסח מפוקח בו מאושר, ובחרת שגם "מקום שמור ריק" נחשב לא מאושר. במסך ההדרכה יש מקום שמור להסכמה עתידית, שבגרסה האמיתית לא מוצג בו כלום. האם הוא מעכב את כניסת מסך ההדרכה לניווט?
   - (א) כן, עד שתחליט מה יהיה שם.
   - (ב) לא, כי שום דבר לא מוצג בו.

5. מסך הגיל ופרטי האחראי: לפי החוק הישראלי, כשמבקשים מידע שנשמר, צריך לציין מי האחראי ואיך פונים אליו. תוצאת הגיל נשמרת בחשבון אחרי הכניסה. איפה מציינים את זה?
   - (א) במסך הגיל עצמו: "Kokonada, בהפעלת השם המלא שלך, privacy@kokonada.com". זה מאריך את המסך.
   - (ב) רק במסך הכניסה, שמופיע לפני שהתוצאה נשמרת, יחד עם משפט על תוצאת הגיל.

6. שורת הטעות במסך החסימה: במסך החסימה כתוב "אם התשובה שלך הייתה טעות, אפשר לכתוב ל-Kokonada". מה תענה למי שיכתוב?
   - (א) שיסגור את האפליקציה וינסה שוב. זה עלול לעודד מסירת גיל לא נכון.
   - (ב) שאין מה לשנות, כי שום דבר לא נשמר.
   - (ג) להוריד את השורה. אבל קבעת שהיא תופיע.

7. שאלת עובדה: באיזה אזור רץ השרת ב־Railway, ארצות הברית או אירופה? והאם דיווחי התקלות ל־Sentry כוללים את האימייל או את המזהה של המשתמש? מסך הכניסה צריך לומר נכון איפה המידע נשמר.
   - (א) ארצות הברית.
   - (ב) אירופה.
   - (ג) לא יודע, תבדוק.

8. איפה נשמר אישור הגיל לפני הכניסה: קבעת "במכשיר ובחשבון". בתכנון, לפני הכניסה האישור נשמר רק בזיכרון של האפליקציה ולא נכתב לטלפון. אחרי הכניסה הוא נשמר בטלפון יחד עם פרטי ההתחברות ובחשבון, ונמחק ביציאה. אם האפליקציה נסגרת לפני הכניסה, שואלים שוב. זה מה שהתכוונת?
   - (א) כן.
   - (ב) לא, צריך לכתוב אותו לטלפון כבר לפני הכניסה. זה ישאיר אותו גם לאדם הבא שמשתמש באותו טלפון.

Regulatory-researcher HALTs by page: none on P1, P12, P11 or P10. Nothing I mark blocks the lab-only batch. The items marked [CUTOVER-BLOCKING] bind at the cutover. Recording rulings 1–6 and items 21–63 as DEC- entries is a T9 condition on any batch PR, under the merge rule; it is not a verdict of mine.

Sources fetched 2026-11-26: [Nevo, Legal Capacity Law](https://www.nevo.co.il/law_html/law00/70325.htm) · [Nevo, Consumer Protection Law](https://www.nevo.co.il/law_html/law00/70305.htm) · [FTC COPPA FAQ](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions) · [Knesset PDF, not machine-readable](https://fs.knesset.gov.il/25/law/25_ls_bk_4704176.pdf) · [PPA age-assurance PDF, not machine-readable](https://www.gov.il/BlobFolder/legalinfo/age-assurance-1/he/age-assurance.pdf) · context only: [Shibolet](https://www.shibolet.com/?p=24351), [Gornitzky](https://www.gornitzky.co.il/wp-content/uploads/pdf/post/31277_------age-.pdf), [Pearl Cohen](https://www.pearlcohen.com/?p=18374).

VERDICT: BRIEFED @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3