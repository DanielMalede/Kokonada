# P11 · Sign-in (spec.md v6, B1, at 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13)

ONE JOB: Let a person start with one official Google button, having read before the tap who keeps what and why, and having accepted the terms by their own separate act.

**(R2, DEC-195 P1-I B)** The age step and its captures moved to P1's pack (P1·AGE, P1-A*). This pack holds sign-in only.

(R3) "(R3)" marks this round's changes, each beside the item or finding it answers. The round is limited to DEC-194 items 91–97 (item 98), with items 99 and 100 as the dispatch brief states them.

Capture ID grammar: P1 §0. Plain ground: no field, no AI line drawn as a separate row, no chrome, no banner. Both faces are equal; every value is a token.

**Reached:** only after a pass in this process (P1). **(R2, P1-K B; RA-143)** It never shows an end notice.
- **(R2b, RA-157)** The adapter also refuses before the Google step without a pass: 0 Google calls, 0 requests.
- **(R2b, item 81, RA-159)** Back, or the app going to the background outside an in-flight Google step, resets the pass, and the return lands on P1's age route.
- **(R3, items 91 and 94; RA-166, P11-D1, REG-P11-G5R2-1, P11-R2-1; this replaces "The chooser and the Play services dialog are deferred, not exits")** While the Google step is in flight, a background is deferred, never applied mid-step. The settle decides:
  - a cancel or an error of Google's own step resets the pass, and the person lands on P1's age route;
  - a failure of Kokonada's exchange, after an account was chosen, keeps the pass and shows its error here;
  - a success signs in, in the foreground or the background.
- **(R3, items 95 and 99)** What a person sees after such a reset is P1's line on the age page (P1 §A.1 item 2). This page draws nothing for it, and has no wording for a cancel.
- **(R2b, DEC-194 items 88 and 89)** The privacy policy and the terms open in P1's reader (P1 §B) over this mounted page, so the pass and the tick are kept.
- **(R3, item 92)** The policy notice never shows here. The exchange's `policy.version` is handed to P1's policy port after the install; this page draws nothing for it.

## S.1 Layout
A ScrollView whose content is at least the viewport tall, laid out as space-between. When the content is taller than the viewport, it is top-aligned and scrolls, with the scroll indicator shown.

**Identity, centred in the free space:**
1. BrandMark 80, decorative.
2. 24, then the wordmark `brand.wordmark`: `ui.display`, Heebo 300, `text.primary`, header, bidi-isolated.
3. 12, then the tagline `signIn.tagline` (R): `voice.m`, centred, at most 2 lines at 1.0 (L7).

**Bottom, start-aligned:**
1. **The first layer** (R), `ui.legal`, `text.secondary`, 8 apart, with no links inside the text:
   - `signIn.notice.firstLayer.who` (R2: "keeps"; R2b, REG-P11-R2-2: the recording-on clause; R3, item 93: it also covers the language of the terms accepted). ⟦privacy contact⟧ inside it is `selectable` plain text, never a link (see the contact note below);
   - (R2, REG P11-5) `signIn.notice.firstLayer.recipients` (R2b, P11-Q5: hosting in the US). (R3, REG-P11-G5R2-5) This is the one name of the key; `use` is retired;
   - (R2) the shared AI constant `legal.aiDisclosure.short` (the same held slot as P10's, never re-typed). (R3) It is its own element after `recipients`, never inside that key;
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
   - Never pre-ticked. It is cleared on unmount and on a pre-sign-in exit (RA-123 residual, accepted).
   - (R3, items 91 and 94; this replaces "It survives a cancelled or failed attempt within the mount") It survives an exchange failure and (R2b) a trip to the reader, since the page stays mounted. It does not survive a cancel or a Google-step error: the page unmounts, and the tick is gone with it.
   - Ink only, never tinted.
5. The status slot, only when there is something to show: 16, ProgressText or the error InlineNotice, then 16. Otherwise a 24 gap.
6. **The sign-in Well** (DEC-195 FY-1 A: host `'button'`, `hintAlign 'start'`), min 56:
   - until ticked: `signIn.terms.hint`;
   - (R2b, F-WAIT B; RA-160) ticked while a rate-limit wait runs: `signIn.wait.hint`, so a press makes 0 Google calls. (R3, RA-170, P11-R2-3) The wait is read from the port's `waitUntil()`, never from page state, so it holds across an unmount;
   - ticked and free: the Google image, 180 × 40, centred in a 180 × 48 target. It is never tinted, dimmed, padded or mirrored (CMP-099, CMP-127); the face picks the file.
   - **(R2, compliance P11-C2)** Every settled frame of the image is at opacity 1 and native scale. It is below 1 only during the `motion.respond` crossfade, and never rests dimmed.
   - A press while a hide is held is ignored unless the box is ticked and no wait runs.
   - (R3, item 93) A press passes the language of the catalog this page rendered to the port's `start({language})`. It is never the device setting.
7. 24, plus the inset.

**Other rules:**
- The first layer sits above the button, so it is read before the tap (REG-201, REG-044, REG-252).
- The button never moves under the finger; the status shifts the text above it.
- **Font 2.0:** everything reflows and scrolls. The image bounds stay equal to those at 1.0 within ±0.5 dp (QA-159).
- **RTL:** text right-aligned. The image is not mirrored, and its label stays English (DEC-051, DEC-195 P11-A). The wordmark stays Latin. The checkbox sits at the right.
- **Large screens:** the 560 column.
- **(R2b) The contact (charter §3).**
  - This page renders no tappable contact row. ⟦privacy contact⟧ is shown in `who` as selectable text, so nothing on this page puts the app in the background.
  - (R3, P11-R2-5; O-9 answered at G5, verdicts 0021 and 0022) No store, provider or s.11 rule requires a tappable contact here, so O-9 is not raised and no third LegalLinks item is added. P11's closure makes 0 `openURL` calls.

## S.2 States (each in both faces, at every font scale from 1.0 to 2.0)

| State | What shows |
|---|---|
| idle | as laid out; box unticked; the hint in the Well |
| idle.ticked | the Google button in the Well |
| busy | The image is unchanged and inert (a port-module latch, RA-33). "Signing in…" appears after 400 ms, announced once; the button exposes busy; the box ignores toggles. (R2, architect P11-3; RA-142) Busy ends only on the port's typed outcome. The exchange's 15 s deadline is built in the port and starts after the Google step (`src/auth/auth.ts:21-41`), and arrives as `network`. There is no page timer. (R2b, RA-159) `SIGN_IN_PENDING` is on from before the Google step until the outcome. (R3, RA-162; DEC-196) It is raised before the Play services check. |
| (R3, RA-162, RA-167; DEC-196) pending.playServicesDialog | The Play services dialog is inside the pending window: this page stays busy beneath it, and a background reported under it is deferred. Resolved, the step goes on to the chooser. Dismissed, it is a Google-stage error: the row below. |
| (R3, items 91, 94, 95 and 99; RA-166; this replaces "cancelled, inProgress → back to idle silently") google.notCompleted | No longer a state of this page. A cancel, a Play services error or a dismissed dialog, a Google-origin network error, DEVELOPER_ERROR or any other Google-origin unknown, and a result with no idToken: the pass is reset and the route leaves for P1's age route, unasked, with P1's line when settled in the foreground. The tick is gone with the page. Nothing is drawn here: no error, no notice. |
| (R3, RA-166 hole 3) inProgress | A second press while a step is in flight: still busy, silently, with the pass kept. 0 SDK calls and no settle. |
| (R3, item 94) error.network, .noEmail, .server, .rejected, .generic (the exchange-stage `unknown` only) | exchange-stage outcomes only. An InlineNotice in the status slot, ink only; one polite announcement; focus stays on the Google button; the pass and the tick are kept. Never `message` (RA-34). `error.network` covers the exchange and its 15 s deadline. |
| (R3, item 94) error.playServices | retired: it is a Google-stage outcome and is never drawn here. Its key and capture are removed. |
| (R2b, RA-155) error.termsOutdated, error.attestationRequired | the same InlineNotice, with `signIn.error.termsOutdated` or `.attestationRequired`. The button stays; a retry meets the same refusal until the app updates. |
| (R2b, F-WAIT B; RA-160) error.rateLimited.wait | the notice `signIn.error.rateLimited` with whole minutes (ceil of the server's seconds ÷ 60, at least 1). The Well holds `signIn.wait.hint` while the wait runs on a monotonic clock. The box still toggles; unticked shows `signIn.terms.hint`. (R3, item 94) A 429 is an exchange-stage failure, so the person stays here. |
| (R2b) error.rateLimitedLater.wait | with no usable Retry-After: `signIn.error.rateLimitedLater` and a 60 s hold, with the Well as above. (R3, RA-170) Also for a wait above 900 s: no number, and a hold of 900 s. |
| (R2b) wait.over | the notice leaves; the Google button returns (if ticked) through the Well's hold; one polite `signIn.wait.over`. (R3, P11-D4) It says only that the person can try again. |
| (R3, RA-170, P11-R2-3) wait.onReturn | a wait, then back, a new pass and a return inside the wait: the page mounts with the box unticked and the terms hint; once ticked, the Well shows `signIn.wait.hint`, and a press makes 0 Google calls. No error notice is shown, since the notice belonged to the earlier mount. At the wait's end the button returns as in wait.over. A new process starts with no wait. |
| (R2, RA-144; RA-22) error.malformed | a 200 without a token, without a refresh, or with an id that is not 24 hex installs nothing → `signIn.error.server` |
| (R2, RA-120, RA-141; R2b, RA-154) error.echoMismatch | only while recording is on: a success whose response lacks the stored terms version, the attestation or (R2b) the age consent triple, or carries a different one, installs nothing → `signIn.error.server`. With recording off (item 69; O-6, version null), nothing is sent, nothing is expected, and a 200 without any echo installs normally. (R3, item 93; RA-169, P11-D2, REG-P11-G5R2-2, P11-R2-8) The terms echo is `terms:{version, language}`. A missing echoed language, or one that differs from the `termsLanguage` sent, is the same state. |
| (R3, RA-163, RA-167; DEC-196) success.background | the exchange succeeds while the app is in the background: signed in, nothing discarded. The route leaves for onboarding, connect or main, never the age route. |
| (R3, RA-166 hole 6; F-ABANDON, chartered A) busy.back | back while busy: the app exits, the attempt is abandoned and the latch is freed. A late 200 installs nothing. The next visit starts at P1's age route. |
| (R2, RA-144; QA-017) chooserProcessDeath | a fresh process after death in the chooser lands on `age`, unasked (the pass was in memory only), with no error |
| (R2b, items 88 and 89) reader.privacy / reader.terms | P1's reader over this page; back or Close returns to it pixel-equal, the tick and the pass intact, and focus on the opener |
| (R2b, item 81, RA-159) exit.back / exit.background | the pass is reset; the return lands on P1's age route, unasked, never here. (R3) A background while the Google step is in flight is deferred, and the settle decides as above. |
| R slots | batch: ReservedSlots at budget; cutover: only the approved text (O1) |
| success | the route changes; no success screen. (R3, RA-166 hole 5) `SIGNED_IN` is dispatched before the pending-off. |

**(R2, RA-141)** FY-5 is withdrawn. Terms, age and (R2b) the age consent triple travel in the exchange body (P11-E A; T4, owner (c)), with the server echo and the client's refusal as above. B1's fake SignInPort records nothing. (R3, item 93) Whenever `termsVersion` is sent, `termsLanguage` (`'en'` or `'he'`) is sent with it; the lab's fake port carries the field now.

**(R2) Removed:** `idle.reason` (RA-143; REG-P1-G5-1). **(R2b, item 89) Removed:** privacy.openFailed and terms.openFailed: the reader cannot fail. **(R3, items 91 and 94) Removed:** `cancelled` and `error.playServices` as states of this page. **(R3, P11-R2-5)** No open-failed state remains on this page.

**(R3) Cannot be drawn here (charter §8):** a Google-step error, any wording for a cancel, and a claim that sign-in will work once a wait is over.

## M. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| First frame | fade in over `motion.respond` | instant |
| Well: hint ↔ Google button (R2b: and ↔ the wait hint) | crossfade over `motion.respond`, with a `well.hold` of 400 ms; settled frames at opacity 1 | `motion.fadeReduced` 150 ms, with the same hold |
| Checkbox tick | fill and check over `motion.press` 100 ms | instant |
| Status in or out (R2b: also at wait.over) | fade + height reflow over `motion.respond` | instant reflow + 150 ms fade |
| (R2b) Reader open and close | P1 §4 | P1 §4 |
| (R3, items 91 and 94) Leaving for the age route after a cancel or a Google-step error | the P1 route fade; this page animates nothing of its own | none |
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
| (R3, items 91 and 95) After a cancel or a Google-step error | this page announces nothing. P1's age page announces its line. |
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
| signIn.error.network (R3, item 94: exchange stage only) | Couldn't connect. Check your connection and try again. | אין חיבור. כדאי לבדוק את החיבור ולנסות שוב. |
| signIn.error.noEmail (R3, REG-P1-G5R2-8: "account" is allowed here) | This Google account has no email address Kokonada can use. Try another account. | לחשבון Google הזה אין כתובת אימייל ש-Kokonada יכולה להשתמש בה. אפשר לנסות חשבון אחר. |
| signIn.error.rateLimited (ICU; R2b, F-WAIT B) | Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}. | יותר מדי ניסיונות. אפשר לנסות שוב בעוד {minutes, plural, one {דקה} two {שתי דקות} other {# דקות}}. |
| signIn.error.rateLimitedLater (R3, P11-R2-6, RA-170: also for a wait above 900 s) | Too many tries. Try again a little later. | יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר. |
| signIn.error.server | Kokonada isn't responding right now. Try again in a moment. | Kokonada לא מגיבה כרגע. אפשר לנסות שוב בעוד רגע. |
| signIn.error.rejected | Sign-in didn't go through. Try again. | הכניסה לא הצליחה. אפשר לנסות שוב. |
| signIn.error.generic (R3, item 94: the exchange-stage `unknown` only) | Something went wrong. Try again. | משהו השתבש. אפשר לנסות שוב. |
| signIn.error.termsOutdated (R2b, RA-155; proposed N, G1 confirms the class) | This version of Kokonada can't sign you in. Update the app, then try again. | הגרסה הזו של Kokonada לא יכולה להכניס אותך. אפשר לעדכן את האפליקציה ולנסות שוב. |
| signIn.error.attestationRequired (R2b, RA-155; proposed N, G1 confirms the class) | This version of Kokonada can't sign you in. Update the app, then try again. | הגרסה הזו של Kokonada לא יכולה להכניס אותך. אפשר לעדכן את האפליקציה ולנסות שוב. |
| signIn.wait.hint (R2b, F-WAIT B; R3, P11-D4: reworded, no claim that sign-in will work) | You can try again once the wait is over. | אפשר יהיה לנסות שוב כשההמתנה תסתיים. |
| signIn.wait.over (R2b, F-WAIT B; announcement only; R3, P11-D4: reworded) | You can try again. | אפשר לנסות שוב. |

**The `rateLimited` rule (R2b, F-WAIT B; RA-160; it supersedes DEC-195 P11-G A's clamp; R3: ruled B by DEC-196):**
- The port carries the server's wait in seconds, unclamped, up to 900 (the auth limiter's 15-minute window, `backend/app/middleware/rateLimiter.js:23-29`).
- `minutes` = ceil(seconds ÷ 60), at least 1.
- A missing or garbage Retry-After gives no number: `rateLimitedLater` and a 60 s hold (a DEC-087 value, recorded in DEC-196).
- The Well holds `signIn.wait.hint` until the wait ends on a monotonic clock. The notice is never a countdown and never updates while it shows.
- (R3, RA-170, P11-R2-3) **Where the hold lives:** in `signInAdapter.ts` at module level, parsed by `serverWait.ts`. The page reads the port's read-only `waitUntil()`. A pre-sign-in exit does not clear it; a new process does.
- (R3, RA-170) **Boundaries:**
  - 1 to 900: that many seconds, shown as whole minutes rounded up;
  - 0, a negative value, a non-number or an HTTP-date form: garbage, so no number and the 60 s hold;
  - above 900: no number (`rateLimitedLater`) and a hold of 900 s, since a number would promise less than the server's wait. The 900 s cap is a new DEC-087 value for the orchestrator to record;
  - the wall clock moved 2 h during the hold: the hold is unchanged.
- (R3, P11-R2-7) **The Hebrew plural** uses `one`, `two` and `other`. The copy port falls back to `other` for any category it has no form for, such as `many` on an older Android ICU.
- Pins: Retry-After 900 gives 15 minutes; 61 gives 2; 30 gives 1; garbage gives `rateLimitedLater` and a 60 s hold; a press inside the wait makes 0 Google calls. (R3) Also the boundaries above, "remount inside the wait: 0 Google calls", and the Hebrew table for 1 to 15 without the device's ICU.

**R keys** (EN PROPOSALS; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| signIn.tagline | voice; truth-gated at M4 | Music tuned to how you feel. | voice.m, centred | 40 / 40 | 2 / 2 | 4 / 4 |
| signIn.notice.firstLayer.who (R2, REG P11-4: "keeps"; R2b, REG-P11-R2-2, items 33 and 80: the recording-on clause, approved with the switches; R3, item 93: the clause also covers the language of the terms accepted) | the controller and contact; what Kokonada keeps from Google and why; once recording is on, also the version and language of the terms accepted and the age check's yes-or-no with its consent record | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account, and the version and language of the terms you accepted and your age check's yes-or-no, with what you agreed to. | ui.legal | (R3) 345 / 380 | 9 / 10 | 17 / 20 |
| signIn.notice.firstLayer.recipients (R2, REG P11-5; item 43; R2b, P11-Q5, DEC-194 Round 13 fact; R3, REG-P11-G5R2-4, -5, -6) | the recipients, only to run Kokonada; hosting in the US; the database in Sydney with no backup; the health clause optional and truth-gated on BE-264 (item 37); no undertaking claim (item 40). (R3) "Error reports" and "email" are each truth-gated: the session settles before M4 whether an exception message can carry a sign-in value to the error reporter, and whether the backend sends any mail. A recipient that receives nothing is not named. (R3) The line stands alone, so it says "receive this data". | Kokonada's providers for hosting (in the US), its database (in Sydney, Australia, with no backup), error reports and email receive this data, only to run Kokonada. | ui.legal | 170 / 190 | 5 / 6 | 9 / 11 |
| legal.aiDisclosure.short (R2: one shared constant with P10; held slot, never `legalCopy.ts`; items 38 and 77) | one sentence true for everyone: the AI chooses music from the points marked, also estimates the state when health data is shared, and can be wrong | An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong. | ui.legal | 140 / 150 | 4 / 5 | 8 / 9 |
| signIn.notice.firstLayer.choice (R2, REG P11-6) | voluntariness and the s.11 legal-duty item; the result of refusing; the rights; a pointer to the policy | Signing in is your choice and no law requires it, but Kokonada can't be used without an account. You can ask to see, correct or delete your data; the privacy policy explains how. | ui.legal | 190 / 209 | 5 / 6 | 10 / 12 |
| signIn.parental (R2, item 70; R2b, REG-P11-R2-3) | for everyone: a user under 18 uses Kokonada with a parent's consent. It names 18, never 16; a condition, never a representation the person makes; never implies that Kokonada checks; never joined to the terms box | If you're under 18, use Kokonada with a parent's consent. | ui.legal | 90 / 100 | 3 / 3 | 5 / 6 |
| signIn.terms.label (R2: charter key) | the person accepts the terms of use; no age wording, no link | I accept the terms of use. | ui.body (300 dp beside the box) | 60 / 66 | 2 / 2 | 4 / 4 |
| the bundled terms and policy (R2b, items 88 and 89) | P1 §7's documents, shared with P1, P9 and P14 | — | LegalReader | — | — | — |

**First-layer totals (R2b; R3: with the 345 / 380 `who`):**
- EN: at most 935 characters, about 26 lines at 1.0 and 49 at 2.0.
- HE: at most 1,029 characters, about 30 lines at 1.0 and 58 at 2.0.
- At 1.0 in EN, the page scrolls on phones shorter than about 1,040 dp. At 2.0 in HE, the tallest state is about 2,750 dp. These are budgets; P11-10 measures them.
- The scroll indicator shows. The button keeps its place at the end of the content, after everything it rests on.

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_URL` and `_LABEL`, and `TERMS_OF_USE_URL` and `_LABEL`, each with a Hebrew twin (item 73); `legal.privacyContact`; ⟦controller⟧.
- (R2b, items 88 and 89) The URLs show only as text inside the reader. `PRIVACY_POLICY_HINT`, `_OPEN_FAILED`, `TERMS_OF_USE_HINT` and `_OPEN_FAILED` are not used on this page; the hint is `legal.reader.hint` (P1 §7).
- (R2, P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, with a test pinning them equal. The same address goes in the Play Console field and on the OAuth consent screen.
- A tester build needs the published policy at the linked address (DEC-186).
- (R2b, compliance R2-6 and R2-7) Carried: ⟦controller⟧ in `who` matches the Play developer account name at the first upload (item 29), and the store's target-audience answers are consistent with the 16+ gate and `signIn.parental` (P13).
- (R3, verdict 0021) Carried: the Data safety answers at the first upload cover `ageConsent`, `ageAttestation` and `termsAcceptance` with its language.

**Removed:** `signIn.notice.age` (Q5); every `age.*` key (moved to P1); `signIn.links.terms` and `signIn.terms.openFailed` (R2: the bound `TERMS_OF_USE_*`; R2b, item 89: no open failure exists); (R3, item 94) `signIn.error.playServices`; (R3, REG-P11-G5R2-5) the key name `signIn.notice.firstLayer.use`.

## I. Component inventory

| Component | Mark |
|---|---|
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BrandMark | F10, new (P12) |
| GoogleSignInButton (image-only, no ActivityIndicator), AppleSignInSlot (0 nodes on Android) | F10, new |
| Checkbox, Icon `check` | F10, new (the legal group's G8) |
| LegalLinks, Link, ReservedSlot, InlineNotice, ProgressText, Heading, VoiceText, Text, ScreenFrame, Announcer | F10, new |
| (R2b) LegalReader, through `ShellPorts.links.openLegalDoc` | F10, new (P1 §B) |
| SignInPage, `signInModel.ts` (R3, RA-170: it reads `waitUntil()` and holds no wait of its own) | new, page (`src/pages/P11/`) |

## P. Hardest plate placement per face
None, on both faces: plain ground with no field. Contrast is measured on the ground tokens. Predicted: `text.secondary` on the ground is 7.1 (dark) and 7.6 (light); the input keyline is 4.1 (dark) and 3.6 (light).

## Q. Capture list (P1 §0 grammar)
- **P11-01** idle (unticked, hint) ★, plus `@28` and (R2, compliance P11-C6) `@36` with 3-button and gesture nav.
- **P11-01b** idle.ticked ★, plus `@36` (3-button and gesture).
- **(R2)** P11-02 and P11-02b are retired; the end notices are P1-A4 and P1-A5.
- **P11-03** busy ★; **P11-04** error.network ★ (R3: from the exchange).
- **(R3, item 94) P11-05** retired: `error.playServices` is never drawn on this page. Its outcome is P1-A16.
- **P11-06 to P11-08** noEmail, rateLimited (minutes) and server, Base.
- **P11-08b** rejected and generic, Base. (R3, item 94) The generic frame shows the exchange-stage `unknown` only.
- **(R2, architect P11-3) P11-08c** the port's 15 s deadline → network, filmed on the fake clock.
- **P11-08d** rateLimitedLater, Base.
- **(R2, RA-144) P11-08e** error.malformed, Base.
- **(R2, RA-141; R2b, RA-154) P11-08f** error.echoMismatch (fake port with recording on, including a wrong age consent triple), Base. (R3, item 93; RA-169) Plus a missing and a wrong echoed terms language.
- **(R2b, RA-155) P11-08g** termsOutdated and attestationRequired, Base + `-D2`.
- **(R2b, F-WAIT B; RA-160) P11-08h** the wait, filmed on the fake monotonic clock, `-D1` and `-LM`:
  - Retry-After 900 shows 15 minutes and the wait hint, and a press logs 0 Google calls;
  - untick shows the terms hint, and re-tick shows the wait hint;
  - at the wait's end the notice leaves, the button returns and `signIn.wait.over` is announced once;
  - a garbage header shows rateLimitedLater with the 60 s hold;
  - (R3, RA-170) a wait above 900 s shows rateLimitedLater and holds 900 s;
  - (R3, RA-170, P11-R2-3) wait.onReturn: a wait → back → a new pass → sign-in: unticked with the terms hint, then ticked with the wait hint and no notice; a press logs 0 Google calls; the button returns at the wait's end.
- **(R2b, items 88 and 89) P11-09 and P11-09b** retired: the links cannot fail to open.
- **P11-10** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest state; R3: with the 345 / 380 `who`).
- **P11-11** narrow320, Base; **P11-12** large screen, both orientations, Base.
- **P11-13** TalkBack log of an error: one polite announcement, no alert role, focus on the button.
- **(R2, P11-C2) P11-14** image bounds at 1.0 and 2.0 (±0.5 dp), pixel equality under RTL, and pixel equality of the settled P11-01b frame with the asset.
- **P11-15** the checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast; (R2b) at 2.0 the label wraps beside the box.
- **(R2b, DEC-194 item 88) P11-16** ticked, the terms reader open with the sample document, then back; the same for the privacy policy. At 1.0 and 2.0, `-D1`, `-D2`, `-DR`. The ticked frame after the return is pixel-equal to the frame before, with focus on the opener.
- **(R2b, item 81, RA-159; R3, items 91, 94, 95 and 99; RA-166, RA-167, P11-R2-4) P11-17** the exit and the settle on the fake lifecycle and sign-in ports (manifest `lifecycle: fake`), `-D1` filmstrips:
  - ticked → back → return: P1's age route, empty;
  - ticked → background → return: the same;
  - (R3; this replaces the R2b third bullet) a cancel in the foreground: P1's age route with its line (P1-A16);
  - (R3) a cancel after a background and a return: P1's age route;
  - (R3) a Google-step error that settles while still in the background, then a return: P1's age route, the plain question, no line;
  - (R3, RA-162) the Play services dialog dismissed: P1's age route with its line;
  - (R3, RA-166 hole 3) IN_PROGRESS during a live step: still busy, the pass kept;
  - (R3, RA-163) the fake step succeeds in the background: the route leaves for onboarding, never the age route;
  - (R3, item 94) an exchange failure: still sign-in, ticked, with its error;
  - (R3, RA-166 hole 6) back while busy, then a relaunch in the lab: P1's age route, the button's latch free; a late 200 on the fake port installs nothing.

**Filmstrips**, `-D1` and `-LM`: tick → Google button and untick → hint, with a storm (no turn faster than the hold); (R2b) P11-08h.

**TalkBack dumps** on P11-01 and P11-01b.

**jest:**
- (R2, RA-145) **QA-176:** an unticked box makes 0 requests and 0 Google calls, including during a held hide.
- (R2b, RA-160) The authErrors wait table (900 gives 900; 30 gives 30; garbage gives none) and the signInModel press-inside-the-wait case (0 Google calls). (R3, RA-170) With the boundaries of §C and "remount inside the wait: 0 Google calls".
- C7: a cancel makes 0 requests; IN_PROGRESS is silent; 400/401 → rejected, 422 → noEmail, 429 → rateLimited, 5xx → server, a rejected fetch → network; the RA-33 mock-gap guard (`jest.setup.js:30-37`).
- (R3, P11-R2-2) `loginFlow.test.ts`: the `stage` of every outcome, one case per producer. No module under `src/pages/P11/**` reads `stage`.
- (R3, RA-166 holes 3 and 6) A second press in flight makes 0 SDK calls and no `off`; back while busy frees the latch, and a late 200 installs nothing.
- (R3, RA-172; QA-171) DEVELOPER_ERROR has its own log code, carrying the code only.
- (R3, P11-R2-7) The Hebrew plural table, 1 to 15.
- (R2b, RA-155) `shadow.authRefusalCodes` (`no_email`, `terms_version_mismatch`, `age_consent_mismatch`, `recording_off`, `attestation_required`, and the codeless fallbacks) and `shadow.termsVersionParity`.
  - (R3, REG-P11-G5R2-3, RA-169) On the held branch, the parity pin also asserts: the bundled terms document's version equals `TERMS_VERSION` in each language; a bundled terms document exists for every language the client can send; and the bundled privacy document's version equals the backend's `PRIVACY_POLICY_VERSION` at the same commit.
- (R2b, item 83; DEC-194 item 87) `shadow.ageConsentHash`.
- (R2, RA-144) A malformed 200 installs nothing; process death in the chooser lands on `age`, unasked.
- (R2, RA-120; R2b, RA-154, RA-157) `shadow.signInAttestation`:
  - switches on, with the triple echoed exactly;
  - switches off, where a 200 with no echo installs;
  - no pass, with 0 Google calls;
  - a missing or different echo installs nothing;
  - (R3, item 93; RA-169) the terms language in "what the exchange carries" and in "missing echo", in both switch directions;
  - (R3, items 91 and 94; RA-166, RA-167) a cancel: 0 requests, and `age` is `unasked`;
  - (R3) "B1-RA-162": the Play services dialog dismissed is a Google-stage error, so `age` is `unasked`;
  - (R3) "B1-RA-163": a success while the app is in the background signs in, and nothing is discarded;
  - (R3) each exchange failure: `age` stays `passed`.
- (R3, item 92) A 200 with `policy.version` hands it to the policy port after the install; a 200 without it installs normally.
- (R2b, item 88) The privacy and terms links call `openLegalDoc` and never `openURL`.
- (R3, P11-R2-5; this replaces the exact-string pin on a contact `openURL`) P11's closure makes 0 `openURL` calls.
- (R2, P11-C5; CMP-122) A catalog guard on every voice-role key (`signIn.tagline`, EN and HE) against Bellefair's cmap: no U+05F4, with a planted ״ that must fail.
- (R2, P11-C8) `GoogleSignin.configure` carries only `webClientId`: no `scopes`, `offlineAccess` or `forceCodeForRefreshToken`.
- No module under `src/pages/P11/**` reads `message` (RA-34).
- (R2, P1-C3; OPS-506) The release-bundle planted-import proof (P1's test).

**Backend (R2b, RA-161):** `backend/tests/shadow.ssoAttestation.test.js` on MongoMemoryServer with raw reads (the charter's LG-B1-1 list). NOT VERIFIED until it runs. (R3, items 92 and 93) Including the terms-language cases and the policy-version cases.

**At the cutover's G11e:**
- the local evidence backend with the backend half of RA-120, and the stored fields quoted by kind, never by value;
- (R2b, DEC-194 items 86 and 90) the age consent record written once, for a new and for an existing account;
- (R3, item 93) the language of the terms acceptance, stored and echoed;
- (R2b) P1-X2, P1-X4 and P1-X6;
- (R3) P1-X7 to P1-X10, and P1-X11: the policy notice shown right after a sign-in on a build older than the server's version.

**Obligations carried, not design:**
- (P11-C4; R2b, compliance R2-3; R3, P11-D3: this replaces the request for a new row) MB-059 is amended, and no duplicate is filed. The amendment adds the pins (`play-services-auth` below 22.0.0 and `play-services-base` below 18.11.0, with a dependency-report guard) and that it binds any release build, before the cutover.
- (R3, RA-166 hole 4) The Credential Manager decision bears on item 91: a bottom-sheet chooser may never report the app in the background, so the reset never depends on a background being observed.
- the `/api/auth/signup` and `/login` bypass of the age step and the terms (a BE-256 amendment or a new row).
- (R3, charter §2) Unruled and carried to the first version bump: a change of the terms for a person already signed in has no notice of its own.

**G11P (phone only):** a real release sign-in, the Play services dialog, and the chooser after an involuntary end. (R2b, item 82) The age box is ticked on the way; before M4 nothing is recorded server-side.
- (R3, items 91 and 95; P11-D1; this replaces "a silent cancel") A cancel in the real chooser lands on the age route with P1's line. The Play services dialog dismissed lands there too.
