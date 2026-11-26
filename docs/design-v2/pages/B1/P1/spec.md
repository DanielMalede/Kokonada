# P1 · Shell, system states, the age step and the legal reader (spec.md v5, B1, at ffc07a83436946ab6869fdee4f29a8140199e360)

ONE JOB: Put every person in the right place inside one quiet, uncoloured frame: ask the one neutral question before anything else, and when the connection or the session fails, say so plainly and without blame.

Direction: Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal and follow the OS, with dark when the OS reports nothing (DEC-034). Every value is a token read through `useTokens()`. A number given here is that token's value, for the reader only.

## 0. Capture ID grammar (every capture list in B1 uses it)
- An ID names one state. Its suffix names one capture:
  - `-D1`: dark, font 1.0, full motion, LTR, API 34;
  - `-L1`: light, 1.0, full, LTR, API 34;
  - `-D2` and `-L2`: font 2.0;
  - `-DR`: dark, forced RTL (HE), 1.0;
  - `-LM`: light, reduced motion (still tier), 1.0;
  - `-DB`: dark, battery saver (low tier), 1.0.
- Base = `-D1`, `-L1`. ★ = Base + `-D2`, `-L2`, `-DR`, `-LM`, `-DB`. ⊕ adds `@28`, `@30` and `@36` to `-D1` and `-L1`.
- Every capture carries bounds in dp, contrast (foreground from the token value, background sampled inside the element's bounds), and the G11e manifest fields. Every `-D1` carries a TalkBack dump.
- **(R2, DEC-195 X-LTR A; architect P1-8)** LTR lab captures exist only once the lab's launch-argument direction (RA-48) lands as its own PR, before any G8d capture. The manifest records the `isRTL` and the tier that JS observed, and refuses a mismatch.
- **(R2b, RA-159)** A lab capture that drives the lifecycle through the fake port says so in its manifest (`lifecycle: fake`). It never stands in for a cutover G11e run on the real activity.

## 1. Boot routes (R2: P1 owns `age` and `ageBlocked`, DEC-195 P1-I B)
Routes show no chrome. The banner shows on `connect` and `main` only.

| Route | Shows |
|---|---|
| `boot` | P12's native splash while reading. While an end tears down: `boot.ending`, the ground alone, then after `feedback.progressDelay` (400 ms) one centred ProgressText `shell.ending`, announced politely once. (R2, RA-137) A v1-era record without a uid holds `boot` once, until /me answers or the deadline passes. |
| `age` | P1·AGE (§A below), `src/pages/P1/age/` |
| `ageBlocked` | P1·AGE's blocked state, lasting until the person leaves the screen (R2b, item 81) |
| `signIn` | P11 |
| `onboarding` | P10 |
| `connect` | P6; a lab PlaceholderPage until B3 |
| `main` | MainTabs |
| (R2b, DEC-194 items 88 and 89) `P1.legalDoc` | a modal, never a machine route: the LegalReader (§B), over whatever the machine resolves, including `age` and `signIn` with no session |

- **(R2, P1-K B; RA-132) The end notice is drawn by the age page from `route.notice`. BootFrame draws nothing; it is the ground only.**
  - Every end (logout, sessionEnded, accountDeleted) clears the age pass (item 67), so `age` is always the first route after an end.
  - A voluntary logout carries no notice. Precedence: accountDeleted, then loggedOut, then sessionEnded.
  - (R2b, item 81) A pre-sign-in exit clears the notice too. A return after it shows the age page with no notice.
- **Back:**
  - On `age`, `ageBlocked`, `signIn` and every root of `main`, back exits the app.
  - (R2b, item 81, RA-159) On the three pre-sign-in roots, back first dispatches `PRE_SIGNIN_EXIT{cause:'back'}`, and is never prevented.
  - A pushed screen pops; a modal dismisses.
  - (R2b) Back inside `P1.legalDoc` pops the reader and is not an exit.
- **(R2, DEC-195; architect P1-4) Late facts never re-route the running process.** A late record is discarded, and a late flag applies at the next launch.
- **Health Connect:** its onboarding intent never routes to P10.

### Session facts → what the shell shows (#309: `src/auth/authSession.ts:18-23`)

| Fact | Shell |
|---|---|
| A cold start, refresh `ok` | `main` |
| (R2, P1-N A) A cold start, refresh `unavailable`, any cause (transport, 429, 5xx, a throw) | `main` with the session kept, plus the `down` banner after the grace |
| A refresh `dead` (401) | `boot.ending`, then `age` with the `sessionEnded` notice |
| (R2, RA-137) /me returns an id different from the stored uid | the dead path: `boot.ending`, then `age` with `sessionEnded` |
| `cleared` (a voluntary logout) | `boot.ending`, then `age`, with no notice |
| `accountDeleted` (a 2xx DELETE) | `boot.ending`, then `age` with the `accountDeleted` notice |
| (R2b, item 81, RA-159) A pre-sign-in exit: back or Close on a pre-sign-in root, or the app going to the background with or without the reader over it (a configuration recreation counts, F-EXIT A) | on return, `age` unasked: empty fields, the box unticked, no notice. While the Google step is in flight, a background exit is deferred until it settles. |
| The socket drops while a session is live | `reconnecting` after the grace, then `backOnline` or `down` |

## 2. Anatomy of `main`

| Zone | Component | Size (tokens) | Rules |
|---|---|---|---|
| Top row | TopBar (root) + Avatar | `topBar.height` 56 + the top inset | Transparent: no fill, title or hairline. The Avatar sits at the end; the disc (`avatar.size` 36) sits on the end gutter, and its `avatar.target` 48 overhangs by 6. |
| Content | the routed page | flex | Laid out between the chrome rects. A field page's field runs full-bleed beneath the chrome (X-3). |
| Notice slot | ConnectionBanner, or the readings InlineNotice | 0, or `row.min` 56 with 8 above and below | In the layout flow; one at a time; the banner wins. |
| Strip slot (X-2) | NowPlayingStrip (B2, G8-6) | 0, or `row.twoLine` 72 | (R2, P1-L B; RA-131; compliance P1-C1) It shows on every main-group screen (tabs, pushed and modal) unless the route sets `showsNowPlaying`. (R2, architect P1-5) The injected `ShellPorts.nowPlaying.Strip` owns its presence; ChromeHost reads only its laid-out height. (R2, compliance P1-C4) P1 defines the slot only; the tap and the link-back are B2 G8-6's. The lab shows a ReservedSlot of 72 tagged "RESERVED · not final". (R2b) Over `main`, `P1.legalDoc` is a main-group modal, so the strip sits at its bottom, below the document and never over it. Over the pre-sign-in roots there is no strip. |
| Nav | NavBar + 3 NavItems | `nav.height` 64 + the bottom inset | Tabs only. Bare: each item is a 24 icon, a 4 gap, the `ui.nav` label and a dot zone of 8. Active: `nav.activeLabel`, weight 600, a 4 dp dot. Inactive: `nav.inactive`, weight 500. |

- **The bottom stack**, top to bottom: notice slot, strip slot, nav. They are contiguous; the nav never moves.
- **On a pushed or modal screen,** the stack is notice then strip, and the strip sits at the bottom above the inset.
- **Chrome rects (X-3):** `useChromeRects()` returns the top row, the notice, and nav ∪ strip (or the strip alone on a pushed or modal screen).
  - Each rect is as wide as the window.
  - During a reflow, a rect is the union of its start and end rects.
  - Rects update in the same layout frame as a change of font scale, rotation or insets.
  - Quiet-slot map for field pages: top row 0, nav ∪ strip 2, notice 5.
- **TopBar variants:**
  - pushed: a back IconButton at the start (mirrored in RTL), then a `ui.title`, start-aligned;
  - modal: the title at the start, a close IconButton at the end.
- **Avatar:**
  - pending: the `person` glyph (`icon.s` 20, `text.secondary`) in an `avatar.fill` disc with a 1 dp `line.control` ring;
  - ready: the monogram crossfades in (`ui.label`, weight 500, `text.primary`, no font scaling, decorative);
  - a name with no usable letter keeps the glyph;
  - never a photo;
  - label "Your profile", role button.
- **Monogram (RA-23), with no Intl.Segmenter:**
  1. NFC-normalise.
  2. Drop the bidi controls and whitespace.
  3. Take the first letter or digit, with its following combining marks, upper-cased if it has case.
  4. If none exists, show the person glyph.

## 3. Shell states (each designed in both faces, at every font scale from 1.0 to 2.0)

| State | What shows | Copy |
|---|---|---|
| main.session, main.body, main.archive | the active item; PlaceholderPage in the lab | `shell.nav.*` |
| profilePending → profileReady | glyph → monogram | `shell.nav.you` |
| profileNoLetter | the glyph stays | the same |
| (R2, P1-N A) down | banner: notice glyph, text, "Try again", for every cause | `shell.unreachable.title`, `shell.offline.body`, `shell.offline.retry` |
| (R2) down.coldStart | main, plus the down banner after the grace | as down |
| reconnecting | banner: ProgressText; no action | `shell.reconnecting` |
| backOnline | hidden after the hold; only after a down banner was visible | `shell.backOnline` |
| retryFailed | back to down, with one polite announcement | `shell.unreachable.still` |
| (R2, RA-136) retry.insideHold | "Try again" pressed inside the hold → retryFailed with no request | `shell.unreachable.still` |
| (R2, RA-136) stormCap | down, plus one /me probe; the cap never ends a session | as down |
| readingsNotice | InlineNotice (info) with dismiss; once per window; only while the health lane is open | `shell.notice.readingsRejected`, `.dismiss` |
| (R2) strip.tab, strip.pushed, strip.modal, strip.hidden (`showsNowPlaying`), strip.absent | the slot at 72, or 0; with the banner, the notice sits above the strip | — |
| pageError.tab | ErrorState fills the content; TopBar, strip and nav stay | `shell.error.title`, `.retry` |
| pageError.modal / pageError.pushed | a full-page ErrorState: "Try again" (ink) and "Close" (text) | + `shell.error.close` |
| rootError | the splash hides first, then a full-screen ErrorState on the ground with no chrome | `shell.error.title`, `.retry` |
| boot.ending | ground only; after 400 ms a centred ProgressText | `shell.ending` |
| link | no UI. An `error=` link on main shows an InlineNotice until P6 exists. | `shell.link.notConnected` |
| narrow320 / large | the column; on ≥ 600 dp all chrome aligns to `content.maxWidth` 560 | — |

- **(R2, RA-135; QA-121, RA-24)** No `Error.message` is ever rendered or logged. ErrorState shows catalog copy only.
- **The banner** changes state at most once per hold. It is ink only (DSN-020). (R2b) It never shows over the reader.
- **ErrorState:** the notice glyph (`icon.m` 24, `text.secondary`), 16, then the title in `ui.title`, centred and one line at 1.0, keeping its alignment as it wraps (L7). Actions sit at the bottom.
- **Font 2.0:** nav labels wrap and the nav grows; the strip grows; the avatar stays fixed.
- **RTL:** the avatar on the left; the nav order mirrored; in a notice, the glyph on the right and the action on the left.

## A. P1·AGE, the pre-sign-in age step (R2: moved from P11, DEC-195 P1-I B)

**When it shows:**
- no active session → `age` (every end clears the pass, item 67);
- **(R2, item 66; RA-140; REG-P1-G5-2) a pass** → `signIn`. It sets `age:'passed'` in process memory only, with 0 KV writes, 0 Keychain writes and 0 requests. At SIGNED_IN it goes into the one session record. Process death asks again.
- **(R2b, item 81; RA-159) leaving resets.**
  - Back, Close, or the app going to the background on `age`, `ageBlocked` or `signIn` dispatches `PRE_SIGNIN_EXIT`. The person is asked again on return.
  - A block therefore lasts until the person leaves the screen, not until the process ends.
  - Opening the reader is not leaving (invariant 17).
- **(R2, item 69)** The account copy is recorded only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4.
- **(R2b, items 80 and 83)** While it is on, the in-memory attestation also carries the age consent's `{version, language, hash}`, where `language` is the catalog this page rendered. The device keeps only `{over16, on}`.
- **a no-pass** → `ageBlocked`, with nothing stored. **(R2, item 68)** The boundary month blocks.

**Frame:** plain ground; no field, no AI line, no chrome, no banner, no Skip. A ScrollView between an empty top row (56) and a fixed bottom Well. No autofocus.

### A.1 Layout, ask state (start-aligned)
1. The empty top row.
2. (R2, P1-K B) The end notice, drawn from `route.notice` when present: an InlineNotice (info, ink only), as wide as the column, then 24. Without it, 32.
3. `age.title` (R): `ui.display`, weight 300, `text.primary`, header.
4. 16, then `age.notice` (R): `ui.legal`, `text.secondary`.
5. (R2, item 78) 8, then `age.controller` (R): `ui.legal`, `text.secondary`, carrying ⟦controller⟧ and ⟦privacy contact⟧. (R2b) The line is `selectable` plain text: the address can be copied, but it is never a link and never underlined.
6. 8, then the privacy row: LegalLinks with the bound `PRIVACY_POLICY_LABEL` (Hebrew twin on the held branch, item 73).
   - `ui.body`, `text.primary`, underlined, a row of at least 48.
   - **(R2b, DEC-194 items 88 and 89)** It calls `ShellPorts.links.openLegalDoc('privacy')`, which opens `P1.legalDoc` over this mounted page. It never calls `openURL`.
   - The accessibility hint is the new `legal.reader.hint` (R, held branch), never `PRIVACY_POLICY_HINT`.
   - It cannot fail to open, so there is no open-failed line.
   - (R2b, compliance OQ-6) At 1.0 it sits above the fields and the consent row, and at 2.0 it scrolls into view before Continue.
7. 24, then the date row, 16 between the fields:
   - Month: the label `age.field.month` (R2: charter key), 8, then a TextField at least 96 wide;
   - Year: the label `age.field.year`, then a TextField at least 144 wide.
8. 8, then the invalid line when present: the notice glyph (`icon.xs` 16, `text.primary`), 8, `ui.body`, `text.primary`. Its row is reserved while a field is focused.
9. **(R2, item 79) 16, then the consent row:** the Checkbox plus `age.consent.label` (R), `ui.body`, `text.primary`.
   - The whole row is one target of at least 48.
   - Box: 24 (`icon.m`), a keyline of 1.5 in `input.keyline`, radius `radius.xs` 6, `input.fill`. Checked: filled `text.primary` with the `check` glyph in `text.onInk`.
   - **(R2b, P1-O conditions; regulatory position)** The row is a horizontal pair: the box at the start, then 12 (`space.s`), then the label at flex 1.
     - The box is top-aligned to the label's first line, offset by (`ui.body` line height − 24) ÷ 2, computed from the type token and never a literal.
     - At every font scale the label wraps beside the box and never under it, and the box is never pushed to another line.
     - The row sits after the notice and the controller line it rests on.
   - Never pre-ticked. Page memory only; cleared on submit and on unmount, and (R2b, item 81) on a pre-sign-in exit.
   - (R2b, item 82) It is tickable in the lab and at G11P. The slot shows only §0.3's status marking, never "not in force".
   - Ink only, never tinted: a legal surface.
10. **The bottom Well** (host `'button'`, `hintAlign 'start'`), min `well.height` 56, then 24 plus the inset. It rides on the keyboard (F5).
    - (R2) Until the date is valid and the box is ticked: `age.hint`.
    - Then: Continue (`age.continue`), Button ink, as wide as the column, 56.
    - The Well changes state at most once per `well.hold` (400 ms). A press during a held hide is re-checked by the page: valid date and ticked box, or nothing happens. (R2b, RA-154) `consented` is read from the box at press time, never from the Well.

### A.2 Fields
- `input.fill`; a keyline of `input.field.keyline` 1.5 in `input.keyline`; radius `input.field.radius` 14; min height 56; padding 16.
- Focused: a 2 dp keyline in `focus`. Invalid: the keyline is unchanged; words and the glyph carry the state.
- Digits in `ui.title`, tabular, LTR-isolated, start-aligned. No placeholder, example or default.
- The number pad; the month takes at most 2 digits and the year 4.
- `ageInput.ts`: `\p{Nd}` digits are normalised to ASCII, input is trimmed, and other characters are dropped (RA-44).
- IME: "next" on the month. "done" on the year submits only when the date is valid and the box is ticked; with an invalid date it shows the invalid line; with the box unticked it only closes the keyboard.
- No auto-advance. Autofill and autocorrect off. Values stay in page memory, are cleared on submit, on unmount and (R2b) on a pre-sign-in exit, and are never logged.
- (R2b) Opening the reader blurs the focused field, and the keyboard closes. On return no field is refocused, and the values, the tick and the invalid line are unchanged.

### A.3 Validation
A field is judged on blur or at its full length, never while it is partial. One invalid line shows at a time (FY-2: three lines, one per `ageGate` result).

| Input | Line |
|---|---|
| a month outside 1–12 | `age.invalid.month` |
| a year that is not 4 digits, or outside `yearBounds()` | `age.invalid.year` |
| a month and year after the current month | `age.invalid.future` |

- **(R2, REG P11-2) `yearBounds()`:** max = the current year from the trusted clock (floored at the build date and capped at that floor plus 3 years); min = that year − 120. Neither depends on the threshold. Pin: changing the threshold leaves `yearBounds()` unchanged.

### A.4 Blocked state (`ageBlocked`), in place and identical in look
1. The empty top row, 32.
2. `age.blocked.title` (R): `ui.display`, header. Focus moves here.
3. 16, then `age.blocked.body` (R): `ui.body`, `text.secondary`.
4. 24, then **(R2b, item 81 amends item 76's line; RA-159)** `age.blocked.mistake` (R): `ui.body`, `text.secondary`.
   - Its intent: if the answer was a mistake, leaving this screen and coming back asks again, because nothing was kept.
   - The R wording is open. It must be true on every Android level the app ships to: back, Close and the app going to the background all reset (P1-X1 to P1-X3).
5. 8, then the contact Link: the bound constant `legal.privacyContact`.
   - **(R2, compliance P11-C7)** It is opened as the bare constant: no query, subject or body, and nothing entered or identifying appended. A jest pin checks the exact string passed to `openURL`.
   - If opening fails, the printed address is selectable.
   - (R2b, item 81) Opening it puts the app in the background, so a return asks again. That is the leaving the mistake line describes, and the page draws nothing extra for it.
6. The fixed bottom: Close (`age.blocked.close`), Button secondary, as wide as the column, 56.
   - (R2b) It dispatches `PRE_SIGNIN_EXIT{cause:'close'}`, then does exactly what back does: it exits the app.

**Never on the blocked state:** a retry control, "change your answer", a threshold, "yet", the word account, a timer, an icon, or the entered values.

**L13 and DSN-048, amended by owner ruling (R2, item 76; R2b, item 81):** a blocked outcome may say that leaving and coming back asks again. It still never names or hints at the threshold.

**(R2b, RA-144, RA-159; F-EXIT A) Remount and recreation:**
- A JS remount of the page while blocked stays blocked.
- A configuration recreation (font scale or locale changed by the OS) passes through the background and asks again.
- `am force-stop` asks again.

**(R2b) A return after an exit draws nothing new.** The age page shows as on first run: no "you were reset" line, no notice and no motion of its own beyond §4's first frame.

### A.5 (R2b, item 83; DEC-194 item 87) The hashed text is rendered verbatim
- `age.notice`, `age.controller` (with its bound constants resolved) and `age.consent.label` are drawn exactly as their catalog strings for the rendered language. They are the text the consent hash covers (P11 C7).
- They are never truncated, and never given `numberOfLines`, `adjustsFontSizeToFit`, `maxFontSizeMultiplier` or a text transform.
- No component adds, joins or re-punctuates any part of them. The " · " separator in the controller line is part of the catalog string, not drawn by a component.
- The age page passes the catalog language it rendered in `submit`, never the device setting.

## B. (R2b, DEC-194 items 88 and 89) The legal reader, `P1.legalDoc{doc:'privacy'|'terms'}` and the F10 `LegalReader`

**Job:** show the approved privacy policy or terms of use, bundled in the build, in the catalog language the opening page rendered, without leaving the app. It is one reader, shared by P1, P11, P9 and P14 through `ShellPorts.links.openLegalDoc(doc)`.

**Frame:** a modal over the mounted screen (the screen underneath keeps its state). Plain ground; no field, no tint, no banner. It is a legal surface, so it is ink only and never tinted.

### B.1 Anatomy, top to bottom
1. **TopBar, modal variant:**
   - `topBar.height` 56 + the top inset, with an opaque ground fill;
   - the document's own title (from the document, R) in `ui.title`, header, start-aligned, wrapping at 2.0;
   - a close IconButton at the end (`icon.m` 24 in a 48 target), labelled `legal.reader.close`;
   - (R2b) once the content has scrolled, a 1 dp `line.control` hairline under the TopBar. None at the top of the document.
2. **The lab marker, lab only:** a ReservedSlot tag "SAMPLE · not the policy" (the reservedPlace kind, ink only), as wide as the column, then 16. The string lives in `sampleLegalDoc.ts` and never enters a catalog.
3. **The meta block**, 24 below the TopBar (or below the tag):
   - `legal.reader.version` (ICU: version and the document's own preformatted date label), `ui.legal`, `text.secondary`;
   - 4, then `legal.reader.online` with the hosted address, `ui.legal`, `text.secondary`.
   - The address is `selectable`, LTR-isolated, never underlined and never pressable.
4. 32, then **the document body**, column `content.maxWidth` 560, gutters as the page grid:
   - **Section heading:** `ui.title`, weight 500, `text.primary`, header role; `reader.headingGapAbove` 32 above (0 for the first), `reader.headingGapBelow` 8 below.
   - **Paragraph:** `ui.body`, `text.primary`, `selectable`; `reader.paragraphGap` 16 between.
   - **List:** each item is a row, with the marker ("•", or the item's number, in `ui.body`, `text.secondary`) in a hanging column of `reader.listIndent` 24, then the text at flex 1. The gap between items is 8.
   - **Addresses and URLs inside the text:** plain `selectable` text, LTR-isolated within RTL. They are never underlined, coloured or pressable, so nothing looks tappable that is not.
5. The end: 24 plus the bottom inset; over `main`, the strip slot (§2) below.

### B.2 Rules
- **Source:** the bundled module for `doc` and the rendered language (`src/legal/documents/**`). It makes no request, uses no WebView, Custom Tab or `Linking`, and has no loading state and no spinner. Offline renders the same pixels.
- **Never:**
  - a tappable link inside the document;
  - a tint;
  - the banner;
  - a "loading" or "error" state;
  - a truncated line;
  - `maxFontSizeMultiplier`.
- **Missing document:** no state is designed. Every `LegalDocName` × language resolving is a build-time jest pin, and the RA-121 and RA-158 gate keeps the route out of navigation until the held branch supplies the real documents.
- **Selection:** the system selection handles and highlight take the `focus` token, never an emotion hue.
- **Back and Close** pop to the same mounted screen, pixel-equal (invariant 17). Focus returns to the link that opened the reader.
- **The app going to the background** while the reader is open over a pre-sign-in root is an exit (§A). The return lands on `age` unasked, without the reader.
- **Large screens:** the 560 column, centred. **RTL:** Hebrew documents right-aligned; the list markers on the right; the close button on the left; addresses LTR-isolated.
- **Font 2.0:** everything reflows and scrolls; the TopBar title wraps and the TopBar grows.

### B.3 States

| State | What shows |
|---|---|
| reader.privacy, reader.terms | top of the document, EN and HE |
| reader.scrolled | the hairline under the TopBar |
| reader.end | the last block above the inset (and the strip over `main`) |
| reader.font2 | full reflow |
| reader.rtl / reader.ltr | as B.2 |
| reader.offline | identical to reader.privacy |
| reader.select | a long-press selects an address; 0 `openURL` calls, no navigation |
| reader.close | back and Close pop; the opener is pixel-equal and refocused |
| reader.background (pre-sign-in) | the exit; the return is `age` unasked |
| reader.overMain | from P9 or P14, with the strip at the bottom |

## 4. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Route between roots | native fade at `motion.respond` (350 ms) where the platform honours it; the capture records which | none |
| Tab switch | instant | instant |
| Banner, notice or strip, in or out | height reflow + opacity over `motion.respond`; the quiet band covers the union of the rects | instant reflow + `motion.fadeReduced` 150 ms |
| NavItem becomes active | weight switch; dot fades over `motion.respond` | instant |
| Monogram, ErrorState, boot.ending ProgressText | fade over `motion.respond` | 150 ms |
| Age first frame (R2b: also after a pre-sign-in exit) | content fades in over `motion.respond` as the splash leaves, or on return | instant |
| Age Well: hint ↔ Continue | crossfade over `motion.respond`, with the 400 ms hold | 150 ms, with the same hold |
| Age invalid line | fade over `motion.respond` | 150 ms |
| (R2) Checkbox tick | fill and check fade over `motion.press` (100 ms) | instant |
| Ask → blocked | crossfade in place over `motion.settle` (600 ms) | 150 ms |
| End notice | arrives with the age page; no fade of its own | the same |
| (R2b) Reader open / close | the reader fades in and out over `motion.respond`; the screen underneath does not move | `motion.fadeReduced` 150 ms |
| (R2b) Reader hairline | fades over `motion.press` | instant |

## 5. Haptics

| Moment | Haptic |
|---|---|
| any (nav, buttons, retry, tick, Continue, Close, the reader) | none (`haptics.nav`, `haptics.press` and `haptics.consent` are empty in Abyss) |

## 6. Accessibility

| Item | Rule |
|---|---|
| Order on main | Avatar ("Your profile", button) → content → notice → strip → nav |
| Nav | a tablist; each item is a tab with a selected state |
| Banner | polite; one announcement per transition, at most one per 5 s, with the final state announced at the window's end only if it differs; never the alert role; the action is a button |
| "Connected again." | announced only after a down banner was visible (RA-17) |
| ErrorState | focus moves to its title |
| Age ask order | end notice → title (header) → notice → controller line → privacy link (link role; hint `legal.reader.hint`) → Month → Year → invalid line → (R2) consent checkbox (role checkbox, checked state; the label is its name) → hint or Continue |
| Age blocked order | title (focus) → body → mistake line → contact → Close |
| Age fields | named by their visible labels; the invalid line is polite and announced once per change; focus stays in the field |
| (R2b) Reader order | title (header; focus moves here on open) → Close → version → online address → the body, each section heading a header so TalkBack moves heading by heading → list items as list members |
| (R2b) Reader close | focus returns to the link that opened it |
| Never | the alert role, `Alert.alert`, an assertive region, a state colour, a time limit; (R2b) a link role inside the document |
| Targets | avatar 48; nav items a third of the width × 64; banner action 48; error buttons 56; strip ≥ 72; age fields 56; link rows 48; consent row 48; Continue and Close 56; (R2b) the reader's close 48 |
| Floor | WCAG 2.2 AA plus 48 dp targets; status messages announced without moving focus (4.1.3) |

## 7. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| shell.nav.session | Session | סשן |
| shell.nav.body | Body | גוף |
| shell.nav.archive | Archive | ארכיון |
| shell.nav.you | Your profile | הפרופיל שלך |
| shell.unreachable.title | Kokonada can't be reached right now. | אי אפשר להתחבר ל-Kokonada כרגע. |
| shell.unreachable.still | Still can't reach Kokonada. | עדיין אין חיבור ל-Kokonada. |
| shell.offline.body | Music needs a connection. | המוזיקה צריכה חיבור. |
| shell.offline.retry | Try again | לנסות שוב |
| shell.reconnecting | Reconnecting… | מתחברים מחדש… |
| shell.backOnline (R2, REG P1-5) | Connected again. | החיבור חזר. |
| shell.ending (R2: the architect adds it to charter §8) | Signing out… | מתנתקים… |
| shell.notice.readingsRejected | Some readings couldn't be used just now. | חלק מהמדידות לא נקלטו כרגע. |
| shell.notice.dismiss | Dismiss | סגירה |
| shell.notice.sessionEnded (R2, REG-P1-G5-3; item 72) | You've been signed out. | נותקת מ-Kokonada. |
| shell.error.title | This page didn't load. | הדף לא נטען. |
| shell.error.retry | Try again | לנסות שוב |
| shell.error.close | Close | סגירה |
| shell.link.notConnected | That connection wasn't completed. | החיבור לא הושלם. |
| shell.back | Back | חזרה |
| shell.modal.close | Close | סגירה |
| age.field.month (R2: charter key) | Month | חודש |
| age.field.year (R2: charter key) | Year | שנה |
| age.continue | Continue | המשך |
| age.hint (R2, G1) | Fill in month and year and tick the box to continue. | כדי להמשיך, יש למלא חודש ושנה ולסמן את התיבה. |
| age.invalid.month | Enter a month from 1 to 12. | יש להזין חודש בין 1 ל-12. |
| age.invalid.year (ICU) | Enter a year from {min} to {max}. | יש להזין שנה בין {min} ל-{max}. |
| age.invalid.future | Enter a month and year up to this month. | יש להזין חודש ושנה עד החודש הנוכחי. |
| age.blocked.close | Close | סגירה |
| legal.reader.close (R2b, item 88; charter §8) | Close | סגירה |
| legal.reader.version (R2b; ICU; proposed N, G1 confirms the class) | Version {version} · {date} | גרסה {version} · {date} |
| legal.reader.online (R2b; ICU; proposed N, G1 confirms the class; true once the hosted copy is published before the cutover, DEC-192 ruling 14) | Also online at {url} | זמין גם באינטרנט בכתובת {url} |

**Removed (R2, P1-N A):** `shell.offline.title`, `shell.offline.still`.

**R keys** (EN PROPOSALS, ReservedSlots in the batch; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 characters and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| shell.notice.accountDeleted (R2, REG P1-4; item 72 allows "account") | only what the deletion completed, after a 2xx (REG-217, OD-8) | Your account was deleted. | notice ui.body | 96 / 100 | 4 / 4 | 7 / 8 |
| age.title | one neutral question: no reason, number or threshold | When were you born? | ui.display | 32 / 32 | 2 / 2 | 3 / 4 |
| age.notice (R2, items 66, 69 and 71; REG P11-1; R2b, REG-P1-R2-4, item 83) | asked of everyone; the purpose "to check that Kokonada is open to you" (item 71); voluntariness (s.11); only a yes-or-no and today's date are kept, never the month or year; where, true for the recording-on build approved at M4 with the switch: on this phone and, after sign-in, on Kokonada's servers. Never the word "account" (charter §10, item 72). The result of not answering; no threshold hint. In the hash: any change bumps the age-consent version. If G5 adds the withdrawal clause (REG-P1-R2-5, item 84), the budget is reopened and P1-A6 re-captured. | Kokonada asks everyone this before sign-in, to check that Kokonada is open to you. Only a yes-or-no result and today's date are kept, never your month or year: on this phone and, once you sign in, on Kokonada's servers. You don't have to answer, but without an answer Kokonada can't be used. | ui.legal | 300 / 330 | 8 / 9 | 15 / 18 |
| age.controller (R2, item 78; R2b, item 83: in the hash) | who is responsible, and how to reach them | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧ | ui.legal | 110 / 120 | 3 / 4 | 6 / 7 |
| age.consent.label (R2, item 79; R2b, items 82 and 83: in the hash, tickable in the lab and at G11P; regulatory proposal adopted) | the separate, explicit consent to processing the answer for this check, resting on the notice above it; no threshold; no link | I agree that Kokonada uses my answer for this check and keeps the result as described above. | ui.body (300 dp beside the box) | 120 / 130 | 4 / 4 | 8 / 9 |
| age.blocked.title | calm and neutral: no "yet", no account, no threshold | Kokonada isn't available to you. | ui.display | 40 / 40 | 2 / 3 | 4 / 5 |
| age.blocked.body | nothing was kept (true only while QA-173 holds) | Nothing you entered was kept. | ui.body | 60 / 66 | 2 / 2 | 4 / 5 |
| age.blocked.mistake (R2, item 76; R2b, item 81, RA-159) | if the answer was a mistake, leaving this screen and coming back asks again, since nothing was kept; true on every Android level shipped (back, Close and background all reset); no threshold | open (R wording left open; the regulatory-researcher drafts) | ui.body | 100 / 110 | 3 / 4 | 6 / 7 |
| legal.reader.hint (R2b, items 88 and 89; held branch, J18, (c)) | the v2 accessibility hint on the privacy and terms links: the document opens inside Kokonada. It replaces the false "Opens in your browser" on v2 surfaces; v1 keeps `PRIVACY_POLICY_HINT` until the cutover | Opens in Kokonada. | TalkBack hint | 40 / 44 | — | — |
| the documents `src/legal/documents/**` (R2b, items 88 and 89; held branch, J18, (c)) | the approved policy and terms, each with title, version, date label, hosted URL and blocks; arriving under the RA-121 gate | — (lab: the sample) | LegalReader | — | — | — |

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_URL`, `_LABEL`, with Hebrew twins (item 73). (R2b, items 88 and 89) On v2, `_URL` shows only as text inside the reader, and `_HINT` and `_OPEN_FAILED` are not used.
- `legal.privacyContact`, ⟦controller⟧.
- (R2, compliance P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, and `legalLinks.test.ts` pins the two equal.
- (R2b, compliance R2-6) Carried: at the first Play upload, ⟦controller⟧ matches the Play developer account name (item 29).

**O1:** no page enters navigation while a regulated slot it renders shows anything but the approved text. (R2b) `P1.legalDoc` counts each bundled document as an R key under the same gate.

**(R2, REG P1-6; REG-206) Device keys P1 creates or purges** (the charter's list):
- the one session record (Keychain: tokens, uid, and the age pass `{over16, on}` after SIGNED_IN; R2b: never the consent version, language or hash);
- the MMKV key;
- the legacy JWT (purged);
- the onboarding keys `koko.onboarding.<uid>.seen` (P10).

## 8. Component inventory

| Component | Mark |
|---|---|
| NavBar, NavItem, TopBar, Avatar, ConnectionBanner, InlineNotice, StatusMark, ErrorState, ProgressText, Button, IconButton, Icon (DT-10 with `person` and `check`), ScreenFrame, Text, Heading, Announcer, ReservedSlot, TextField (numeric), Checkbox (tokens `checkbox.*`, owed by LB), LegalLinks, Link | F10, new |
| (R2b, items 88 and 89) LegalReader (tokens `reader.*`, owed by LB; its own additive F10 PR before any B1 G8; designer review under J9) | F10, new |
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BootFrame (ground only), ChromeHost + `useChromeRects()`, StripSlot, PageErrorBoundary, AgePage, AgeBlockedPage, `ageInput.ts`, (R2b) `LegalDocRoute.tsx` | new, page (`src/pages/P1/`) |
| NowPlayingStrip | F10, B2 G8-6 (slot only) |
| PlaceholderPage, ground stand-in for P1-22, (R2b) `sampleLegalDoc.ts` | lab only (`src/design/lab/pages/P1/`, X1-B) |

**Ledger:**
- `shell.strip.min` = `row.twoLine`;
- `reserved.hatch` (lab only);
- (R2b) `reader.headingGapAbove` = 32, `reader.headingGapBelow` = 8, `reader.paragraphGap` = 16, `reader.listIndent` = 24 and `reader.measure` = `content.maxWidth`, each an alias of an existing space token, owed by LB.

## 9. Hardest plate placement per face
**(R2, DEC-195 P1-P B)** None. P1 proves the published rects over a ground stand-in, plus a jest pin. The field-inside-the-bands pass belongs to the field pages (P2, and P10 for its own slots). Every P1 state, the reader included, is measured on the ground and surface tokens per face.

## 10. Capture list (§0 grammar)

**Shell:**
- **P1-01** main.session ★⊕: 3-button nav on API 30, gesture nav on 34, forced edge-to-edge on 36.
- **P1-02** main.body Base; **P1-03** main.archive Base; **P1-04** profilePending Base.
- **(R2, RA-130) P1-05** down ★ (replaces offline). **P1-06** reconnecting Base. **P1-07** backOnline Base.
- **(R2) P1-08** down.coldStart ★ (merges the old P1-08 and P1-08b).
- **P1-09** readingsNotice ★.
- **P1-10** pageError.tab ★. **P1-11** pageError.modal Base. **(R2, RA-135) P1-11b** pageError.pushed Base.
- **P1-12:** an alias of P1-A4 (one capture, two IDs).
- **P1-12b:** an alias of P1-A5.
- **(R2, RA-139) P1-13** narrow320 with the down banner and its Try again shown, Base.
- **P1-14** large screen, both orientations, Base.
- **P1-15** route filmstrip age → signIn → onboarding → main, `-D1` and `-LM`.
- **P1-16** pushed TopBar Base; **P1-17** modal TopBar Base.
- **P1-18** the monogram, `-D1` and `-DR`, on the Hermes release build, with the RA-23 name table.
- **P1-19** bounds dumps at font 1.3 and 1.5 on P1-01 and P1-05.
- **(R2, RA-136) P1-20** announcement log: down → reconnecting → connected again → retryFailed, plus retry.insideHold (no request) and stormCap (down plus one /me probe).
- **P1-21** strip.tab ★, alone and with the down banner. **(R2, RA-131) P1-21b** strip.pushed Base. **P1-21c** strip.modal Base, with `useChromeRects().strip` clearance. **P1-21d** strip.hidden on a `showsNowPlaying` route, Base.
- **(R2, P1-P B; architect P1-6) P1-22** the chrome rects drawn over the ground stand-in:
  - `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, at 320 dp and at ≥ 600 dp;
  - the notice and the strip each present and absent;
  - a filmstrip of the notice entering;
  - plus the jest pin on the published rects.
- **(R2) P1-23** retired (merged into P1-05).
- **(R2, RA-139) P1-24** boot.ending: a filmstrip from the end to the age route, `-D1`, `-D2` and `-LM`.
- **P1-25** profileNoLetter Base.
- **P1-26** API 36 back logs on the lab's RootStack: push and pop, modal dismiss, root exit.
- **(R2, RA-135) P1-27** rootError Base: the splash hides first, then ErrorState.
- **(R2, RA-136) P1-28** retryFailed, `-D2` (the longest "still" string).
- **(R2, RA-138) P1-29** link (`shell.link.notConnected`) Base.

**Age step (R2: moved from P11; IDs renamed):**
- **P1-A0** ask.empty ★⊕ (R2, compliance P11-C6: `@36` with 3-button and gesture nav).
- **P1-A1** ask.valid, box unticked (hint) ★.
- **(R2; R2b, item 82: the box actually ticked) P1-A1b** ask.valid and ticked (Continue) ★.
- **P1-A2a / A2b / A2c** invalid month, year and future, Base.
- **P1-A3** IME open: `-D1@30`, `-D1`, `-L1`, `-D1@36` (3-button and gesture nav). Continue on the keyboard, the notice visible.
- **P1-A4** notice.sessionEnded ★.
- **P1-A5** notice.accountDeleted at budget, Base + `-D2`.
- **P1-A6** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest ask state; R2b: with the 120 / 130 consent label).
- **P1-A7** narrow320 with the IME open, Base.
- **P1-A8** large screen, both orientations, Base.
- **(R2b, items 88 and 89) P1-A9** retired: the privacy row cannot fail to open.
- **P1-A10** blocked ★.
- **P1-A11** blocked.contactOpenFailed, Base.
- **(R2; R2b, item 82) P1-A12** the consent checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast.
- **(R2b, RA-144, RA-159; F-EXIT A) P1-A13** revised: blocked survives a JS remount (the lab's remount control), Base filmstrip. The OS recreation and `am force-stop` cases are P1-X5 and the cutover's runs.
- **(R2b, item 81, RA-159) P1-A14** the pre-sign-in exit on the fake lifecycle port (manifest `lifecycle: fake`), `-D1` and `-LM` filmstrips:
  - ask ticked with the sessionEnded notice → background → return: empty, unticked, no notice;
  - blocked → Close → return: ask empty;
  - blocked → back → return: ask empty;
  - ask valid → reader open → background → return: ask empty, no reader.
- **(R2b, P1-O conditions) P1-A15** the consent row at 2.0, `-D2`, `-L2`, and `-DR` at 2.0: the label wraps beside the box and never under it, with bounds showing the box's top offset from the token.

**Legal reader (R2b, DEC-194 items 88 and 89; lab, the sample document):**
- **P1-R1** reader.privacy over the age ask, top of the document ★.
- **P1-R2** reader.scrolled with the hairline, Base.
- **P1-R3** reader.end, Base; plus reader.overMain with the strip at the bottom, Base.
- **P1-R4** reader.font2, `-D2`, `-L2`, `-DR` at 2.0.
- **P1-R5** the sample in HE (`-DR`) and in EN LTR (once X-LTR lands): list markers, addresses LTR-isolated.
- **P1-R6** reader.close: a filmstrip of ask (valid, ticked, with the sessionEnded notice) → open → back, and the same with Close. At 1.0 and 2.0, `-D1`, `-D2`, `-DR`. The ask frame after the return is pixel-equal to the frame before the press, and focus is on the privacy link.
- **P1-R7** a TalkBack log moving heading by heading, with focus on the title at open and on the opener at close.
- **P1-R8** reader.offline in airplane mode: pixel-equal to P1-R1 `-D1`.
- **P1-R9** reader.select: a long-press on an address, the selection in `focus`, and 0 `openURL` calls in the log, Base.
- **P1-R10** narrow320 and large screen, Base.
- **P1-R11** the lab marker "SAMPLE · not the policy" visible on every reader frame (it is asserted on P1-R1 to P1-R10).

**Filmstrips**, `-D1` and `-LM`:
- hint → Continue, including an edit and tick storm in which no turn comes faster than the hold;
- ask → blocked;
- pass → signIn;
- (R2b) reader open and close.

**TalkBack dumps** on P1-01, P1-A0, P1-A10 and (R2b) P1-R1.

**jest:**
- QA-173 (R2, RA-140): a pass and a block each make 0 KV writes, 0 Keychain writes, 0 requests and 0 log lines until SIGNED_IN (shadow.ageNoTrace: remount and isolateModules); every end reason clears the pass (RA-2).
  - (R2b, RA-159) The exit cases: back, Close and background each reset, and a background exit is deferred while `signInPending`, then applied at the outcome.
  - (R2b, item 88) The reader cases: 0 `openURL` calls and 0 lifecycle transitions; the fields, tick, age state and notice are unchanged.
- The RA-44 table.
- The `yearBounds` threshold-independence pin.
- The `openURL` exact-string pin on the contact.
- Continue cannot fire while the box is unticked, including during a held hide. The box is cleared on submit, on unmount and on an exit.
- (R2b) Close and hardware back (through the BackHandler fake) dispatch the exit. The privacy row calls `openLegalDoc` and never `openURL`.
- (R2b, RA-154) With recording on, the attestation carries the consent triple for the rendered language; with it off, none.
- (R2b, item 83; A.5) The rendered `age.notice`, `age.controller` and `age.consent.label` are byte-equal (NFC) to the catalog strings: no truncation props and no transform.
- (R2b, item 89) The reader's closure imports no network module and no `Linking`, and its document text renders no pressable. Every `LegalDocName` × language resolves.
- (R2b, RA-158) `shadow.regulatedSlots`, with its planted undeclared key and planted route.
- (R2, P1-L B) The composition-root test: every main-group route without `showsNowPlaying` mounts the strip while a track is loaded.
- (R2, X1-B) No `lab/` under `src/pages/`.
- (R2, compliance P1-C3; OPS-506) No release bundle built from `index.js` contains any `src/pages/**` module, proven on a planted import.

**Owed at the cutover's G11e, on the real activity (RA-14; listed in gates.json):**
- deep links (cold, warm, signed out, malformed; R2, RA-138: a link held through the age route for the same uid);
- `am kill` and a relaunch from Recents;
- an airplane-mode cold start with a session;
- a cold start past the access TTL;
- the P1-20 log from TalkBack's own output;
- keyevent 4 on API 36;
- (R2, RA-133) **P1-C1** a server-side family revoke mid-session: logcat shows one teardown and the health lane stopped;
- (R2, RA-133) **P1-C2** "Don't keep activities";
- **(R2b, RA-159, REG-P1-R2-2) P1-X1 to P1-X6**, the charter's six runs on API 30, 34 and 36, each started from the launcher with no force-stop. Each is NOT VERIFIED until it runs.
  - **P1-X1** block, Close, relaunch: asked again.
  - **P1-X2** pass, back on sign-in, relaunch: age, not sign-in.
  - **P1-X3** pass, Home, return: age.
  - **P1-X4** pass, the Google chooser, cancel: still sign-in.
  - **P1-X5** block, a `font_scale` change by adb: the outcome is recorded. F-EXIT A expects asked again, and the frame is judged for calm.
  - **P1-X6** pass, tick, open the terms and the policy (also in airplane mode), back: still sign-in with the tick, and no background transition in the log.

**G11P (phone only):**
- a deep link on the release build;
- predictive back;
- the 50-transition leak loop;
- a cold start of 1000 ms or less;
- (R2, RA-133) **P1-C3** a real network loss;
- the Google chooser after an involuntary end (P11's G11P item);
- (R2b, item 82) the age box ticked on the way to sign-in, with nothing recorded server-side before M4.
