# P11 · Age step and sign-in (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: Let a person start honestly: one neutral question, then the terms and one official Google button, having read before each tap what is kept, who keeps it and on what terms.

**(Y) Scope.** The architect's charter puts the age screens in P11's slice: `src/pages/P11/age/AgePage.tsx`, `AgeBlockedPage.tsx` and `ageInput.ts`. So this pack holds P11·AGE (§A) and P11·SIGNIN (§S). P1 owns the routes `age`, `ageBlocked` and `signIn`, and BootFrame's reason notice.

Capture ID grammar: as P1 §0.

**Plain ground on both screens:** no field, no AI line, no chrome, no banner. Both faces are equal. Every value is a token.

## A. P11·AGE, the pre-sign-in age step

**When it shows** (P1's machine):
- no session and no device attestation → `age`;
- a pass → `signIn`, and AgePort keeps a yes-or-no result and today's date on the device;
- a no-pass → `ageBlocked` for the life of the process, with nothing stored;
- logout clears the attestation.
- The account copy is T4 under owner (c), not B1.

**Frame:** a ScrollView between an empty top row (`topBar.height` 56) and a fixed bottom Well. No autofocus, so no keyboard on arrival.

### A.1 Layout, ask state (start-aligned)
1. The empty top row.
2. The BootFrame reason notice when present, then 24. Without it, 32.
3. `age.title` (R): `ui.display`, weight 300, `text.primary`, header role.
4. 16, then `age.notice` (R): `ui.legal`, `text.secondary`.
5. 8, then the privacy row: LegalLinks with the bound `PRIVACY_POLICY_LABEL`.
   - `ui.body`, `text.primary`, underlined, a row of at least 48, hint `PRIVACY_POLICY_HINT`.
   - It opens through openURL only (RA-36). If that fails: `PRIVACY_POLICY_OPEN_FAILED` plus the address as selectable text.
6. 24, then the date row, 16 between the fields:
   - Month: the label `age.month.label` (`ui.label`, `text.secondary`), 8, then a TextField at least 96 wide;
   - Year: the label `age.year.label`, then a TextField at least 144 wide.
7. 8, then the invalid line when present: the notice glyph (`icon.xs` 16, `text.primary`), 8, `ui.body` in `text.primary`. Nothing below it moves (its row is reserved while a field is focused).
8. **The bottom Well** (Y: host `'button'`, `hintAlign 'start'`), min `well.height` 56, then 24 plus the inset. It rides on the keyboard (F5).
   - Until the date is valid: `age.hint` (`ui.body`, `text.secondary`).
   - Then: Continue (`age.continue`), Button ink, as wide as the column, 56 tall.
   - The Well changes state at most once per `well.hold` (400 ms). While a hide is held, Continue stays pressable, and the page re-checks validity on press.

### A.2 Fields
- `input.fill`; a keyline of `input.field.keyline` 1.5 in `input.keyline`; radius `input.field.radius` 14; min height `input.field.minHeight` 56; padding 16.
- Focused: a 2 dp (`focus.width`) keyline in `focus`.
- Invalid: the keyline is unchanged; words and the glyph carry the state.
- Digits in `ui.title`, tabular, LTR-isolated, start-aligned.
- No placeholder, example or default.
- The number pad; the month takes at most 2 digits and the year 4.
- `ageInput.ts`: `\p{Nd}` digits are normalised to ASCII, input is trimmed, and other characters are dropped (RA-44).
- IME: "next" on the month; "done" on the year, which submits only a valid date and otherwise shows the invalid line.
- No auto-advance. Autofill and autocorrect off. Values stay in page memory, are cleared on submit and on unmount, and are never logged.

### A.3 Validation
A field is judged on blur or at its full length, never while it is partial.

| Input | Line |
|---|---|
| a month outside 1–12 | `age.invalid.month` |
| a year that is not 4 digits, or outside `AgePort.yearBounds()` (the trusted clock, floored at the build date) | `age.invalid.year` |
| a month and year after the current month | `age.invalid.future` |
| both valid | the line leaves; the Well turns to Continue |

- One line at a time.
- **(Y) Fork FY-2:** the charter has a single `age.invalid`; I recommend these three (WCAG 3.3.1 and 3.3.3).
- The boundary-month rule is O-1 and does not change the screen.

### A.4 Blocked state (`ageBlocked`), in place and identical in look
1. The empty top row, 32.
2. `age.blocked.title` (R): `ui.display`, header. Focus moves here.
3. 16, then `age.blocked.body` (R): `ui.body`, `text.secondary`.
4. 24, then `age.blocked.mistake` (R): `ui.body`, `text.secondary`.
5. 8, then the contact: the bound constant `legal.privacyContact` (Y: its value is ruling 22's address; still a held-branch constant in `legalLinks.ts`, J18, never typed into a key). A Link opened with openURL only; the printed address is selectable if opening fails.
6. The fixed bottom: Close (`age.blocked.close`), Button secondary, as wide as the column, 56. It does exactly what back does: it exits the app.

The blocked state never shows a retry, a "change your answer", a threshold, "yet", the word account, a timer, an icon, or the entered values (L13, DSN-048).

**Data:**
- under 16: 0 KV writes, 0 Keychain writes, 0 requests and 0 log lines (QA-173);
- a pass: one AgePort write, failing silently toward asking again;
- every batch build wires the fake AgePort.

## S. P11·SIGNIN

### S.1 Layout
A ScrollView whose content is at least the viewport tall, laid out as space-between.

**Top:** the BootFrame reason notice, only when sign-in is the first pre-sign-in route after an end.

**Identity, centred in the free space:**
1. BrandMark 80, decorative.
2. 24, then the wordmark `brand.wordmark`: `ui.display`, Heebo 300, `text.primary`, header, bidi-isolated.
3. 12, then the tagline `signIn.tagline` (R): `voice.m`, centred, at most 2 lines at 1.0 (L7), keeping that alignment at every scale.

**Bottom, start-aligned:**
1. The first layer: three paragraphs, `signIn.notice.firstLayer.who`, `.use` and `.choice` (R): `ui.legal`, `text.secondary`, 8 apart. No links inside the text.
2. 8, then LegalLinks: "Privacy policy" (bound) and (Y) "Terms of use" (`signIn.links.terms`, R; the bound `TERMS_URL` comes from the held branch).
   - `ui.body`, `text.primary`, underlined; each in a row of at least 48, side by side, 24 apart, wrapping.
   - openURL only.
3. **(Y) 16, then the terms row (rulings 30 and 31):** a Checkbox plus its label `signIn.terms.accept` (R), `ui.body`, `text.primary`.
   - The whole row is one target, at least 48 tall.
   - Box: 24 (`icon.m`), a keyline of 1.5 in `input.keyline`, radius `radius.xs` 6, `input.fill`.
   - Checked: filled `text.primary`, with the `check` glyph (DT-10, new) in `text.onInk`.
   - Never pre-ticked.
   - The tick lives in page memory: it survives a cancelled or failed attempt within the mount, and is cleared on unmount.
   - The label holds no age wording and no inline link.
   - Ink only, never tinted: a legal surface.
4. The status slot, only when there is something to show: 16, the ProgressText or the error InlineNotice, then 16. Otherwise a 24 gap.
5. **(Y) The sign-in Well** (host `'button'`, `hintAlign 'start'`), min 56:
   - until the box is ticked, `signIn.terms.hint` (`ui.body`, `text.secondary`);
   - once ticked, the Google image, 180 × 40, centred in a 180 × 48 target. Never tinted, dimmed, padded or mirrored (CMP-099, CMP-127); the face picks the file.
   - It keeps `well.hold`. A press while a hide is held is ignored by the page unless the box is ticked.
   - (Fork FY-1, option A, recommended. Option B shows the button always, and a tap with no tick shows the hint as a status line and moves focus to the box.)
6. 24, plus the inset.

**Other rules:**
- The first layer sits above the button, so it is read before the tap (REG-201, REG-044, REG-252).
- The button never moves under the finger; the status shifts the text above it.
- **Font 2.0:** everything reflows and the page scrolls. The image bounds stay equal to those at 1.0 within ±0.5 dp (QA-159).
- **RTL:** text right-aligned. The image is not mirrored, and its label stays English (DEC-051). The wordmark stays Latin. The checkbox sits at the start (right).
- **Large screens:** the 560 column.

### S.2 Sign-in states

| State | What shows |
|---|---|
| idle.firstRun / idle.loggedOut | as laid out; box unticked; hint in the Well |
| idle.ticked (Y) | the Google button in the Well |
| idle.reason | the BootFrame notice on top |
| busy | The image is unchanged and inert (a port-module latch, RA-33). "Signing in…" appears in the status slot after 400 ms, announced once. The button exposes busy. (Y) The box ignores toggles while busy. Bounded at 20 s, after which it becomes error.network (RA-32). |
| cancelled, inProgress | back to idle silently (#309: a silent Google cancel) |
| error.network, .playServices (after the system dialog), .noEmail, .rateLimited, .server, .rejected, .generic (kind `unknown`, and DEVELOPER_ERROR) | An InlineNotice in the status slot, ink only. One polite announcement; focus stays on the Google button, which is the retry. Never `message` (RA-34). |
| privacy.openFailed / terms.openFailed (Y) | `PRIVACY_POLICY_OPEN_FAILED` (or its terms twin, R) plus the selectable address under the links |
| R slots | batch: ReservedSlots at budget; cutover: only the approved text (O1, rulings 10 and 14) |
| success | the route changes; there is no success screen |

## M. Motion (both screens)

| Moment | Full and low | Reduced (still) |
|---|---|---|
| First frame | content fades in over `motion.respond` as the splash leaves | instant |
| Well: hint ↔ action (Continue, or the Google button) | crossfade over `motion.respond`, both ways, with a `well.hold` of 400 ms | `motion.fadeReduced` 150 ms, with the same hold |
| Invalid line | fade over `motion.respond` | 150 ms |
| Checkbox tick (Y) | the fill and the check fade over `motion.press` (100 ms) | instant |
| Ask → blocked | crossfade in place over `motion.settle` (600 ms) | 150 ms |
| Status in or out (busy, error, open-failed) | fade + height reflow over `motion.respond` | instant reflow + 150 ms fade |
| Pass → signIn; success → next route | P1 route fade | none |

## H. Haptics

| Moment | Haptic |
|---|---|
| any (Continue, tick, Google, Close) | none (`haptics.press` and `haptics.consent` are empty) |

## X. Accessibility

| Item | Rule |
|---|---|
| Ask order | reason notice → title (header) → notice → privacy link → Month → Year → invalid line → hint or Continue |
| Blocked order | title (focus) → body → mistake line → contact → Close |
| Sign-in order | reason notice → wordmark (header) → tagline → first layer × 3 → privacy link → terms link → (Y) terms checkbox (role checkbox, checked state; its label is the visible text) → status → hint or the Google button ("Sign in with Google", DEC-104) |
| Field names | the visible labels |
| Invalid line, sign-in status | polite, once per change; focus stays where it is (WCAG 4.1.3) |
| The Well's turn | not announced; the checkbox's checked state is |
| Never | the alert role, `Alert.alert`, a state colour, a time limit |
| Links | link role, hint "Opens in your browser" |
| Mark | hidden |
| Targets | fields 56; link rows 48; terms row 48; Continue and Close 56; Google 180 × 48 |

## C. Copy

**N keys** (G1 confirms the ones marked):

| Key | EN | HE |
|---|---|---|
| age.month.label (Y: charter key) | Month | חודש |
| age.year.label (Y: charter key) | Year | שנה |
| age.continue | Continue | המשך |
| age.hint (G1) | Fill in month and year to continue. | כדי להמשיך, יש למלא חודש ושנה. |
| age.invalid.month (G1, FY-2) | Enter a month from 1 to 12. | יש להזין חודש בין 1 ל-12. |
| age.invalid.year (ICU, G1) | Enter a year from {min} to {max}. | יש להזין שנה בין {min} ל-{max}. |
| age.invalid.future (G1) | Enter a month and year up to this month. | יש להזין חודש ושנה עד החודש הנוכחי. |
| age.blocked.close | Close | סגירה |
| brand.wordmark | Kokonada | not translated |
| signIn.google.a11y | Sign in with Google | not translated (DEC-051) |
| signIn.busy | Signing in… | מתחברים… |
| signIn.terms.hint (Y, G1) | Accept the terms of use to continue. | כדי להמשיך, יש לאשר את תנאי השימוש. |
| signIn.error.network | Couldn't connect. Check your connection and try again. | אין חיבור. כדאי לבדוק את החיבור ולנסות שוב. |
| signIn.error.playServices | Sign-in needs Google Play services on this phone. Update it, then try again. | הכניסה צריכה את Google Play services בטלפון הזה. אפשר לעדכן ולנסות שוב. |
| signIn.error.noEmail | This Google account has no email address Kokonada can use. Try another account. | לחשבון Google הזה אין כתובת אימייל ש-Kokonada יכולה להשתמש בה. אפשר לנסות חשבון אחר. |
| signIn.error.rateLimited (Y, ICU; FY-3) | Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}. | יותר מדי ניסיונות. אפשר לנסות שוב בעוד {minutes, plural, one {דקה} two {שתי דקות} other {# דקות}}. |
| signIn.error.rateLimitedLater (Y) | Too many tries. Try again a little later. | יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר. |
| signIn.error.server | Kokonada isn't responding right now. Try again in a moment. | Kokonada לא מגיבה כרגע. אפשר לנסות שוב בעוד רגע. |
| signIn.error.rejected | Sign-in didn't go through. Try again. | הכניסה לא הצליחה. אפשר לנסות שוב. |
| signIn.error.generic | Something went wrong. Try again. | משהו השתבש. אפשר לנסות שוב. |

**`rateLimited` rule (Y, RA-35):**
- `minutes` = ceil(retryAfterSec / 60), clamped to 1–15.
- With no Retry-After, the screen shows `rateLimitedLater`.
- Pin: a 429 with Retry-After 900 gives 15; with 61, 2; with no header, `rateLimitedLater`.
- `retryAfterSec` is a C7 delta: it is absent from `authErrors.ts` on Y.

**R keys.** These are EN PROPOSALS; the regulatory-researcher drafts EN and HE in one pass. ⟦controller⟧ counts as 48 characters, and the privacy contact as 32.

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| age.title | one neutral question: no reason, number or threshold | When were you born? | ui.display | 32 / 32 | 2 / 2 | 3 / 4 |
| age.notice | asked of everyone; only a yes-or-no and today's date are kept, never the month or year; where; the result of not answering; no threshold hint. Claim the account copy only once it lands. | Kokonada asks everyone this before sign-in. It keeps only a yes-or-no result and today's date, never your month or year, on this phone. Without an answer, Kokonada can't be used. | ui.legal | 220 / 242 | 6 / 7 | 11 / 14 |
| age.blocked.title | calm and neutral: no "yet", no account, no threshold | Kokonada isn't available to you. | ui.display | 40 / 40 | 2 / 3 | 4 / 5 |
| age.blocked.body | nothing was kept | Nothing you entered was kept. | ui.body | 60 / 66 | 2 / 2 | 4 / 5 |
| age.blocked.mistake | neutral redress to a person, never a retry | If your answer was a mistake, you can contact Kokonada: | ui.body | 90 / 99 | 3 / 3 | 5 / 7 |
| signIn.tagline | voice; truth-gated at M4 | Music tuned to how you feel. | voice.m, centred | 40 / 40 | 2 / 2 | 4 / 4 |
| signIn.notice.firstLayer.who (Y: picture removed, #310; controller per ruling 28) | the controller and contact; what Google shares; the purpose | Who is responsible: ⟦controller⟧, at ⟦privacy contact⟧. Signing in shares your Google name, email address and account ID with Kokonada to create and protect your account. | ui.legal | 230 / 253 | 6 / 7 | 11 / 14 |
| signIn.notice.firstLayer.use (Y: rulings 26, 38 and 43 shape it) | the storage location and recipients; the most impactful processing; health data only with later consent | Kokonada's hosting providers store it outside Israel. An AI chooses music from the points you place; health data is used only if you agree to it later. | ui.legal | 200 / 220 | 5 / 6 | 10 / 13 |
| signIn.notice.firstLayer.choice | voluntariness and the result of refusing; the rights; a pointer to the policy | Signing in is your choice, but Kokonada can't be used without an account. You can see, correct or delete your data at any time; the privacy policy explains how. | ui.legal | 190 / 209 | 5 / 6 | 10 / 12 |
| signIn.links.terms (Y: terms now exist, ruling 30) | the link to the hosted terms | Terms of use | Link, ui.body | 20 / 22 | 1 / 1 | 2 / 2 |
| signIn.terms.accept (Y, rulings 31 and 32) | the person accepts the terms of use; no age wording, no link | I accept the terms of use. | ui.body (300 dp beside the box) | 60 / 66 | 2 / 2 | 4 / 4 |
| signIn.terms.openFailed (Y) | the terms twin of the policy's open-failed line | — | ui.body | 80 / 88 | 3 / 3 | 5 / 6 |

**First-layer totals:**
- EN: at most 620 characters; at 1.0, 16 lines.
- HE: at most 682 characters; at 1.0, 19 lines.
- At 1.0 in EN the page fits 384 × 832 dp with the terms row; otherwise it scrolls.
- At 2.0 in HE, the tallest sign-in state is about 1,900 dp. It scrolls, and the Well stays at the content's end.

**Bound read-only:**
- `PRIVACY_POLICY_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED`;
- (Y) `TERMS_URL`;
- `legal.privacyContact`, ⟦controller⟧.
- They arrive with the held branch (J18, (c)).

**Removed:** `signIn.notice.age` (Q5).

**Data note (Y):** the terms version and acceptance time are stored server-side (ruling 33: T4, owner (c)); how they travel is FY-5. B1 uses the fake SignInPort and records nothing.

## I. Component inventory

| Component | Mark |
|---|---|
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on Y (`components/Well/Well.tsx`) |
| BrandMark | F10, new (P12) |
| GoogleSignInButton (image-only, no ActivityIndicator), AppleSignInSlot (renders nothing on Android) | F10, new |
| TextField (numeric) | F10, new (G8-3) |
| Checkbox (Y) | F10, new: tokens `checkbox.box` = `icon.m`, keyline `input.field.keyline`, radius `radius.xs` (LB adds them) |
| Icon `check` (Y) | F10, new glyph in DT-10 |
| Button (ink, secondary), LegalLinks, Link, ReservedSlot, InlineNotice, ProgressText, Heading, VoiceText, Text, ScreenFrame, Announcer | F10, new |
| AgePage, AgeBlockedPage, SignInPage, `ageInput.ts`, `signInModel.ts` | new, page |

## P. Hardest plate placement per face
None, on both faces: plain ground with no field. Contrast is measured on the ground and surface tokens. Predicted: `text.secondary` on the ground is 7.1 (dark) and 7.6 (light); the input keyline on the ground is 4.1 (dark) and 3.6 (light), both at or above 3:1.

## Q. Capture list

**Age step:**
- **P11-A0** ask.empty ★.
- **P11-A1** ask.valid (Continue shown) ★.
- **P11-A2a / A2b / A2c** invalid month, year and future, Base.
- **P11-A3** IME open, `-D1@30`, `-D1`, `-L1`: Continue on the keyboard, the notice visible.
- **P11-A4** reasonNotice.sessionEnded ★ (alias P1-12).
- **P11-A5** reasonNotice.accountDeleted at budget, Base.
- **P11-A6** R slots at budget, `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text.
- **P11-A7** narrow320 with the IME open, Base.
- **P11-A8** large screen, both orientations, Base.
- **P11-A9** privacy.openFailed with the browser disabled (`pm disable-user`), Base.
- **P11-B0** blocked ★.
- **P11-B1** blocked.contactOpenFailed, Base.

**Sign-in:**
- **P11-01** idle.firstRun (unticked, hint) ★, plus `@28`.
- **P11-01b (Y)** idle.ticked ★.
- **P11-02** idle.reason sessionEnded ★; **P11-02b** accountDeleted, Base.
- **P11-03** busy ★; **P11-04** error.network ★.
- **P11-05 to P11-08** playServices, noEmail, rateLimited (with minutes) and server, Base.
- **P11-08b** rejected and generic, Base.
- **P11-08c** timeout → network, a filmstrip on the fake clock.
- **(Y) P11-08d** rateLimitedLater, Base.
- **P11-09** privacy.openFailed ★, from a real failure. **(Y) P11-09b** terms.openFailed, Base.
- **P11-10** R slots at budget, `-D2`, `-L2`, plus `-DR` at 2.0 (the tallest state).
- **P11-11** narrow320, Base; **P11-12** large screen, both orientations, Base.
- **P11-13** TalkBack log of an error: one polite announcement, no alert role, focus on the button.
- **P11-14** image bounds at 1.0 and 2.0 (±0.5 dp), and pixel equality under RTL.
- **(Y) P11-15** the checkbox: unticked, ticked and focused, `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast.

**Filmstrips**, `-D1` and `-LM`:
- hint → Continue, including an edit storm in which no turn comes faster than the hold;
- (Y) tick → Google button and untick → hint, with a storm;
- ask → blocked;
- pass → signIn.

**TalkBack dumps** on A0, B0, 01 and 01b.

**jest:**
- QA-173 (zero writes and requests for a no-pass);
- the lab closure holds only the fake Age and SignIn ports;
- the RA-44 table;
- the `rateLimited` minutes table;
- (Y) the Google press is ignored while unticked, including during a held hide.

**G11P (phone only):** a real release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end.
