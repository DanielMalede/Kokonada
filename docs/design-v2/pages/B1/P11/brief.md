## compliance-auditor
# P11 · Sign-in (and, per fork P1-I, the age route): compliance constraint brief (G1)

Input SHA: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. Paths are relative to the repository root at that SHA. Sources were re-fetched on 2026-11-26. The charter is §3 and the spec is P11 in `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md` and `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`. The rulings are items 1–6, 22, 28 and 30–38 of `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`.

## 1. External surfaces

| Surface | Detail at Y |
|---|---|
| Google sign-in SDK | `@react-native-google-signin/google-signin` ^16.1.2 (`mobile/KokonadaHealth/package.json:16`), configured with only `webClientId` (`mobile/KokonadaHealth/src/auth/auth.ts:85`), so it uses the default openid, email and profile scopes. `hasPlayServices` and `signIn` are at `:97-98`. |
| Endpoints | POST /api/auth/google with `{idToken, platform, client}` (`mobile/KokonadaHealth/src/auth/auth.ts:112`); later, the optional age attestation (P11-E) and the terms version and time (ruling 33) |
| Stored server-side | name, email, Google subject. The picture is no longer stored (`backend/app/controllers/authController.js:22,67`). Earlier stored values still exist in `backend/app/models/User.js:18` and are exported at `backend/app/services/privacy/userDataExport.js:56` until ruling 44's class (b) purge. |
| Google button assets | six pre-approved PNGs (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`), hashed by `mobile/KokonadaHealth/src/auth/__tests__/googleBrandAssets.test.ts:38-43` |
| Brand | BrandMark and the wordmark |
| Fonts | Heebo and Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md`) |
| Legal links | the privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15-25`); a terms link, which is new under ruling 30 |
| Terms checkbox | new under ruling 31 |
| Apple | iOS-only slot (CMP-104) |
| OS permissions | none |
| Spotify and YouTube | not called. YouTube is sealed (`backend/app/config/youtubeSeal.js:3-9`). Spotify is dormant through version 1 (ruling 34). |

## 2. MUST

- **M1 · CMP-099.** The button is Google's pre-approved image, unmodified, for the current face.
  - Source: "Your website or app must follow these guidelines to complete the app verification process."
  - Source: "you must preserve the aspect ratio so that the Google logo is not stretched."
  - Source: "you can't change the size or color of the Google "G" logo." (Sign in with Google branding guidelines, re-fetched.)
  - Never tinted, dimmed, padded, cropped, overlaid, mirrored or re-exported.
  - The busy state leaves the image untouched and inert, with "Signing in…" as text. The guidelines say nothing about busy states, so an unchanged image is the only position that is safe. v1's ActivityIndicator (`mobile/KokonadaHealth/src/auth/GoogleSignInButton.tsx:2`) does not carry into v2.
- **M2 · CMP-100 and CMP-101.** The label is the drawn "Sign in with Google". Source: "Don't … use the term "Google" by itself in the button to represent the action". The button is "displayed at least as prominently as other third party sign-in options". On Android the Apple slot renders 0 nodes, so the Google button is the only third-party option.
- **M3 · The terms checkbox (rulings 30, 31 and 33) and the Google button.** An unticked checkbox must not change the Google image (M1).
  - Allowed: (a) the image is always shown, and a tap without a tick shows one neutral inline line and does not open Google (recommended); or (b) the image appears only after the tick.
  - Forbidden: a dimmed, greyed, overlaid or `opacity` < 1 image.
  - The checkbox is never pre-ticked. Its wording and the bundling question are regulatory's.
- **M4 · CMP-026.** The hosted privacy policy is linked on sign-in, and on the age route, before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA." The same address appears in the store listing.
- **M5 · CMP-081.** The link is in the app on P11. Source: Play Health Content and Services, "Your app must post a privacy policy link in the designated field within Play Console" and "a privacy policy link or text within the app itself". The in-app address, the Health Connect rationale address (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`), the Play Console field and the OAuth consent screen are one address.
  - At Y, both spellings name the superseded DEC-116 address. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved it to kokonada.com/privacy/.
  - Google's verification requirements: "The Privacy Policy should be hosted within the domain that hosts your homepage", it "must be linked from the OAuth consent screen", and the homepage link "should match the link you added on your OAuth consent screen configuration".
  - Change the address on the held branch, J18, (c), with `legalLinks.test.ts` keeping the two spellings equal.
- **M6 · Accurate first layer.** Source: Google API Services User Data Policy, "Be transparent about the data you access with clear and prominent privacy disclosures", and the disclosures must explain how the app accesses, uses, stores and shares Google user data. Since #310, Kokonada keeps the Google name, email address and account ID only.
  - The default `profile` scope means the ID token Kokonada's server receives still carries the picture claim (`mobile/KokonadaHealth/src/auth/auth.ts:85`), which the server reads and discards (`backend/app/controllers/authController.js:22`).
  - The first-layer text must not say the picture is kept. Whether it must name the picture as received and not kept is regulatory's to word. The designer's 11-24 PROPOSAL "…account ID and profile picture with Kokonada…" is no longer accurate as written.
  - Until ruling 44's purge runs, any stored values must be disclosed in the policy.
- **M7 · Least privilege.** Request no Google scope beyond openid, email and profile. Source: "Only request access to the permissions necessary to implement your application's features or services." No `scopes`, `offlineAccess` or `forceCodeForRefreshToken` is added to `configure`. The age step adds nothing to the Google request.
- **M8 · The Credential Manager decision (NEEDS CHANGE, not a HALT).** google-signin 16.1.2's Android module uses the legacy `GoogleSignInClient` / `GoogleSignIn` API, on play-services-auth 21.4.0 by default. No `googlePlayServicesAuthVersion` pin exists in `mobile/KokonadaHealth/android/` at Y.
  - Google's guide: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release." The Play Games schedule says "Since September 2026, the Google Sign-In for Android API is no longer supported."
  - Required before the cutover: a TASKS row and decision to migrate to Credential Manager with "Sign in with Google". The pre-approved button assets stay valid there ("Fully supports the standard button").
  - Required until then: an explicit play-services-auth version pin that is never bumped past a release that removes GSI, and Google sign-in on the release client as a G11P item.
- **M9 · CMP-102.** Google sign-in uses the native SDK (Credential Manager after migration). No WebView.
- **M10 · CMP-130.** Locked spellings: "Google", "Google Play services" in `signIn.error.playServices`, and "Sign in with Google". They stay in Latin in Hebrew and are bidi-isolated.
- **M11 · CMP-103, CMP-099 and DEC-051.** The English pre-approved image is used until F7. Source: "Localization of this text … is permitted and encouraged", not required. Google's localised pre-approved files and Hebrew in Google Sans are UNVERIFIED; that is option C at the cutover.
- **M12 · CMP-122, the voice face.** My ruling on the gap pinned at `mobile/KokonadaHealth/assets/fonts/README.md:68-70`. No voice-role string (`signIn.tagline`, in EN or HE) may contain U+05F4 (gershayim) or any code point missing from the shipped Bellefair cmap. Add a catalog guard that reads the voice-role keys against `fontLicence.test.ts`'s cmap reader, and plant a ״ to prove it fails. Heebo strings are not restricted.
- **M13 · CMP-117.** Before any build reaches anyone else, the P14 licences page shows each family's copyright line and OFL. The fonts are not linked into the APK at Y (`mobile/KokonadaHealth/assets/fonts/README.md:75-80`).
- **M14 · CMP-110.** The first layer, the links, the checkbox, the status line and the Google target are never under a system bar at any font scale or scroll position (Android 16 edge-to-edge, re-fetched).
- **M15 · CMP-089.** The account copy of the attestation (rulings 2 and P11-E) and the terms version and time (ruling 33) are new collected fields. They are T4 and owner (c), and they go into the Data safety answers before any Play upload.
- **M16 · CMP-104 and CMP-105, iOS later.** Wherever Google sign-in is offered on iOS, Sign in with Apple is offered as an equivalent. Source: App Review 4.8, "must also offer as an equivalent option another login service" limited to name and email, which "allows users to keep their email address private", with no ad tracking without consent. The Android slot stays code-only. The HIG was not fetched (iOS is frozen).

## 3. MUST NOT

- **N1.** No home-made Google button, no Google Sans text button, no G without the button boundary and text, no busy spinner over the image.
- **N2.** No email sign-in surface. POST /signup and /login are not consumed; see charter §6 item 14 for the security and regulatory finding.
- **N3.** No AI line or health claim on the age route. No provider name in any AI text (CMP-134).
- **N4.** No build reaches anyone but the owner while §8's HALTs are open. No Play upload while CMP-093 is open.
- **N5.** No terms text on screen before it exists and is hosted. The terms link is a reserved slot. The terms must carry CMP-048 (YouTube III.A.1) before YouTube is unsealed, and CMP-065 (the Garmin protections) before Garmin opens under ruling 42.

## 4. Open questions

- **OQ-1 (regulatory and the owner).** The checkbox wording, and whether it also records agreement to the privacy policy. When YouTube is unsealed, YouTube III.A.2 requires that "Each API Client must require users to agree to a privacy policy before users can access the API Client's features". While YouTube stays sealed (`backend/app/config/youtubeSeal.js:3-9`) this is dormant. The checkbox design must allow it.
- **OQ-2.** CMP-065: the Garmin agreement §5.3 terms protections (repo copy, not re-fetchable). If Garmin keys open before 12-19 (ruling 42), the hosted terms must carry them at the cutover.
- **OQ-3.** The truth of the tagline "Music tuned to how you feel." and of the AI line in the first layer, with Spotify dormant (ruling 34) and the music provider open (DAN-135). CMP-098 and Play Deceptive Behavior ("misrepresent their functionality, or claim impossible features") apply. This is truth-gated at M4.
- **OQ-4.** Whether OAuth brand verification applies to basic scopes is UNVERIFIED. The homepage and policy must sit on the verified domain regardless (M5).
- **OQ-5 (T9).** Rulings 1–6 and 21–63 are not recorded as DEC entries at Y.

## 5. Locked strings

| Key | Value | Lock |
|---|---|---|
| `signIn.google.a11y` | "Sign in with Google" | DEC-104, the drawn words |
| `brand.wordmark` | "Kokonada" | — |
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21` |
| `PRIVACY_POLICY_OPEN_FAILED` | — | `:25` |
| `PRIVACY_POLICY_URL` | bound, with the M5 change on the held branch | — |
| `signIn.error.playServices` | must keep "Google Play services" verbatim | — |
| `signIn.links.terms` | "Terms of use" | reserved |

## 6. Reserved slots

All are heldCopy unless marked:
- `signIn.tagline` (collapsible);
- `signIn.notice.firstLayer.who`, `.use` and `.choice` (required, never collapsible);
- `signIn.links.terms` (reserved link);
- the new terms checkbox label with its required state (heldCopy, required, never pre-ticked);
- ⟦controller⟧ (ruling 28) and ⟦privacy contact⟧ (ruling 22), bound constants on the held branch (J18, (c));
- if P1-I places the age route on P11: `age.title`, `age.notice` and `age.blocked.*`.

## 7. Surface verdicts

| Surface | Verdict |
|---|---|
| Google button assets | COMPLIANT on hashes (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`, the test at `:38-43`). The re-hash against Google's current archive is UNVERIFIED. |
| Busy and idle treatment | COMPLIANT (M1) |
| Checkbox interplay | NEEDS CHANGE: add the slot and M3 to the charter and spec |
| Privacy link | HALT open (§8), plus NEEDS CHANGE on the address (M5) |
| First layer | NEEDS CHANGE (M6) |
| Scopes | COMPLIANT (M7) |
| SDK | NEEDS CHANGE (M8), P1 severity, not a ban or rejection risk today |
| Fonts | COMPLIANT on licences at Y; NEEDS CHANGE for the voice guard (M12) and P14 (M13) |
| Apple slot | COMPLIANT for Android |
| Data safety | NEEDS CHANGE at the first upload (M15) |

## 8. HALTs for `docs/design-v2/pages/b1/gates.json`, under P11

They bind at the cutover's G1 refresh and G12F:
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). It closes when the policy is hosted at the single address of M5 (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's sweep gate, ruling 16's gates), and the link is captured opening on P11-01 and on the age route's A0.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Its in-app half closes as CMP-026, with the address equal in `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`. Its Play Console half closes at the first Play upload.
- **CMP-099** (`docs/design-v2/registry/INDEX.md:201`). The fix is on main: v1 `mobile/KokonadaHealth/src/auth/SignInScreen.tsx:85` uses the pre-approved image. It closes on two pieces of evidence:
  - a G11e capture P11-01 in both faces, pixel-equal to the shipped asset (and P11-14 at font 2.0 and in RTL);
  - a fresh download of the archive whose SHA-256 is compared to `mobile/KokonadaHealth/assets/brand/google/README.md:9`.
  Compliance re-issues the status line.

These three are the HALTs DEC-097 tied to hosting (`docs/design-v2/registry/INDEX.md:23`) plus the branding HALT. No new HALT on P11 at Y.

## 9. Carried to G5 and G12

- the six-image manifest and hashes;
- the checkbox state matrix, with no dimmed image;
- the first-layer accuracy against `backend/app/controllers/authController.js` at the cutover head;
- the M12 guard output;
- P11-01, P11-03, P11-09, P11-10 and P11-14;
- the Garmin notice: N/A.

VERDICT P11: BLOCK @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3. This is not a new HALT. The three listed HALTs are open, and BATCH MODE ruling 6 allows the lab-only batch to proceed with them. The BLOCK lifts at G5 when M3, M5, M6, M8 and M12 are absorbed.
## regulatory-researcher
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
## resilience-auditor
P11 · the age step (P11.age, P11.ageBlocked), sign-in with the terms checkbox — resilience constraint brief @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3

Inputs that bind: OR:9 (age before sign-in), OR:13 (the result on the device and the account, cleared at logout), OR:17 (month and year), OR:21 (blocked until the app closes, nothing stored), OR:27 (no age line on P11), OR:126-128 (terms: separate checkbox, version and time stored, 16+ with a parent's consent under 18). The boundary month is owner question O-1 (CH:1118-1120), still OPEN: code must not presume it (T9).

STATE MATRIX — age
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-173(p) | empty | hint shown, Continue hidden (never disabled); no default value | age page test |
| QA-173(p) | partial: month only or year only | hint; the IME done key does not submit | age page test |
| QA-173(p) | invalid: month 0/13, year out of bounds, future | the matching invalid line; nothing submitted | shadow.ageGate |
| QA-173(p) | valid → pass | `age: passed` in process memory; 0 KV, 0 Keychain, 0 requests, 0 logs carrying the input | shadow.ageNoTrace |
| QA-173(p) | valid → block | `ageBlocked` for the process; same zeros; no copy says "yet", none mentions an account | shadow.ageNoTrace |
| RA-127 | remount (font or locale change) | blocked and passed survive (a module store, CH:420) | shadow.ageNoTrace remount case |
| RA-127 | process death | blocked and passed reset to unasked (accepted by OR:21) | shadow.ageNoTrace isolateModules case |
| — | withReason (sessionEnded, accountDeleted) | the end notice once, above the age step | totality "age carries notice" |
| QA-013 | 200% font | fields and lines reflow; no truncation | static check; G11e A-frames at 2.0 |
| QA-038 | RTL | month on the right, year on the left, LTR digits isolated (SP:166,649) | G11e |
| RA-44 | non-ASCII digits, pasted whitespace | normalised (\p{Nd} → ASCII), trimmed | shadow.ageGate |
| RA-44 | device clock wrong (1970, 2000) | "today" floored at the build date; no adult blocked | shadow.ageGate |
| — | offline | the age step needs no network | ageNoTrace (0 requests) |
| — | width 320 / large | the fields keep min widths 96 / 144 (SP:128) | G11e |

STATE MATRIX — sign-in
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-176(p) | terms unticked | no Google sheet, no request; the button's state is explicit and announced | shadow.signInAttestation |
| QA-176(p) | ticked → busy | one Google call, one exchange; ProgressText after 400 ms, never before | signInModel.test.ts |
| QA-009 | slow: exchange hangs | network error at 15 s (auth.ts:25); a late answer installs nothing | loginFlow.test.ts:238; signInModel |
| QA-171(p) | cancelled | silent; 0 requests (auth.ts:102) | loginFlow.test.ts:173 |
| QA-171(p) | IN_PROGRESS | silent, never "Sign-in failed" (today 'unknown', auth.ts:18) | authErrors table |
| QA-171(p) | DEVELOPER_ERROR "10" | a distinct, logged code kind; G11P release key | authErrors table; G11P |
| QA-171(p) | playServices / network / noEmail / rejected / server | the matching key; never `message` | authErrors table; RA-34 guard |
| RA-35 | rateLimited (429, Retry-After up to 900 s) | carries retryAfterSec; the copy promises no fixed duration | authErrors.test.ts |
| QA-175(p) | success | the record is installed only after the server echoes the stored terms version; the age result and the date travel in the exchange | shadow.signInAttestation |
| RA-22 | malformed 200 (no token, no refresh, non-hex id) | persists nothing | shadow.loginResponse |
| QA-017 | process death in the chooser | a fresh graph → age step (unasked), no error | jest.resetModules case |
| QA-008 | error announcement | polite live region; no alert role (v1 uses alert, SignInScreen.tsx:103) and no Alert.alert | SignInPage.test.tsx |
| RA-36 | privacy or terms link fails to open | OPEN_FAILED plus the URL as selectable text; never canOpenURL (<queries> lists only Spotify, AndroidManifest.xml:46-50) | LegalLinks test; G11e P11-09 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 PARTIAL · m/src/auth/auth.ts:64-68,120-123; m/src/auth/SignInScreen.tsx:42-45; loginFlow.test.ts:88 · A 200 without a token routes in with no session; a non-hex id passes; a missing refresh installs '' and dies 15 min later. Fix: validate the token, the refresh and user.id ^[a-f0-9]{24}$ before any write, otherwise AuthError 'server'; retire loginFlow.test.ts:88 with a signed RETIRE entry (QA-041). Pin: shadow.loginResponse (RED at Y).
- RA-32 S1 · FIXED @ m/src/auth/auth.ts:21-41,48; pinned loginFlow.test.ts:238. The P11 port keeps one constant: 15 s in code, 20 s in CH:849; the architect picks one.
- RA-33 S2 · m/src/auth/auth.ts:12-19; m/src/auth/SignInScreen.tsx:30,37-38; m/jest.setup.js:30-37 · OPEN. Fix: map from string literals equal to the native constants; IN_PROGRESS silent; the latch in the port module. Pin: authErrors table plus a guard that the global mock's statusCodes, if exported, equals the literals.
- RA-34 S2 · m/src/auth/auth.ts:54-56 · OPEN for P11. Pin: a static guard that nothing under src/pages/P11/** reads `.message`; a marker message absent for every kind.
- RA-35 S2 · m/src/auth/authErrors.ts:11-20; auth.ts:52-57; signInWords.ts:13 · OPEN. Pin: a 429 with Retry-After 900 → retryAfterSec 900.
- RA-36 S2 · m/android/app/src/main/AndroidManifest.xml:46-50 · OPEN. Pin: no canOpenURL under src/design/v2/** or src/pages/**.
- RA-37 S1 · CLOSED by owner ruling OR:9 and CH:343-420 (age before any account). Pin: QA-173(p) via shadow.ageNoTrace.
- RA-44 S2 (moved from P10; updated to month and year) · planned m/src/auth/ageGate.ts (CH:153,859) · Fix: an injected "today" floored at the build date, \p{Nd} normalisation, trim, and the boundary-month rule as one exported constant tied to O-1's DEC once decided. Pin: shadow.ageGate.
- RA-120 S1 INTRODUCED · be/app/controllers/authController.js:46 (handleSso reads only deviceToken, platform and client); CH:384-392 (completeSignIn writes the result locally only) · The owner requires the age result on the account (OR:13), and the terms version and time stored (OR:128). As drafted nothing is sent. Any extra field the client adds is silently dropped by the server, the client cannot tell, and a follow-up call after sign-in can be lost to a kill. · fix: the exchange body carries `age:{over16:true,on:'YYYY-MM-DD'}` and `terms:{version}`, never the month or year; the server stores both in the write that creates or updates the account, stamps the time with its own clock, and echoes the stored terms version; the client installs nothing when the echo is missing or differs. Backend half is T4, owner (c), on its own PR; until then the lab runs against the fake port. · pin: shadow.signInAttestation (below); a G7 backend contract test "POST /api/auth/google with client:mobile persists the terms version, a server timestamp and the age result, and rejects a mobile-v2 request without them" (QA-175(p)). NOT VERIFIED until both exist.
- RA-123 S1 INTRODUCED · SP:238-240,849,934 (a reserved terms link only, no checkbox) vs OR:127 · As drafted, every sign-in proceeds without the terms acceptance the owner requires before sign-in. · fix: P11 gains a checkbox state (unticked, ticked) in the port; while unticked, no Google call and no request; the tick survives a remount, resets at process death and at every session end; the version is one constant that the exchange sends and the server echoes. · pin: shadow.signInAttestation "unticked"; SignInPage.test.tsx a11y (checkbox role, checked state announced); QA-176(p).
- RA-127 S2 INTRODUCED · CH:347,420 · "Until the app closes" must mean the process. Swiping from Recents does not always end the process, and a remount (font or locale) must not reset it. · fix: module store, no persistence; documented semantics. · pin: shadow.ageNoTrace remount and isolateModules cases; cutover G11e: block, change font_scale, still blocked; `am force-stop`, then relaunch → asked again.
- RA-21 S1 EXPOSED (device half) · after an involuntary end the next tap may skip the chooser · G11P.

STRESS CASES
- A double tap, a tap during the chooser, and a remount mid-flight → exactly 1 Google call and 1 exchange.
- A captive portal answering 200 HTML → unknown, nothing installed.
- 11 sign-in attempts in 15 min from one IP (the shared limiter, RA-46) → rateLimited with retryAfterSec; refreshes on the same IP are counted.
- Dec 31 23:59:59 and Jan 1 00:00:00 local time for someone born in December 16 years earlier → the boundary rule, deterministic.
- Year '١٩٩٠', '۱۹۹۰', '１９９０', ' 1990\n'; month '０٣'.
- A phone clock at 1970-01-01 → today floored at the build date.
- An under-16 answer, then a second answer of 1990 in the same process → still blocked.
- A Keychain read landing after the age submit (adult A's old session) → discarded (CH:405); the child never reaches A's account.
- Sign-in success whose response lacks the terms echo → nothing installed, the server error key shown.

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (updated, RED at Y; below).
2. shadow.ageGate.test.ts (new; RED until ageGate lands).
3. shadow.ageNoTrace.test.ts (new). 4. shadow.signInAttestation.test.ts (new).
5. authErrors table per RA-33 and RA-35 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with retryAfterSec; 5xx server; a thrown fetch network; "10" distinct.
6. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen.
7. SignInPage: one polite announcement, no alert role, focus to the status; order reason notice → wordmark → tagline → first layer → links → checkbox → status → Google button; the image 180×40 inside a ≥180×48 target, exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read.
8. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled.
9. Process death in the chooser → age step, no error.

EVIDENCE PLAN (DEC-192)
- jest: items 1–9.
- G11e at B1 (lab, fake SignInPort and fake age port): the age frames (ask states, invalid, blocked, withReason) and the sign-in frames P11-01..12, 02b, 02c and 08b (unticked, ticked, busy, each error); font 2.0 (image bounds ±0.5 dp); RTL (image pixel-equal to the asset); the TalkBack order; P11-09 with the browser disabled (`pm disable-user --user 0 com.android.chrome`).
- G11e at the cutover: the local evidence backend (OR:98) with the backend half of RA-120. A capture of the stored account fields is quoted by kind, never by value.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21).

FALSE-GREEN TRAPS
- RA-33: the hand-typed mock constants at loginFlow.test.ts:18-33.
- RA-34.
- A fake SignInPort says nothing about the release key.
- A test that renders the terms checkbox but mocks the port proves no request was gated.
- loginFlow.test.ts:88 pins the access-only install that RA-22 removes.

PROPOSED TESTS (P11) — m/src/__tests__/

=== shadow.loginResponse.test.ts ===
// RA-22 · QA-171 (proposed): a sign-in answer that does not carry a usable session and identity persists nothing and
// routes nowhere. RED at ba8c303 for: no token (auth.ts:120-123 returns the user), a token without a refresh
// (auth.ts:121 installs '', pinned the other way at loginFlow.test.ts:88: retire that pin with a signed RETIRE entry),
// and an id that is not an account id (auth.ts:66 checks only non-empty).
export {};

import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Keychain from 'react-native-keychain';
import { signInWithGoogle } from '../auth/auth';
import { FakeApi } from '../testing/api';

const GOOGLE = '/api/auth/google';
const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };

beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ type: 'success', data: { idToken: 'id-1' } });
});

describe('shadow · RA-22 · sign-in answers that cannot make a session persist nothing', () => {
  it('a cancel resolves null: no request, no session', async () => {
    const api = new FakeApi();
    (global as any).fetch = api.fetch;
    (GoogleSignin.signIn as jest.Mock).mockResolvedValueOnce({ type: 'cancelled', data: null });
    await expect(signInWithGoogle()).resolves.toBeNull();
    expect(api.log).toHaveLength(0);
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['no token', { refreshToken: 'krt', user: USER }],
    ['a token without a refresh token', { token: 'acc', user: USER }],
    ['no user', { token: 'acc', refreshToken: 'krt' }],
    ['a user without an id', { token: 'acc', refreshToken: 'krt', user: { displayName: 'D', email: 'd@x.io' } }],
    ["the id 'undefined'", { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'undefined' } }],
    ['an id that is not 24 hex', { token: 'acc', refreshToken: 'krt', user: { ...USER, id: 'u1' } }],
  ])('a 200 with %s rejects and writes nothing', async (_label, body) => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).reply(200, body);
    (global as any).fetch = api.fetch;
    await expect(signInWithGoogle()).rejects.toBeDefined();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });

  it('a 200 whose body is not JSON (a captive portal) rejects and writes nothing', async () => {
    const api = new FakeApi();
    api.on('POST', GOOGLE).malformedJson(200);
    (global as any).fetch = api.fetch;
    await expect(signInWithGoogle()).rejects.toBeDefined();
    expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
  });
});

=== shadow.ageGate.test.ts ===
// RA-44 · QA-173 (proposed): the pure age evaluator (CH: src/auth/ageGate.ts) over month and year (owner ruling 3).
// The boundary month is owner question O-1 (OPEN): the test reads the rule from one exported constant and never
// presumes it. RED until the module lands. Only the import bindings may adapt.
export {};

import { evaluateAge, BOUNDARY_MONTH_PASSES, BUILD_DATE_FLOOR } from '../auth/ageGate';

const TODAY = new Date(2026, 10, 15, 12, 0, 0); // 15 Nov 2026, device local time
const boundary = BOUNDARY_MONTH_PASSES ? 'pass' : 'block';

describe('shadow · RA-44 · month and year, evaluated against a trusted today', () => {
  it.each([
    ['born Oct 2010 (16 last month)', { month: '10', year: '2010' }, 'pass'],
    ['born Nov 2010 (the boundary month)', { month: '11', year: '2010' }, boundary],
    ['born Dec 2010', { month: '12', year: '2010' }, 'block'],
    ['born Jan 2011', { month: '1', year: '2011' }, 'block'],
    ['born Jan 1990', { month: '01', year: '1990' }, 'pass'],
  ])('%s', (_l, input, expected) => {
    expect(evaluateAge(input, TODAY)).toBe(expected);
  });

  it.each([
    ['month 0', { month: '0', year: '1990' }],
    ['month 13', { month: '13', year: '1990' }],
    ['a three-digit year', { month: '5', year: '199' }],
    ['a future month', { month: '12', year: '2026' }],
    ['letters', { month: 'ab', year: '1990' }],
    ['empty', { month: '', year: '' }],
  ])('%s is invalid, never a pass or a block', (_l, input) => {
    expect(evaluateAge(input, TODAY)).toBe('invalid');
  });

  it.each([
    ['Arabic-Indic', { month: '٠١', year: '١٩٩٠' }],
    ['Persian', { month: '۰۱', year: '۱۹۹۰' }],
    ['full-width', { month: '０１', year: '１９９０' }],
    ['pasted whitespace', { month: ' 1 ', year: ' 1990\n' }],
  ])('%s digits normalise to the same answer as ASCII', (_l, input) => {
    expect(evaluateAge(input, TODAY)).toBe('pass');
  });

  it('the year boundary in local time: Dec 31 23:59:59 versus Jan 1 00:00:00', () => {
    const dec = { month: '12', year: '2010' };
    expect(evaluateAge(dec, new Date(2026, 11, 31, 23, 59, 59))).toBe(boundary);
    expect(evaluateAge(dec, new Date(2027, 0, 1, 0, 0, 0))).toBe('pass');
  });

  it('a device clock before the build date is floored, so an adult is never blocked by a wrong clock', () => {
    expect(BUILD_DATE_FLOOR.getTime()).toBeGreaterThan(new Date(2026, 0, 1).getTime());
    expect(evaluateAge({ month: '1', year: '1990' }, new Date(1970, 0, 1))).toBe('pass');
    expect(evaluateAge({ month: '1', year: '2000' }, new Date(2000, 5, 1))).toBe('pass');
  });
});

=== shadow.ageNoTrace.test.ts ===
// QA-173 (proposed), RA-127, owner rulings 1, 3 and 4: an answer to the age step leaves no trace: no KV write, no
// Keychain write, no request, no log carrying the input. A block holds for the process (a remount keeps it) and a new
// process asks again. RED until the age port (CH: src/app/ports/age.ts) and P1's store land; only bindings may adapt.
export {};

import * as Keychain from 'react-native-keychain';
import { MMKV } from 'react-native-mmkv';

const LOGS = ['log', 'warn', 'info', 'error', 'debug'] as const;

function spies() {
  const fetchSpy = jest.fn();
  (global as any).fetch = fetchSpy;
  const kv = jest.spyOn(MMKV.prototype as any, 'set');
  const logs = LOGS.map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  return { fetchSpy, kv, logs };
}

afterEach(() => { jest.restoreAllMocks(); jest.clearAllMocks(); });

describe('shadow · QA-173 · the age step stores and sends nothing', () => {
  it('an under-16 answer: blocked, zeros everywhere, and a second answer in the same process stays blocked', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { bootStore } = require('../pages/P1/boot/bootStore');
      const { fetchSpy, kv, logs } = spies();
      await submit({ month: '6', year: '2020' });
      expect(bootStore.getState().age).toBe('blocked');
      await submit({ month: '6', year: '1990' });
      expect(bootStore.getState().age).toBe('blocked');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(kv).not.toHaveBeenCalled();
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      for (const s of logs) for (const call of s.mock.calls) expect(JSON.stringify(call)).not.toMatch(/2020|1990/);
    });
  });

  it('a passing answer: passed in memory, with the same zeros until sign-in', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { bootStore } = require('../pages/P1/boot/bootStore');
      const { fetchSpy, kv } = spies();
      await submit({ month: '1', year: '1990' });
      expect(bootStore.getState().age).toBe('passed');
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(kv).not.toHaveBeenCalled();
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });

  it('RA-127: a new process (a fresh module graph) asks again', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      await submit({ month: '6', year: '2020' });
    });
    await jest.isolateModulesAsync(async () => {
      const { bootStore } = require('../pages/P1/boot/bootStore');
      expect(bootStore.getState().age).toBe('unasked');
    });
  });
});

=== shadow.signInAttestation.test.ts ===
// RA-120, RA-123 · QA-175, QA-176 (proposed), owner rulings 2, 3, 31 and 33: no sign-in leaves without a passed age
// step and a ticked terms box; the exchange carries the age result, its date and the terms version (never the month
// or year, never a client time); a 200 that does not echo the stored terms version installs nothing. RED until the
// P11 ports land; only bindings may adapt (CH: SignInPort; the terms version constant).
export {};

import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Keychain from 'react-native-keychain';

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };

function exchangeServer(reply: (body: any) => { status: number; body: unknown }) {
  const bodies: any[] = [];
  (global as any).fetch = jest.fn(async (_url: string, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? '{}');
    bodies.push(body);
    const r = reply(body);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body };
  });
  return bodies;
}

beforeEach(() => {
  jest.clearAllMocks();
  (GoogleSignin.signIn as jest.Mock).mockResolvedValue({ type: 'success', data: { idToken: 'id-1' } });
});

describe('shadow · RA-120 / RA-123 · what a sign-in carries and when it may leave', () => {
  it('without a passed age step in this process: 0 Google calls, 0 requests', async () => {
    await jest.isolateModulesAsync(async () => {
      const { signIn } = require('../app/ports/signIn');
      const bodies = exchangeServer(() => ({ status: 500, body: {} }));
      await signIn({ termsAccepted: true });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('RA-123: with the terms box unticked, no Google sheet opens and no request leaves', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      await submit({ month: '1', year: '1990' });
      const bodies = exchangeServer(() => ({ status: 500, body: {} }));
      await signIn({ termsAccepted: false });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('RA-120: the exchange carries the age result, its date and the terms version, and nothing it must not', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      const { TERMS_VERSION } = require('../legal/terms');
      await submit({ month: '1', year: '1990' });
      const bodies = exchangeServer(() => ({ status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER, terms: { version: TERMS_VERSION } } }));
      await signIn({ termsAccepted: true });
      expect(bodies).toHaveLength(1);
      expect(bodies[0].age).toEqual({ over16: true, on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
      expect(bodies[0].terms).toEqual({ version: TERMS_VERSION });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('RA-120: a 200 that does not echo the stored terms version installs nothing', async () => {
    await jest.isolateModulesAsync(async () => {
      const { submit } = require('../app/ports/age');
      const { signIn } = require('../app/ports/signIn');
      await submit({ month: '1', year: '1990' });
      exchangeServer(() => ({ status: 200, body: { token: 'acc', refreshToken: 'krt', user: USER } }));
      await signIn({ termsAccepted: true });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
    });
  });
});

STABILITY: Read at Y, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (pinned in loginFlow.test.ts). The age step and the terms gate have no code and no pin. O-1 is open (T9).
