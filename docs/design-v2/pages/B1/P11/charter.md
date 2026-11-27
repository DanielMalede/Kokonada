# P11 charter: Sign-in (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.
- (R2b) Input SHA (J1b): `2b1d03a38241f0661d345424c56872dbaf0b46e0`. "(R2b)" marks this revision's changes, each next to the ID it answers. R2b line references were read at J1 (`0e10032fec60ed32d97c93209f64b864fb6d7847`). J1b changes only `docs/design-v2/decisions/DEC-194.md` and its row in `docs/design-v2/DECISIONS.md`, so those references hold at J1b.
- (R3) Input SHA (L2): `a12b6c2a55d056d681612ac74deb86a39d9b49c4`. "(R3)" marks this revision's changes, each next to the item or finding it answers. R3 line references were read at L2. This round is limited to DEC-194 items 91–97 (item 98).

G0 inputs: `docs/design-v2/pages/B1/P11/row.md`. The row cites no L1 ID. (R2b) Also:
- `docs/design-v2/decisions/DEC-194.md` Rounds 12, 13 and 14 (DEC-194 items 80–88), read at J1b;
- DEC-194 items 89–90 (Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md Round 15);
- the G1 round-2 texts `Kokonada-private/design-v2/B1_round2/compliance_G1_at_118e7fd.txt`, `Kokonada-private/design-v2/B1_round2/regulatory_G1_at_118e7fd.txt` and `Kokonada-private/design-v2/B1_round2/resilience_G1_at_118e7fd.txt`.
- (R3) `docs/design-v2/decisions/DEC-194.md` Rounds 16, 17 and 18 (items 91–98) and `docs/design-v2/decisions/DEC-196.md`, read at L2;
- (R3) the round-2 wave-2 verdicts in `docs/design-v2/pages/B1/verdicts/`: 0021 (compliance, P11-D1 to P11-D4), 0022 (regulatory, REG-P11-G5R2-1 to -6), 0023 (the architect's co-sign, P11-R2-1 to -8, with its build note) and 0024 (resilience, RA-166, RA-167, RA-169, RA-170 and RA-172).

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.
- (R3) In this round only §0.8 changed, by record lines (P1 §0.8).

## 1. Page
**ONE JOB (proposed, for the designer to name):** let a person start with one official Google button, having read first what is kept and who receives it, and having accepted the terms of use by their own separate tick.

**Scope (R2, P1-I B, DEC-195).** The age route, its states, its copy and its evidence are P1's. P11 is the `signIn` route only, reached only after a pass in this process. (R2, architect G4 P11-4; RA-143) There is no `idle.reason` state: every end routes to the age page first.
- (R2b, RA-157) The sign-in adapter also refuses before the Google step without a pass (P1 invariant 15), so the route guard is never the only guard.
- (R2b, item 81) Back, or the app going to the background outside an in-flight Google step, resets the pass (P1 invariant 12).
- (R2b, DEC-194 items 88 and 89) The privacy policy and the terms open in P1's in-app reader as bundled text, so reading them keeps the pass and the tick (P1 invariant 17).
- (R3, items 91 and 94; RA-166, P11-D1, REG-P11-G5R2-1, P11-R2-1) A cancel or an error of Google's own step resets the pass, and the person lands on P1's age route (P1 invariant 16). A failure of Kokonada's exchange, after an account was chosen, keeps the pass and shows its error here.
- (R3, item 95) What a person sees after such a reset is P1's line on the age page. P11 draws nothing for it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P11/route.ts`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P11` (`route.ts`, `SignInPage.tsx`, `signInModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P11/scenes.tsx` and `fakeSignInPort.ts`.

**SHARED BASE:** §0.5 and §0.6, plus:
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`;
- `mobile/KokonadaHealth/src/auth/authErrors.ts`, the kind type;
- (planned) `mobile/KokonadaHealth/src/app/ports/signIn.ts`;
- (planned) `mobile/KokonadaHealth/src/legal/terms.ts` (R2, RA-120): `TERMS_VERSION`, null until M4;
  - (R2b, items 80 and 83; DEC-194 item 87; RA-154) also `AGE_CONSENT_VERSION`, null until M4, and `AGE_CONSENT_TEXT_HASHES`, one SHA-256 per rendered language, empty until M4 (J18, (c));
- (R2b, DEC-194 items 88 and 89) P1's reader:
  - `mobile/KokonadaHealth/src/design/v2/components/LegalReader/LegalReader.tsx` (planned, F10), reached through `ShellPorts.links.openLegalDoc` in `mobile/KokonadaHealth/src/pages/P1/navigation/contract.ts`;
  - the bundled documents `mobile/KokonadaHealth/src/legal/documents/privacy.en.ts`, `privacy.he.ts`, `terms.en.ts`, `terms.he.ts` and `index.ts` (planned, J18);
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx` and `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts` (planned);
- the six Google images:
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@3x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@3x.png`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`: `GoogleSignInButton/GoogleSignInButton.tsx`, `AppleSignInSlot/AppleSignInSlot.tsx`, `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`, `InlineNotice/InlineNotice.tsx`, `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`, `VoiceText/VoiceText.tsx`, `Icon/Icon.tsx`, `Checkbox/Checkbox.tsx`, `AiDisclosure/AiDisclosure.tsx`. (R2) AiDisclosure is added because the first layer binds the shared AI constant;
- the Well as built at G (FY-1 A, DEC-195):
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`

## 2. CONTRACT paths

**C7, delta.** Files: `mobile/KokonadaHealth/src/auth/auth.ts`, `mobile/KokonadaHealth/src/auth/authErrors.ts`, (new) `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/auth/__tests__/loginFlow.test.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authErrors.test.ts`. (R2b) Also `mobile/KokonadaHealth/src/legal/terms.ts` (planned, J18), and the new pins `mobile/KokonadaHealth/src/__tests__/shadow.authRefusalCodes.test.ts`, `mobile/KokonadaHealth/src/__tests__/shadow.termsVersionParity.test.ts` and `mobile/KokonadaHealth/src/__tests__/shadow.ageConsentHash.test.ts`.
- **Baseline:**
  - the typed kinds (`authErrors.ts:9,22-28`);
  - the silent cancel (`auth.ts:102`);
  - the 15 s exchange deadline after the Google step (`:25`, at G). (R2, architect G4 P11-3; RA-142) 15 s, never 20 s. `busy` ends only on the port's typed outcome, and the deadline arrives as `network`; no page timer exists;
  - a 200 without `user.id` installs nothing.
- **`exchangeGoogle` has no side effects.** It requires both tokens. (R2, RA-144) A malformed 200 (no token, no refresh, or an id that is not 24 hex) installs nothing and maps to `server`.
- **Native codes as literals owned by `authErrors.ts`; IN_PROGRESS silent.** A guard checks the global mock (`jest.setup.js:30-37`). (R2, architect G4 P11-7) The `generic` key maps `unknown` plus DEVELOPER_ERROR.
  - (R3, RA-172; QA-171) DEVELOPER_ERROR has its own log code, pinned by a jest case. The log line carries the code only (T1).
- (R3, items 91 and 94; RA-166 hole 1, P11-R2-2; T8 within the port) **The outcome carries its stage.** Every typed outcome of the v2 port carries `stage: 'google' | 'exchange'`, set where the outcome is produced.
  - `google`: `hasPlayServices` and `GoogleSignin.signIn()` (`auth.ts:96-101` at L2), the cancel (`:102`), and a Google result with no idToken (`:106`), where no request is made.
  - `exchange`: everything from the POST on (`:112`), including the deadline, every status, every refusal code, a missing or wrong echo and a malformed 200.
  - The kinds alone cannot tell them apart: `network` comes from Google's code 7 (`:16`) and from the exchange (`:50`), and `unknown` comes from both.
  - Only `src/app/adapters/signInAdapter.ts` reads `stage` (P1 §2, the settle classification). The page never does.
  - Pin: `loginFlow.test.ts`, one case per producer of an outcome.
  - v1's `signInWithGoogle` keeps its return shape; `stage` exists only on the v2 port's outcome.
- (R3, RA-166 hole 3) **IN_PROGRESS is not a settle.** The adapter's single-flight latch answers a second `start()` while a step is in flight with a silent typed no-op: 0 SDK calls and no `SIGN_IN_PENDING(off)`. If the SDK itself answers IN_PROGRESS, the call releases only the latch it raised, with no reset.
- (R3, RA-166 hole 6; F-ABANDON, P1 §14) **An abandoned attempt.** When back abandons an in-flight attempt, the adapter aborts the exchange, releases the latch and marks the attempt. A late outcome of a marked attempt dispatches nothing, and a late 200 installs nothing: 0 Keychain writes. The mark is checked once, immediately before the install's first write; after that the attempt is committed (P1 §4).
- **`rateLimited` carries `retryAfterSec`,** clamped to 1–15 (P11-G A, DEC-195).
  - (R2b, RA-160) The orchestrator's ruling on F-WAIT (§12) supersedes this. The recommendation is B:
    - The unit is seconds.
    - The server's wait is carried unclamped up to 900 s, the auth limiter's 15-minute window (`backend/app/middleware/rateLimiter.js:23-29` at J1).
    - A missing or garbage value gives no number and a 60 s hold.
    - The copy shows whole minutes, rounded up, at least 1.
    - While the wait runs, the Well keeps the hint in the button's place, so a press makes 0 Google calls.
    - Pin: the authErrors table (Retry-After 900 gives 900; 30 gives 30; garbage gives none) and signInModel (a press inside the wait makes 0 Google calls).
  - (R3) Ruled: B (DEC-196), with the 60 s default hold recorded there as a DEC-087 value. The 1–15 clamp is gone.
  - (R3, RA-170, P11-R2-3) **Where the hold lives.** `signInAdapter.ts` owns it at module level, on the monotonic clock, parsed by `serverWait.ts`. The port exposes a read-only `waitUntil()`, as `refreshHold()` does, and `signInModel.ts` reads it.
    - It survives the page's unmount within the process: back, a new pass and a return inside the wait show the wait hint, and a press makes 0 Google calls.
    - A 429 is an exchange-stage failure, so the person stays on sign-in (item 94).
    - The hold is not age state and holds no personal data: one monotonic deadline in memory. A pre-sign-in exit does not clear it, and a new process does.
  - (R3, RA-170) **Boundaries of the wait table:**
    - 1 to 900: that many seconds, shown as whole minutes rounded up;
    - 0, a negative value, a non-number or an HTTP-date form: garbage, so no number and the 60 s hold;
    - above 900: no number (`rateLimitedLater`), and a hold of 900 s. A number would promise a wait shorter than the server's. The 900 s cap on the hold is a new DEC-087 value for the orchestrator to record;
    - the wall clock moved 2 h during the hold: the hold is unchanged.
- (R2, compliance P11-C8) **A pin: `GoogleSignin.configure` (`auth.ts:85`, at G) carries only `webClientId`.** No `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- (R2) **The adapter sends `ageAttestation` and `termsVersion` only when their switches are on.** Both are off until M4, by item 69.
  - (R2b, items 80 and 83; RA-154, REG-P11-R2-1 (a)) While `AGE_ATTESTATION_RECORDING` is on, the exchange also carries `ageConsent:{version, language, hash}` with `ageAttestation`, taken from the in-memory attestation (P1 §4). It never carries the month, the year or a client time.
  - (R3, item 93; RA-169, P11-D2, REG-P11-G5R2-2, P11-R2-8; T8) Whenever it sends `termsVersion`, it also sends `termsLanguage`, `'en'` or `'he'`.
    - The page passes the language of the catalog it rendered to the port's `start({language})`. It is never the device setting.
    - This reading of "the language read" is an assumption for the owner's (c) on the LG-B1-1 PR: a person may tick without opening the reader, and the reader opens in the same language.
    - The lab's fake port carries the field now, so the contract is not cut twice.
  - (R2b, item 83; DEC-194 item 87) **The hash.**
    - It is SHA-256, in lowercase hex, over the UTF-8 bytes of the NFC forms of `age.notice`, `age.controller` (bound constants resolved) and `age.consent.label`, in that order, joined by U+000A, from the catalog of the rendered language.
    - It is computed at build time into `AGE_CONSENT_TEXT_HASHES`, never at run time.
    - `shadow.ageConsentHash` recomputes it from the catalogs and fails on any drift, so a text change without a version bump cannot merge.
- (R2b, RA-157) **The adapter refuses before the Google step without a pass.** If the shell's `age` is not `passed`, `start()` returns a silent typed no-op: 0 `GoogleSignin.signIn` calls, 0 requests. The adapter raises `SIGN_IN_PENDING(on)` before the Google step and `(off)` at its typed outcome (P1 §4).
  - (R3, RA-162, RA-167; DEC-196) `on` is raised before `hasPlayServices`, so the Play services dialog is inside the pending window. `off` carries `{signedIn, resetAge}` from the adapter's table (P1 §2).
  - (R3, RA-166 hole 5; RA-163) On success the adapter completes the sign-in and dispatches `SIGNED_IN` before `off`.
- (R2, RA-120) **The echo-and-refuse rule, client half.** If the exchange sent `termsVersion` v (or `ageAttestation`), a 200 must echo `terms:{version:v}` (or `ageAttestation:{over16:true}`). Otherwise the client installs nothing, makes 0 Keychain writes, and the outcome is `server`. Pin: `shadow.signInAttestation`, with these cases (only bindings may adapt):
  - unticked;
  - no pass;
  - what the exchange carries;
  - a missing echo.
  - (R2b, RA-154) If it sent `ageConsent`, the 200 must echo `ageConsent:{version, language, hash}` equal by strict comparison, or the same refusal applies. The "switches on" cases cover it.
  - (R2b, resilience false-green trap) Both directions are pinned. With the switches off, a 200 without any echo installs normally. An echo required unconditionally would refuse every sign-in before M4.
  - (R3, item 93; RA-169) The terms echo is `terms:{version, language}`. A 200 whose echoed language is missing or differs from the one sent is refused the same way. The "what the exchange carries" and "missing echo" cases include the language, in both switch directions.
  - (R3, items 91 and 94; RA-166, RA-167) `shadow.signInAttestation` adds:
    - a cancel: 0 requests, and `age` is `unasked`;
    - "B1-RA-162": the Play services dialog dismissed is a Google-stage error, so `age` is `unasked`;
    - "B1-RA-163": a success while the app is in the background signs in, and nothing is discarded;
    - each exchange failure: `age` stays `passed`.
- (R3, items 92 and 97; T8) **The policy version.** The exchange 200 may carry `policy:{version}`. The adapter hands it to P1's policy port after the install (P1 §2 C10). It is never required: a 200 without it installs normally.
- (R2, RA-145) The unticked-box pin is QA-176 (proposed).
- **(R2b, RA-155) Refusals are read by their code.** On 409 and 422 only, the client reads the body's `code` first:
  - `terms_version_mismatch`, `age_consent_mismatch` and `recording_off` give the kind `termsOutdated`;
  - `attestation_required` gives `attestationRequired`;
  - `no_email`, or a 422 without a code (a v1 server), gives `noEmail`;
  - a 409 without a code gives `unknown`.
  - Pin: `shadow.authRefusalCodes`.
- **(R2b, RA-155) One version on both sides.** `shadow.termsVersionParity` keeps `TERMS_VERSION`, `AGE_CONSENT_VERSION` and `AGE_CONSENT_TEXT_HASHES` equal between `mobile/KokonadaHealth/src/legal/terms.ts` and `backend/app/config/terms.js` at every commit.
  - (R3, REG-P11-G5R2-3, RA-169; items 89 and 92) It also asserts, on the held branch where the documents exist:
    - the bundled terms document's version equals `TERMS_VERSION`, in each language;
    - a bundled terms document exists for every language the client can send as `termsLanguage`;
    - the bundled privacy document's version equals the backend's `PRIVACY_POLICY_VERSION` at the same commit (P1 §2 C10).
- **v1's `signInWithGoogle` keeps its behaviour.**
- **Review:** J3, J11, J2. (R2b) `src/legal/terms.ts` adds J18; the parity pin reads a J4 file.

**LG-B1-1, backend.** Files:
- `backend/app/controllers/authController.js`;
- `backend/app/models/User.js`;
- (new) `backend/app/config/terms.js`;
- `backend/app/services/privacy/userDataExport.js`;
- `backend/tests/auth.controller.test.js`, `backend/tests/shadow.auth.test.js`;
- (R2b, RA-161) (new) `backend/tests/shadow.ssoAttestation.test.js`;
- `docs/PRIVACY_DECLARATIONS.md`.

**Changes:**
- **`handleSso` (`:46-105`):**
  - (R2, RA-120) **Server half of echo-and-refuse:**
    - A non-null `termsVersion` that differs from `TERMS_VERSION`, or a `termsVersion` while `TERMS_VERSION` is null, gets 409 `terms_version_mismatch`, and nothing is created or updated.
    - An equal one records `termsAcceptance{version, at}`, with `at` from the server's clock, and echoes `terms:{version}`.
      - (R3, item 93; RA-169, P11-D2, REG-P11-G5R2-2) It records `termsAcceptance{version, language, at}` and echoes `terms:{version, language}`. The language is the request's `termsLanguage`.
      - (R3) A `termsVersion` without a valid `termsLanguage` (`en` or `he`), or a `termsLanguage` without a `termsVersion`, gets 409 `terms_version_mismatch` before any write (the RA-156 order).
    - `ageAttestation:{over16:true}` is recorded as `ageAttestation{over16:true, at}` and echoed only while the server's `AGE_ATTESTATION_RECORDING` (`config/terms.js`) is on. If it arrives while that is off, the answer is 409.
    - Both switches flip with the approved copy in the M4 PR (item 69).
    - (R2b, RA-155) The 409 for an attestation while recording is off carries `code:'recording_off'`.
  - (R2b, items 80 and 83; DEC-194 items 86, 87 and 90; RA-154, REG-P11-R2-1) **The full age-consent record.**
    - `config/terms.js` holds `AGE_CONSENT_VERSION` (null until M4) and `AGE_CONSENT_TEXT_HASHES` beside `TERMS_VERSION`. The M4 PR flips all of them with the approved copy.
    - While recording is on, an `ageAttestation` must come with `ageConsent:{version, language, hash}`. Any of these gets 409 `age_consent_mismatch`, and nothing is created or updated:
      - a version that differs from `AGE_CONSENT_VERSION`;
      - a language outside `en` and `he`;
      - a hash that is not the approved text's hash for that version and language (DEC-194 item 87).
    - An `ageConsent` while recording is off gets 409 `recording_off`.
    - An accepted one is written as `ageConsent{purpose:'age_check', version, language, textHash, at}`. The server sets `purpose`, and `at` comes from the server's clock. It is written only when the account holds none:
      - in the `User.create` document that creates the account (DEC-194 item 86);
      - or, for an existing account without one, in the same single `save` as that sign-in's other accepted paths, at its first valid sign-in after recording is on (DEC-194 item 90).
    - An existing record is never overwritten. A later sign-in's consent is checked the same way and echoed.
    - The response echoes `ageConsent:{version, language, hash}`.
  - **Recorded at creation and at each sign-in that carries them.** The month and the year are never accepted. (R2b, DEC-194 items 86 and 90) That holds for `termsAcceptance` and `ageAttestation`. `ageConsent` is written once, as above.
  - (R2b, RA-156) **Refuse first, write once.** Every refusal (the existing 422 for no email, both 409s, and the 422 below) runs after the lookup (`:52` at J1) and before any write.
    - For a new account, the accepted paths go inside the `User.create` document itself (`:62-68`), not into a later `save`.
    - For a returning account, the accepted paths and a new push token go in one `save` (`:71-78`). The accepted paths are `termsAcceptance` and `ageAttestation`, plus `ageConsent` under DEC-194 item 90.
    - The Identity upsert (`:82-86`) runs only after that.
    - A refusal leaves no User, no push token, no Identity and no moved `lastLoginAt`.
  - (R2b, RA-155) The existing 422 for no email (`:57-61`) gains `code:'no_email'`; its message is unchanged.
  - (R3, items 92 and 97; RA-168; T8) **The policy version on the 200.** Both 200 bodies of `handleSso` (`:92-96` and `:104` at L2) gain `policy:{version: PRIVACY_POLICY_VERSION}`. While the constant is null the field is omitted, so today's bodies are unchanged. Nothing is stored for it.
- (R3, items 92 and 97; T8) **`me` (`authController.js:181-182` at L2)** gains the same `policy:{version}`, under the same omit-while-null rule. P1's shell consumes it (P1 §2 C10).
- (R3, item 92) **`config/terms.js`** holds `PRIVACY_POLICY_VERSION`, a positive integer, null until M4. Each publication of the hosted policy, which is owner (c), raises it in the PR that carries the bundled document of that version (P1-D6).
- (R2, RA-120) **Required for new accounts at the cutover.** `config/terms.js` holds `REQUIRE_SIGNUP_ATTESTATION` (false). The cutover PR flips it, when v1 sign-in retires. While it is true, a new account without both fields gets 422 and nothing is created.
  - (R2b, RA-154, RA-155) "Both fields" means `termsVersion` and `ageAttestation`, plus `ageConsent` while `AGE_CONSENT_VERSION` is non-null. The 422 carries `code:'attestation_required'`.
  - (R3, item 93) A `termsVersion` counts only with its valid `termsLanguage`.
- (R2b, RA-155) **A server bump of `TERMS_VERSION` or `AGE_CONSENT_VERSION` waits until a forced-update path exists** (P1-G is not drawn; DEC-195's TASKS row). Accepting a previous version for a named window would accept consent to older text, so it is an owner (c) question.
  - (R3, item 92; the regulatory scope note) `PRIVACY_POLICY_VERSION` is different: it refuses nothing, so the server may run ahead of installed builds, which is what the notice is for. A change of the terms for a person already signed in has no notice of its own; it is unruled and carried to the first version bump.
- **`User.js`** gains both paths (T4). `avatarUrl` (`:18`) stays until BE-277's (b) purge before publication (item 44). `publicUser` (`:38`) keeps it until the cutover.
  - (R2b, DEC-194 items 86 and 90) Three paths, each `default: null`:
    - `termsAcceptance{version: String, at: Date}`;
      - (R3, item 93; T4) `termsAcceptance{version: String, language: enum ['en','he'], at: Date}`. This replaces the shape above.
    - `ageAttestation{over16: Boolean, at: Date}`;
    - `ageConsent{purpose: enum ['age_check'], version: String, language: enum ['en','he'], textHash: String matching ^[a-f0-9]{64}$, at: Date}`, written once.
    - None is encrypted, so no T7 shape arises.
  - (R2b, DEC-194 item 86; REG-P11-R2-1 (g)) Account deletion erases them with the User document (`authController.js:225`, `User.deleteOne`). The G7 file asserts this on the raw collection.
- **The export** (`userDataExport.js:56`) adds both fields. (R2b, RA-154) `_publicProfile` (`:52-64` at J1) adds `termsAcceptance`, `ageAttestation` and `ageConsent`. (R3, item 93) `termsAcceptance` is exported with its language.
- **The declarations** (`PRIVACY_DECLARATIONS.md:50`, BE-278) change under (c). (R2b, item 80) They add the age consent record: its fields, its purpose, that it is kept with the account and erased with it. (R3, item 93; P11-D2) They add the language of the terms acceptance. The Data safety list at the first upload covers it too.

**(R2, RA-120) The G7 backend contract test** (`backend/tests/auth.controller.test.js`, on a real mongod):
- (R2b, RA-161, S0) **It moves to its own file, `backend/tests/shadow.ssoAttestation.test.js`.**
  - `auth.controller.test.js` replaces User and Identity with fakes whose `create` stores any field (`:25-81`, per the resilience text). A path missing from the schema would pass there, then be dropped silently in production by strict mode.
  - The new file runs on `MongoMemoryServer.create()` (`mongodb-memory-server` ^11.2.0, `backend/package.json:50` at J1), with the real User and Identity models and only the provider SDK mocked.
  - Every persistence assertion is read through the driver's raw collection, as whole documents and counts for User and Identity.
  - No case below may sit on the model fakes.
- equal version: persists `{version, at}` with a server timestamp, and echoes it;
- mismatch, or version while null: 409, no document written;
- attestation while recording is on: persists `{over16:true, at}` and echoes it;
- attestation while off: 409;
- month or year fields in the body: ignored and never stored;
- `REQUIRE_SIGNUP_ATTESTATION` true: a new account without either field gets 422; a returning account is unaffected;
- all switches at their defaults: v1's body behaves exactly as today.
- (R2b, RA-154; DEC-194 item 86) recording on, a new account with the matching `ageConsent`: the raw User document holds `ageConsent{purpose:'age_check', version, language, textHash, at}` with a server timestamp, written in the creating document, and it is echoed;
- (R2b, DEC-194 item 90) recording on, an existing account with no `ageConsent` signs in with a valid one: the record is written in that sign-in's single save. A second valid sign-in leaves it byte-for-byte unchanged and still echoes the sent one;
- (R2b, DEC-194 items 86 and 90) an account that already holds an `ageConsent` signs in with a valid one: the stored record is byte-for-byte unchanged, and the sent one is echoed;
- (R2b, RA-154; DEC-194 item 87) a wrong version, a wrong language or a hash that is not the approved one: 409 `age_consent_mismatch`, no document written. An `ageConsent` while recording is off: 409 `recording_off`;
- (R2b, RA-156) for each refusal, for a new and a returning account: 0 new Users, an unchanged returning User document (including `pushTokens`), and 0 Identity writes (no upsert, no moved `lastLoginAt`);
- (R2b, RA-155) each refusal carries its `code`;
- (R2b, REG-P11-R2-1 (g)) after account deletion, no User document holds the three paths;
- (R2b) a schema-drop control: a planted undeclared path is absent from the raw document, proving the file sees strict mode.
- (R3, item 93; RA-169) an equal version with a valid `termsLanguage`: the raw User document holds `termsAcceptance{version, language, at}`, and the echo is `terms:{version, language}`, for `en` and for `he`;
- (R3, item 93; RA-169) a `termsVersion` with no `termsLanguage`, with an unknown one, and a `termsLanguage` with no `termsVersion`: 409 `terms_version_mismatch`, for a new and a returning account, with the RA-156 zeros;
- (R3, items 92 and 97) `PRIVACY_POLICY_VERSION` non-null: the exchange 200 and GET `/me` carry `policy:{version}` equal to it, and nothing is stored. Null: neither body has the field, and each is byte-equal to today's.

**Review and owner classes:**
- T4: regulatory-researcher, architect, security-auditor and owner (c).
- Paths: J3, J4, J13, J5, J2, J12 and J18.
- The Data safety update needs (c).
- (R2) BE-256 is amended, or a new row is filed: POST `/signup` and `/login` (`routes/auth.js:15-16`) bypass both fields.
- (R2b) T8: the new error codes and the `ageConsent` field are a wire-contract addition (architect). DEC-194 items 86, 87 and 90 fix the storage shape, the hash check and the write rule. The owner's (c) on this PR approves the code that implements them.
- (R3) T8, named: the request field `termsLanguage`; the response echo `terms:{version, language}`; the response field `policy:{version}` on the exchange and on GET `/api/auth/me`; and the port outcome's `stage`. All are additive (architect).
- (R3) T4: `termsAcceptance.language` is a new field on a user-data path, under the owner's (c) this PR already needs (item 93). The policy version adds no user field (item 96).

**Pinned:** `routes/auth.js:11`; the 422 at `:57-61`; the pair at `:90-97`; no `deviceToken` (CMP-115).

## 3. Where each field comes from

| Field | Source |
|---|---|
| Mark, wordmark | BrandMark, `brand.wordmark` |
| Tagline | R `heldCopy`, collapsible |
| First layer | R `heldCopy`, required, above the button. (R2) Its parts are in §6 |
| (R2, item 70) Parental line | R `heldCopy` `signIn.parental`, for everyone, required, between the first layer and the terms row. Budget EN ≤ 90, HE ≤ 100. (R2b, REG-P11-R2-3) It names 18, never 16. It states a condition, never a representation the person makes, and never implies that Kokonada checks for a parent's consent. It is never joined to the terms box |
| Terms box | the F10 Checkbox, labelled `signIn.terms.label` (R). Page memory, cleared on unmount, never pre-ticked. (R2b, DEC-194 item 88) The reader opens over the mounted page, so reading the terms keeps the tick. (R3, items 91 and 94) The tick survives an exchange failure, since the page stays mounted. It does not survive a cancel or a Google-step error: the page unmounts |
| (R2, architect G4 P11-5) Terms link | `TERMS_OF_USE_URL`, `_LABEL`, `_HINT` and `_OPEN_FAILED`, added to `legalLinks.ts` by the held branch (J18, (c)), with Hebrew twins; a reserved place until then. (R2b, DEC-194 items 88 and 89) It opens `P1.legalDoc{doc:'terms'}` inside the app, never `openURL`. `TERMS_OF_USE_URL` is shown inside the reader as text. `_HINT` and `_OPEN_FAILED` are not needed |
| Google button | the official image. (R2, compliance P11-C2) Every settled frame is at opacity 1 and native scale, with no dimmed resting state (FY-1 A, DEC-195) |
| Apple | iOS only |
| Busy | the port's latch; ProgressText after 400 ms; it ends only on the outcome |
| Error | a typed outcome mapped to a key; nothing reads `message`. (R3, item 94) Only exchange-stage outcomes are drawn here. A Google-stage outcome never reaches this page as an error: the route has already left for the age page |
| Privacy link | `PRIVACY_POLICY_*`, `openURL` only. (R2, item 73) Hebrew twins. (R2, compliance P11-C3) The held branch changes `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together (DEC-186, J18, (c)); `legalLinks.test.ts` pins the two equal; the same address goes in the Play Console and on the OAuth consent screen. (R2b, DEC-194 items 88 and 89) On this page it opens `P1.legalDoc{doc:'privacy'}` inside the app, not `openURL`. The hosted address is still the one the store and the OAuth consent screen name |
| Contact | `legal.privacyContact`, bare (P1 §3). (R2b, item 81) Opening it puts the app in the background and resets the pass (P1 §7 G5 questions). (R3, P11-R2-5; O-9 answered at G5) This page has no tappable contact. ⟦privacy contact⟧ is selectable text inside `who`, never a link, so nothing here puts the app in the background. P11's closure makes 0 `openURL` calls |
| Reason notice | none |
| (R2b, RA-160) Rate-limit wait | the port's typed `rateLimited` with the server's wait; whole minutes, rounded up; the Well holds the hint until the wait ends on a monotonic clock. (R3, RA-170, P11-R2-3) The wait is read from the port's `waitUntil()`, never from page state |

## 4. State matrix
- terms unticked: the hint holds the button's place;
- ticked: the button crossfades in (≤ 1 per 400 ms), and every settled frame is at full opacity;
- untick after tick;
- idle, busy, cancelled;
  - (R3, items 91, 94 and 95; RA-166, P11-D1, REG-P11-G5R2-1, P11-R2-1) `cancelled` is no longer a state of this page. The pass is reset and the person lands on P1's age route, unasked, with P1's line. The tick is gone with the page.
  - (R3, RA-166 hole 3) `inProgress` is its own row: a second press while a step is in flight stays busy, silently, with the pass kept.
- errors: network (including the deadline), playServices, noEmail, rateLimited, server, rejected, unknown or generic;
  - (R2b, RA-155) termsOutdated and attestationRequired;
  - (R2b, RA-160) rateLimited with the true wait, and a press inside it ignored;
  - (R3, item 94; RA-166 hole 1) **Where each error lands:**
    - on this page, with the pass and the tick kept (exchange stage): network from the exchange and its deadline, noEmail, rateLimited and rateLimitedLater with their wait, server, rejected, termsOutdated, attestationRequired, the missing or wrong echo, the malformed 200, and unknown from the exchange;
    - on P1's age route, unasked, with P1's line (Google stage): playServices and the Play services dialog dismissed (RA-162), a Google-origin network, DEVELOPER_ERROR and any other Google-origin unknown, and a result with no idToken.
    - `error.playServices` is therefore never drawn on this page, and its key and capture are retired (§6, §10).
- (R2, RA-141) success without the echo (or with a different one): installs nothing and shows `signIn.error.server`;
  - (R3, item 93; RA-169) A wrong or missing echoed terms language is the same state.
- (R2, RA-144) a malformed 200: the same;
- success;
  - (R3, RA-163, RA-167) Success while the app is in the background: signed in, and the route leaves for onboarding, connect or main, never the age route.
- the privacy and terms links open, or fail to open;
  - (R2b, DEC-194 items 88 and 89) They open in the reader as bundled text, offline too, and cannot fail. Back from the reader returns to sign-in with the tick and the pass intact. Only the contact row keeps an open-failed state;
  - (R3, P11-R2-5) No open-failed state remains on this page: the contact is selectable text.
- the slots at their budget.
- Both faces, font 2.0, LTR (X-LTR) and RTL, reduced motion, battery saver, 320 dp, and 600 dp or more.
- (R2, RA-144) A process death in the chooser lands on the age route, unasked (P1 invariant 14).
- (R2b, item 81, RA-159) Back, or the app going to the background outside an in-flight Google step, then a return: P1's age route, unasked, never sign-in.
- (R3, RA-170) **Wait on return:** a wait, then back, a new pass and a return inside the wait: the wait hint, and a press makes 0 Google calls.
- (R3, RA-166 hole 6) **Back while busy:** the app exits, the attempt is abandoned, and the next visit starts at the age route with the button's latch free.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none at sign-in. Sign-in is kept apart from consent (REG-035), and the terms tick is acceptance of the terms. (R2b, item 80) The age consent is P1's screen; P11 only carries its record in the exchange.
- **Providers:** Google Sign-In; Apple as an iOS slot. (R2b, DEC-194 item 89) The reader adds none: it makes no request (P1 §7). (R3, item 92) The policy version adds none: it rides on Kokonada's own responses.
- (R2, compliance P11-C4) **The legacy Google Sign-In API is deprecated.** A TASKS row and a decision come before the cutover, with an explicit `play-services-auth` version pin.
  - (R2b, compliance R2-3) This is LA's lane. At J1 neither a row nor a pin exists. The row it needs is a new MB- row, with the next free ID from the `TASKS.md` header, filed by the scribe:
    - "Google Sign-In: the Credential Manager migration decision and an explicit `play-services-auth` version pin in the root Gradle ext the Google Sign-In package reads (LA verifies the property name)";
    - where: `mobile/KokonadaHealth/android/build.gradle`, `mobile/KokonadaHealth/package.json`;
    - review: J7 (security-auditor), and J6 if a native file changes (security-auditor, compliance-auditor);
    - done when: the decision is recorded and the pin is in the tree, before the cutover;
    - src: compliance G1 round 2, R2-3.
  - (R3, P11-D3; this replaces the request for a new row) The row exists: MB-059 (`TASKS.md:1235` at L2, P2). The scribe amends it and files no duplicate. The amendment adds:
    - the pins: `play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, with a dependency-report guard that fails on a higher resolved version;
    - that it binds any release build, before the cutover;
    - the where, review and done-when lines above.
  - (R3, RA-166 hole 4) The Credential Manager decision bears on item 91: a bottom-sheet chooser may never report the app in the background. The reset therefore never depends on a background being observed (P1 §4).
- **No deep link, exported activity, token in a URL or file export.**
- **G9:** the security-auditor runs on P11.
- **ADRs:** not applicable.
- **New components:** none page-specific. The F10 Checkbox is new; LB owes `checkbox.*`. (R2b, DEC-194 item 88) The F10 `LegalReader` is P1's (P1 §7).
- (R2b, DEC-194 items 88 and 89) **G5 questions:** as in P1 §7. For this page, two weigh most: whether the in-app copies satisfy Google's sign-in and OAuth link duties, and whether the contact row's reset on `signIn` is acceptable.
  - (R3) Both are answered (verdicts 0021 and 0022; P1 §7). The in-app copies satisfy the duties, with the hosted URL kept in the Play Console and on the OAuth consent screen. The contact is selectable text, so the reset question does not arise.

## 6. Copy
- **N:**
  - `brand.wordmark`;
  - `signIn.google.a11y`;
  - `signIn.busy`;
  - `signIn.error.*` (rateLimited with `retryAfterSec`, clamped 1–15);
    - (R2b, RA-160) on F-WAIT B: rateLimited takes whole `minutes` (ICU plural), or no number;
    - (R2b, RA-155) `signIn.error.termsOutdated` and `signIn.error.attestationRequired`, proposed N with a neutral intent (this version of the app cannot sign in; update it), G1 confirms the class;
    - (R3, P11-R2-6) `signIn.error.rateLimitedLater`: no number, for a missing or garbage wait and for a wait above 900 s;
    - (R3, P11-R2-7) the Hebrew plural of `minutes` uses `one`, `two` and `other`. The copy port falls back to `other` for any category it has no form for, such as `many` on an older Android ICU. A jest table pins 1 to 15 without relying on the device's ICU;
    - (R3, item 94) `signIn.error.playServices` is retired (Removed, below). `signIn.error.network` and the `generic` key now show only for exchange-stage outcomes;
  - (R3, P11-R2-6) `signIn.wait.hint`, which the Well holds while a wait runs, and `signIn.wait.over`, an announcement only.
    - (R3, P11-D4) `signIn.wait.over` never claims that sign-in will now work: after the default hold the server's real window is unknown. Its intent is "you can try again". The designer words it.
  - the terms hint (G1 classifies it);
  - (R2, regulatory P11-9) `signIn.terms.openFailed`. (R2b, DEC-194 item 89) Retired: the terms cannot fail to open.
- **R (held branch):**
  - `signIn.tagline`, a voice role under the U+05F4 guard (R2, compliance P11-C5).
  - `signIn.notice.firstLayer.*`:
    - (R2, regulatory P11-4, REG-217) `who`: "Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧", plus what Kokonada keeps ("keeps", not "shares"): the Google name, the email address and the Google account ID, and why;
      - (R2b, REG-P11-R2-2, item 80) once recording is on, a truth-gated clause also names the terms version accepted and the age check's yes-or-no with its consent record. The clause is approved with the switches (item 69); the regulatory-researcher's proposal is the starting text.
      - (R3, item 93) That clause also covers the language of the terms accepted.
    - (R2, regulatory P11-5) `use`: the recipients line (hosting, the database in Sydney with no backup, error reports, email) plus the shared AI constant `legal.aiDisclosure.short`, bound and never re-typed. The health clause stays optional and truth-gated on BE-264 (item 37). Budget EN ≤ 310, HE ≤ 340; the first layer totals about 730 EN and 800 HE, and the designer re-cuts it;
      - (R2b, P11-Q5; DEC-194 Round 13's checked fact) the hosting is named in the US: the production backend runs on Railway in region `sfo` (US West).
      - (R3, REG-P11-G5R2-5) One name: the key is `signIn.notice.firstLayer.recipients`, as the spec has it. `use` is retired as a key name. The shared AI constant is bound as its own element after it, not inside the key.
      - (R3, REG-P11-G5R2-4) "Error reports" and "email" are each truth-gated. The session settles two facts before M4: whether an exception message can carry a sign-in value to the error reporter, and whether the backend sends any mail. A recipient that receives nothing is not named.
      - (R3, REG-P11-G5R2-6) The line stands alone, so it says "receive this data", not "receive it".
    - (R2, regulatory P11-6) `choice`: "Signing in is your choice and no law requires it". No "at any time";
    - the rights of access and correction, and the GDPR set, at EU grade.
  - (R2, item 70) `signIn.parental`.
  - `signIn.terms.label`.
  - (R2b, DEC-194 items 88 and 89) the bundled terms of use and privacy policy (`src/legal/documents/**`), shared with P1, P9 and P14.
- **Bound:** `PRIVACY_POLICY_*` and `TERMS_OF_USE_*`, with Hebrew twins, and `legal.privacyContact`.
- **Removed:** `signIn.notice.age`; every `age.*` key (P1's); (R2) `idle.reason`; (R2b, DEC-194 item 89) `signIn.terms.openFailed`; (R3, item 94) `signIn.error.playServices`; (R3, REG-P11-G5R2-5) the key name `signIn.notice.firstLayer.use`.
- (R2, item 77) **v1 keeps its own AI line until the cutover.** The shared constant enters with the held branch.
- (R2b, compliance R2-6 and R2-7) **Carried to the first Play upload and P13:** the ⟦controller⟧ in `who` matches the Play developer account name (item 29), and the store's target-audience answers are consistent with the 16+ gate and `signIn.parental`.
- (R3, REG-P1-G5R2-8) The "account" rule binds the age routes only. `who` and `signIn.error.noEmail` may use the word, and `noEmail` stays on this page (an exchange-stage 422).

## 7. Back
Back exits the app. In the chooser, back is a cancel.
- (R2b, item 81, RA-159) Back on `signIn` first dispatches P1's `PRE_SIGNIN_EXIT{cause:'back'}`, so the pass is gone. Back in the chooser is a cancel and not an exit: P1 §4's deferral holds while the Google step is in flight.
  - (R3, items 91 and 94; RA-166; this replaces the second sentence above) Back in the chooser is a cancel, and a cancel resets the pass when the step settles: the person lands on P1's age route with its line.
  - (R3, RA-166 hole 6) Back on `signIn` while busy also abandons the attempt and frees the latch (§2; P1 §9).
- (R2b, DEC-194 item 88) Back in the reader pops it back to sign-in and is not an exit.

## 8. Cannot be drawn
As round 1. (R2) Also: no tint on the Google image at any settled frame. (R2b, RA-160) Also: a promised wait shorter than the server's. (R2b, DEC-194 items 88 and 89) Also: the real terms and policy text, until the held branch. (R3, items 94 and 95) Also: a Google-step error on this page, and any wording here for a cancel. (R3, P11-D4) Also: a claim that sign-in will work once a wait is over.

## 9. Socket events and routes
- **Consumed:** POST `/api/auth/google`, through SignInPort only.
- **Not consumed:** `/signup` and `/login`.
- **P11 emits nothing.**
- (R2b, RA-155, T8) POST `/api/auth/google` gains the response `code`s `no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off` and `attestation_required`, and the request field `ageConsent`. All are additive.
- (R3, items 92 and 93; T8) POST `/api/auth/google` also gains the request field `termsLanguage`, the response echo `terms:{version, language}` and the response field `policy:{version}`. GET `/api/auth/me` gains the same `policy:{version}`; P1's shell consumes it. All are additive, and absent at today's defaults.

## 10. Evidence the charter requires
- idle on 28 and 34, and (R2, compliance P11-C6) on API 36 with 3-button and gesture navigation;
- unticked, and ticked on 36. (R2, compliance P11-C2) The settled ticked frame is pixel-equal to the asset;
- busy;
- every error kind; (R2b, RA-155) including termsOutdated and attestationRequired;
  - (R3, item 94) Every exchange-stage kind of §4. The `playServices` capture is retired, and the generic capture shows the exchange-stage `unknown` only.
- (R2, RA-141 and RA-144) the missing-echo case and the malformed case; (R3, item 93; RA-169) with a wrong echoed terms language among the echo cases;
- the open failures; (R2b, DEC-194 item 89) the contact row's only; (R3, P11-R2-5) none remain;
- (R2b, DEC-194 item 88) ticked, the terms reader open with the sample document, then back: the ticked frame pixel-equal to before;
- the slots at their budget at 2.0, including `signIn.parental`;
- 320 dp and a large screen;
- image bounds at 2.0 equal to those at 1.0;
- RTL pixel equality.
- (R3, items 91 and 94; RA-166, RA-167) The exit filmstrip on the fake ports:
  - a cancel in the foreground: the age route;
  - a cancel after a background and a return: the age route;
  - IN_PROGRESS during a live step: still busy, the pass kept;
  - the fake step succeeds in the background: the route leaves for onboarding, never the age route;
  - an exchange failure: still sign-in, ticked, with its error.
- (R3, RA-170) The wait on return: a wait, back, a new pass, sign-in shows the wait hint, and a press makes 0 Google calls.
- **Jest:**
  - `shadow.signInAttestation` (RA-120, QA-176); (R2b, RA-154, RA-157) with the "switches on", "switches off" and "no pass" cases; (R3) with the cancel, "B1-RA-162", "B1-RA-163", exchange-failure and terms-language cases of §2;
  - (R2b, RA-155) `shadow.authRefusalCodes` and `shadow.termsVersionParity`; (R3) the second with its three document checks (§2);
  - (R2b, item 83; DEC-194 item 87) `shadow.ageConsentHash`;
  - (R2b, RA-160) the authErrors wait table and the signInModel press-inside-the-wait case; (R3, RA-170) with the boundaries of §2 and "remount inside the wait: 0 Google calls";
  - (R2b, DEC-194 item 88) the privacy and terms links call `openLegalDoc` and never `openURL`;
  - the `configure` pin;
  - the voice-role guard;
  - the exact-string pin on the contact `openURL`.
    - (R3, P11-R2-5; this replaces the line above) P11's closure makes 0 `openURL` calls.
  - (R3, P11-R2-2) `loginFlow.test.ts`: the `stage` of every outcome, one case per producer;
  - (R3, RA-166 holes 3 and 6) a second press in flight makes 0 SDK calls and no `off`; back while busy frees the latch, and a late 200 installs nothing;
  - (R3, RA-172; QA-171) DEVELOPER_ERROR's own log code;
  - (R3, P11-R2-7) the Hebrew plural table, 1 to 15;
  - (R3, item 92) a 200 with `policy.version` hands it to the policy port after the install; a 200 without it installs normally.
- **(R2b, RA-161) Backend:** `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer with raw reads (§2). NOT VERIFIED until it runs. (R3) Including the terms-language and policy-version cases.
- **G11P:** a release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end. (R2b, item 82) The age box is ticked on the way; before M4 nothing is recorded server-side.
  - (R3, items 91 and 95; P11-D1; this replaces "a silent cancel") A cancel lands on the age route with P1's line. The Play services dialog dismissed lands there too.
- **At the cutover:**
  - the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value. (R2b, RA-154; DEC-194 items 86 and 90) Including the age consent record: written once, both for a new account and for an existing one; (R3, item 93) and the language of the terms acceptance;
  - (R2b, RA-159) back on sign-in, then a relaunch in the same process: P1's age route (P1 §12 case 2);
  - (R2b, DEC-194 items 88 and 89) P1 §12 case 6.
  - (R3) P1 §12 cases 4 and 7 to 10, and the policy notice shown right after a sign-in on a build older than the server's version.

## 11. HALTs
CMP-026, CMP-081, CMP-099. (R2b, compliance R2-2) The binding list is P11's entry in `docs/design-v2/pages/B1/gates.json` (P1 §0.7). (R3) No new HALT (verdict 0021). CMP-099 is unaffected by item 91: the image is absent, never dimmed. CMP-026's closure terms are in P1 §13.

## 12. Forks
(R2) Ruled by DEC-195: P11-A (the English image), P11-B and P11-C as built, P11-G A, P11-H / FY-1 A.
- **The owner's:** P11-E (the exchange body, T4, (c)) and the recording switches (item 69).
- O-6: closed by item 69 for the switch. The terms text and the version value come at M4.
- (R2b) Item 80 rules the record's content. The owner has ruled the rest:
  - DEC-194 item 86: F-AC1 B;
  - DEC-194 item 87: F-AC2 B;
  - DEC-194 item 88: the in-app reader;
  - DEC-194 item 89: F-READ A (P1 §14);
  - DEC-194 item 90: the record for existing accounts.
  - The tables below stand as the record of the options.
- (R3) Ruled since:
  - DEC-194 item 91, refined by item 94: F-91 A. Only Google's own step resets (P1 §14);
  - DEC-194 item 95: the line after such a reset (P1's);
  - DEC-194 item 93: the terms acceptance records the language;
  - DEC-194 items 92, 96 and 97: the policy notice (P1 §2 C10);
  - DEC-196: F-WAIT B.
- (R3) Open, in P1 §14 with their tables: F-95E and F-97P (the owner's to confirm), F-96K and F-ABANDON (the orchestrator's). Open here: F-93, below.

**(R2b) F-AC1, where the age consent record lives (item 80; RA-154, RA-156, REG-P11-R2-1). Ruled: B (DEC-194 item 86), a User subdocument written once and erased with the account. For an existing account without a record, DEC-194 item 90 sets the one write at its first valid sign-in after recording is on.**

| | A. `ConsentRecord` with a new purpose `age_check` | B. A `User` subdocument `ageConsent`, beside `termsAcceptance` and `ageAttestation` | C. A `User` array, appended when the version, language or hash changes |
|---|---|---|---|
| Impact | Append-only history, as the health consent has | One write with the account (RA-156 by construction) | History inside the account document |
| Blast radius | `backend/app/models/ConsentRecord.js:16-19` enum widened (J4, J13, and the J12 files around it); a `textHash` field and a string version beside the Number `consentVersion`; every `latestFor` reader re-checked (`services/privacy/consentState.js:39`, `consent.js:98,250,274`, `sessionHealthSweep.js:39`, `sessionHealthErasure.js:64`; all filter by purpose at J1); `erasure.js:99` and the export already cover the collection | `User.js` (J4, J13), `authController.js` (J3), `userDataExport.js` `_publicProfile` (J5); erased by `User.deleteOne` (`authController.js:225`) | As B, plus array bounds and an append rule |
| Tech debt | Two semantics in one collection (withdrawal rows exist only for health; item 84 keeps no age withdrawal) | None beyond the write-once rule (DEC-194 item 90 covers accounts created before recording) | Grows by versions times languages |
| Reversibility | Hard: rows in a shared consent ledger | Easy: additive nullable paths | Moderate |
| Failure modes | Two writes: the account without its record unless a transaction wraps both (tests then need a replica set); an unfiltered future reader would mix purposes | A later version's consent is checked and echoed but not stored | Unbounded growth if the append rule is wrong |

**(R2b) F-AC2, whether the server trusts the client's hash (item 83; cross-package contract). Ruled: B (DEC-194 item 87).**

| | A. Store what the client sends, checking only its form | B. The server holds the approved hash per version and language and refuses any other (409 `age_consent_mismatch`) |
|---|---|---|
| Impact | The record names whatever text a client claims | The record proves the approved text was the one shown, for the version and language |
| Blast radius | `authController.js`, `User.js` | Adds `AGE_CONSENT_TEXT_HASHES` to `config/terms.js` and `src/legal/terms.ts`, under `shadow.termsVersionParity` |
| Tech debt | None | One more constant set the M4 PR flips |
| Reversibility | Full | Full |
| Failure modes | A modified or stale client records a hash for no approved text | A catalog edit without a version bump refuses sign-in, which `shadow.ageConsentHash` catches before merge |

**(R2b) F-WAIT, the rate-limit wait (RA-160; it reopens DEC-195 P11-G A and FY-3, a non-legal row; the orchestrator's under DEC-142).** (R3) Ruled: B (DEC-196): the true, unclamped wait, with the Google step held while it lasts, and a 60 s hold for a garbage or absent header. The table stands as the record of the options.

| | A. As ruled: `retryAfterSec` clamped to 1–15 | B. Unclamped up to 900 s, shown in whole minutes rounded up, the Well holding the hint until the wait ends | C. No number: "try again later", the Well holding the hint until the wait ends |
|---|---|---|---|
| Impact | Shows a wait up to 885 s shorter than the server's; each retry opens Google's chooser, then meets another 429 | True and specific; no Google call during a certain 429 | True; less specific |
| Blast radius | None | `authErrors.ts`, `serverWait.ts`, `signInModel.ts`, one ICU key | As B, without the ICU parameter |
| Tech debt | A false promise in copy | None | None |
| Reversibility | Full | Full | Full |
| Failure modes | The person is told to wait 15 s and then refused | A garbage header: no number and a 60 s hold (a new DEC-087 value) | The same garbage handling |

Recommendation: B. The auth limiter's window is 15 minutes (`backend/app/middleware/rateLimiter.js:24`), so only an unclamped wait is true. Holding the hint also spares the person a chooser that cannot succeed.

**(R3) F-93, the wire shape of the terms language (item 93; a wire contract, T8; the architect's).** The owner ruled that the language is recorded. This fork is only how the request carries it.

| | A. A sibling field `termsLanguage` beside `termsVersion` | B. One request object `terms:{version, language}` |
|---|---|---|
| Impact | Additive: every round-2 pin and brief that names `termsVersion` still holds | A tidier body, symmetrical with the echo |
| Blast radius | `signInAdapter.ts`, `authController.js`, the two shadow test files | The same files, plus every pin, brief and spec line that names `termsVersion` |
| Tech debt | Two fields that must travel together; the server refuses either one alone | None |
| Reversibility | Full: nothing is built yet | Full: nothing is built yet |
| Failure modes | One field sent without the other: refused with 409 before any write, and pinned | A client that still sends the flat `termsVersion` is read as sending none |

Recommendation: A. The echo is `terms:{version, language}` under either option.
