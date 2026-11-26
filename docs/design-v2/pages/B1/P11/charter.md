# P11 charter: Sign-in (B1, G0)

Input SHA (G) (R2): `45a6c7998087609c3df3218391761b3368b45b49`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y unless marked "at G". "(R2)" marks the round-2 changes.

G0 inputs: `docs/design-v2/pages/B1/P11/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB (proposed, for the designer to name):** let a person start with one official Google button, having read first what is kept and who receives it, and having accepted the terms of use by their own separate tick.

**Scope (R2, P1-I B, DEC-195).** The age route, its states, its copy and its evidence are P1's. P11 is the `signIn` route only, reached only after a pass in this process. (R2, architect G4 P11-4; RA-143) There is no `idle.reason` state: every end routes to the age page first.

**Page entry:** `mobile/KokonadaHealth/src/pages/P11/route.ts`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P11` (`route.ts`, `SignInPage.tsx`, `signInModel.ts`, `copy/keys.ts`, `__tests__/`), plus `mobile/KokonadaHealth/src/design/lab/pages/P11/scenes.tsx` and `fakeSignInPort.ts`.

**SHARED BASE:** §0.5 and §0.6, plus:
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`;
- `mobile/KokonadaHealth/src/auth/authErrors.ts`, the kind type;
- (planned) `mobile/KokonadaHealth/src/app/ports/signIn.ts`;
- (planned) `mobile/KokonadaHealth/src/legal/terms.ts` (R2, RA-120): `TERMS_VERSION`, null until M4;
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

**C7, delta.** Files: `mobile/KokonadaHealth/src/auth/auth.ts`, `mobile/KokonadaHealth/src/auth/authErrors.ts`, (new) `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/auth/__tests__/loginFlow.test.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authErrors.test.ts`.
- **Baseline:**
  - the typed kinds (`authErrors.ts:9,22-28`);
  - the silent cancel (`auth.ts:102`);
  - the 15 s exchange deadline after the Google step (`:25`, at G). (R2, architect G4 P11-3; RA-142) 15 s, never 20 s. `busy` ends only on the port's typed outcome, and the deadline arrives as `network`; no page timer exists;
  - a 200 without `user.id` installs nothing.
- **`exchangeGoogle` has no side effects.** It requires both tokens. (R2, RA-144) A malformed 200 (no token, no refresh, or an id that is not 24 hex) installs nothing and maps to `server`.
- **Native codes as literals owned by `authErrors.ts`; IN_PROGRESS silent.** A guard checks the global mock (`jest.setup.js:30-37`). (R2, architect G4 P11-7) The `generic` key maps `unknown` plus DEVELOPER_ERROR.
- **`rateLimited` carries `retryAfterSec`,** clamped to 1–15 (P11-G A, DEC-195).
- (R2, compliance P11-C8) **A pin: `GoogleSignin.configure` (`auth.ts:85`, at G) carries only `webClientId`.** No `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- (R2) **The adapter sends `ageAttestation` and `termsVersion` only when their switches are on.** Both are off until M4, by item 69.
- (R2, RA-120) **The echo-and-refuse rule, client half.** If the exchange sent `termsVersion` v (or `ageAttestation`), a 200 must echo `terms:{version:v}` (or `ageAttestation:{over16:true}`). Otherwise the client installs nothing, makes 0 Keychain writes, and the outcome is `server`. Pin: `shadow.signInAttestation`, with these cases (only bindings may adapt):
  - unticked;
  - no pass;
  - what the exchange carries;
  - a missing echo.
- (R2, RA-145) The unticked-box pin is QA-176 (proposed).
- **v1's `signInWithGoogle` keeps its behaviour.**
- **Review:** J3, J11, J2.

**LG-B1-1, backend.** Files:
- `backend/app/controllers/authController.js`;
- `backend/app/models/User.js`;
- (new) `backend/app/config/terms.js`;
- `backend/app/services/privacy/userDataExport.js`;
- `backend/tests/auth.controller.test.js`, `backend/tests/shadow.auth.test.js`;
- `docs/PRIVACY_DECLARATIONS.md`.

**Changes:**
- **`handleSso` (`:46-105`):**
  - (R2, RA-120) **Server half of echo-and-refuse:**
    - A non-null `termsVersion` that differs from `TERMS_VERSION`, or a `termsVersion` while `TERMS_VERSION` is null, gets 409 `terms_version_mismatch`, and nothing is created or updated.
    - An equal one records `termsAcceptance{version, at}`, with `at` from the server's clock, and echoes `terms:{version}`.
    - `ageAttestation:{over16:true}` is recorded as `ageAttestation{over16:true, at}` and echoed only while the server's `AGE_ATTESTATION_RECORDING` (`config/terms.js`) is on. If it arrives while that is off, the answer is 409.
    - Both switches flip with the approved copy in the M4 PR (item 69).
  - **Recorded at creation and at each sign-in that carries them.** The month and the year are never accepted.
- (R2, RA-120) **Required for new accounts at the cutover.** `config/terms.js` holds `REQUIRE_SIGNUP_ATTESTATION` (false). The cutover PR flips it, when v1 sign-in retires. While it is true, a new account without both fields gets 422 and nothing is created.
- **`User.js`** gains both paths (T4). `avatarUrl` (`:18`) stays until BE-277's (b) purge before publication (item 44). `publicUser` (`:38`) keeps it until the cutover.
- **The export** (`userDataExport.js:56`) adds both fields.
- **The declarations** (`PRIVACY_DECLARATIONS.md:50`, BE-278) change under (c).

**(R2, RA-120) The G7 backend contract test** (`backend/tests/auth.controller.test.js`, on a real mongod):
- equal version: persists `{version, at}` with a server timestamp, and echoes it;
- mismatch, or version while null: 409, no document written;
- attestation while recording is on: persists `{over16:true, at}` and echoes it;
- attestation while off: 409;
- month or year fields in the body: ignored and never stored;
- `REQUIRE_SIGNUP_ATTESTATION` true: a new account without either field gets 422; a returning account is unaffected;
- all switches at their defaults: v1's body behaves exactly as today.

**Review and owner classes:**
- T4: regulatory-researcher, architect, security-auditor and owner (c).
- Paths: J3, J4, J13, J5, J2, J12 and J18.
- The Data safety update needs (c).
- (R2) BE-256 is amended, or a new row is filed: POST `/signup` and `/login` (`routes/auth.js:15-16`) bypass both fields.

**Pinned:** `routes/auth.js:11`; the 422 at `:57-61`; the pair at `:90-97`; no `deviceToken` (CMP-115).

## 3. Where each field comes from

| Field | Source |
|---|---|
| Mark, wordmark | BrandMark, `brand.wordmark` |
| Tagline | R `heldCopy`, collapsible |
| First layer | R `heldCopy`, required, above the button. (R2) Its parts are in §6 |
| (R2, item 70) Parental line | R `heldCopy` `signIn.parental`, for everyone, required, between the first layer and the terms row. Budget EN ≤ 90, HE ≤ 100 |
| Terms box | the F10 Checkbox, labelled `signIn.terms.label` (R). Page memory, cleared on unmount, never pre-ticked |
| (R2, architect G4 P11-5) Terms link | `TERMS_OF_USE_URL`, `_LABEL`, `_HINT` and `_OPEN_FAILED`, added to `legalLinks.ts` by the held branch (J18, (c)), with Hebrew twins; a reserved place until then |
| Google button | the official image. (R2, compliance P11-C2) Every settled frame is at opacity 1 and native scale, with no dimmed resting state (FY-1 A, DEC-195) |
| Apple | iOS only |
| Busy | the port's latch; ProgressText after 400 ms; it ends only on the outcome |
| Error | a typed outcome mapped to a key; nothing reads `message` |
| Privacy link | `PRIVACY_POLICY_*`, `openURL` only. (R2, item 73) Hebrew twins. (R2, compliance P11-C3) The held branch changes `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together (DEC-186, J18, (c)); `legalLinks.test.ts` pins the two equal; the same address goes in the Play Console and on the OAuth consent screen |
| Contact | `legal.privacyContact`, bare (P1 §3) |
| Reason notice | none |

## 4. State matrix
- terms unticked: the hint holds the button's place;
- ticked: the button crossfades in (≤ 1 per 400 ms), and every settled frame is at full opacity;
- untick after tick;
- idle, busy, cancelled;
- errors: network (including the deadline), playServices, noEmail, rateLimited, server, rejected, unknown or generic;
- (R2, RA-141) success without the echo (or with a different one): installs nothing and shows `signIn.error.server`;
- (R2, RA-144) a malformed 200: the same;
- success;
- the privacy and terms links open, or fail to open;
- the slots at their budget.
- Both faces, font 2.0, LTR (X-LTR) and RTL, reduced motion, battery saver, 320 dp, and 600 dp or more.
- (R2, RA-144) A process death in the chooser lands on the age route, unasked (P1 invariant 14).

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none at sign-in. Sign-in is kept apart from consent (REG-035), and the terms tick is acceptance of the terms.
- **Providers:** Google Sign-In; Apple as an iOS slot.
- (R2, compliance P11-C4) **The legacy Google Sign-In API is deprecated.** A TASKS row and a decision come before the cutover, with an explicit `play-services-auth` version pin.
- **No deep link, exported activity, token in a URL or file export.**
- **G9:** the security-auditor runs on P11.
- **ADRs:** not applicable.
- **New components:** none page-specific. The F10 Checkbox is new; LB owes `checkbox.*`.

## 6. Copy
- **N:**
  - `brand.wordmark`;
  - `signIn.google.a11y`;
  - `signIn.busy`;
  - `signIn.error.*` (rateLimited with `retryAfterSec`, clamped 1–15);
  - the terms hint (G1 classifies it);
  - (R2, regulatory P11-9) `signIn.terms.openFailed`.
- **R (held branch):**
  - `signIn.tagline`, a voice role under the U+05F4 guard (R2, compliance P11-C5).
  - `signIn.notice.firstLayer.*`:
    - (R2, regulatory P11-4, REG-217) `who`: "Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧", plus what Kokonada keeps ("keeps", not "shares"): the Google name, the email address and the Google account ID, and why;
    - (R2, regulatory P11-5) `use`: the recipients line (hosting, the database in Sydney with no backup, error reports, email) plus the shared AI constant `legal.aiDisclosure.short`, bound and never re-typed. The health clause stays optional and truth-gated on BE-264 (item 37). Budget EN ≤ 310, HE ≤ 340; the first layer totals about 730 EN and 800 HE, and the designer re-cuts it;
    - (R2, regulatory P11-6) `choice`: "Signing in is your choice and no law requires it". No "at any time";
    - the rights of access and correction, and the GDPR set, at EU grade.
  - (R2, item 70) `signIn.parental`.
  - `signIn.terms.label`.
- **Bound:** `PRIVACY_POLICY_*` and `TERMS_OF_USE_*`, with Hebrew twins, and `legal.privacyContact`.
- **Removed:** `signIn.notice.age`; every `age.*` key (P1's); (R2) `idle.reason`.
- (R2, item 77) **v1 keeps its own AI line until the cutover.** The shared constant enters with the held branch.

## 7. Back
Back exits the app. In the chooser, back is a cancel.

## 8. Cannot be drawn
As round 1. (R2) Also: no tint on the Google image at any settled frame.

## 9. Socket events and routes
- **Consumed:** POST `/api/auth/google`, through SignInPort only.
- **Not consumed:** `/signup` and `/login`.
- **P11 emits nothing.**

## 10. Evidence the charter requires
- idle on 28 and 34, and (R2, compliance P11-C6) on API 36 with 3-button and gesture navigation;
- unticked, and ticked on 36. (R2, compliance P11-C2) The settled ticked frame is pixel-equal to the asset;
- busy;
- every error kind;
- (R2, RA-141 and RA-144) the missing-echo case and the malformed case;
- the open failures;
- the slots at their budget at 2.0, including `signIn.parental`;
- 320 dp and a large screen;
- image bounds at 2.0 equal to those at 1.0;
- RTL pixel equality.
- **Jest:**
  - `shadow.signInAttestation` (RA-120, QA-176);
  - the `configure` pin;
  - the voice-role guard;
  - the exact-string pin on the contact `openURL`.
- **G11P:** a release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end.
- **At the cutover:** the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value.

## 11. HALTs
CMP-026, CMP-081, CMP-099.

## 12. Forks
(R2) Ruled by DEC-195: P11-A (the English image), P11-B and P11-C as built, P11-G A, P11-H / FY-1 A.
- **The owner's:** P11-E (the exchange body, T4, (c)) and the recording switches (item 69).
- O-6: closed by item 69 for the switch. The terms text and the version value come at M4.
