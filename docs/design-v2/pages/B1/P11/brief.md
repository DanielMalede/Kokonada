## compliance-auditor
# P11 · Sign-in: compliance constraint brief (G1, R2, R2b)

Input SHA (R2b): ffc07a83436946ab6869fdee4f29a8140199e360. Input SHA (R2): 118e7fd25b246d41965236c83f5c3ff97d64eb8e. Paths are relative to the repository root at that SHA.
- (R3) Input SHA (M1): 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13. "(R3)" marks this round's changes. The round is limited to DEC-194 items 91–97 (item 98).
- Sources: my fetches of 2026-11-26. (R2) Nothing was re-fetched. (R2b) One re-fetch: Play User Data policy (https://support.google.com/googleplay/android-developer/answer/10144311), 2026-11-26. (R3) One fetch, for P1's policy-changed notice: Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), 2026-11-27, page dated "Last updated February 15, 2024".
- Charter (R2): `docs/design-v2/pages/B1/P11/charter.md`. (R2b) The R2b revision, input J1b 2b1d03a3. (R3) The R3 revision, input L2 a12b6c2a, read at M1.
- Rulings (R2): `docs/design-v2/decisions/DEC-194.md` items 1–6, 22, 28–34, 38, 44, 66–80, and `docs/design-v2/decisions/DEC-195.md`. (R2b) DEC-194 items 81–88, and items 89–90 as the charter cites them. (R3) DEC-194 items 89–98 as recorded at M1, and DEC-196 as the charter cites it. Items 99 and 100 as the dispatch states them, not in DEC-194 at M1.
- (R2) Under P1-I B the age route is P1's. Its items moved to P1's brief.

## 1. External surfaces

| Surface | Detail at Y (R2: unchanged at I unless marked) |
|---|---|
| Google sign-in SDK | `@react-native-google-signin/google-signin` ^16.1.2 (`mobile/KokonadaHealth/package.json:16`), configured with only `webClientId` (`mobile/KokonadaHealth/src/auth/auth.ts:85`), so it uses the default openid, email and profile scopes. `hasPlayServices` and `signIn` are at `:97-98`. (R3) Every outcome of the v2 port carries `stage: 'google' | 'exchange'`, read only by the sign-in adapter (charter §2 C7). Nothing new is sent to Google. |
| Endpoints | POST /api/auth/google with `{idToken, platform, client}` (`mobile/KokonadaHealth/src/auth/auth.ts:112`). (R2) Later, `ageAttestation` and `termsVersion`, each only while its switch is on, and both off until M4 (item 69; charter §2 C7). (R2b) Also `ageConsent:{version, language, hash}` while recording is on. The response gains the codes `no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off` and `attestation_required` (T8, charter §9). (R3) Also the request field `termsLanguage` whenever `termsVersion` is sent, the echo `terms:{version, language}`, and the response field `policy:{version}` on the 200. All are additive and absent at today's defaults (T8, charter §9). |
| Stored server-side | name, email, Google subject. The picture is no longer stored (`backend/app/controllers/authController.js:22,67`). Earlier stored values still exist in `backend/app/models/User.js:18` and are exported at `backend/app/services/privacy/userDataExport.js:56` until item 44's class (b) purge (R2: BE-277, charter LG-B1-1). (R2) Later: `termsAcceptance{version, at}` and the age record (see R2-1). (R2b) `ageAttestation{over16, at}` and `ageConsent{purpose:'age_check', version, language, textHash, at}`, written once (items 86, 90), erased with the User document, and exported (charter LG-B1-1). (R3) `termsAcceptance{version, language, at}` (item 93; T4), exported with its language. Nothing is stored for the policy version. |
| Google button assets | six pre-approved PNGs (`mobile/KokonadaHealth/assets/brand/google/README.md:9-22`), hashed by `mobile/KokonadaHealth/src/auth/__tests__/googleBrandAssets.test.ts:38-43` |
| Brand | BrandMark and the wordmark |
| Fonts | Heebo and Bellefair (`mobile/KokonadaHealth/assets/fonts/README.md`) |
| Legal links | the privacy link (`mobile/KokonadaHealth/src/legal/legalLinks.ts:15-25`); (R2) `TERMS_OF_USE_*`, added by the held branch (charter §3), with Hebrew twins. (R2b) Both open P1's in-app reader as bundled text, never `openURL` (items 88, 89). (R3) The ⟦privacy contact⟧ is selectable text inside `who`, never a link. P11's closure makes 0 `openURL` calls (charter §3, §10). |
| Terms checkbox | the F10 Checkbox, `signIn.terms.label` (item 31). (R2b) The reader opens over the mounted page, so the tick is kept. (R3) The tick survives an exchange failure. It does not survive a cancel or a Google-step error, because the page unmounts (charter §3). |
| (R2) Parental line | `signIn.parental`, for everyone (item 70) |
| (R2) AI line | the shared `legal.aiDisclosure.short` heldCopy inside the first layer `use` (item 38). v1 keeps its own line until the cutover (item 77). (R3) It is bound as its own element after `signIn.notice.firstLayer.recipients`; `use` is retired as a key name (charter §6). |
| Apple | iOS-only slot (CMP-104) |
| OS permissions | none |
| Spotify and YouTube | not called. YouTube is sealed (`backend/app/config/youtubeSeal.js:3-9`). Spotify is dormant through version 1 (item 34). |

## 2. MUST

- **M1 · CMP-099.** The button is Google's pre-approved image, unmodified, for the current face.
  - Source: "Your website or app must follow these guidelines to complete the app verification process."
  - Source: "you must preserve the aspect ratio so that the Google logo is not stretched."
  - Source: "you can't change the size or color of the Google "G" logo."
  - Never tinted, dimmed, padded, cropped, overlaid, mirrored or re-exported.
  - The busy state leaves the image untouched and inert, with "Signing in…" as text. v1's ActivityIndicator (`mobile/KokonadaHealth/src/auth/GoogleSignInButton.tsx:2`) does not carry into v2.
  - (R2) Charter §3 and §8: every settled frame is at opacity 1 and native scale, and there is no tint at any settled frame. The crossfade runs at most once per 400 ms. COMPLIANT.
  - (R2b) Under F-WAIT B, the Well holds the hint in the button's place while the wait runs. The image is absent, never dimmed. COMPLIANT.
  - (R3) Item 91 leaves the image untouched. After a cancel or a Google-step error the page unmounts; while a wait runs, on return too, the image is absent, never dimmed (charter §4, §11). COMPLIANT.
- **M2 · CMP-100 and CMP-101.** The label is the drawn "Sign in with Google". Source: "Don't … use the term "Google" by itself in the button to represent the action". The button is "displayed at least as prominently as other third party sign-in options". On Android the Apple slot renders 0 nodes, so the Google button is the only third-party option.
- **M3 · The terms checkbox (items 30, 31 and 33) and the Google button.** An unticked checkbox must not change the Google image (M1).
  - (R2) **CLOSED** by DEC-195 FY-1 A, which is my option (b): the button is hidden until the tick, and every settled frame is at full opacity (charter §3, §4, §10).
  - Forbidden still: a dimmed, greyed, overlaid or `opacity` < 1 resting image.
  - The checkbox is never pre-ticked. Its wording is regulatory's.
- **M4 · CMP-026.** The hosted privacy policy is linked on sign-in before any account exists. Source: Spotify Terms V.12, "You must display a privacy policy to end users before they install or signup to your SDA." The same address appears in the store listing.
  - (R2b) **CHANGED by DEC-194 items 88 and 89.** On P11 the policy is displayed in P1's reader as bundled text, which meets "display". The hosted address stays the store listing's address and is shown in the reader as selectable text. The conditions of P1's M18 a and d bind here.
  - (R3) P1's M18 f (labelling) and the reader's top line (item 97) bind here too.
- **M5 · CMP-081.** The link is in the app on P11. Source: Play Health Content and Services, "Your app must post a privacy policy link in the designated field within Play Console" and "a privacy policy link or text within the app itself". The in-app address, the Health Connect rationale address (`mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`), the Play Console field and the OAuth consent screen are one address.
  - At Y, both spellings name the superseded DEC-116 address. DEC-186 (`docs/design-v2/DECISIONS.md:193`) moved it to kokonada.com/privacy/.
  - Google's verification requirements: "The Privacy Policy should be hosted within the domain that hosts your homepage", it "must be linked from the OAuth consent screen", and the homepage link "should match the link you added on your OAuth consent screen configuration".
  - Change the address on the held branch, J18, (c), with `legalLinks.test.ts` keeping the two spellings equal.
  - (R2) **CLOSED in plan** by charter §3 Privacy link. (R2) The Hebrew twins (item 73) carry the same address. The HALTs stay listed.
  - (R2b) **CHANGED.** The in-app half is met by text in the app (Play User Data, re-fetched: "a privacy policy link or text within the app itself"). The single hosted address still binds the Play Console field, the OAuth consent screen, `strings.xml:6` and the address shown in the reader. Play adds that it must be "available on an active, publicly accessible and non-geofenced URL (no PDFs)" and "non-editable".
- **M6 · Accurate first layer.** Source: Google API Services User Data Policy, "Be transparent about the data you access with clear and prominent privacy disclosures", and the disclosures must explain how the app accesses, uses, stores and shares Google user data. Since #310, Kokonada keeps the Google name, email address and account ID only.
  - The default `profile` scope means the ID token still carries the picture claim (`auth.ts:85`), which the server reads and discards (`authController.js:22`).
  - The first-layer text must not say the picture is kept. Whether it must name the picture as received and not kept is regulatory's to word.
  - Until item 44's purge runs, any stored values must be disclosed in the policy.
  - (R2) **CLOSED for the charter**: §6 `who` names "keeps" the Google name, email address and Google account ID. The wording is regulatory's.
  - (R2b) The truth-gated `who` clause for the terms version and the age record once recording is on (charter §6, REG-P11-R2-2) keeps the first layer accurate. COMPLIANT.
  - (R3) That clause now also covers the language of the terms accepted (item 93). "Error reports" and "email" in `recipients` are each truth-gated, and a recipient that receives nothing is not named (charter §6). Source, re-read for R3: "Your Privacy Policy and all in-product privacy notifications should be accurate, comprehensive, and easily accessible." COMPLIANT in the charter; the two facts are settled before M4.
- **M7 · Least privilege.** Request no Google scope beyond openid, email and profile. Source: "Only request access to the permissions necessary to implement your application's features or services." No `scopes`, `offlineAccess` or `forceCodeForRefreshToken` is added to `configure`. The age step adds nothing to the Google request.
  - (R2) **CLOSED** by the charter §2 C7 pin.
- **M8 · The Credential Manager decision (NEEDS CHANGE, not a HALT).** google-signin 16.1.2's Android module uses the legacy `GoogleSignInClient` / `GoogleSignIn` API, on play-services-auth 21.4.0 by default.
  - Google's guide: "Google Sign-In for Android (as part of com.google.android.gms:play-services-auth) is deprecated and will be removed from the Google Play services Auth SDK in a future release." The Play Games schedule says "Since September 2026, the Google Sign-In for Android API is no longer supported."
  - Required before the cutover: a TASKS row and decision to migrate to Credential Manager with "Sign in with Google". The pre-approved button assets stay valid there ("Fully supports the standard button").
  - Required until then: an explicit play-services-auth version pin that is never bumped past a release that removes GSI, and Google sign-in on the release client as a G11P item.
  - (R2) **CHANGED:** absorbed in charter §5 and §10 (G11P release sign-in). Still, at I `TASKS.md` has no row, and no `googlePlayServicesAuthVersion` pin exists under `mobile/KokonadaHealth/android/`. STILL OPEN as R2-3.
  - (R2b) **CHANGED, corrected.** The row exists: MB-059 (`TASKS.md:1235-1238`). Its compliance update of 2026-11-25 records that `play-services-auth` 22.0.0 (2026-08-26) and `play-services-base` 18.11.0 (2026-09-17) removed the legacy API. So the pin must hold `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, with a dependency-report guard. At J2, no pin exists under `mobile/KokonadaHealth/android/`. Charter §5's new MB- row would duplicate MB-059; see R2b-5.
  - (R3) **CHANGED.** Charter §5 now cites MB-059, files no duplicate, names both pins with the guard, and binds them to any release build. That closes the charter half. In the tree at M1, MB-059 is still P2 and unamended (`TASKS.md:1235-1238`), and no Gradle file under `mobile/KokonadaHealth/android/` names `play-services-auth` or `play-services-base`. The amendment and the pin are STILL OPEN, as a release-build condition.
  - (R3) Charter §5 also records that a Credential Manager bottom sheet may never report the app in the background, so the item-91 reset never depends on a background being observed. The migration therefore cannot weaken the reset.
- **M9 · CMP-102.** Google sign-in uses the native SDK (Credential Manager after migration). No WebView. (R2b) The legal reader uses no WebView either.
- **M10 · CMP-130.** Locked spellings: "Google", "Google Play services" in `signIn.error.playServices`, and "Sign in with Google". They stay in Latin in Hebrew and are bidi-isolated.
  - (R3) **CHANGED.** `signIn.error.playServices` is retired (item 94; charter §6). A Play services failure is a Google-stage outcome: it lands on P1's age route under a line that names no provider. No v2 string now carries "Google Play services". The locks on "Google" and "Sign in with Google" stand, and bind any exchange-stage copy that names Google, such as `signIn.error.noEmail`.
- **M11 · CMP-103, CMP-099 and DEC-051.** The English pre-approved image is used until F7. Source: "Localization of this text … is permitted and encouraged", not required. (R2) **CLOSED** by DEC-195 P11-A.
- **M12 · CMP-122, the voice face.** No voice-role string (`signIn.tagline`, in EN or HE) may contain U+05F4 or any code point missing from the shipped Bellefair cmap (`mobile/KokonadaHealth/assets/fonts/README.md:68-70`). A planted ״ must fail the guard. Heebo strings are not restricted.
  - (R2) **CLOSED in plan** by charter §0.3, §6 and §10 Jest.
  - (R2b) The bundled terms and policy opened from P11 fall under P1's R2b-2.
  - (R3) P1's R2b-2 is closed in plan: the reader renders no voice-role text, with a pin (P1 charter §7).
- **M13 · CMP-117.** Before any build reaches anyone else, the P14 licences page shows each family's copyright line and OFL. The fonts are not linked into the APK at Y (`mobile/KokonadaHealth/assets/fonts/README.md:75-80`). (R2) STILL OPEN, at P14.
- **M14 · CMP-110.** None of these is ever under a system bar at any font scale or scroll position: the first layer, (R2) the parental line, the links, the checkbox, the status line and the Google target (Android 16 edge-to-edge).
  - (R2) **CLOSED in plan** by charter §10, idle on API 36 with 3-button and gesture navigation. Evidence owed.
  - (R3) The wait hint in the button's place is in the same list.
- **M15 · CMP-089.** (R2, CHANGED by items 33, 69 and 80) These are new collected fields:
  - the terms version and time;
  - the age consent record, which once recording is on must be the full item-80 record (R2-1).

  They are T4 and owner (c), and they go into the Data safety answers before any Play upload. Both switches are off until M4.
  - (R2b) **CLOSED in the charter** (C7, LG-B1-1, the export and the declarations). The Data safety answers remain owed at the first upload: they "must consistently match your app's privacy policy disclosures" (Play User Data).
  - (R3) Item 93 adds the language of the terms acceptance: a new field on a user-data path (T4, owner (c)). **CLOSED in the charter:** C7 sends `termsLanguage`, LG-B1-1 records and echoes it, and the export and `docs/PRIVACY_DECLARATIONS.md` carry it. The Data safety answers at the first upload cover it. The policy version adds no user field.
- **M16 · CMP-104 and CMP-105, iOS later.** Wherever Google sign-in is offered on iOS, Sign in with Apple is offered as an equivalent. Source: App Review 4.8, "must also offer as an equivalent option another login service" limited to name and email, which "allows users to keep their email address private", with no ad tracking without consent. The Android slot stays code-only (DEC-195 P11-B, P11-C). The HIG was not fetched (iOS is frozen).
- **(R2) M17 · The AI line in the first layer (CMP-134, CMP-109).**
  - It names no provider and suggests no provider feeds or endorses the inference. Source: Spotify Policy II.1.
  - It is the one shared key `legal.aiDisclosure.short`, bound and never re-typed, entering only with the held branch (item 77).
  - It is truth-gated with OQ-3.
  - (R3) It is bound as its own element after `recipients`, not inside a key (charter §6). No compliance effect.
- **(R2) M18 · Store identity (item 29).** The ⟦controller⟧ in `who` must match the Play developer account name at the first upload (R2-6). (R2b) CLOSED as carried (charter §6).
- **(R2) M19 · Target audience (item 70; CMP-027, CMP-094).** The `signIn.parental` line states that a user under 18 uses the app with a parent's consent. The store target-audience answers at the first upload must be consistent with the 16+ gate and that line, with no child-appeal listing elements. Carried to P13 (R2-7). The form's current age groups were not re-fetched, and that is UNVERIFIED here. (R2b) CLOSED as carried (charter §6).
- **(R2b) M20 · Refusal copy (CMP-098, CMP-130).** `signIn.error.termsOutdated` and `signIn.error.attestationRequired` (charter §6, proposed N): from compliance's side, N is acceptable on three conditions:
  - they name no store, or name it only as "Google Play" in locked Latin, bidi-isolated;
  - they promise an update only when one can exist, which charter §2's rule (no server version bump before a forced-update path) secures;
  - they blame no provider.
  - (R3) Both are exchange-stage outcomes, so they still show on this page with the pass and the tick kept (charter §4).
- **(R2b) M21 · The rate-limited wait (CMP-098).** Copy never promises a wait shorter than the server's (charter §8). F-WAIT B meets this, A does not.
  - (R3) **CLOSED in the charter.** F-WAIT B is ruled (DEC-196). The hold lives in the adapter, so it outlives the page's unmount and a new pass, and a press inside it makes 0 Google calls. Above 900 s no number is shown. `signIn.wait.over` says only that the person can try again (charter §2, §6, §8; P11-D4).
- **(R3) M22 · The stage of an outcome (DEC-194 items 91 and 94).** Only exchange-stage outcomes are drawn on this page. A Google-stage outcome never shows here as an error, and this page has no wording for a cancel (charter §3, §4, §8). The line a person sees after such a reset is P1's, under P1's M20. My 0021 conditions are met: `signIn.error.noEmail` stays on this page, no provider is blamed, and the wait outlives the reset.
- **(R3) M23 · The policy version on the exchange (DEC-194 items 92 and 97).** The 200 may carry `policy:{version}`, handed to P1's policy port after the install. It is never required, it comes from Kokonada's own backend, and nothing is stored for it (charter §2). P1's M19 holds the constraints. No new recipient.

## 3. MUST NOT

- **N1.** No home-made Google button, no Google Sans text button, no G without the button boundary and text, no busy spinner over the image.
- **N2.** No email sign-in surface. POST /signup and /login are not consumed. (R2) Charter §2 amends BE-256 or files a new row for their bypass of both fields.
- **N3.** No health claim in the first layer beyond the truth-gated optional clause (charter §6, item 37). No provider name in any AI text (CMP-134). (R2) The age-route half of N3 moved to P1's brief.
- **N4.** No build reaches anyone but the owner while §8's HALTs are open. No Play upload while CMP-093 is open.
- **N5.** No terms text on screen before it exists and is hosted. The terms link is a reserved place until the held branch (R2, charter §3). The terms must carry CMP-048 (YouTube III.A.1) before YouTube is unsealed, and CMP-065 (the Garmin protections) before Garmin opens under item 42. (R2b) Whether selectable text in the reader meets those providers' link duties is UNVERIFIED (P1's R2b-4).
- **(R2b) N6.** P11 never calls `openURL` for the policy or the terms (charter §10 Jest), and never builds a second reader. (R3) P11's closure makes 0 `openURL` calls at all: the contact is selectable text (charter §10).
- **(R3) N7.** No Google-step error and no wording for a cancel on this page. No claim that sign-in will work once a wait is over. No promised wait shorter than the server's (charter §8).

## 4. Open questions

- **OQ-1 (checkbox scope).** (R2) **CHANGED.** Item 31 rules a separate terms-only checkbox. YouTube III.A.2 ("Each API Client must require users to agree to a privacy policy before users can access the API Client's features") stays dormant while YouTube is sealed. When it unseals, a privacy-policy agreement is owed, in the terms text or as its own tick. The checkbox design allows both.
- **OQ-2.** CMP-065: the Garmin agreement §5.3 terms protections (repo copy, not re-fetchable). If Garmin keys open before 12-19 (item 42), the hosted terms must carry them at the cutover. (R2) STILL OPEN.
- **OQ-3.** Whether the tagline "Music tuned to how you feel." and the AI line in the first layer are true, with Spotify dormant (item 34) and the music provider open (DAN-135). CMP-098 and Play Deceptive Behavior ("misrepresent their functionality, or claim impossible features") apply. This is truth-gated at M4. (R2) STILL OPEN. Item 38 now fixes the AI line's meaning.
- **OQ-4.** Whether OAuth brand verification applies to basic scopes is UNVERIFIED. The homepage and policy must sit on the verified domain regardless (M5). (R2) STILL OPEN.
- **OQ-5 (T9).** (R2) **CLOSED** for the rulings this page presumes. DEC-194 and DEC-195 are recorded at I. (R2b) Items 89–90 wait for their DEC-194 entry before a batch PR or gate verdict presumes them (P1 charter §0.8). (R3) Items 89–98 are recorded at M1. Items 99 and 100 are not; nor are the rulings on F-96K, F-ABANDON and F-93. A batch PR or gate verdict that presumes any of them waits for the record.
- **(R2b) OQ-6 (the reader, G5).** Answered in P1's brief, §7c. For this page: the in-app copies meet Google's sign-in and OAuth duties, because the OAuth consent screen keeps the hosted URL and the branding guidelines set no link duty. The contact row's reset on `signIn` engages no store or provider rule (O-9 is regulatory's and the owner's). (R3) Recorded in charter §5. O-9 is not raised: the contact is selectable text, so no reset arises.
- **(R3) OQ-7 (F-93, the wire shape of the terms language).** The architect's. No store or provider rule bears on it. Either shape meets M15, as long as the server refuses one field without the other before any write, which the charter pins.

## 5. Locked strings

| Key | Value | Lock |
|---|---|---|
| `signIn.google.a11y` | "Sign in with Google" | DEC-104, the drawn words |
| `brand.wordmark` | "Kokonada" | — |
| `PRIVACY_POLICY_LABEL` | "Privacy policy" | `mobile/KokonadaHealth/src/legal/legalLinks.ts:18` |
| `PRIVACY_POLICY_HINT` | "Opens in your browser" | `:21`. (R2b) v1 only; false and unused on v2 |
| `PRIVACY_POLICY_OPEN_FAILED` | — | `:25`. (R2b) v1 only |
| `PRIVACY_POLICY_URL` | bound, with the M5 change on the held branch | — (R2b) shown as selectable text in the reader |
| (R2) Hebrew twins of `PRIVACY_POLICY_*` | held branch, item 73; same URL | — |
| `signIn.error.playServices` | must keep "Google Play services" verbatim | — (R3) retired with the key (item 94; M10). No v2 string carries the phrase |
| (R2) `TERMS_OF_USE_LABEL` | "Terms of use" (replaces my `signIn.links.terms`) | reserved until the held branch. (R2b) `_HINT` and `_OPEN_FAILED` are not needed (charter §3) |

## 6. Reserved slots

All are heldCopy unless marked:
- `signIn.tagline` (collapsible; voice role under the U+05F4 guard);
- `signIn.notice.firstLayer.who`, `.use` and `.choice` (required, never collapsible);
  - (R3) `.recipients` replaces `.use` as the key name (charter §6). The shared AI constant follows it as its own bound element;
- (R2) `signIn.parental` (required, item 70);
- `TERMS_OF_USE_*` (reserved place until the held branch; R2 replaces `signIn.links.terms`);
- `signIn.terms.label` with its required state (never pre-ticked);
- ⟦controller⟧ (item 28) and ⟦privacy contact⟧ (item 22), bound constants on the held branch (J18, (c));
- (R2) the age slots moved to P1 (P1-I B);
- (R2b) the bundled terms and policy (`src/legal/documents/**`, R, shared with P1, P9 and P14);
- (R3) N, not held: `signIn.error.rateLimitedLater`, `signIn.wait.hint` and `signIn.wait.over`, under M21 and N7.

## 7. Surface verdicts

| Surface | Verdict (R2) |
|---|---|
| Google button assets | COMPLIANT on hashes. The re-hash against Google's current archive is UNVERIFIED. |
| Busy, idle and tick-gated states | COMPLIANT (M1, M3; FY-1 A) |
| Privacy link | HALT open (§8); the address is COMPLIANT in plan (M5). (R2b) It opens in the in-app reader: COMPLIANT in design (M4, M5) |
| First layer | COMPLIANT in the charter (M6, M17); the wording is regulatory's; OQ-3 is truth-gated |
| Parental line | COMPLIANT as a reserved slot; R2-7 carried |
| Scopes | COMPLIANT (M7) |
| SDK | NEEDS CHANGE (M8; R2-3): no TASKS row and no pin at I. (R2b) MB-059 is the row; the pin is owed before any release build (R2b-5). (R3) The charter cites MB-059; at M1 the row is unamended and the pin is absent, so NEEDS CHANGE stands for any release build |
| Fonts | COMPLIANT on licences and the voice guard in plan; P14 owed (M13) |
| Apple slot | COMPLIANT for Android |
| Exchange body and stored record | (R2) NEEDS CHANGE: R2-1. (R2b) COMPLIANT in the charter. (R3) Still COMPLIANT in the charter with the terms language (M15) |
| (R2b) Refusal copy and wait | COMPLIANT as proposed N, under M20 and M21 (F-WAIT B). (R3) M21 is closed in the charter |
| Data safety | NEEDS CHANGE at the first upload (M15) |
| (R3) Reset on the Google step | COMPLIANT in plan (M22; M1 unaffected) |
| (R3) Policy version on the exchange | COMPLIANT in plan (M23) |

## 7a. (R2) Status of my round-1 items

- **G1 items:**
  - M1, M2, M9, M10 and M16 COMPLIANT.
  - M3 CLOSED (FY-1 A).
  - M4 STILL OPEN (HALT).
  - M5 CLOSED in plan (charter §3).
  - M6 CLOSED for the charter (§6).
  - M7 CLOSED (§2 pin).
  - M8 CHANGED, STILL OPEN (R2-3).
  - M11 CLOSED (P11-A).
  - M12 CLOSED in plan.
  - M13 STILL OPEN (P14).
  - M14 CLOSED in plan (§10).
  - M15 CHANGED (item 80).
  - OQ-1 CHANGED. OQ-2, OQ-3 and OQ-4 STILL OPEN. OQ-5 CLOSED.
- **G5 items:**
  - P11-C1 COMPLIANT.
  - P11-C2 CLOSED (charter §3, §10).
  - P11-C3 CLOSED in plan (§3).
  - P11-C4 CHANGED, STILL OPEN (R2-3).
  - P11-C5 CLOSED in plan.
  - P11-C6 CLOSED in plan (§10; P1 §12 for the age screens).
  - P11-C7 CLOSED (P1 §3 Contact; P11 §10 Jest).
  - P11-C8 CLOSED (§2 pin).
  - P11-C9 CLOSED by item 66 and P1-I B. The age section leaves P11's spec.

## 7b. (R2) New findings

- **R2-1 · P1 · item 80 against LG-B1-1 and C7.** The server half records `ageAttestation{over16:true, at}` and the client half sends `ageAttestation:{over16:true}`. Item 80 requires purpose, text version, language and text hash once recording is on.
  - Fix: as in P1's brief R2-1. The exchange body, `User.js`, the echo-and-refuse rule and the G7 contract test carry the full record. The export and `docs/PRIVACY_DECLARATIONS.md` list it. It stays off until M4. T4 and owner (c).
- **R2-3 · P1 · the Credential Manager decision is not tracked.**
  - Rule: Google's deprecation notice (M8). CLAUDE.md § Working rules, "Every finding becomes a `TASKS.md` row at once".
  - Fix: file the row now. Add the explicit `play-services-auth` pin in LA's lane before any release build.
- **R2-6 · P2 · item 29.** As in P1's brief.
- **R2-7 · P2 · item 70 and the store target audience.** Carried to P13 and the first upload (M19).

## 7c. (R2b) Status of my round-2 findings, and new findings at J2

- **R2-1: CLOSED** by charter C7 (`ageConsent` in the exchange; the hash form; `shadow.ageConsentHash`; the echo with strict comparison; both directions pinned), LG-B1-1 (`AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES`; 409 `age_consent_mismatch`; written once per items 86 and 90; refuse first, write once; the export; the declarations) and the G7 file `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer. The behaviour is NOT VERIFIED until that file runs.
- **R2-3: CHANGED, corrected.** My round-2 statement that no TASKS row existed was wrong: MB-059 (`TASKS.md:1235-1238`) is the row. The pin is still absent at J2.
- **R2-6: CLOSED as carried** (charter §6).
- **R2-7: CLOSED as carried** (charter §6).
- **R2b-5 · P1 · use MB-059, file no duplicate.**
  - Problem: charter §5 tells the scribe to file a new MB- row for the Credential Manager decision and the pin. MB-059 already holds it, as P2.
  - Fix:
    - Amend MB-059 instead: raise it to P1; add "P11's decision recorded before the cutover"; name the pin as `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, enforced by a Gradle dependency-report guard (its own 2026-11-25 update); review J7, plus J6 if a native file changes.
    - Change charter §5's bullet to cite MB-059.
    - The pin is a condition for any release build, not for this lab-only batch's G1.
- **The reader on P11:** P1's R2b-2 (typeface) and R2b-3 (one text) bind P11's terms and privacy rows too.

## 7d. (R3) Status of my wave-2 findings (verdict 0021), and my fork positions

**Findings of verdict 0021 that named a line:**
- **P11-D1 (item 91): CLOSED** in the charter. §1 Scope, §3 (Terms box, Error), §4 (`cancelled` is no longer a state; where each error lands), §7, §8 and §10 (the exit filmstrip; G11P's cancel lands on the age route). Item 94 keeps exchange failures on this page, so my conditions are met as M22 states.
- **P11-D2 (item 93): CLOSED** in the charter. C7 (`termsLanguage`, the echo with its language), LG-B1-1 (`termsAcceptance{version, language, at}`, the 409 for one field without the other, the export, the declarations) and the G7 cases. The Data safety answers stay owed at the first upload. NOT VERIFIED until `backend/tests/shadow.ssoAttestation.test.js` runs.
- **P11-D3 (MB-059 and the pin): CHANGED.** CLOSED in the charter (§5). STILL OPEN in the tree at M1: MB-059 is unamended and P2, and no pin exists. The charter's amendment does not raise the row's priority; I do not insist on the label, as long as the row says it binds any release build. R2b-5 has the same status.
- **P11-D4 (`signIn.wait.over`): CLOSED** in the charter (§6, §8). The designer's wording is confirmed at G5.
- **O-9: CLOSED.** The contact is selectable text, and P11's closure makes 0 `openURL` calls. The exact-string pin of P11-C7 is replaced by that zero.

**Fork positions (non-legal, the orchestrator's under DEC-142):**
- **F-ABANDON (charter §12; P1 §14): A, abort.** It fails closed on the device; under B a person who pressed back could be signed in, and an account made, without seeing it happen.
- **F-96K (P1 §14): A, per account.** It fails toward showing, and the key goes with the account at deletion.

**New findings at M1:** none on P11's own surfaces. P1's R3-1 (the order of a policy version bump) and R3-2 (a notice is not a consent prompt) touch LG-B1-1's `PRIVACY_POLICY_VERSION` line and are recorded in P1's brief.

## 8. HALTs for `docs/design-v2/pages/B1/gates.json`, under P11

They bind at the cutover's G1 refresh and G12F. (R2b) The binding list is P11's entry in `gates.json` (charter §11; P1 §0.7).
- **CMP-026** (`docs/design-v2/registry/INDEX.md:128`). It closes when the policy is hosted at the single address of M5 (DEC-186, DAN-015, the owner's (c) on the exact text, DEC-156's sweep gate, ruling 16's gates), and the link is captured opening on P11's idle state, in EN and (R2) HE. (R2b, CHANGED by items 88 and 89) "The link opening" becomes the reader opening from sign-in, in EN and HE, with the version, the date and the hosted address shown. It also needs the bundled copy equal to the hosted page at the cutover head (P1's R2b-3). (R3) The policy-notice capture that P1's CMP-026 now needs is taken once, on P1; P11's entry closes with it.
- **CMP-081** (`docs/design-v2/registry/INDEX.md:183`). Its in-app half closes as CMP-026, with the address equal in `mobile/KokonadaHealth/src/legal/legalLinks.ts:15` and `mobile/KokonadaHealth/android/app/src/main/res/values/strings.xml:6`. Its Play Console half closes at the first Play upload. (R2b) The in-app half is met by text in the app, and the address equality still binds.
- **CMP-099** (`docs/design-v2/registry/INDEX.md:201`). The fix is on main: v1 `mobile/KokonadaHealth/src/auth/SignInScreen.tsx:85` uses the pre-approved image. It closes on two pieces of evidence:
  - a G11e capture of the settled ticked frame in both faces, pixel-equal to the shipped asset, and at font 2.0 and in RTL;
  - a fresh download of the archive whose SHA-256 is compared to `mobile/KokonadaHealth/assets/brand/google/README.md:9`.

  Compliance re-issues the status line. (R3) Item 91 does not touch it: the image is absent, never dimmed.

(R2) The age-route listing of CMP-026 and CMP-081 moved to P1. No new HALT on P11 at I. (R2b) None at J2 either. (R3) None at M1 either.

## 9. Carried to G5 and G12

- the six-image manifest and hashes;
- the tick-gated state matrix, with no dimmed settled frame;
- the first-layer accuracy against `backend/app/controllers/authController.js` at the cutover head;
- the M12 guard output;
- the §10 captures, including `signIn.parental` at budget;
- (R2) the R2-1 record shape at the LG-B1-1 G7 test;
- (R2b) the `shadow.ssoAttestation.test.js` run output (raw reads, strict-mode control);
- (R2b) the reader-over-ticked-frame capture, pixel-equal after back (charter §10);
- (R2b) the M20 refusal-copy wording, and the F-WAIT ruling's copy;
- (R2b) MB-059 amended, and the pin in the tree before any release build;
- (R3) the exit filmstrip and the wait-on-return capture (charter §10), against M1 and M21;
- (R3) the wording of `signIn.wait.hint`, `signIn.wait.over` and `signIn.error.rateLimitedLater` against N7;
- (R3) the two recipient facts behind `recipients` (error reports, email), settled before M4 (M6);
- (R3) the terms-language and policy-version cases in the `shadow.ssoAttestation.test.js` output;
- (R3) the zero-`openURL` pin on P11's closure;
- the Garmin notice: N/A.

VERDICT P11 (R2b): APPROVE @ ffc07a83436946ab6869fdee4f29a8140199e360, as a brief. R2-1 is closed in the charter. R2-3 was my own error, and R2b-5 moves it to MB-059 with the pin as a release-build condition. No HALT is new, and CMP-026, CMP-081 and CMP-099 stay listed.

VERDICT P11 (R3): APPROVE @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13, as a brief. P11-D1, D2 and D4 are closed in the charter. P11-D3 is closed in the charter and still open in the tree, as a release-build condition. No HALT is new, and CMP-026, CMP-081 and CMP-099 stay listed.
## regulatory-researcher
# P11 · Sign-in: regulatory G1 brief, round 2
(R2b) Input SHA ffc07a83436946ab6869fdee4f29a8140199e360 (J2; at I: 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1: ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3) · worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`) · (R2b) charter R2b at J1b 2b1d03a, read at J2 · prepares, never decides; the owner decides in counsel's place (DEC-190).
(R3) Input SHA 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (M1) · charter R3 (input L2 a12b6c2a55d056d681612ac74deb86a39d9b49c4), read at M1 · a third, targeted round limited to DEC-194 items 91–97 (item 98) · no source fetched · "(R3)" marks every change.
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

(R3) The R3 charter has renumbered them again. R3 references are to the R3 charter by section, read at M1.

## (R2b) Disposition of round-2 findings
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P11-R2-1 (item 80's record) | CLOSED | items 80, 83, 86, 87 and 90. C7 `:69-74`, `:81`; LG-B1-1 `:111-123`, `:130-141`; G7 on MongoMemoryServer with raw reads `:143-163`. Fix (b)'s "409 like terms" is `age_consent_mismatch` `:113-116`; (g) deletion `:139`, `:162` |
| REG-P11-R2-2 (the "keeps" list once recording is on) | CLOSED in charter | §6 `:242`, with my proposal as the starting text |
| REG-P11-R2-3 (`signIn.parental` guard) | CLOSED | §3 `:181` |

## (R3) Disposition of the round-2 wave-2 findings (verdict 0022) and of the R2b findings left open
| Finding | Status | Closed by, or what remains |
|---|---|---|
| REG-P11-G5R2-1 (item 91) | CLOSED in charter | Items 91 and 94; the line by items 95 and 99, drawn by P1. Charter §1 Scope; §2 C7 "The outcome carries its stage" and "IN_PROGRESS is not a settle"; §3 Terms box and Error; §4 (`cancelled` is no longer a state here; "Where each error lands"); §7; §10. The broad reading is not taken. The spec errata are the designer's in this wave and were not re-read. The exit filmstrip and G11P are NOT VERIFIED until run |
| REG-P11-G5R2-2 (item 93; the `termsAcceptance` lines of charter §2) | CLOSED in charter | C7 `termsLanguage` and the echo `terms:{version, language}`; LG-B1-1 (the record, the two 409s, `User.js`, the export, the declarations, `REQUIRE_SIGNUP_ATTESTATION`); the G7 cases; §6 `who`. The "language read" assumption is carried to his (c) on the LG-B1-1 PR, as written. The wire shape is F-93, the architect's. Reviewer's note: REG-P11-R3-1 |
| REG-P11-G5R2-3 (the bundled documents' own versions) | CLOSED in charter | C7 `shadow.termsVersionParity`, three document checks on the held branch; P1 charter §2 C10 "Parity". The hosted-page half is G12F's (P1 charter §12). Remainder: P1 brief REG-P1-R3-3 |
| REG-P11-G5R2-4 (recipients; two facts) | CHANGED: the gate is chartered, the facts are STILL OPEN | §6: "error reports" and "email" are each truth-gated, and the session settles both before M4. Neither fact was re-read in this dispatch |
| REG-P11-G5R2-5 (one key name; charter §6) | CLOSED | §6: `signIn.notice.firstLayer.recipients`; `use` retired; the AI constant is its own element. §6 below is renamed to match |
| REG-P11-G5R2-6 ("receive this data") | CLOSED in charter | §6 |
| REG-P11-R2b-1 (the version accepted is the version shown) | CLOSED in charter | as REG-P11-G5R2-3 |
| REG-P11-R2b-2 (Sentry) | CHANGED | as REG-P11-G5R2-4 |
| REG-P11-R2b-3 (write-once record at a version bump) | STANDS as a note | charter §2 keeps the server bump waiting for a forced-update path, and adds that a terms change for a signed-in person is unruled |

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
- **REG-P11-R2b-1 · items 31, 33, 88 and 89; REG-217 · P2** (R3: CLOSED in charter)
  - The problem: the terms are read in the reader from the bundled document (`:183`), while the exchange sends `TERMS_VERSION` (`:106-107`). `shadow.termsVersionParity` (`:90`) keeps the client and server constants equal, but nothing ties the bundled terms document's own version to `TERMS_VERSION`. Without that tie, a person can accept a version they were not shown.
  - Fix: a pin that the bundled terms document's version (shown at its top, P1 §7 `:511`) equals `TERMS_VERSION` in each language, and that the bundled policy's version equals the version the hosted page publishes. It joins `shadow.termsVersionParity` or sits beside it.
- **REG-P11-R2b-2 · [IL-PPL] s.11 (recipients); REG-217 · P2** (R3: CHANGED; the gate is chartered and the facts are open)
  - The problem: the checked fact (`DEC-194.md:194`) is that Sentry runs with `sendDefaultPii: false`, events are scrubbed by `beforeSend`, and `setUser` is never called (`backend/app/config/sentry.js`). If no sign-in datum reaches Sentry, then "error-report providers process it", in a line about the sign-in data, claims more than is true.
  - Fix: a check, the session's to make, that no sign-in field reaches Sentry: request bodies, headers and breadcrumbs on `/api/auth/google`. If none does, `firstLayer.use` drops error reports, and the policy names Sentry for technical data. If one does, the line names it with its place (event data in Frankfurt, metadata in the US, per DEC-190's facts).
- **REG-P11-R2b-3 · items 86, 87 and 90; owner (c) · P2 (a note for the first version bump, not M4)**
  - Under item 86 the record is written once and never overwritten (`:121`). Each later sign-in asks again and ticks again (ruling 2) and is checked against the current hash (item 87), but only the first text is stored. After a material change to the age texts, the stored record proves only the earlier version.
  - The charter already makes any server version bump wait for a forced-update path, with the old-version window an owner (c) question (`:132`). This note joins that question: whether a material change also rewrites the record.

## (R3) New findings
Severity as in verdict 0022. None is P0, and none stops a lab-only build.

- **REG-P11-R3-1 · item 93; T4; owner (c) · P2 · the T4 reviewer's note on `termsAcceptance.language`**
  - The field: `en` or `he`, the catalog the sign-in page rendered, stored with the version and a server-clock time, exported, and erased with the User document (charter §2).
  - The notice: `who`'s truth-gated clause names it (charter §6). The R2 proposal did not, so it is revised in §6 below.
  - The assumption stays his: "the language read" is the language the page rendered, and the reader opens in that language. A person may tick without opening the reader, so the record proves which text was offered, not that it was read. That is equally true of the version.
  - A refusal for a missing or invalid language reaches the person as `termsOutdated` ("this version cannot sign in; update it"). That is true of a client fault and claims nothing about the terms, so the class N stands.
- **REG-P11-R3-2 · REG-217; [IL-CPL] s.2(א) · P2 · a wording guard, for the spec and for M4**
  - The fact: an account can exist on the server while this device shows an error or the person has left. The cases in the charter:
    - a 200 that the client refuses for a missing or wrong echo, or as malformed (§2, §4): the server has already created or updated the account;
    - the 15 s deadline passing while the server completes;
    - an abandoned attempt under F-ABANDON A (P1 charter §14), whose failure-modes cell says so.
  - With recording on, the one-time `ageConsent` and the terms acceptance are written for that attempt. They are true of what the person did: passed, ticked and chose the account.
  - The guard: no `signIn.error.*` string, and no line shown after a return, says or implies that nothing was saved or that no account was created. "Sign-in wasn't completed" is the limit of what is known on the device.
  - P1's line `shell.notice.signInIncomplete` is not affected: it shows only after a Google-stage settle, where no request was made.
- **REG-P11-R3-3 · P2 · a charter line cites verdict 0022 for more than it said**
  - Charter §5 (R3): "Both are answered (verdicts 0021 and 0022; P1 §7). The in-app copies satisfy the duties".
  - What 0022 said is in the P1 brief, REG-P1-R3-6. In short: it raised no objection on the reproduced s.11 text to a contact shown as text, and it said nothing about Google's sign-in or OAuth link duties, which are the compliance side's.
  - Fix: attribute the first answer to verdict 0021 alone.
- **Classes of the new wait keys (charter §6), for G5:** `signIn.wait.hint`, `signIn.wait.over` and `signIn.error.rateLimitedLater` carry a truth duty only, so N stands, under P11-S-M8 as extended in §4b.
- **Note, not a finding:** the wait hold survives a pre-sign-in exit within the process (charter §2). It is one monotonic deadline in memory, not age state and not personal data, and what it shows the next person is true of the server. It is not persisted, so "nothing is persisted before sign-in" (charter §0.4) holds.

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
- (R3) No source was fetched for this round. The owner's items 91–98 are read in `docs/design-v2/decisions/DEC-194.md` at M1.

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
  - (R3) `termsLanguage` travels with `termsVersion`, so it too is sent and recorded only from M4 (item 93; charter §2).
  - (R3) `PRIVACY_POLICY_VERSION` is null until M4, and while it is null the `policy` field is absent from the exchange 200 and from `/me` (charter §2).

## 2. JURISDICTION MATRIX
| Market | Instrument | Test | Status |
|---|---|---|---|
| IL | PPL s.11 (notice), ss.13–14 (rights) | a request for personal data for a database: sign-in, and (R2) the terms record and the age consent record once recording is on; (R3) the terms record now with its language | REPRODUCTION; official UNRETRIEVED |
| IL | Legal Capacity Law ss.3–6 | the terms of use as a minor's legal act (16–17); (R2) `signIn.parental` (item 70) | REPRODUCTION |
| IL | PPA consent paper | bundling; minors | UNRETRIEVED |
| IL | Consumer Protection Law s.2 | misleading statements about use, benefit or risk; (R2b) the rate-limit wait (F-WAIT); (R3) what the error copy implies about the server (REG-P11-R3-2) | REPRODUCTION |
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
  - (R3) Two facts now, both the session's to settle before M4 (charter §6): whether an exception message can carry a sign-in value to the error reporter, and whether the backend sends any mail. The key is now `signIn.notice.firstLayer.recipients`.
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
  - (ii) what is kept: the Google name, email address and Google account ID; (R2) and, once recording is on, the terms acceptance and the age consent record (REG-P11-R2-2); (R3) the terms acceptance with its language (item 93);
  - (iii) the purpose: to create and protect the account;
  - (iv) the recipients by category, with where they store data: hosting, database (Sydney, no backup, item 43), error reports and email (P11-Q5). (R2b) Hosting in the US (`sfo`). Error reports only per REG-P11-R2b-2. Email (Gmail) in the US; (R3) error reports and email are each named only if the fact holds (charter §6);
  - (v) the rights to see and correct the data (ss.13, 14), and deletion, which the app offers through DELETE `/api/auth/account` (`backend/app/routes/auth.js:22`);
  - (vi) voluntariness and the result of refusing: no law requires it, and there is no Kokonada without an account;
  - (vii) the AI line of item 38, as the most impactful processing, word for word the same constant as P10 uses. (R2) `legal.aiDisclosure.short`, bound (charter `:153`); v1 keeps its own line until the cutover (item 77). (R3) Bound as its own element after the recipients line, not inside that key (charter §6).
  - (R3) The privacy contact in `who` is selectable text, never a link, and this page makes 0 `openURL` calls (charter §3). On the s.11 text as reproduced, the contact is content.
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
  - (R3, item 93) The language is stored with them, and a bundled terms document exists for every language the client can send (charter §2, `shadow.termsVersionParity`).
  - (R3, items 91 and 94) The tick survives an exchange failure and does not survive a cancel or a Google-step error, because the page unmounts (charter §3). Each new attempt after a reset is a fresh tick.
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
  - (R3) Extended: above 900 s no number is shown, and `signIn.wait.over` never claims that sign-in will now work (charter §2, §6, §8).
- (R3, new) P11-S-M9 (items 91, 94, 95 and 99): a cancel or an error of Google's own step is never drawn on this page. The person lands on P1's age route with P1's one line. Only exchange-stage outcomes show an error here, with the pass and the tick kept (charter §4).
- (R3, new) P11-S-M10 (REG-217; REG-P11-R3-2): no error copy says or implies that nothing was saved or that no account was created.

MUST NOT
- P11-S-N1 (REG-035; GDPR Art. 7(2), by choice; [IL-PPA-CONSENT] UNRETRIEVED):
  - the terms checkbox never bundles acceptance of the privacy policy, health consent, or any other consent; (R2) that includes the age consent and the parental line;
  - sign-in is never consent to health processing.
  - (R3) A signed-in person's sight of the policy-changed notice is never taken as acceptance of the new policy (P1 brief, P1-N4).
- P11-S-N2: the Google tap never counts as acceptance of the terms.
- P11-S-N3 (REG-070, REG-075, REG-262): the tagline makes no health-effect, calming or therapeutic claim.
- P11-S-N4 (DEC-104):
  - the Google button's label is never translated;
  - the image is never altered (the compliance rules).

OPEN (all the owner's)
- P11-Q5, a fact: Railway's region, and whether Sentry events carry sign-in data (DEC-190 facts: Sentry event data in Frankfurt, its metadata in the US; Atlas in Sydney; Gmail in the US). Covering note question 6. (R2b) Closed by the checked fact. Its remainder is REG-P11-R2b-2, a fact for the session.
- (R2) P11-Q1 to P11-Q4 and P11-Q6 are closed (items 70, 78, 68, 69 and 76).
- (R2b) The chooser deferral that P11 §7 `:257` relies on is P1-Q7 (P1's brief). (R3) CLOSED by items 91 and 94.
- (R3) A leave during the exchange is P1-Q9 (P1 brief, REG-P1-R3-1). It decides whether one path here ends on sign-in with its error or on the age route.
- (R3) Unruled and carried to the first version bump: how a change of the terms reaches a person who is already signed in (charter §2).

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
  - (R3) The same two branches now apply to email: the backend sends mail, so the mail provider is named; or it sends none, so it is not (charter §6).
- (R3) **Item 91's reach (0022's question 1):** ruled the narrow way by item 94. Google-stage outcomes go to the age route; exchange-stage outcomes stay here.
- (R3) **F-ABANDON (non-legal; the orchestrator's):**
  - A, abort: the device installs nothing after the person left. An account or record the server wrote before the abort reached it stays, unused (REG-P11-R3-2).
  - B, let it finish: a sign-in can complete after the person left the screen, and the next launch opens signed in.
  - Either way, P11-S-M10 holds.
- **Attaches in every branch:** §4b.

## 6. REGULATED SLOTS (OPS-522) and owner (c)
Each "R" key below is a heldCopy slot on F3-B, with the text approved at M4.

| Key | Duty | Held branch | Cutover (c) list |
|---|---|---|---|
| (R2) the `age.*` keys and `legal.privacyContact` | moved to P1's table | — | — |
| `signIn.notice.firstLayer.who`, `.use`, `.choice` | s.11; Art. 13 (by choice) | R, required, never collapses. (R3) `.use` is now `.recipients` (charter §6) | yes |
| ⟦controller⟧ = "Kokonada, operated by ⟦his full name⟧" (item 28) | s.11 controller | R | yes |
| `signIn.terms.label` and the `TERMS_OF_USE_*` constants | the terms (items 30, 31) | R | yes |
| (R2) `signIn.parental` | [IL-CAP] s.4; item 70 | R, required; budget EN ≤ 90, HE ≤ 100 | yes |
| `signIn.tagline` | truth (REG-070, REG-262; DAN-135) | R, collapsible | yes |
| `legal.aiDisclosure.short` (bound) | item 38 | R (P10's key, shared) | yes |
| `PRIVACY_POLICY_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED` | a provider-required and store-required link (REG-048) | bound, J18; (R2) Hebrew twins | yes (the URL changes) |
| `signIn.google.a11y` "Sign in with Google" | provider-required | locked | yes |
| `signIn.error.*`, `signIn.busy`, (R2) `signIn.terms.openFailed` | none found | N. (R3) Under P11-S-M10. `signIn.error.playServices` is retired (charter §6) | no |
| (R2b) `signIn.error.termsOutdated`, `signIn.error.attestationRequired` | a truth duty only: "this version cannot sign in; update it" names no legal fact. The class N is confirmed, provided neither claims the terms changed, because `recording_off` and `age_consent_mismatch` map to the same kind (`:85`) | N | listed as N |
| (R2b) the terms hint (the Well's text while the box is unticked) | none found, provided it never implies that pressing anything accepts the terms (P11-S-N2) | N | no |
| (R2b) `signIn.terms.openFailed` | retired (`:237`, `:251`) | — | — |
| (R2b) the bundled terms and policy | items 88 and 89 | R, J18, (c), P1's gate | yes |
| (R3) `signIn.wait.hint`, `signIn.wait.over`, `signIn.error.rateLimitedLater` | a truth duty only (P11-S-M8) | N | no |

PROPOSALS, none approved, all for M4 (EN / HE):
- `firstLayer.who`
  - EN: "Responsible for your data: Kokonada, operated by ⟦his full name⟧ · privacy@kokonada.com. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account." (R2) Plus REG-P11-R2-2's clause once recording is on.
  - HE: "האחראית על המידע שלך: Kokonada, בהפעלת ⟦שם מלא⟧ · privacy@kokonada.com. בכניסה Kokonada שומרת את השם, כתובת האימייל ומזהה החשבון שלך ב-Google, כדי ליצור את החשבון שלך ולהגן עליו."
  - (R3, item 93; REG-P1-G5R2-4) The clause, revised to name the language and the consent record, truth-gated and approved with the switches:
    - EN: "…and, from when you sign in, the version and language of the terms you accepted, and your age check's yes-or-no with the record of your consent to it".
    - HE: "…ומרגע הכניסה גם את הגרסה והשפה של תנאי השימוש שקיבלת, ואת תוצאת הכן או לא של בדיקת הגיל עם רישום ההסכמה שלך לה".
- `firstLayer.use`
  - EN: "Kokonada's hosting, database, error-report and email providers process it only to run Kokonada, in ⟦the countries policy v1 names⟧. ⟦the item-38 AI line, verbatim⟧"
  - HE: "ספקי האחסון, מסד הנתונים, דיווחי התקלות והדואר של Kokonada מעבדים אותו רק כדי להפעיל את Kokonada, ב⟦המדינות שבמדיניות גרסה 1⟧. ⟦שורת ה-AI של סעיף 38, מילה במילה⟧"
  - (R2b) On the checked fact, if REG-P11-R2b-2 finds no sign-in field in Sentry:
    - EN: "Kokonada's hosting, database and email providers process it only to run Kokonada, in the United States and Australia. ⟦the item-38 AI line, verbatim⟧"
    - HE: "ספקי האחסון, מסד הנתונים והדואר של Kokonada מעבדים אותו רק כדי להפעיל את Kokonada, בארצות הברית ובאוסטרליה. ⟦שורת ה-AI של סעיף 38, מילה במילה⟧"
  - (R3, REG-P11-G5R2-5 and -6) The key is `firstLayer.recipients`. The line stands alone, so "it" becomes "this data" / "את המידע הזה", and the AI constant is no longer inside the string.
  - (R3, REG-P11-G5R2-4) If both facts come out as verdict 0022 read them (no sign-in value reaches the error reporter, and the backend sends no mail):
    - EN: "Kokonada's hosting and database providers process this data only to run Kokonada, in the United States and Australia."
    - HE: "ספקי האחסון ומסד הנתונים של Kokonada מעבדים את המידע הזה רק כדי להפעיל את Kokonada, בארצות הברית ובאוסטרליה."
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
- (R3) Items 89–98 are recorded at M1. Items 99 and 100 are ruled and await recording; item 99 decides what a person sees after a Google-step error on this page's path. F-93 (the architect's) and F-ABANDON (the orchestrator's) also await recording.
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
- **(R3) The argument (the language field is unnecessary):** the version already identifies the text, and each language is a translation of one document, so recording the language adds data without adding proof.
  - What it must overcome: the two language texts are separate documents a person reads separately, and the owner ruled that the record say which (item 93). The field is one of two fixed values and reveals nothing the app's own display did not.
- **(R3) The argument against P11-S-M10:** an error on the device means sign-in failed, so the person is entitled to assume nothing happened.
  - What it must overcome: in three chartered cases the server has already written the account (REG-P11-R3-2). The first layer told the person what is kept "when you sign in"; a line that then denies it would be a statement the code makes false.

## 10. UNRETRIEVED
- The PPL consolidated after Amendment 13. It would settle s.11's statutory items, including whether "the result of refusing" is statutory. Open the Knesset PDF in a browser.
- [IL-PPA-CONSENT]. It would settle bundling of the terms with consent, and minors. (R2) `gov.il/he/pages/consent-2026`, from an Israeli connection (403 twice).
- The Authority's AI guidance. It would settle what is expected of the AI line in Israel. gov.il.
- [IL-TRF] reg. 2(4) and reg. 3. It would settle the transfer sentence. Nevo or gov.il. (R2b) It now bears on hosting in the US as well as on Atlas in Sydney.
- IS 5568. It would settle the fields and the checkbox. The Standards Institution (paid).
- EDPB Guidelines 05/2020 §7.1 and 2/2019 ¶26. They would settle consent by children and the contract basis. edpb.europa.eu.
- Policy v1 and terms v1, which do not exist yet. They would settle every cross-reference in the first layer. They are drafted for M4.
- (R2b) Sentry's own event payload for `/api/auth/google`. It would settle REG-P11-R2b-2. The session inspects a scrubbed test event in Sentry, or the `beforeSend` code path, without quoting values.
- (R3) Whether the backend sends any mail. A fact, not a source: verdict 0022's grep found no mail module, and nothing beyond the grep was checked. The session confirms it before M4.

## 11. QUESTIONS FOR COUNSEL (the owner, DEC-190)
(R2) P11-Q5 (covering note question 6) and REG-P11-R2-1's storage shape, which is the architect's and goes to the owner's (c) on the PR. Covering note question 3 decides the hash. (R2b) All answered: P11-Q5 by the checked fact, the storage shape by item 86, the hash by item 83. Open on this page: the chooser deferral (P1-Q7) and policy updates (P1-Q8), the covering note's questions 1 and 2 at J2. REG-P11-R2b-3 waits for the first version bump.
(R3) P1-Q7 and P1-Q8 are answered by items 91–97. Open on this page: P1-Q9 (the covering note's question 1 at M1), which is P1's. For his (c) on the LG-B1-1 PR: the "language read" assumption and the new `termsAcceptance.language` path.

## 12. WHAT I AM NOT SAYING
- Not that item 70's line makes the use of the app by 16- and 17-year-olds lawful, or unlawful.
- Not that the first layer meets s.11.
- Not that GDPR does not apply: no market of v1 is in the EU on the owner's fact, and he chose EU grade.
- None of the proposals is approved text.
- (R2b) Not that an in-app copy meets Google's or Play's link duties. That is compliance's question.
- (R2b) Not that Sentry receives no personal data. The checked fact covers the id and the email; REG-P11-R2b-2 covers the rest.
- (R3) Not that the recorded language proves the terms were read. It records which text was offered.
- (R3) Not that the backend sends no mail, or that no sign-in value reaches the error reporter. Both are open facts.
- (R3) Not that an account written for an abandoned or refused attempt is unlawful to keep. The finding is about what the copy may say.
## resilience-auditor
## resilience-auditor
P11 · sign-in with the terms checkbox (R2: the `signIn` route only; the age step is P1's under P1-I B) — resilience constraint brief, round 3 @ 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13 (round 2b @ ffc07a83436946ab6869fdee4f29a8140199e360; round 2 @ 118e7fd25b246d41965236c83f5c3ff97d64eb8e; round 1 @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

(R2) Inputs that bind:
- DEC-194 items 1, 2, 31, 32, 33, 66, 69 (the switches are off until M4), 70 (`signIn.parental`), 77 and 80;
- (R2b) DEC-194 items 81 (an exit resets the pass), 83 and 87 (the hash's text and the server's check), 86 and 90 (the record written once, at creation or at the first valid sign-in after recording starts), 88 and 89 (the policy and the terms in P1's reader, as bundled text);
- DEC-195 FY-1 / P11-H A (the Well hides the button until the box is ticked; every settled frame of the button at opacity 1 and native scale), FY-3 / P11-G A (R2b: reopened as F-WAIT, recommended B), P11-A, P11-B and P11-C;
- P11-E and O-6 are the owner's (T4, (c)).
- (R3) DEC-194 items 91 and 94 (a cancel or an error of Google's own step resets the pass; an exchange failure keeps it and shows its error here), 95 (the line is P1's), 93 (the terms acceptance records the language), 92 and 97 (the policy version rides on the exchange 200 and on `/me`) and 98 (this round);
- (R3) DEC-196: F-WAIT B (the true wait, a 60 s hold for a garbage or absent header) and F-EXIT A with RA-162 and RA-163;
- (R3) Open forks: F-ABANDON (P1 charter §14; my position is in P1's block) and F-93 (the architect's; the tests below are written on A, the sibling field).

STATE MATRIX — sign-in
| QA | State | Must hold | Pin / evidence |
|---|---|---|---|
| QA-176(p) | terms unticked | no Google sheet, no request; the Well keeps the hint in the button's place | shadow.signInAttestation |
| QA-176(p) | ticked | the button crossfades in (≤ 1 change per 400 ms); every settled frame at opacity 1 and native scale, pixel-equal to the asset | G11e on API 36 |
| (R2) | untick after tick, then a press during the fade-out | 0 Google calls (the press reads the box, never the Well's lagging state) | SignInPage test on the Well clock |
| QA-176(p) | ticked → busy | one Google call, one exchange; ProgressText after 400 ms, never before; it ends only on the port's typed outcome | signInModel.test.ts |
| QA-009 | slow: exchange hangs | `network` at 15 s (C7); no page timer; a late answer installs nothing | loginFlow.test.ts:238; signInModel |
| QA-171(p) | cancelled | silent; 0 requests | loginFlow.test.ts:173 |
| (R3, items 91, 94 and 95; this replaces the row above) | cancelled | no longer a state of this page: 0 requests, the pass is reset, and the person lands on P1's age route, unasked, with P1's line; the tick goes with the page; the outcome's `stage` is `google` | shadow.signInAttestation "a cancel"; P1 shadow.ageNoTrace settle cases; loginFlow.test.ts stage case |
| QA-171(p) | IN_PROGRESS | silent, never an error | authErrors table |
| (R3, RA-166 hole 3; RA-175) | a second press while a step is in flight | still busy; 0 SDK calls; no `SIGN_IN_PENDING(off)`; the pass and the tick kept | P1 shadow.ageNoTrace "second press"; signInModel single flight |
| QA-171(p) | DEVELOPER_ERROR "10" | (R2, C7) `generic` copy, plus a log code (no payload) that tells it apart; G11P release key | authErrors table; G11P |
| (R3, item 94; RA-172) | DEVELOPER_ERROR "10" | a Google-stage error: P1's age route with P1's line, never drawn here; its own log code, the code only (T1). On a release with a wrong key the person loops age → Google → age with the neutral line and nothing more, so the log code is the only signal | authErrors table (the log code); P1 shadow.ageNoTrace; G11P release key |
| QA-171(p) | playServices / network / noEmail / rejected / server | the matching key; never `message` | authErrors table; the `.message` static guard |
| (R3, item 94; RA-166 hole 1) | where each error lands | here, with the pass and the tick kept (stage `exchange`): network from the exchange and its deadline, noEmail, rateLimited and rateLimitedLater, server, rejected, termsOutdated, attestationRequired, the missing or wrong echo, the malformed 200, unknown from the exchange. On P1's age route with the line (stage `google`): playServices, a Google-origin network (code 7), DEVELOPER_ERROR, any other Google-origin unknown, a result with no idToken. `signIn.error.playServices` is retired | loginFlow.test.ts "the stage of every outcome, one case per producer"; shadow.signInAttestation exchange-failure cases; P1 shadow.ageNoTrace |
| (R2, RA-155) | 422 `attestation_required` / 409 `terms_version_mismatch` | their own kinds, never `noEmail` or `unknown`; (R2b) 409 `age_consent_mismatch` and `recording_off` → `termsOutdated` | shadow.authRefusalCodes (R2b) |
| RA-35 → (R2) RA-160 | rateLimited (429; Retry-After up to 900 s, authLimiter's 15 min window) | the wait shown is true, and no Google call while it runs; (R2b, F-WAIT B) whole minutes rounded up, at least 1; a missing or garbage value: no number and a 60 s hold; the hold on a monotonic clock; (R3, RA-170) the hold lives in `signInAdapter.ts` at module level and is read through the port's `waitUntil()`, never from page state; 1 to 900: that many seconds; 0, a negative value, a non-number or an HTTP date: no number and 60 s; above 900: no number (`rateLimitedLater`) and 900 s; the wall clock moved 2 h: unchanged | authErrors.test.ts; signInModel |
| (R3, RA-170) | wait on return: a wait, back, a new pass, sign-in again inside the wait | the wait hint in the button's place; a press makes 0 Google calls; a pre-sign-in exit does not clear the hold, a new process does | signInModel "remount inside the wait"; G11e P11-08h |
| QA-175(p) | success, switches at their defaults | v1's body ({idToken, platform, client}); no echo required; installs | shadow.signInAttestation |
| QA-175(p) | (R2) success, switches on | the body carries termsVersion, ageAttestation {over16:true} and (RA-154) the age consent's version, language and hash; never the month, the year or a client time; installs only when every field sent is echoed exactly; (R2b) the hash is the build-time constant for the rendered language, never computed at run time; (R3, item 93; RA-169) it also carries `termsLanguage`, the catalog this page rendered, never the device setting and never the age page's language | shadow.signInAttestation; shadow.ageConsentHash |
| RA-141 | (R2) success without an echo, or with a different one | installs nothing; `signIn.error.server`; (R3, RA-169) a missing or different echoed terms language is the same state | shadow.signInAttestation |
| RA-22 / RA-144 | (R2) malformed 200 (no token, no refresh, an id that is not 24 hex, non-JSON) | `exchangeGoogle` is `server` and writes nothing | shadow.loginResponse (R2) |
| (R2, RA-157) | the sign-in adapter called without a pass in this process | 0 Google calls, 0 requests, 0 accounts | shadow.signInAttestation |
| (R2b, RA-162) | the Play services check opens its dialog (the app goes to the background) | inside the pending window: the pass and the tick survive | shadow.signInAttestation "B1-RA-162" |
| (R3, item 91; this replaces the row above) | the Play services check | raised inside the pending window (`on` before `hasPlayServices`). A check that passes goes on to the chooser with the pass kept. A check that fails is a Google-stage error: 0 chooser calls, 0 requests, P1's age route with the line | shadow.signInAttestation "B1-RA-162" (both cases) |
| (R2b, RA-163) | the app goes to the background during the exchange, and the exchange succeeds | signed in; the deferred exit never undoes the install; (R3) the route leaves for onboarding, connect or main, never the age route | shadow.signInAttestation "B1-RA-163" |
| (R2b, invariant 16) | the app goes to the background during the chooser, and the step is cancelled while it is still in the background | P1's age route, unasked, on return | shadow.signInAttestation; P1 cutover run 4 |
| (R3; this widens the row above) | a cancel in any lifecycle state, in either delivery order | P1's age route, unasked (RA-173 for the line) | shadow.signInAttestation "a cancel"; P1 cutover runs 4 and 7 |
| (R3, RA-166 hole 6; F-ABANDON A) | back while busy | the app exits; the attempt is abandoned: the exchange aborted, the latch free, `signInPending` false; a late outcome dispatches nothing and a late 200 makes 0 Keychain writes; the mark is read once, immediately before the install's first write, and after it the attempt is committed | P1 shadow.ageNoTrace "back while pending"; signInModel |
| (R3, items 92 and 97) | a 200 with `policy:{version}`, and one without | handed to P1's policy port after the install; never required: a 200 without it installs normally; a malformed value is P1's rule (no notice) | signInAdapter test; be shadow.ssoAttestation |
| QA-017 | process death in the chooser | a fresh graph → P1's age route (unasked), no error (P1 invariant 14) | jest.resetModules case |
| (R2, RA-159) | back on sign-in (exit), then a relaunch in the same process | P1's age route, never sign-in | P1 shadow.ageNoTrace |
| QA-008 | error announcement | polite live region; no alert role and no Alert.alert | SignInPage.test.tsx |
| RA-36 | (R2b) the contact row fails to open | OPEN_FAILED plus the address as selectable text; never canOpenURL. The privacy and terms rows open P1's reader and cannot fail (items 88 and 89) | LegalLinks test; G11e |
| (R3, P11-R2-5; this replaces the row above) | the contact | selectable text inside `who`, never a link; no open-failed state remains; P11's closure makes 0 `openURL` calls | SignInPage test "0 openURL"; a static guard on src/pages/P11/** |
| (R2b, items 88 and 89) | ticked, the terms or the policy opened in the reader, then back | sign-in with the tick and the pass intact; 0 `openURL`; 0 requests; offline too | SignInPage test (`openLegalDoc`, never `openURL`); G11e ticked frame pixel-equal before and after |
| (R2, item 70) | `signIn.parental` at its budget (EN ≤ 90, HE ≤ 100) at font 2.0 | reflows between the first layer and the terms row; no truncation | G11e at 2.0 |
| QA-159, QA-111 | 200% font / RTL | Google image bounds equal at 1.0 and 2.0 (±0.5 dp); not mirrored | G11e |

FAILURE MODES
- RA-22 S2 · (R2) CHANGED. C7 makes the new `exchangeGoogle` side-effect-free: a malformed 200 installs nothing and maps to `server`. v1's `signInWithGoogle` keeps its behaviour until the cutover (C7), so its defect (m/src/auth/auth.ts:120-123, pinned the wrong way by loginFlow.test.ts:88) is PRE-EXISTING and retires with v1. Charter §10's jest list does not name the pin. Fix: add shadow.loginResponse (R2, bound to exchangeGoogle) to §10. Pin: below. (R2b) STILL OPEN as a list entry: §10 at J2 still does not name shadow.loginResponse. (R3) STILL OPEN as a list entry at M1.
- RA-32 S1 · (R2) CLOSED (C7: 15 s; no page timer).
- RA-33 S2 · (R2) CLOSED in charter (C7: literals owned by authErrors.ts; IN_PROGRESS silent; a guard on the global mock). Pin: the authErrors table plus the mock guard. (R3) The guard matters more now: the global mock (jest.setup.js:30-37) has no `isErrorWithCode` and no `statusCodes`, so a stage case run on it fails inside the mapper for the wrong reason.
- RA-34 S2 · (R2) CLOSED in charter (§3: nothing reads `message`). Pin owed: a static guard that nothing under src/pages/P11/** reads `.message`.
- RA-35 S2 · (R2) CHANGED → RA-160.
- RA-36 S2 · (R2b) CHANGED. On v2's age and sign-in screens the privacy and terms rows open P1's reader (P11 §3, §4), so only the contact row still calls `openURL`. Pin: no canOpenURL under src/design/v2/** or src/pages/**, and no `openURL` for the two documents under src/pages/** (charter §10). (R3) CHANGED again (P11-R2-5): the contact is selectable text here, so P11's closure makes 0 `openURL` calls. Pin: charter §10 "P11's closure makes 0 `openURL` calls".
- RA-37 S1 · CLOSED by ruling (item 1).
- RA-44, RA-127 · (R2) moved to P1's block (P1-I B).
- RA-120 S1 · (R2) CHANGED, with two parts reopened (RA-154, RA-161). (R2b) CLOSED in charter: C7 (both halves of echo-and-refuse, including `ageConsent` echoed as the full triple, and both switch directions pinned) and LG-B1-1 (server half, refuse first, the G7 file). Pin: shadow.signInAttestation (R2b) and be shadow.ssoAttestation (R2b). NOT VERIFIED until both run. (R3) The echo gains the terms language (RA-169); both pins are re-cut below.
- RA-123 S1 · (R2) CLOSED (charter §3 Terms box, §4, §8, §10; QA-176). Residual accepted in round 1: the tick is cleared on unmount. (R2b) The reader opens over the mounted page, so reading the terms keeps the tick (§3). (R3) The tick survives an exchange failure and does not survive a cancel or a Google-step error, because the page unmounts (§3).
- RA-141..RA-145 · (R2) CLOSED (C7, §1, §4, §10; P1 invariant 14).
- RA-21 S1 EXPOSED (device half) · after an involuntary end the next tap may skip the chooser · G11P (charter §10).
- RA-154 S1 (P1) INTRODUCED (R2) · item 80 missing · (R2b) CLOSED in charter:
  - C7: `ageConsent:{version, language, hash}` only while recording is on; the hash is SHA-256 hex over the NFC UTF-8 of `age.notice`, `age.controller` (bound constants resolved) and `age.consent.label`, joined by U+000A, computed at build time into `AGE_CONSENT_TEXT_HASHES`, and pinned by `shadow.ageConsentHash`; echo-and-refuse covers it.
  - LG-B1-1: 409 `age_consent_mismatch` on a wrong version, language or hash; the `ageConsent{purpose:'age_check', version, language, textHash, at}` subdocument, written once at creation or at the first valid sign-in after recording is on, never overwritten; the export; the declarations; erased with the account.
  - The G7 cases.
  - Pin: shadow.signInAttestation, shadow.ageConsentHash, shadow.termsVersionParity (R2b) and be shadow.ssoAttestation (R2b), all below. NOT VERIFIED until they run.
- RA-155 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter:
  - C7 "refusals are read by their code" (409 and 422 only);
  - C7 "one version on both sides", extended to `AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES`;
  - LG-B1-1 codes (`no_email` added to the existing 422; `recording_off`);
  - a server version bump waits for a forced-update path, and a grace window for older text is an owner (c) question.
  - Pin: shadow.authRefusalCodes (R2b) and shadow.termsVersionParity (R2b).
- RA-156 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (LG-B1-1 "Refuse first, write once": every refusal after the lookup at `:52` and before any write; new-account paths inside `User.create`; a returning account's accepted paths and push token in one `save`; the Identity upsert only after that; G7 cases for each refusal on new and returning accounts). Pin: be shadow.ssoAttestation (R2b). (R3) The language refusals follow the same order and are pinned for a new and a returning account.
- RA-157 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in charter (C7 "the adapter refuses before the Google step"; P1 invariant 15; §1). Pin: shadow.signInAttestation "no pass".
- RA-160 S2 (P2) INTRODUCED (R2) · (R2b) CLOSED in the charter's recommendation (C7, §3, §4, §6, §8; F-WAIT B in §12), pending the orchestrator's ruling. Pin: the authErrors wait table and signInModel's press-inside-the-wait case (charter §10). If F-WAIT rules A, RA-160 reopens. (R3) CLOSED: F-WAIT is ruled B (DEC-196). Its gap was RA-170.
- RA-161 S0 (P0) INTRODUCED (R2) · (R2b) CLOSED in charter: the G7 contract moves to `backend/tests/shadow.ssoAttestation.test.js` on `MongoMemoryServer.create()`, with the real User and Identity models, only the provider SDK mocked, raw-collection reads (whole documents and counts), no case on the model fakes, and a schema-drop control (LG-B1-1; §10 Backend). Pin: be shadow.ssoAttestation (R2b, below). NOT VERIFIED until it runs. (R3) Re-cut below with the terms language and the policy version.
- RA-162 S2 (P2) INTRODUCED (R2b) · C7 ("raises `SIGN_IN_PENDING(on)` before the Google step"); m/src/auth/auth.ts:97-98 · The latch has to cover `hasPlayServices` (full text in P1's block). Fix: C7 names it. Pin: shadow.signInAttestation "B1-RA-162". (R3) CLOSED in charter (C7 "`on` is raised before `hasPlayServices`"; DEC-196). Its expected result is CHANGED by item 91: a failed check lands on P1's age route. In google-signin 16.1.2 the check rejects when the dialog is shown, not when it is dismissed (P1's block).
- RA-163 S2 (P2) INTRODUCED (R2b) · C7 ("`(off)` at its typed outcome"); P1 §4 · On a success, `completeSignIn` must run before `off`, or a sign-in that succeeded in the background is discarded (full text in P1's block). Fix: C7 and P1 invariant 16 state the order. Pin: shadow.signInAttestation "B1-RA-163". (R3) CLOSED in charter (C7 "dispatches `SIGNED_IN` before `off`"; P1 invariant 18).
- RA-164 S2 (P2) INTRODUCED (R2b) · P11 §1 SHARED BASE (`src/legal/documents/terms.en.ts`, `terms.he.ts`, each carrying "its version and date", P1 §7) beside `TERMS_VERSION` in `src/legal/terms.ts` (C7).
  - What happens: the person ticks to accept `TERMS_VERSION`, and the server records that version, but what they read is the bundled document, whose version is a separate value. Nothing keeps the two equal. A held-branch edit that updates the document without the constant, or the reverse, records acceptance of a version the person never saw. The reader has no network fallback that could reveal the drift.
  - Fix: `shadow.termsVersionParity` also asserts that each bundled terms document's version equals `TERMS_VERSION`, and that no document exists while `TERMS_VERSION` is null.
  - Pin: shadow.termsVersionParity (R2b, below).
  - (R3) CLOSED in charter (C7 "One version on both sides", the three document checks). The charter does not state "no document while the constant is null"; the pin keeps it.
- (R3) RA-166 S1 (P1) INTRODUCED by item 91 (verdict 0024) · the cancelled row, the tick and the error rows drew the old rule · CLOSED in charter: §1 scope lines; C7 `stage`, "IN_PROGRESS is not a settle" and "An abandoned attempt"; §3 Terms box and Error; §4 `cancelled` struck, "Where each error lands", "Back while busy"; §7; §8; §10. The full text and the residuals (RA-173, RA-175) are in P1's block. Pin: shadow.signInAttestation (R3, below) and P1's shadow.ageNoTrace. NOT VERIFIED until they run and until P1's cutover runs 4 and 7 to 10.
- (R3) RA-167 S2 · CLOSED in charter (C7 `on` and `off`; §4 "Success while the app is in the background"; §10 filmstrip and jest list).
- (R3) RA-169 S2 · INTRODUCED by item 93 · CLOSED in charter: C7 `termsLanguage` (the catalog this page rendered, passed in `start({language})`); the echo `terms:{version, language}` under echo-and-refuse in both switch directions; LG-B1-1 `termsAcceptance{version, language, at}`, the 409 before any write for a version without a valid language or a language without a version; the G7 cases; the parity pin's document checks; the export and the declarations.
  - One gap, a row: C7 does not say what the adapter does when recording is on and `start()` carries no language. It must refuse before the Google step, never default to English or to the device setting. The case below pins that reading; the architect confirms it.
  - Pin: shadow.signInAttestation, shadow.termsVersionParity and be shadow.ssoAttestation (all R3, below).
- (R3) RA-170 S2 · CLOSED in charter (C7 "Where the hold lives" and "Boundaries of the wait table"; §3; §4 "Wait on return"; §10).
  - One gap, a row: C7 does not say whether a 429 that answers an abandoned attempt sets the hold. It should: the server's window runs whatever the device did, and the hold is neither age state nor personal data. Pin: signInModel "a late 429 of an abandoned attempt still holds".
  - A bound, accepted: a monotonic clock that stops while the device sleeps stretches the hold by the sleep. It fails toward waiting and is capped at 900 s of awake time.
- (R3) RA-172 S3 · the P11 part is CLOSED (C7 "DEVELOPER_ERROR has its own log code, pinned by a jest case"; §10).
- (R3) RA-173 S2 (P2) INTRODUCED (R3) · NOT VERIFIED · P1 charter §4 · the full text is in P1's block. For this page: an exchange that fails fast after the chooser can find the chooser's own background still in force, reset the pass and hide its error, which is item 94 unmet. Fix: drop the chooser-era deferral when the Google step returns an account. Pin: P1's shadow.ageNoTrace exchange cases in both orders; P1 cutover run 10.
- (R3) RA-175 S3 (P2) INTRODUCED (R3) · C7 "If the SDK itself answers IN_PROGRESS, the call releases only the latch it raised" · In google-signin 16.1.2 a second native call rejects the earlier call's promise with IN_PROGRESS and takes over, so with the adapter's latch only an abandoned attempt can receive it. P1's settle table still gives IN_PROGRESS a row. Fix: say so, and drop the row or mark it "no dispatch". Pin: P1's shadow.ageNoTrace "second press".

STRESS CASES
- A double tap, a tap during the chooser, and a remount mid-flight → exactly 1 Google call and 1 exchange.
- A captive portal answering 200 HTML → (R2) `server`, nothing installed.
- 11 sign-in attempts in 15 min from one IP (the shared limiter, RA-46) → rateLimited with the true wait; refreshes on the same IP are counted.
- A Keychain read landing after the age submit (adult A's old session) → discarded; the person never reaches A's account.
- Sign-in success whose response lacks an echo of any field sent → nothing installed, the server error key.
- (R2) Switches on, a 200 echoing `terms.version` as 1 (a number) when "1" was sent → strict equality refuses.
- (R2) Server `TERMS_VERSION` "2" while the client sends "1" → 409 → `termsOutdated`, never `unknown`.
- (R2) `REQUIRE_SIGNUP_ATTESTATION` on, a new account from a v1 body → 422 `attestation_required`, 0 users, 0 identities; a returning account → 200.
- (R2) Tick, untick and press inside one 400 ms Well window → 0 Google calls.
- (R2b) Recording on, the page rendered in Hebrew but the device set to English → `ageConsent.language` is 'he' and the hash is the Hebrew one (REG-P1-R2-1 (d)).
- (R2b) An account created before M4 signs in twice after the switch → the record is written at the first and is byte-for-byte unchanged at the second; both answers echo the sent triple (item 90).
- (R2b) A catalog edit to `age.notice` without a hash and version bump → shadow.ageConsentHash fails before merge; if shipped, every sign-in with recording on would meet 409 `age_consent_mismatch` → `termsOutdated`.
- (R2b) Home during the exchange, then success → signed in (RA-163); Home during the chooser, then cancel in the background → age on return.
- (R3, item 93) The age page answered in English, then the language changed and sign-in rendered in Hebrew → `ageConsent.language` 'en' with the English hash, `termsLanguage` 'he'. The two never copy each other.
- (R3, item 93) A 200 echoing `terms:{version}` with no language, or with 'en' when 'he' was sent → nothing installed, `server`.
- (R3, item 93) A body with `termsVersion` and `termsLanguage: 'fr'`, with no language, or with a language and no version → 409 `terms_version_mismatch`, 0 writes, for a new and a returning account.
- (R3, RA-170) A 429 with Retry-After 900, then back, a new pass and sign-in again → the wait hint, 0 Google calls. Retry-After 0, −5, "soon", an HTTP date → no number and 60 s. 901 and 86400 → no number and 900 s. The wall clock moved 2 h forward and back during the hold → unchanged.
- (R3, RA-170) A 429, then a force-stop and a relaunch → the hold is gone and the next press meets the server's own 429 again: one chooser, one 429, the true wait shown again.
- (R3, hole 6) Back during the exchange, then the 429 arrives → no dispatch, no error drawn, the hold set.
- (R3, item 94) Airplane mode switched on right after choosing the account → the exchange's `network`, still sign-in, ticked, the pass kept (RA-173 for the order).
- (R3, items 92 and 97) A 200 with `policy:{version:"3"}`, `{version:-1}` or `policy:null` → installs normally, no notice.

RED-FIRST TESTS
1. shadow.loginResponse.test.ts (R2: rebound to exchangeGoogle; unchanged since my reply at I; carried by reference to that reply, `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`, P11 block).
2. shadow.signInAttestation.test.ts (R2b; below). (R3) Re-cut below.
3. shadow.authRefusalCodes.test.ts (R2b; below). (R3) Unchanged; carried by reference.
4. shadow.termsVersionParity.test.ts (R2b; below). (R3) Re-cut below.
5. (R2b) shadow.ageConsentHash.test.ts (new; below). (R3) Unchanged; carried by reference.
6. be/tests/shadow.ssoAttestation.test.js (R2b; below). (R3) Re-cut below.
7. authErrors table per RA-33 and RA-160 (QA-171): cancel silent with 0 requests; IN_PROGRESS silent; 400/401 rejected; 422 noEmail; 429 rateLimited with the true wait (900 → 900, 30 → 30, garbage → none); 5xx server; a thrown fetch network; "10" generic with its own log code. (R3, RA-170) The wait table's boundaries: 1 and 900 → themselves; 0, −5, a non-number and an HTTP date → none and a 60 s hold; 901 → none (`rateLimitedLater`) and a 900 s hold; the wall clock moved 2 h → the hold unchanged. (R3, RA-172) The log line for "10" carries the code and nothing else.
8. signInModel: single flight in the port; ProgressText after 400 ms on the fake clock; no success screen; no Google call inside a rate-limit wait. (R3) The wait is read from the port's `waitUntil()`: a remount inside the wait makes 0 Google calls; a late 429 of an abandoned attempt still holds.
9. SignInPage: one polite announcement, no alert role; the order wordmark → tagline → first layer → parental line → terms row → status → Google button (charter §3); the image 180×40 inside a ≥180×48 target, the exact label "Sign in with Google", no Apple node on Android, no mirroring under RTL; no `.message` read; (R2) a press during the Well's fade-out is ignored; (R2b) the privacy and terms rows call `openLegalDoc` and never `openURL`; (R3) `start` receives the catalog language the page rendered; the page draws no state for a cancel or a Google-stage outcome; 0 `openURL` calls.
10. LegalLinks: a rejection or a synchronous throw → OPEN_FAILED plus the URL; never disabled. (R2b) Only the contact row reaches this path on v2's pre-sign-in screens. (R3) On P11 nothing reaches it; on P1 only `ageBlocked` does.
11. (R2) The `GoogleSignin.configure` pin (only `webClientId`), the voice-role guard (no U+05F4) and the exact-string pin on the contact `openURL` (charter §10). (R3) The third is replaced here by "P11's closure makes 0 `openURL` calls".
12. (R3, P11-R2-2) loginFlow.test.ts: the `stage` of every outcome, one case per producer (the Play services check, the chooser's rejection, the cancel, no idToken; the POST's throw, the deadline, each status, each refusal code, the missing echo, the malformed 200), on a whole mock of the Google module.
13. (R3, items 92 and 97) signInAdapter: a 200 with `policy.version` hands it to P1's policy port after the install; a 200 without it installs normally; an abandoned attempt hands nothing.
14. (R3, P11-R2-7) The Hebrew plural table, 1 to 15, with the fallback to `other`.

EVIDENCE PLAN (DEC-192)
- jest: items 1–11; (R3) and 12–14.
- G11e at B1 (lab, fake SignInPort):
  - idle on API 28 and 34, and on 36 with 3-button and gesture navigation;
  - unticked and ticked on 36, the settled ticked frame pixel-equal to the asset;
  - busy; every error kind, including (R2) termsOutdated and attestationRequired; (R3) every exchange-stage kind only: the `playServices` capture is retired and the generic one shows the exchange-stage `unknown`;
  - the missing-echo and malformed cases; (R3) with a wrong echoed terms language among them;
  - (R2b) the contact row's open failure only (`pm disable-user --user 0` of the mail and browser apps); (R3) none remains on this page;
  - (R2b) ticked, the terms reader open with the sample document, then back: the ticked frame pixel-equal to before;
  - the slots at their budget at 2.0, including `signIn.parental`;
  - 320 dp and a large screen; image bounds at 2.0 equal to those at 1.0; RTL pixel equality; the TalkBack order.
  - (R3) the exit filmstrip on the fake port (P11-17): a cancel in the foreground → the age route; a cancel after a background and a return → the age route; a second press during a live step → still busy; the fake step succeeds in the background → onboarding, never the age route; an exchange failure → still sign-in, ticked, with its error;
  - (R3, RA-170) the wait on return (P11-08h).
- G11e at the cutover: the local evidence backend with LG-B1-1. A capture of the stored account fields, including (R2) the age consent record, is quoted by kind, never by value. (R2b) The record is shown written once, for a new account and for an existing one (item 90). Also: back on sign-in, then a relaunch (P1 run 2), and P1 run 6. (R3) Also the language of the terms acceptance, by kind; P1 runs 4 and 7 to 10; and the policy notice right after a sign-in on a build older than the server's version.
- G11P only: Google sign-in on the release client (DEVELOPER_ERROR "10" can only show there); a silent cancel by back on the chooser; the Play services dialog; the chooser after an involuntary end (RA-21); (R2b, item 82) the age box ticked on the way, nothing recorded server-side before M4. (R3, items 91 and 95; this replaces "a silent cancel") A cancel lands on the age route with P1's line, and so does the Play services dialog once it is shown.

FALSE-GREEN TRAPS
- RA-33: the hand-typed mock constants at loginFlow.test.ts:18-33.
- RA-34.
- A fake SignInPort says nothing about the release key.
- A test that renders the terms checkbox but mocks the port proves no request was gated.
- loginFlow.test.ts:88 pins the access-only install; (R2) it stays for v1 until the cutover, and the new pin binds to exchangeGoogle.
- (R2, RA-161) be/tests/auth.controller.test.js's model fakes store any field: a persistence claim made there proves nothing about the schema.
- (R2) A test whose mocks are imported outside `jest.isolateModules` asserts on the wrong instance.
- (R2) An echo test run only with the switches on misses the opposite mutation: an echo required unconditionally, which would refuse every sign-in before M4. Both directions are pinned below.
- (R2b) A hash test that recomputes with the same helper the build uses proves only that the helper agrees with itself. shadow.ageConsentHash recomputes independently from the catalogs with node's `crypto`, and plants a one-character change.
- (R2b) A parity test that reads only `TERMS_VERSION` passes over a drift in the consent version, the hashes or the bundled document version (RA-164).
- (R2b) Before M4 the hash table is empty and the version null. A hash test that loops over the table's own entries passes on an empty table, so the test asserts the version and the table switch together.
- (R3) A fake port that returns `{stage:'google'}` proves the adapter's table, not that `auth.ts` sets the stage where each outcome is produced. Item 12 runs the real producer over a whole mock of the Google module.
- (R3) The kinds cannot stand in for the stage: `network` and `unknown` come from both. A test that keys the reset on the kind passes for a cancel and fails silently for Google's code 7.
- (R3, RA-169) An echo helper that copies the sent language back cannot fail on a server that ignores the field. The backend file reads `termsAcceptance.language` from the raw document.
- (R3) A language test that passes 'en' on both pages cannot tell `termsLanguage` from `ageConsent.language`. The case below renders them differently.
- (R3, RA-170) A wait test on jest's modern fake timers moves `Date` with the timers, so "the wall clock moved 2 h" is not exercised unless the monotonic source is faked apart from `Date`.
- (R3, items 92 and 97) "Null: byte-equal to today's" is proven only by comparing the two bodies' key sets on the same account; a test that checks `policy` is undefined passes on a body that carries `policy: undefined` and on one that changed another field.

PROPOSED TESTS (P11) — m/src/__tests__/ unless named; read as untrusted; only the bindings named in each header may adapt. (R3) Two are carried by reference, verbatim at their lines in docs/design-v2/pages/B1/P11/brief.md at M1 (2ff1630): shadow.authRefusalCodes.test.ts (:818-843) and shadow.ageConsentHash.test.ts (:905-948). The three sources below replace the round-2b ones.

=== shadow.signInAttestation.test.ts (R3) ===
// B1-RA-120, B1-RA-123, B1-RA-154, B1-RA-157, B1-RA-162, B1-RA-163, B1-RA-166, B1-RA-169 · QA-175, QA-176 (proposed);
// DEC-194 items 1, 31, 33, 66, 69, 80, 81, 83, 87, 91, 93 and 94; P11 charter §2 C7 at 2ff1630. Through the
// composition root's adapters:
// - no pass in this process, or an unticked box: 0 Google calls, 0 requests (the guard sits before the Google step);
// - switches at their defaults (off until M4): v1's body, no echo required, installs;
// - switches on: termsVersion with termsLanguage (the catalog the sign-in page rendered), ageAttestation {over16:true}
//   and ageConsent {version, language, hash} (the age page's language), never the month, the year or a client time;
//   a 200 that does not echo each field sent, exactly, installs nothing and is `server`;
// - a cancel or an error of Google's own step: 0 requests, the pass reset, stage `google`;
// - any failure of the exchange: the pass kept, stage `exchange`;
// - the pending window covers the Play services check (RA-162), and a background success is never undone (RA-163).
// The Google module is mocked whole inside the isolated registry: the global mock has no isErrorWithCode and no
// statusCodes. RED until the adapters land. Only the bindings may adapt: the adapter modules and exports,
// `../legal/terms`'s names, the lifecycle report's name, the outcome's shape, the Google literals, and (F-93 B) the
// body's layout for the terms pair.
export {};

const USER = { id: 'a'.repeat(24), displayName: 'D', email: 'd@x.io' };
const OFF = { TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {} };
const ON = {
  TERMS_VERSION: 't-test-1', AGE_ATTESTATION_RECORDING: true, AGE_CONSENT_VERSION: 'age-c-test',
  AGE_CONSENT_TEXT_HASHES: { en: 'a'.repeat(64), he: 'b'.repeat(64) },
};
type Reply = { status: number; body: unknown };
type Lang = 'en' | 'he';
type Ctx = {
  start: (o: { termsAccepted: boolean; language?: Lang }) => Promise<any>; bodies: any[]; Keychain: any; GoogleSignin: any;
  report: (s: string) => void; age: () => string; session: () => string; route: () => string;
};
const coded = (code: string) => Object.assign(new Error('native'), { code });
const ACCOUNT = { type: 'success', data: { idToken: 'id-1' } };

async function run(switches: object, passAge: boolean, exchange: (b: any) => Reply | Promise<Reply>, f: (c: Ctx) => Promise<void>) {
  await jest.isolateModulesAsync(async () => {
    jest.doMock('../legal/terms', () => switches);
    jest.doMock('@react-native-google-signin/google-signin', () => ({
      GoogleSignin: {
        configure: jest.fn(), hasPlayServices: jest.fn().mockResolvedValue(true), signIn: jest.fn().mockResolvedValue(ACCOUNT),
        signOut: jest.fn().mockResolvedValue(undefined), revokeAccess: jest.fn().mockResolvedValue(undefined),
      },
      statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE', SIGN_IN_REQUIRED: '4' },
      isErrorWithCode: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e,
    }));
    const Keychain = require('react-native-keychain');
    const { GoogleSignin } = require('@react-native-google-signin/google-signin');
    const bodies: any[] = [];
    (global as any).fetch = jest.fn(async (url: string, init?: { body?: string }) => {
      if (!String(url).endsWith('/api/auth/google')) return { ok: false, status: 503, headers: new Headers(), json: async () => ({}) };
      const body = JSON.parse(init?.body ?? '{}');
      bodies.push(body);
      const r = await exchange(body);
      return { ok: r.status >= 200 && r.status < 300, status: r.status, headers: new Headers(), json: async () => r.body };
    });
    const { ageAdapter } = require('../app/adapters/ageAdapter');
    const { signInAdapter } = require('../app/adapters/signInAdapter');
    const { shellAdapter } = require('../app/adapters/shellAdapter');
    const { bootStore } = require('../pages/P1/boot/useBoot');
    const { resolveBootRoute } = require('../pages/P1/boot/bootMachine');
    if (passAge) await ageAdapter.submit({ month: '1', year: '1990', consented: true, language: 'en' });
    await f({
      start: (o) => signInAdapter.start(o), bodies, Keychain, GoogleSignin,
      report: (s) => shellAdapter.lifecycle.report(s),
      age: () => bootStore.getState().age, session: () => bootStore.getState().session,
      route: () => resolveBootRoute(bootStore.getState()).name,
    });
  });
}

const session = { token: 'acc', refreshToken: 'krt', user: USER };
const echoAll = (b: any): Reply => ({ status: 200, body: { ...session,
  ...(b.termsVersion !== undefined ? { terms: { version: b.termsVersion, language: b.termsLanguage } } : {}),
  ...(b.ageAttestation ? { ageAttestation: { over16: true } } : {}),
  ...(b.ageConsent ? { ageConsent: { ...b.ageConsent } } : {}) } });
const withBody = (b: any, patch: object): Reply => ({ status: 200, body: { ...(echoAll(b).body as object), ...patch } });
const drop = (k: string) => (b: any): Reply => { const r = echoAll(b); delete (r.body as any)[k]; return r; };
const EN = { termsAccepted: true, language: 'en' as Lang };

beforeEach(() => { jest.clearAllMocks(); });

describe('shadow · what a sign-in carries and when it may leave', () => {
  it('B1-RA-157: without a pass in this process, 0 Google calls and 0 requests', async () => {
    await run(ON, false, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start(EN);
      expect(GoogleSignin.hasPlayServices).not.toHaveBeenCalled();
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it('B1-RA-123: with the box unticked, 0 Google calls and 0 requests', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: false, language: 'en' });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it("switches at their defaults (item 69): v1's body, no echo required, one install", async () => {
    await run(OFF, true, () => ({ status: 200, body: session }), async ({ start, bodies, Keychain }) => {
      await start(EN);
      expect(bodies).toHaveLength(1);
      expect(Object.keys(bodies[0]).sort()).toEqual(['client', 'idToken', 'platform']);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-120 / B1-RA-154 / B1-RA-169: switches on, the body carries what items 33, 80, 83 and 93 need and nothing it must not', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, Keychain }) => {
      await start(EN);
      expect(bodies).toHaveLength(1);
      expect(bodies[0].termsVersion).toBe('t-test-1');
      expect(bodies[0].termsLanguage).toBe('en');
      expect(bodies[0].ageAttestation).toEqual({ over16: true });
      expect(bodies[0].ageConsent).toEqual({ version: 'age-c-test', language: 'en', hash: 'a'.repeat(64) });
      expect(JSON.stringify(bodies[0])).not.toMatch(/1990|"month"|"year"|acceptedAt|"at"|"on"/);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it("B1-RA-169 (item 93): the terms language is the sign-in page's catalog, and the age consent keeps the age page's", async () => {
    await run(ON, true, echoAll, async ({ start, bodies, Keychain }) => {
      await start({ termsAccepted: true, language: 'he' });
      expect(bodies[0].termsLanguage).toBe('he');
      expect(bodies[0].ageConsent).toEqual({ version: 'age-c-test', language: 'en', hash: 'a'.repeat(64) });
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-169: switches on and no language passed: refused before the Google step, never defaulted', async () => {
    await run(ON, true, echoAll, async ({ start, bodies, GoogleSignin }) => {
      await start({ termsAccepted: true });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
    });
  });

  it.each([
    ['no terms echo', drop('terms')],
    ['a different terms version', (b: any) => withBody(b, { terms: { version: 't-other', language: b.termsLanguage } })],
    ['the terms version as another type', (b: any) => withBody(b, { terms: { version: 1, language: b.termsLanguage } })],
    ['no terms language echoed (item 93)', (b: any) => withBody(b, { terms: { version: b.termsVersion } })],
    ['a different terms language (item 93)', (b: any) => withBody(b, { terms: { version: b.termsVersion, language: 'he' } })],
    ['no age attestation echo', drop('ageAttestation')],
    ['no age consent echo (item 80)', drop('ageConsent')],
    ['a different age consent version', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, version: 'other' } })],
    ['a different age consent language', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, language: 'he' } })],
    ['a different age consent hash', (b: any) => withBody(b, { ageConsent: { ...b.ageConsent, hash: 'c'.repeat(64) } })],
  ])('B1-RA-120: switches on, a 200 with %s installs nothing, is `server`, and keeps the pass', async (_l, reply) => {
    await run(ON, true, reply as (b: any) => Reply, async ({ start, Keychain, age }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'server', stage: 'exchange' });
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('passed');
    });
  });

  it('B1-RA-162: a Play services check that passes after its own trip to the background goes on to the chooser, and the pass survives', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain }) => {
      (GoogleSignin.hasPlayServices as jest.Mock).mockImplementation(async () => { report('background'); report('active'); return true; });
      await start(EN);
      expect(GoogleSignin.signIn).toHaveBeenCalledTimes(1);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  it('B1-RA-162 (item 91): a Play services check that fails is a Google-stage error: no chooser, no request, asked again', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, bodies, age, route }) => {
      (GoogleSignin.hasPlayServices as jest.Mock).mockRejectedValue(coded('PLAY_SERVICES_NOT_AVAILABLE'));
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ stage: 'google' });
      expect(GoogleSignin.signIn).not.toHaveBeenCalled();
      expect(bodies).toHaveLength(0);
      expect(age()).toBe('unasked');
      expect(route()).toBe('age');
    });
  });

  it.each([
    ['in front', false],
    ['while the chooser still covers the app', true],
  ])('B1-RA-166 (items 91 and 94): a cancel %s: 0 requests, stage google, asked again', async (_l, covered) => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, age, bodies, Keychain, route }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => {
        report('background');
        if (!covered) report('active');
        return { type: 'cancelled', data: null };
      });
      const outcome = await start(EN);
      report('active');
      expect(outcome).toMatchObject({ stage: 'google' });
      expect(bodies).toHaveLength(0);
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('unasked');
      expect(route()).toBe('age');
    });
  });

  it.each([
    ['a 500', { status: 500, body: {} }],
    ['a 429', { status: 429, body: {} }],
    ['a 401', { status: 401, body: {} }],
    ['a 422 with no email', { status: 422, body: { code: 'no_email' } }],
    ['a 409 terms_version_mismatch', { status: 409, body: { code: 'terms_version_mismatch' } }],
    ['a 422 attestation_required', { status: 422, body: { code: 'attestation_required' } }],
    ['a 200 with no tokens', { status: 200, body: { user: USER } }],
  ])('B1-RA-166 (item 94): %s from the exchange keeps the pass and stays on sign-in', async (_l, reply) => {
    await run(ON, true, () => reply as Reply, async ({ start, bodies, Keychain, age, route }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ stage: 'exchange' });
      expect(bodies).toHaveLength(1);
      expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
      expect(age()).toBe('passed');
      expect(route()).toBe('signIn');
    });
  });

  it('B1-RA-166 (item 94): a thrown fetch is the exchange\'s network, not Google\'s: the pass is kept', async () => {
    await run(ON, true, () => { throw new TypeError('Network request failed'); }, async ({ start, age, route }) => {
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'network', stage: 'exchange' });
      expect(age()).toBe('passed');
      expect(route()).toBe('signIn');
    });
  });

  it("B1-RA-166: Google's own network error (code 7) has the same kind and the other stage: asked again", async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, bodies, age }) => {
      (GoogleSignin.signIn as jest.Mock).mockRejectedValue(coded('7'));
      const outcome = await start(EN);
      expect(outcome).toMatchObject({ kind: 'network', stage: 'google' });
      expect(bodies).toHaveLength(0);
      expect(age()).toBe('unasked');
    });
  });

  it('B1-RA-163: the app goes to the background during the step and the exchange succeeds: signed in, not reset, never the age route', async () => {
    await run(ON, true, echoAll, async ({ start, GoogleSignin, report, Keychain, session: s, route }) => {
      (GoogleSignin.signIn as jest.Mock).mockImplementation(async () => { report('background'); return ACCOUNT; });
      await start(EN);
      expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
      expect(s()).toBe('active');
      report('active');
      expect(['age', 'ageBlocked', 'signIn']).not.toContain(route());
    });
  });
});

=== shadow.termsVersionParity.test.ts (R3) ===
// B1-RA-155, B1-RA-164, B1-RA-169; P11 charter §2 C7 "One version on both sides" at 2ff1630; P1 charter §2 C10
// "Parity". At every commit the client and the server hold the same TERMS_VERSION, AGE_CONSENT_VERSION and
// AGE_CONSENT_TEXT_HASHES (a drift refuses every v2 sign-in with 409); each bundled terms document carries the
// TERMS_VERSION the person accepts, in every language the client can send as termsLanguage (no document while it is
// null); and each bundled privacy document carries the server's PRIVACY_POLICY_VERSION (no document while it is null;
// a drift would show the notice to everyone, or to no one). Reads every source as text. RED until the files exist.
// Only the paths and the constants' layout may adapt.
/// <reference types="node" />
export {};

import * as fs from 'fs';
import * as path from 'path';
import { APP_ROOT } from '../testing/guards/productionImports';

const REPO = path.resolve(APP_ROOT, '..', '..');
const CLIENT = path.join(APP_ROOT, 'src', 'legal', 'terms.ts');
const SERVER = path.join(REPO, 'backend', 'app', 'config', 'terms.js');
const LANGS = ['en', 'he'];
const doc = (name: string, lang: string) => path.join(APP_ROOT, 'src', 'legal', 'documents', `${name}.${lang}.ts`);

function read(file: string): string {
  expect(fs.existsSync(file)).toBe(true);
  return fs.readFileSync(file, 'utf8');
}
function scalar(src: string, name: string): string {
  const m = new RegExp(`${name}\\s*(?::[^=,]+)?[:=]\\s*(null|'[^']*'|"[^"]*")`).exec(src);
  expect(m).not.toBeNull();
  return m![1].replace(/"/g, "'");
}
function integer(src: string, name: string): string {
  const m = new RegExp(`${name}\\s*(?::[^=,]+)?[:=]\\s*(null|[1-9][0-9]*)\\b`).exec(src);
  expect(m).not.toBeNull();
  return m![1];
}
function hashes(src: string): Record<string, string> {
  const start = src.indexOf('AGE_CONSENT_TEXT_HASHES');
  expect(start).toBeGreaterThanOrEqual(0);
  const block = src.slice(start, src.indexOf('}', start) + 1);
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/\b(en|he)\s*:\s*['"]([a-f0-9]{64})['"]/g)) out[m[1]] = m[2];
  return out;
}

describe('shadow · B1-RA-155 / B1-RA-164 / B1-RA-169 · one version on both sides and in the bundled text', () => {
  const client = read(CLIENT);
  const server = read(SERVER);

  it('TERMS_VERSION, AGE_CONSENT_VERSION and the hash table are equal on both sides', () => {
    expect(scalar(client, 'TERMS_VERSION')).toBe(scalar(server, 'TERMS_VERSION'));
    expect(scalar(client, 'AGE_CONSENT_VERSION')).toBe(scalar(server, 'AGE_CONSENT_VERSION'));
    expect(hashes(client)).toEqual(hashes(server));
  });

  it('the consent version and its hashes switch together', () => {
    const v = scalar(client, 'AGE_CONSENT_VERSION');
    if (v === 'null') expect(hashes(client)).toEqual({});
    else expect(Object.keys(hashes(client)).sort()).toEqual(['en', 'he']);
  });

  it('B1-RA-164 / B1-RA-169: a bundled terms document exists for every language the client can send, and carries the TERMS_VERSION the person accepts', () => {
    const v = scalar(client, 'TERMS_VERSION');
    for (const lang of LANGS) {
      if (v === 'null') { expect(fs.existsSync(doc('terms', lang))).toBe(false); continue; }
      expect(scalar(read(doc('terms', lang)), 'version')).toBe(v);
    }
  });

  it("items 89 and 92: each bundled privacy document carries the server's PRIVACY_POLICY_VERSION, a positive integer or null", () => {
    const v = integer(server, 'PRIVACY_POLICY_VERSION');
    for (const lang of LANGS) {
      if (v === 'null') { expect(fs.existsSync(doc('privacy', lang))).toBe(false); continue; }
      expect(integer(read(doc('privacy', lang)), 'version')).toBe(v);
    }
  });
});

=== backend/tests/shadow.ssoAttestation.test.js (R3) ===
'use strict';

// B1-RA-120, B1-RA-154, B1-RA-155, B1-RA-156, B1-RA-161, B1-RA-168, B1-RA-169 · QA-175 (proposed); DEC-194 items 2,
// 33, 69, 80, 86, 87, 90, 92, 93 and 97; P11 charter §2 LG-B1-1 at 2ff1630. LG-B1-1's G7 contract on a real mongod.
// backend/tests/auth.controller.test.js fakes User and Identity (their `create` spreads any field), so a path the
// schema lacks would "persist" there and be dropped by Mongoose's strict mode in production: every persistence
// assertion here reads the raw collection through the driver. (R3) The terms acceptance carries its language, a
// version without a valid language (or a language without a version) is refused before any write, and the policy
// version rides on the exchange 200 and on GET /me without storing anything. Account deletion's erasure case stays in
// the charter's G7 list (it needs eraseUserChildData's harness). RED until LG-B1-1 lands. Only the bindings may adapt:
// config/terms.js's names (read at call time, never destructured at load), the codes, and (F-93 B) the body's layout
// for the terms pair.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));
jest.mock('apple-signin-auth', () => ({ verifyIdToken: jest.fn() }));
jest.mock('../app/utils/tokenDenylist', () => ({
  revoke: jest.fn().mockResolvedValue(true),
  isRevoked: jest.fn().mockResolvedValue(false),
}));
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
const HASH_EN = 'e'.repeat(64);
const DEFAULTS = {
  TERMS_VERSION: null, AGE_ATTESTATION_RECORDING: false, REQUIRE_SIGNUP_ATTESTATION: false,
  AGE_CONSENT_VERSION: null, AGE_CONSENT_TEXT_HASHES: {}, PRIVACY_POLICY_VERSION: null,
};
const mockTerms = { ...DEFAULTS };
jest.mock('../app/config/terms', () => mockTerms);

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const ctrl = require('../app/controllers/authController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_shadow_sso_attestation' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const raw = (model) => mongoose.connection.db.collection(model.collection.name);
const profile = (sub, email) => ({ getPayload: () => ({ sub, email, name: 'Dan', picture: '' }) });
const recordingOn = () => Object.assign(mockTerms, {
  TERMS_VERSION: 't-1', AGE_ATTESTATION_RECORDING: true, AGE_CONSENT_VERSION: 'age-c-1', AGE_CONSENT_TEXT_HASHES: { en: HASH_EN, he: 'f'.repeat(64) },
});
const goodConsent = () => ({ version: 'age-c-1', language: 'en', hash: HASH_EN });
const TERMS = { termsVersion: 't-1', termsLanguage: 'en' };

beforeEach(async () => {
  Object.assign(mockTerms, DEFAULTS);
  await raw(User).deleteMany({});
  await raw(Identity).deleteMany({});
  mockVerifyIdToken.mockResolvedValue(profile('g-sso-1', 'sso@example.com'));
});

function buildRes() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  };
}
const next = (err) => { if (err) throw err; };

async function signIn(extra) {
  const res = buildRes();
  await ctrl.googleAuth({ body: { idToken: 'valid-google-token', client: 'mobile', ...extra } }, res, next);
  const calls = res.json.mock.calls;
  return { status: res.status.mock.calls[0] && res.status.mock.calls[0][0], body: calls.length ? calls[calls.length - 1][0] : undefined };
}
async function me() {
  const res = buildRes();
  await ctrl.me({ user: await User.findOne({ ssoId: 'g-sso-1' }) }, res);
  return res.json.mock.calls[0][0];
}
async function counts() {
  return { users: await raw(User).countDocuments(), identities: await raw(Identity).countDocuments() };
}
async function snapshot() {
  return { user: await raw(User).findOne({ ssoId: 'g-sso-1' }), identity: await raw(Identity).findOne({ providerUserId: 'g-sso-1' }) };
}

describe('shadow · LG-B1-1 · what the sign-in records, on a real mongod', () => {
  it('control: an undeclared path never reaches the raw document (this file sees strict mode)', async () => {
    await User.create({ ssoProvider: 'google', ssoId: 'g-plant', email: 'plant@example.com', plantedUndeclaredPath: 'x' });
    const doc = await raw(User).findOne({ ssoId: 'g-plant' });
    expect(doc).toBeTruthy();
    expect(doc.plantedUndeclaredPath).toBeUndefined();
  });

  it("all switches at their defaults: v1's body creates the account and records none of the three paths", async () => {
    const r = await signIn({ platform: 'android' });
    expect(r.status).toBe(200);
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc).toBeTruthy();
    for (const p of ['termsAcceptance', 'ageAttestation', 'ageConsent']) expect(doc[p] == null).toBe(true);
    expect(r.body.terms).toBeUndefined();
    expect(Object.keys(r.body).sort()).toEqual(['refreshToken', 'token', 'user']);
  });

  it('B1-RA-155: the existing no-email 422 carries its code', async () => {
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-x', undefined));
    const r = await signIn({});
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('no_email');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-156: a termsVersion while the server holds none is 409 and writes nothing, new or returning', async () => {
    const r1 = await signIn(TERMS);
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    const before = await snapshot();
    const r2 = await signIn({ ...TERMS, deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(await snapshot()).toEqual(before);
  });

  it('a mismatched version while the server holds one is 409 and writes nothing', async () => {
    mockTerms.TERMS_VERSION = 't-2';
    const r = await signIn(TERMS);
    expect(r.status).toBe(409);
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it.each(['en', 'he'])('B1-RA-169 (item 93): an equal version in %s persists {version, language, at} on the server clock and echoes the pair; a client time is ignored', async (language) => {
    mockTerms.TERMS_VERSION = 't-1';
    const t0 = Date.now();
    const r = await signIn({ termsVersion: 't-1', termsLanguage: language, acceptedAt: '1999-01-01T00:00:00Z' });
    const t1 = Date.now();
    expect(r.status).toBe(200);
    expect(r.body.terms).toEqual({ version: 't-1', language });
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.termsAcceptance.version).toBe('t-1');
    expect(doc.termsAcceptance.language).toBe(language);
    expect(doc.termsAcceptance.at.getTime()).toBeGreaterThanOrEqual(t0);
    expect(doc.termsAcceptance.at.getTime()).toBeLessThanOrEqual(t1);
  });

  it.each([
    ['a version with no language', { termsVersion: 't-1' }],
    ['a version with an unknown language', { termsVersion: 't-1', termsLanguage: 'fr' }],
    ['a version with a language of another type', { termsVersion: 't-1', termsLanguage: 1 }],
    ['a language with no version', { termsLanguage: 'en' }],
  ])('B1-RA-169 / B1-RA-156: %s is 409 terms_version_mismatch and writes nothing, new or returning', async (_l, extra) => {
    mockTerms.TERMS_VERSION = 't-1';
    const r1 = await signIn(extra);
    expect(r1.status).toBe(409);
    expect(r1.body.code).toBe('terms_version_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });

    mockTerms.TERMS_VERSION = null;
    expect((await signIn({})).status).toBe(200); // a returning account, made under the defaults
    mockTerms.TERMS_VERSION = 't-1';
    const before = await snapshot();
    const r2 = await signIn({ ...extra, deviceToken: 'fcm-1', platform: 'android' });
    expect(r2.status).toBe(409);
    expect(r2.body.code).toBe('terms_version_mismatch');
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    ['an age attestation', { ageAttestation: { over16: true } }],
    ['an age consent', { ageConsent: { version: 'age-c-1', language: 'en', hash: HASH_EN } }],
  ])('B1-RA-155: %s while recording is off is 409 recording_off and writes nothing', async (_l, extra) => {
    const r = await signIn(extra);
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('recording_off');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('B1-RA-154: recording on, a new account stores the full age consent record in its creating write, and echoes it', async () => {
    recordingOn();
    const t0 = Date.now();
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true }, ageConsent: goodConsent(), month: 1, year: 1990, birthYear: 1990 });
    const t1 = Date.now();
    expect(r.status).toBe(200);
    expect(r.body.ageAttestation).toEqual({ over16: true });
    expect(r.body.ageConsent).toEqual(goodConsent());
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(doc.ageAttestation.over16).toBe(true);
    expect(doc.ageConsent).toMatchObject({ purpose: 'age_check', version: 'age-c-1', language: 'en', textHash: HASH_EN });
    expect(doc.ageConsent.at.getTime()).toBeGreaterThanOrEqual(t0);
    expect(doc.ageConsent.at.getTime()).toBeLessThanOrEqual(t1);
    expect(JSON.stringify(doc)).not.toMatch(/1990|"month"|"year"|birthYear/);
  });

  it.each([
    ['a wrong version', { version: 'age-c-0', language: 'en', hash: HASH_EN }],
    ['a language outside en and he', { version: 'age-c-1', language: 'fr', hash: HASH_EN }],
    ['the other language\'s hash', { version: 'age-c-1', language: 'en', hash: 'f'.repeat(64) }],
    ['a hash for no approved text', { version: 'age-c-1', language: 'en', hash: '0'.repeat(64) }],
  ])('item 87: %s is 409 age_consent_mismatch and writes nothing', async (_l, ageConsent) => {
    recordingOn();
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true }, ageConsent });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('age_consent_mismatch');
    expect(await counts()).toEqual({ users: 0, identities: 0 });
  });

  it('item 90: an account made before recording gets its record at its first valid sign-in, then never again', async () => {
    expect((await signIn({})).status).toBe(200); // before M4
    recordingOn();
    const body = { ...TERMS, ageAttestation: { over16: true }, ageConsent: goodConsent() };
    const r1 = await signIn(body);
    expect(r1.status).toBe(200);
    const first = (await raw(User).findOne({ ssoId: 'g-sso-1' })).ageConsent;
    expect(first).toMatchObject({ purpose: 'age_check', version: 'age-c-1', language: 'en', textHash: HASH_EN });
    const r2 = await signIn({ ...body, termsLanguage: 'he' });
    expect(r2.status).toBe(200);
    expect(r2.body.ageConsent).toEqual(goodConsent());
    expect(r2.body.terms).toEqual({ version: 't-1', language: 'he' });
    const after = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(after.ageConsent).toEqual(first);
    expect(after.termsAcceptance.language).toBe('he');
  });

  it('REQUIRE_SIGNUP_ATTESTATION: a new account without all three is 422 attestation_required and nothing is created; a returning one is unaffected', async () => {
    expect((await signIn({})).status).toBe(200); // the returning account, before the flip
    recordingOn();
    mockTerms.REQUIRE_SIGNUP_ATTESTATION = true;
    expect((await signIn({})).status).toBe(200);
    mockVerifyIdToken.mockResolvedValue(profile('g-sso-2', 'new@example.com'));
    const r = await signIn({ ...TERMS, ageAttestation: { over16: true } }); // no ageConsent
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('attestation_required');
    expect(await raw(User).countDocuments({ ssoId: 'g-sso-2' })).toBe(0);
    expect(await raw(Identity).countDocuments({ providerUserId: 'g-sso-2' })).toBe(0);
  });

  it('B1-RA-168 (items 92 and 97): the policy version rides on the exchange 200 and on GET /me, stores nothing, and is absent while null', async () => {
    const r0 = await signIn({});
    const me0 = await me();
    expect('policy' in r0.body).toBe(false);
    expect('policy' in me0).toBe(false);

    mockTerms.PRIVACY_POLICY_VERSION = 3;
    const r1 = await signIn({});
    const me1 = await me();
    expect(r1.status).toBe(200);
    expect(r1.body.policy).toEqual({ version: 3 });
    expect(me1.policy).toEqual({ version: 3 });
    expect(Object.keys(r1.body).filter((k) => k !== 'policy').sort()).toEqual(Object.keys(r0.body).sort());
    expect(Object.keys(me1).filter((k) => k !== 'policy').sort()).toEqual(Object.keys(me0).sort());
    const doc = await raw(User).findOne({ ssoId: 'g-sso-1' });
    expect(JSON.stringify(Object.keys(doc))).not.toMatch(/policy/i);
  });
});

STABILITY: Read at M1, not run. Holding today: #309's typed errors, the silent cancel and the bounded exchange (loginFlow.test.ts). (R2b) The R2b charter closes RA-154, RA-155, RA-156, RA-157 and RA-161 in design, and RA-160 in its recommendation. (R3) The R3 charter closes RA-160 (DEC-196), RA-162, RA-163, RA-164, RA-166, RA-167, RA-169 and RA-170 in design, and the P11 part of RA-172. Open: RA-173 (S2, NOT VERIFIED; P1's block), RA-175 (S3), RA-22's list entry, and two unstated rules pinned on my reading (no language at `start()` while recording is on; a late 429 of an abandoned attempt). None stops a lab-only build. Accepted: the tick cleared on unmount (round 1), now also after a cancel or a Google-step error (item 91, charter §3); a wrong release key shows only P1's neutral line, with the log code as the one signal (item 94, F-95E A); the hold stretched by device sleep, capped at 900 s. Every S0 and S1 pin is owed before G7.
