# P11 charter: Sign-in (B1, G0)

Input SHA (Y): `ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3`, worktree `.claude/worktrees/v2-b1`. Paths are relative to the repository root. Line references are at Y. "(Y)" marks a change against 2026-11-24.

G0 inputs: `docs/design-v2/pages/B1/P11/row.md`. The row cites no L1 ID.

## 0. B1 common rules
§0.1 to §0.8 are identical to P1's charter §0, and the scribe commits them verbatim here. They are not repeated in this text.

## 1. Page
**ONE JOB (Y: proposed, for the designer to name at G0):** let a person start with one official Google button, having read first what is kept and who receives it, and having accepted the terms of use by their own separate tick.

**(Y) Scope change.** The age step moved to P1 (P1-I B). P11 is the `signIn` route only, and it is reached only after a pass in this process.

**Page entry:** `mobile/KokonadaHealth/src/pages/P11/route.ts`

**PAGE SLICE:** the directory `mobile/KokonadaHealth/src/pages/P11`, with:
- `route.ts`, `SignInPage.tsx`, `signInModel.ts`;
- `copy/keys.ts` and `__tests__/`;
- lab files under `mobile/KokonadaHealth/src/design/lab/pages/P11/`: `scenes.tsx` and `fakeSignInPort.ts`. (Y) `fakeAgePort.ts` moved to P1.

**SHARED BASE:** §0.5 and §0.6, plus:
- `mobile/KokonadaHealth/src/legal/legalLinks.ts`, read-only (J18);
- `mobile/KokonadaHealth/src/auth/authErrors.ts`, the kind type only (`:9`);
- (planned) `mobile/KokonadaHealth/src/app/ports/signIn.ts`;
- `mobile/KokonadaHealth/src/design/v2/components/BrandMark/BrandMark.tsx` and `mobile/KokonadaHealth/src/design/v2/brand/markGeometry.ts` (planned, P12's slice);
- the six Google images, unchanged:
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_dark@3x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@2x.png`
  - `mobile/KokonadaHealth/assets/brand/google/google_signin_pill_light@3x.png`
- (planned, F10) under `mobile/KokonadaHealth/src/design/v2/components/`:
  - `GoogleSignInButton/GoogleSignInButton.tsx`, `AppleSignInSlot/AppleSignInSlot.tsx`;
  - `LegalLinks/LegalLinks.tsx`, `Link/Link.tsx`, `ReservedSlot/ReservedSlot.tsx`;
  - `InlineNotice/InlineNotice.tsx`, `ProgressText/ProgressText.tsx`, `Heading/Heading.tsx`, `VoiceText/VoiceText.tsx`, `Icon/Icon.tsx`;
  - (Y, new) `Checkbox/Checkbox.tsx`.
- (Y, these exist at Y) the Well and its closure, if P11-H A hosts the Google button in a Well:
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/wellMotion.ts`
  - `mobile/KokonadaHealth/src/design/v2/components/Well/index.ts`
  - `mobile/KokonadaHealth/src/design/v2/field/crossfade.ts`
- (Y) Removed with the age step: `TextField`, `Button` and `ports/age.ts`.

## 2. CONTRACT paths

**C7, delta (Y: reduced).** Files: `mobile/KokonadaHealth/src/auth/auth.ts`, `mobile/KokonadaHealth/src/auth/authErrors.ts`, (new) `mobile/KokonadaHealth/src/net/serverWait.ts`, `mobile/KokonadaHealth/src/auth/__tests__/loginFlow.test.ts`, `mobile/KokonadaHealth/src/auth/__tests__/authErrors.test.ts`.
- **Baseline at Y:**
  - typed `AuthError` kinds (`authErrors.ts:9,22-28`);
  - a silent cancel (`auth.ts:102`);
  - the exchange deadline, 15 s, which starts after the Google step (`:21-41`);
  - a 200 without a `user.id` installs nothing (`:64-68`).
  - (Y) The 11-24 delta of a 20 s exchange timer is withdrawn: 15 s is built.
- **`exchangeGoogle(idToken, opts)` has no side effects.** It returns tokens and user, and `completeSignIn` installs them. It requires both tokens. Today an access-only pair is installed (`auth.ts:120-122`) (RA-22).
- **Native codes as string literals owned by `authErrors.ts`, with IN_PROGRESS silent.** Today `auth.ts:15` reads the library's `statusCodes`, and `:7-9` holds the literal for network. A guard checks the global mock's exports. Today `jest.setup.js:30-37` exports neither `statusCodes` nor `isErrorWithCode`; only `loginFlow.test.ts:25-32` mocks them locally (RA-33).
- **`rateLimited` carries `retryAfterSec`,** parsed by `serverWait.ts`. That module is moved out of `session.ts:43-59` unchanged, and `session.ts` imports it.
- **Passed through:** `ageAttestation`, only while recording is on (O-2), and (Y) `termsVersion`, only when the page reports a tick and the build's terms version is non-null (O-6).
- **v1's `signInWithGoogle` (`auth.ts:93-124`) keeps its behaviour.**
- **Review:** J3, J11, J2.

**LG-B1-1, backend (Y: revised; the picture half done by #310, BE-276, `authController.js:22,67`).** Files:
- `backend/app/controllers/authController.js`;
- `backend/app/models/User.js`;
- (new) `backend/app/config/terms.js`;
- `backend/app/services/privacy/userDataExport.js`;
- `backend/tests/auth.controller.test.js`, `backend/tests/shadow.auth.test.js`;
- `docs/PRIVACY_DECLARATIONS.md`.

**Changes:**
- `handleSso` (`:46-105`) reads an optional `ageAttestation:{over16:true}` and records `ageAttestation{over16:true, at}`, stamped by the server.
- (Y) It reads an optional `termsVersion` and records `termsAcceptance{version, at}` only when the version equals `TERMS_VERSION` in `config/terms.js`. That constant is null until the owner approves the terms text (O-6). A null or a mismatch records nothing.
- Both are recorded at creation (`:62-68`) and at each sign-in that carries them.
- `User.js` gains both paths (T4). The `avatarUrl` path (`:18`) stays until BE-277's purge, which the owner ruled runs before publication under a class (b) plan (item 44). That plan also covers the stored push tokens.
- `publicUser` keeps `avatarUrl` (`:38`) for v1's wire until the cutover.
- The export (`userDataExport.js:56`) adds both fields, and drops `avatarUrl` after the purge.
- The declarations row (`PRIVACY_DECLARATIONS.md:50`, BE-278) changes under (c).

**Review and owner classes:**
- T4: regulatory-researcher, architect, security-auditor, and owner (c).
- Paths: J3, J4, J13, J5, J2; J12 and J18 for the declarations.
- The Data safety update needs (c).

**Pinned, unchanged:**
- `backend/app/routes/auth.js:11` (POST `/google`).
- The 422 at `authController.js:57-61`.
- The mobile pair at `:90-97`.
- The client never sends `deviceToken` (`:71-78`; CMP-115).

## 3. Where each field comes from

| Field | Source |
|---|---|
| Mark | BrandMark, decorative next to the wordmark |
| Wordmark | `brand.wordmark` |
| Tagline | an R `heldCopy` slot that may collapse |
| First layer | an R `heldCopy` slot above the button, required and never collapsing |
| (Y) Terms checkbox | the F10 Checkbox, labelled by an R slot. Its state is page memory only, cleared on unmount, never persisted, and reported to the port only at the tap |
| (Y) Terms link | a reserved place until the held branch adds `TERMS_OF_USE_URL` and `TERMS_OF_USE_LABEL` to `legalLinks.ts` (J18, (c)); not present at `:13-30` |
| Google button | the pre-approved image for the current face; never tinted, dimmed, padded or mirrored; labelled "Sign in with Google" |
| Apple | iOS only; 0 host nodes on Android |
| Busy | the port module's single-flight latch; ProgressText after 400 ms |
| Error | the port's typed outcome mapped to a key, failing closed. Nothing under `src/pages/P11/**` reads `message` (a static guard) |
| Privacy link | `PRIVACY_POLICY_*` through LegalLinks; `openURL` only (`AndroidManifest.xml:46-51` lists only Spotify) |
| (Y) Reason notice | none: P1's age route draws it (P1-K B) |

## 4. State matrix
- **(Y) terms unticked:** the Google button is not shown, and the Well holds the hint (P11-H A).
- **(Y) terms ticked:** the button crossfades in, at most once per 400 ms.
- **(Y) untick after tick:** the button leaves.
- **idle, busy, and cancelled** (silently back to idle).
- **errors:** network (which includes the exchange deadline), playServices, noEmail, rateLimited (with or without `retryAfterSec`), server, rejected and unknown.
- **success:** the route changes.
- **the privacy link:** opens, or fails to open.
- **the first-layer slot at its budget.**
- These hold in both faces, at font 2.0, in RTL (the image never mirrors), under reduced motion and battery saver, at 320 dp and at 600 dp or more.
- Permission-denied does not apply.

## 5. Permissions, consent, providers, links, ADRs
- **OS permissions:** none.
- **Consent:** none. Sign-in is kept apart from consent (REG-035).
  - (Y) The terms tick is an acceptance of the terms, not a consent to processing. The regulatory-researcher confirms at G1.
- **Providers:** Google Sign-In; Apple as an iOS slot only.
- **Deep link, exported activity, token in a URL, file export:** none.
- **G9:** the security-auditor runs on P11.
- **ADR-0005 and ADR-0013:** not applicable.
- **New components:** none page-specific. (Y) The F10 Checkbox is new: the designer specs it, and it passes G8 with the legal group.

## 6. Copy
- **N:**
  - `brand.wordmark`;
  - `signIn.google.a11y`, pinned to the exact string;
  - `signIn.busy`;
  - `signIn.error.*`. (Y) `rateLimited` uses `retryAfterSec` when it is present; otherwise it promises nothing longer than the limiter's 15-minute window (`backend/app/middleware/rateLimiter.js:23-25`), and a test pins the number to that window;
  - (Y) the terms hint, which G1 classifies.
- **R (held branch):**
  - `signIn.tagline`.
  - `signIn.notice.firstLayer.*`:
    - ⟦controller⟧ (item 28: "Kokonada, operated by ⟦his full name⟧", in Latin and Hebrew, no postal address; the placeholder stays until publication, `DEC-190.md:127`);
    - ⟦privacy contact⟧ (item 22);
    - what is received: (Y) the Google name, email address and account ID. No picture is stored for any sign-in since #310, so the picture is no longer named; the regulatory-researcher confirms, given the one stored value BE-277 removes;
    - the purpose and the recipients;
    - the rights of access and correction, and the GDPR set, kept at EU grade (item 49);
    - voluntariness, and what follows from not signing in;
    - (Y) the AI line as ruling 38's one sentence, if the regulatory-researcher keeps it in the first layer;
    - (Y) storage in Sydney with no backup (item 43).
    - The budget grows; check it at font 2.0 and in Hebrew.
  - (Y) `signIn.terms.label`: the separate acceptance. Whether it must mention parental consent under 18 (item 32) is a G1 question.
- **Bound:** `PRIVACY_POLICY_*`, and (Y) `TERMS_OF_USE_*` and `legal.privacyContact` once the held branch adds them.
- **Removed:** `signIn.notice.age` (Q5), and (Y) every `age.*` key (moved to P1).

## 7. Back
- Back on signIn exits the app.
- While the chooser is open, back dismisses it, which reads as a cancel.

## 8. Cannot be drawn
- (Y) the terms text, its address and the final checkbox label;
- the final policy address (DAN-015);
- the Apple button on Android;
- email sign-in;
- the final first-layer text;
- a Hebrew Google label;
- inline links inside the notice;
- (Y) a pre-ticked box;
- (Y) a Google button that starts sign-in without the tick.

## 9. Socket events and routes
- **Consumed:** POST `/api/auth/google`, through SignInPort only.
- **Not consumed:** POST `/api/auth/signup` and `/api/auth/login` (`backend/app/routes/auth.js:15-16`; DEC-026). (Y) Both create accounts that never pass the age step or the terms tick (finding).
- **P11 emits nothing and listens to nothing.**

## 10. Evidence the charter requires
(Y) spec.md owns the IDs.
- idle on API 28 and 34;
- (Y) the box unticked, then ticked;
- busy;
- every error kind;
- the open failure, from a real failure with the browser disabled;
- the R slots at their budget at 2.0;
- 320 dp and a large screen.
- At font 2.0 the image bounds equal those at 1.0 within ±0.5 dp. Under RTL the image is pixel-equal to the asset.
- The lab uses fake ports.
- (Y) A jest pin: an unticked box makes 0 requests and 0 Google calls (QA-174, proposed).
- **G11P:** a release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end.

## 11. HALTs
CMP-026 (`INDEX.md:128`), CMP-081 (`:183`) and CMP-099 (`:201`), listed in `gates.json`.

## 12. Forks
- **P11-A, the Google button in Hebrew:** the English image in B1. Google's Hebrew label is UNVERIFIED.
- **P11-B, typed errors:** done on #309, plus C7.
- **P11-C, Apple's slot:** code only (CMP-104).
- **P11-E (Y), how the account copies travel:**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. Optional `ageAttestation` and `termsVersion` in the existing exchange body; the server stamps both, at creation and at each sign-in that carries them** | atomic with the account; no new route | `authController.js` (J3), `User.js` (J4, J13, T4), `config/terms.js` (J4), `userDataExport.js` (J5), declarations (J12, J18) | low | high | a client that omits them creates an account without them; make both required for new accounts at the cutover |
| B. New routes after sign-in | — | T8, plus the above | medium | medium | not atomic |
| C. Device only | — | — | — | — | contradicts Q2 and item 33 |

Recommend A. The orchestrator rules the shape. The PR needs owner (c) under T4.

- **P11-G (Y), the rateLimited wait:** **A**, carry `retryAfterSec` from the server's headers. B is the fixed window. Recommend A.
- **P11-H (Y), how the terms tick gates sign-in. Placement is a design choice for the orchestrator with the designer; the ruling itself is the owner's:**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. The Well pattern: until the box is ticked, the hint holds the Google button's place, and the button crossfades in once ticked** | no disabled state (R9); matches L9; the button image stays official | P11's slice; the Well's `'button'` host (designer F3); the F10 Checkbox | low | high | the compliance-auditor confirms Google's guidelines allow showing the button conditionally |
| B. The button always shows; a tap with the box unticked shows one neutral line and moves focus to the box | — | the same | low | high | a tap that does nothing reads as broken |
| C. Tick the terms on P1's age step | P11 keeps a single button | P1's slice | medium | medium | joins eligibility with terms; the ruling asks for a separate box at sign-in |

Recommend A.

## 13. Owner question
- **O-6 (Y), when the terms acceptance is first recorded.** The terms text does not exist yet. Recommendation: the server's and the client's `TERMS_VERSION` stay null until the owner approves the terms text, and a null version records nothing. This parallels DEC-192 ruling 8 and O-2. Owner (c).
