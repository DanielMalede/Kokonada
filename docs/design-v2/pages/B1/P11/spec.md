# P11 · Sign-in (spec.md v5, B1, at ffc07a83436946ab6869fdee4f29a8140199e360)

ONE JOB: Let a person start with one official Google button, having read before the tap who keeps what and why, and having accepted the terms by their own separate act.

**(R2, DEC-195 P1-I B)** The age step and its captures moved to P1's pack (P1·AGE, P1-A*). This pack holds sign-in only.

Capture ID grammar: P1 §0. Plain ground: no field, no AI line drawn as a separate row, no chrome, no banner. Both faces are equal; every value is a token.

**Reached:** only after a pass in this process (P1). **(R2, P1-K B; RA-143)** It never shows an end notice.
- **(R2b, RA-157)** The adapter also refuses before the Google step without a pass: 0 Google calls, 0 requests.
- **(R2b, item 81, RA-159)** Back, or the app going to the background outside an in-flight Google step, resets the pass, and the return lands on P1's age route. The chooser and the Play services dialog are deferred, not exits.
- **(R2b, DEC-194 items 88 and 89)** The privacy policy and the terms open in P1's reader (P1 §B) over this mounted page, so the pass and the tick are kept.

## S.1 Layout
A ScrollView whose content is at least the viewport tall, laid out as space-between. When the content is taller than the viewport, it is top-aligned and scrolls, with the scroll indicator shown.

**Identity, centred in the free space:**
1. BrandMark 80, decorative.
2. 24, then the wordmark `brand.wordmark`: `ui.display`, Heebo 300, `text.primary`, header, bidi-isolated.
3. 12, then the tagline `signIn.tagline` (R): `voice.m`, centred, at most 2 lines at 1.0 (L7).

**Bottom, start-aligned:**
1. **The first layer** (R), `ui.legal`, `text.secondary`, 8 apart, with no links inside the text:
   - `signIn.notice.firstLayer.who` (R2: "keeps"; R2b, REG-P11-R2-2: the recording-on clause). ⟦privacy contact⟧ inside it is `selectable` plain text, never a link (see the contact note below);
   - (R2, REG P11-5) `signIn.notice.firstLayer.recipients` (R2b, P11-Q5: hosting in the US);
   - (R2) the shared AI constant `legal.aiDisclosure.short` (the same held slot as P10's, never re-typed);
   - `signIn.notice.firstLayer.choice`.
2. **(R2, item 70) 8, then `signIn.parental` (R):** `ui.legal`, `text.secondary`, shown to everyone. (R2b, REG-P11-R2-3) It is separated from the terms row by the links and 16, and never shares a row or a target with the box.
3. 8, then LegalLinks:
   - "Privacy policy" (bound `PRIVACY_POLICY_LABEL`, with its Hebrew twin, item 73);
   - (R2, architect P11-5) "Terms of use" (bound `TERMS_OF_USE_LABEL`, which the held branch adds to `legalLinks.ts`).
   - `ui.body`, `text.primary`, underlined; rows of at least 48, side by side, 24 apart, wrapping.
   - **(R2b, DEC-194 items 88 and 89)** Each calls `ShellPorts.links.openLegalDoc('privacy' | 'terms')` and never `openURL`. The accessibility hint is `legal.reader.hint` (P1 §7). They cannot fail to open.
4. **16, then the terms row (items 30 and 31):** a Checkbox plus `signIn.terms.label` (R2: charter key), `ui.body`, `text.primary`.
   - One target of at least 48.
   - Box: 24, a keyline of 1.5 in `input.keyline`, radius `radius.xs` 6. Checked: `text.primary` fill with the `check` glyph in `text.onInk`.
   - (R2b) The same pairing rule as P1 A.1 item 9: the label wraps beside the box at every scale, and the box is top-aligned to the first line from the type token.
   - Never pre-ticked. It survives a cancelled or failed attempt within the mount, and (R2b) a trip to the reader. It is cleared on unmount and on a pre-sign-in exit (RA-123 residual, accepted).
   - Ink only, never tinted.
5. The status slot, only when there is something to show: 16, ProgressText or the error InlineNotice, then 16. Otherwise a 24 gap.
6. **The sign-in Well** (DEC-195 FY-1 A: host `'button'`, `hintAlign 'start'`), min 56:
   - until ticked: `signIn.terms.hint`;
   - (R2b, F-WAIT B; RA-160) ticked while a rate-limit wait runs: `signIn.wait.hint`, so a press makes 0 Google calls;
   - ticked and free: the Google image, 180 × 40, centred in a 180 × 48 target. It is never tinted, dimmed, padded or mirrored (CMP-099, CMP-127); the face picks the file.
   - **(R2, compliance P11-C2)** Every settled frame of the image is at opacity 1 and native scale. It is below 1 only during the `motion.respond` crossfade, and never rests dimmed.
   - A press while a hide is held is ignored unless the box is ticked and no wait runs.
7. 24, plus the inset.

**Other rules:**
- The first layer sits above the button, so it is read before the tap (REG-201, REG-044, REG-252).
- The button never moves under the finger; the status shifts the text above it.
- **Font 2.0:** everything reflows and scrolls. The image bounds stay equal to those at 1.0 within ±0.5 dp (QA-159).
- **RTL:** text right-aligned. The image is not mirrored, and its label stays English (DEC-051, DEC-195 P11-A). The wordmark stays Latin. The checkbox sits at the right.
- **Large screens:** the 560 column.
- **(R2b) The contact (charter §3; O-9, for G5).**
  - This page renders no tappable contact row. ⟦privacy contact⟧ is shown in `who` as selectable text, so nothing on this page puts the app in the background.
  - If G5 finds that s.11 or a provider requires a tappable contact here, it is added as a third LegalLinks item through `openURL` with the bare constant. Opening it then resets the pass per item 81.

## S.2 States (each in both faces, at every font scale from 1.0 to 2.0)

| State | What shows |
|---|---|
| idle | as laid out; box unticked; the hint in the Well |
| idle.ticked | the Google button in the Well |
| busy | The image is unchanged and inert (a port-module latch, RA-33). "Signing in…" appears after 400 ms, announced once; the button exposes busy; the box ignores toggles. (R2, architect P11-3; RA-142) Busy ends only on the port's typed outcome. The exchange's 15 s deadline is built in the port and starts after the Google step (`src/auth/auth.ts:21-41`), and arrives as `network`. There is no page timer. (R2b, RA-159) `SIGN_IN_PENDING` is on from before the Google step until the outcome. |
| cancelled, inProgress | back to idle silently (#309) |
| error.network, .playServices, .noEmail, .server, .rejected, .generic (kind `unknown`, and DEVELOPER_ERROR) | an InlineNotice in the status slot, ink only; one polite announcement; focus stays on the Google button. Never `message` (RA-34). |
| (R2b, RA-155) error.termsOutdated, error.attestationRequired | the same InlineNotice, with `signIn.error.termsOutdated` or `.attestationRequired`. The button stays; a retry meets the same refusal until the app updates. |
| (R2b, F-WAIT B; RA-160) error.rateLimited.wait | the notice `signIn.error.rateLimited` with whole minutes (ceil of the server's seconds ÷ 60, at least 1). The Well holds `signIn.wait.hint` while the wait runs on a monotonic clock. The box still toggles; unticked shows `signIn.terms.hint`. |
| (R2b) error.rateLimitedLater.wait | with no usable Retry-After: `signIn.error.rateLimitedLater` and a 60 s hold, with the Well as above |
| (R2b) wait.over | the notice leaves; the Google button returns (if ticked) through the Well's hold; one polite `signIn.wait.over` |
| (R2, RA-144; RA-22) error.malformed | a 200 without a token, without a refresh, or with an id that is not 24 hex installs nothing → `signIn.error.server` |
| (R2, RA-120, RA-141; R2b, RA-154) error.echoMismatch | only while recording is on: a success whose response lacks the stored terms version, the attestation or (R2b) the age consent triple, or carries a different one, installs nothing → `signIn.error.server`. With recording off (item 69; O-6, version null), nothing is sent, nothing is expected, and a 200 without any echo installs normally. |
| (R2, RA-144; QA-017) chooserProcessDeath | a fresh process after death in the chooser lands on `age`, unasked (the pass was in memory only), with no error |
| (R2b, items 88 and 89) reader.privacy / reader.terms | P1's reader over this page; back or Close returns to it pixel-equal, the tick and the pass intact, and focus on the opener |
| (R2b, item 81, RA-159) exit.back / exit.background | the pass is reset; the return lands on P1's age route, unasked, never here. A background while the Google step is in flight is deferred until it settles. |
| R slots | batch: ReservedSlots at budget; cutover: only the approved text (O1) |
| success | the route changes; no success screen |

**(R2, RA-141)** FY-5 is withdrawn. Terms, age and (R2b) the age consent triple travel in the exchange body (P11-E A; T4, owner (c)), with the server echo and the client's refusal as above. B1's fake SignInPort records nothing.

**(R2) Removed:** `idle.reason` (RA-143; REG-P1-G5-1). **(R2b, item 89) Removed:** privacy.openFailed and terms.openFailed: the reader cannot fail.

## M. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| First frame | fade in over `motion.respond` | instant |
| Well: hint ↔ Google button (R2b: and ↔ the wait hint) | crossfade over `motion.respond`, with a `well.hold` of 400 ms; settled frames at opacity 1 | `motion.fadeReduced` 150 ms, with the same hold |
| Checkbox tick | fill and check over `motion.press` 100 ms | instant |
| Status in or out (R2b: also at wait.over) | fade + height reflow over `motion.respond` | instant reflow + 150 ms fade |
| (R2b) Reader open and close | P1 §4 | P1 §4 |
| Success | the P1 route fade | none |

## H. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## X. Accessibility

| Item | Rule |
|---|---|
| Order | wordmark (header) → tagline → who → recipients → AI line → choice → parental → privacy link → terms link → terms checkbox (role checkbox, checked state) → status → hint or the Google button ("Sign in with Google", DEC-104) |
| Status | polite, once per change; focus stays on the Google button (WCAG 4.1.3); (R2b) `signIn.wait.over` announced once when the wait ends |
| Never | the alert role, `Alert.alert`, a state colour, a time limit; (R2b) a visible countdown |
| Links | link role; (R2b) hint `legal.reader.hint` in the locale's language; focus returns to the opener when the reader closes |
| Mark | hidden |
| Targets | link rows 48; terms row 48; Google 180 × 48 |

## C. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| brand.wordmark | Kokonada | not translated |
| signIn.google.a11y | Sign in with Google | not translated (DEC-051) |
| signIn.busy | Signing in… | מתחברים… |
| signIn.terms.hint (G1) | Accept the terms of use to continue. | כדי להמשיך, יש לאשר את תנאי השימוש. |
| signIn.error.network | Couldn't connect. Check your connection and try again. | אין חיבור. כדאי לבדוק את החיבור ולנסות שוב. |
| signIn.error.playServices | Sign-in needs Google Play services on this phone. Update it, then try again. | הכניסה צריכה את Google Play services בטלפון הזה. אפשר לעדכן ולנסות שוב. |
| signIn.error.noEmail | This Google account has no email address Kokonada can use. Try another account. | לחשבון Google הזה אין כתובת אימייל ש-Kokonada יכולה להשתמש בה. אפשר לנסות חשבון אחר. |
| signIn.error.rateLimited (ICU; R2b, F-WAIT B) | Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}. | יותר מדי ניסיונות. אפשר לנסות שוב בעוד {minutes, plural, one {דקה} two {שתי דקות} other {# דקות}}. |
| signIn.error.rateLimitedLater | Too many tries. Try again a little later. | יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר. |
| signIn.error.server | Kokonada isn't responding right now. Try again in a moment. | Kokonada לא מגיבה כרגע. אפשר לנסות שוב בעוד רגע. |
| signIn.error.rejected | Sign-in didn't go through. Try again. | הכניסה לא הצליחה. אפשר לנסות שוב. |
| signIn.error.generic | Something went wrong. Try again. | משהו השתבש. אפשר לנסות שוב. |
| signIn.error.termsOutdated (R2b, RA-155; proposed N, G1 confirms the class) | This version of Kokonada can't sign you in. Update the app, then try again. | הגרסה הזו של Kokonada לא יכולה להכניס אותך. אפשר לעדכן את האפליקציה ולנסות שוב. |
| signIn.error.attestationRequired (R2b, RA-155; proposed N, G1 confirms the class) | This version of Kokonada can't sign you in. Update the app, then try again. | הגרסה הזו של Kokonada לא יכולה להכניס אותך. אפשר לעדכן את האפליקציה ולנסות שוב. |
| signIn.wait.hint (R2b, F-WAIT B) | You can sign in again once the wait is over. | אפשר יהיה להיכנס שוב כשההמתנה תסתיים. |
| signIn.wait.over (R2b, F-WAIT B; announcement only) | You can sign in again. | אפשר להיכנס שוב. |

**The `rateLimited` rule (R2b, F-WAIT B; RA-160; it supersedes DEC-195 P11-G A's clamp, on the orchestrator's ruling):**
- The port carries the server's wait in seconds, unclamped, up to 900 (the auth limiter's 15-minute window, `backend/app/middleware/rateLimiter.js:23-29`).
- `minutes` = ceil(seconds ÷ 60), at least 1.
- A missing or garbage Retry-After gives no number: `rateLimitedLater` and a 60 s hold (a new DEC-087 value).
- The Well holds `signIn.wait.hint` until the wait ends on a monotonic clock. The notice is never a countdown and never updates while it shows.
- Pins: Retry-After 900 gives 15 minutes; 61 gives 2; 30 gives 1; garbage gives `rateLimitedLater` and a 60 s hold; a press inside the wait makes 0 Google calls.

**R keys** (EN PROPOSALS; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| signIn.tagline | voice; truth-gated at M4 | Music tuned to how you feel. | voice.m, centred | 40 / 40 | 2 / 2 | 4 / 4 |
| signIn.notice.firstLayer.who (R2, REG P11-4: "keeps"; R2b, REG-P11-R2-2, items 33 and 80: the recording-on clause, approved with the switches) | the controller and contact; what Kokonada keeps from Google and why; once recording is on, also the terms version accepted and the age check's yes-or-no with its consent record | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account, and the terms version you accepted and your age check's yes-or-no, with what you agreed to. | ui.legal | 330 / 363 | 9 / 10 | 16 / 19 |
| signIn.notice.firstLayer.recipients (R2, REG P11-5; item 43; R2b, P11-Q5, DEC-194 Round 13 fact) | the recipients (hosting, database, error reports, email), only to run Kokonada; hosting in the US; the database in Sydney with no backup; the health clause optional and truth-gated on BE-264 (item 37); no undertaking claim (item 40) | Kokonada's providers for hosting (in the US), its database (in Sydney, Australia, with no backup), error reports and email receive it, only to run Kokonada. | ui.legal | 170 / 190 | 5 / 6 | 9 / 11 |
| legal.aiDisclosure.short (R2: one shared constant with P10; held slot, never `legalCopy.ts`; items 38 and 77) | one sentence true for everyone: the AI chooses music from the points marked, also estimates the state when health data is shared, and can be wrong | An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong. | ui.legal | 140 / 150 | 4 / 5 | 8 / 9 |
| signIn.notice.firstLayer.choice (R2, REG P11-6) | voluntariness and the s.11 legal-duty item; the result of refusing; the rights; a pointer to the policy | Signing in is your choice and no law requires it, but Kokonada can't be used without an account. You can ask to see, correct or delete your data; the privacy policy explains how. | ui.legal | 190 / 209 | 5 / 6 | 10 / 12 |
| signIn.parental (R2, item 70; R2b, REG-P11-R2-3) | for everyone: a user under 18 uses Kokonada with a parent's consent. It names 18, never 16; a condition, never a representation the person makes; never implies that Kokonada checks; never joined to the terms box | If you're under 18, use Kokonada with a parent's consent. | ui.legal | 90 / 100 | 3 / 3 | 5 / 6 |
| signIn.terms.label (R2: charter key) | the person accepts the terms of use; no age wording, no link | I accept the terms of use. | ui.body (300 dp beside the box) | 60 / 66 | 2 / 2 | 4 / 4 |
| the bundled terms and policy (R2b, items 88 and 89) | P1 §7's documents, shared with P1, P9 and P14 | — | LegalReader | — | — | — |

**First-layer totals (R2b):**
- EN: at most 920 characters, about 26 lines at 1.0 and 48 at 2.0.
- HE: at most 1,012 characters, about 30 lines at 1.0 and 57 at 2.0.
- At 1.0 in EN, the page scrolls on phones shorter than about 1,040 dp. At 2.0 in HE, the tallest state is about 2,700 dp.
- The scroll indicator shows. The button keeps its place at the end of the content, after everything it rests on.

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_URL` and `_LABEL`, and `TERMS_OF_USE_URL` and `_LABEL`, each with a Hebrew twin (item 73); `legal.privacyContact`; ⟦controller⟧.
- (R2b, items 88 and 89) The URLs show only as text inside the reader. `PRIVACY_POLICY_HINT`, `_OPEN_FAILED`, `TERMS_OF_USE_HINT` and `_OPEN_FAILED` are not used on v2; the hint is `legal.reader.hint` (P1 §7).
- (R2, P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, with a test pinning them equal. The same address goes in the Play Console field and on the OAuth consent screen.
- A tester build needs the published policy at the linked address (DEC-186).
- (R2b, compliance R2-6 and R2-7) Carried: ⟦controller⟧ in `who` matches the Play developer account name at the first upload (item 29), and the store's target-audience answers are consistent with the 16+ gate and `signIn.parental` (P13).

**Removed:** `signIn.notice.age` (Q5); every `age.*` key (moved to P1); `signIn.links.terms` and `signIn.terms.openFailed` (R2: the bound `TERMS_OF_USE_*`; R2b, item 89: no open failure exists).

## I. Component inventory

| Component | Mark |
|---|---|
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BrandMark | F10, new (P12) |
| GoogleSignInButton (image-only, no ActivityIndicator), AppleSignInSlot (0 nodes on Android) | F10, new |
| Checkbox, Icon `check` | F10, new (the legal group's G8) |
| LegalLinks, Link, ReservedSlot, InlineNotice, ProgressText, Heading, VoiceText, Text, ScreenFrame, Announcer | F10, new |
| (R2b) LegalReader, through `ShellPorts.links.openLegalDoc` | F10, new (P1 §B) |
| SignInPage, `signInModel.ts` | new, page (`src/pages/P11/`) |

## P. Hardest plate placement per face
None, on both faces: plain ground with no field. Contrast is measured on the ground tokens. Predicted: `text.secondary` on the ground is 7.1 (dark) and 7.6 (light); the input keyline is 4.1 (dark) and 3.6 (light).

## Q. Capture list (P1 §0 grammar)
- **P11-01** idle (unticked, hint) ★, plus `@28` and (R2, compliance P11-C6) `@36` with 3-button and gesture nav.
- **P11-01b** idle.ticked ★, plus `@36` (3-button and gesture).
- **(R2)** P11-02 and P11-02b are retired; the end notices are P1-A4 and P1-A5.
- **P11-03** busy ★; **P11-04** error.network ★.
- **P11-05 to P11-08** playServices, noEmail, rateLimited (minutes) and server, Base.
- **P11-08b** rejected and generic, Base.
- **(R2, architect P11-3) P11-08c** the port's 15 s deadline → network, filmed on the fake clock.
- **P11-08d** rateLimitedLater, Base.
- **(R2, RA-144) P11-08e** error.malformed, Base.
- **(R2, RA-141; R2b, RA-154) P11-08f** error.echoMismatch (fake port with recording on, including a wrong age consent triple), Base.
- **(R2b, RA-155) P11-08g** termsOutdated and attestationRequired, Base + `-D2`.
- **(R2b, F-WAIT B; RA-160) P11-08h** the wait, filmed on the fake monotonic clock, `-D1` and `-LM`:
  - Retry-After 900 shows 15 minutes and the wait hint, and a press logs 0 Google calls;
  - untick shows the terms hint, and re-tick shows the wait hint;
  - at the wait's end the notice leaves, the button returns and `signIn.wait.over` is announced once;
  - a garbage header shows rateLimitedLater with the 60 s hold.
- **(R2b, items 88 and 89) P11-09 and P11-09b** retired: the links cannot fail to open.
- **P11-10** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest state; R2b: with the 330 / 363 `who`).
- **P11-11** narrow320, Base; **P11-12** large screen, both orientations, Base.
- **P11-13** TalkBack log of an error: one polite announcement, no alert role, focus on the button.
- **(R2, P11-C2) P11-14** image bounds at 1.0 and 2.0 (±0.5 dp), pixel equality under RTL, and pixel equality of the settled P11-01b frame with the asset.
- **P11-15** the checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast; (R2b) at 2.0 the label wraps beside the box.
- **(R2b, DEC-194 item 88) P11-16** ticked, the terms reader open with the sample document, then back; the same for the privacy policy. At 1.0 and 2.0, `-D1`, `-D2`, `-DR`. The ticked frame after the return is pixel-equal to the frame before, with focus on the opener.
- **(R2b, item 81, RA-159) P11-17** the exit on the fake lifecycle port (manifest `lifecycle: fake`), `-D1` filmstrips:
  - ticked → back → return: P1's age route, empty;
  - ticked → background → return: the same;
  - the chooser in flight (fake) → background → the Google step settles as cancel while still in the background: age; settling as cancel after the return to the foreground: still sign-in.

**Filmstrips**, `-D1` and `-LM`: tick → Google button and untick → hint, with a storm (no turn faster than the hold); (R2b) P11-08h.

**TalkBack dumps** on P11-01 and P11-01b.

**jest:**
- (R2, RA-145) **QA-176:** an unticked box makes 0 requests and 0 Google calls, including during a held hide.
- (R2b, RA-160) The authErrors wait table (900 gives 900; 30 gives 30; garbage gives none) and the signInModel press-inside-the-wait case (0 Google calls).
- C7: a cancel makes 0 requests; IN_PROGRESS is silent; 400/401 → rejected, 422 → noEmail, 429 → rateLimited, 5xx → server, a rejected fetch → network; the RA-33 mock-gap guard (`jest.setup.js:30-37`).
- (R2b, RA-155) `shadow.authRefusalCodes` (`no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off`, `attestation_required`, and the codeless fallbacks) and `shadow.termsVersionParity`.
- (R2b, item 83; DEC-194 item 87) `shadow.ageConsentHash`.
- (R2, RA-144) A malformed 200 installs nothing; process death in the chooser lands on `age`, unasked.
- (R2, RA-120; R2b, RA-154, RA-157) `shadow.signInAttestation`:
  - switches on, with the triple echoed exactly;
  - switches off, where a 200 with no echo installs;
  - no pass, with 0 Google calls;
  - a missing or different echo installs nothing.
- (R2b, item 88) The privacy and terms links call `openLegalDoc` and never `openURL`.
- (R2, P11-C5; CMP-122) A catalog guard on every voice-role key (`signIn.tagline`, EN and HE) against Bellefair's cmap: no U+05F4, with a planted ״ that must fail.
- (R2, P11-C8) `GoogleSignin.configure` carries only `webClientId`: no `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- No module under `src/pages/P11/**` reads `message` (RA-34).
- (R2, P1-C3; OPS-506) The release-bundle planted-import proof (P1's test).

**Backend (R2b, RA-161):** `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer with raw reads (the charter's LG-B1-1 list). NOT VERIFIED until it runs.

**At the cutover's G11e:**
- the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value;
- (R2b, DEC-194 items 86 and 90) the age consent record written once, for a new and for an existing account;
- (R2b) P1-X2, P1-X4 and P1-X6.

**Obligations carried, not design:**
- (P11-C4; R2b, compliance R2-3) the MB- row and decision on Credential Manager, plus an explicit `play-services-auth` version pin, in LA's lane before the cutover;
- the `/api/auth/signup` and `/login` bypass of the age step and the terms (a BE-256 amendment or a new row).

**G11P (phone only):** a real release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end. (R2b, item 82) The age box is ticked on the way; before M4 nothing is recorded server-side.
