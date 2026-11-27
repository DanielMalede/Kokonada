# P1 · Shell, system states, the age step and the legal reader (spec.md v6, B1, at 2ff1630469c46164d2d3ba22dbbce5e03f7fbb13)

ONE JOB: Put every person in the right place inside one quiet, uncoloured frame: ask the one neutral question before anything else, and when the connection or the session fails, say so plainly and without blame.

Direction: Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal and follow the OS, with dark when the OS reports nothing (DEC-034). Every value is a token read through `useTokens()`. A number given here is that token's value, for the reader only.

(R3) "(R3)" marks this round's changes, each beside the item or finding it answers. The round is limited to DEC-194 items 91–97 (item 98), with items 99 and 100 as the dispatch brief states them.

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
- **(R3, item 92)** A lab capture that drives the policy notice through `fakePolicyPort.ts` says so in its manifest (`policy: fake`).

## 1. Boot routes (R2: P1 owns `age` and `ageBlocked`, DEC-195 P1-I B)
Routes show no chrome. The banner shows on `connect` and `main` only.

| Route | Shows |
|---|---|
| `boot` | P12's native splash while reading. While an end tears down: `boot.ending`, the ground alone, then after `feedback.progressDelay` (400 ms) one centred ProgressText `shell.ending`, announced politely once. (R2, RA-137) A v1-era record without a uid holds `boot` once, until /me answers or the deadline passes. |
| `age` | P1·AGE (§A below), `src/pages/P1/age/`. (R3, item 95) Its notice place draws an end notice or the sign-in-incomplete line, never both. |
| `ageBlocked` | P1·AGE's blocked state, lasting until the person leaves the screen (R2b, item 81) |
| `signIn` | P11 |
| `onboarding` | P10 |
| `connect` | P6; a lab PlaceholderPage until B3 |
| `main` | MainTabs |
| (R2b, DEC-194 items 88 and 89) `P1.legalDoc` | a modal, never a machine route: the LegalReader (§B), over whatever the machine resolves, including `age` and `signIn` with no session. (R3, P1-R2-4) A reset of the age state closes it. |

- **(R2, P1-K B; RA-132) The end notice is drawn by the age page from `route.notice`. BootFrame draws nothing; it is the ground only.**
  - Every end (logout, sessionEnded, accountDeleted) clears the age pass (item 67), so `age` is always the first route after an end.
  - A voluntary logout carries no notice. Precedence: accountDeleted, then loggedOut, then sessionEnded.
  - (R2b, item 81) A pre-sign-in exit clears the notice too. A return after it shows the age page with no notice.
  - (R3, items 95 and 99; RA-166 hole 2) `route.notice` may also be `signInIncomplete`. The age page draws it in the same place (§A.1 item 2). It and an end notice never hold together.
- **Back:**
  - On `age`, `ageBlocked`, `signIn` and every root of `main`, back exits the app.
  - (R2b, item 81, RA-159) On the three pre-sign-in roots, back first dispatches `PRE_SIGNIN_EXIT{cause:'back'}`, and is never prevented.
  - (R3, RA-166 hole 6) Back on `signIn` while a sign-in is pending does the same and also abandons the attempt (F-ABANDON, chartered A). Back inside Google's chooser never reaches this listener: it is a cancel.
  - A pushed screen pops; a modal dismisses.
  - (R2b) Back inside `P1.legalDoc` pops the reader and is not an exit.
- **(R2, DEC-195; architect P1-4) Late facts never re-route the running process.** A late record is discarded, and a late flag applies at the next launch. (R3, item 92) The policy version is held in memory only, is never a machine fact and never routes.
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
| (R2b, item 81, RA-159) A pre-sign-in exit: back or Close on a pre-sign-in root, or the app going to the background with or without the reader over it (a configuration recreation counts, F-EXIT A) | on return, `age` unasked: empty fields, the box unticked, no notice. (R3, items 91 and 94; RA-166; this replaces the R2b deferral sentence) While the Google step is in flight, a background is deferred: never applied mid-step and never dropped. The settle decides, in the rows below. |
| (R3, items 91, 94, 95 and 99; RA-166, P1-D1, REG-P1-G5R2-1, P1-R2-1) The Google step settles without a sign-in: a cancel, an error of the Play services check (its dialog dismissed included), an error of the chooser (DEVELOPER_ERROR included), or a result with no idToken | `age`, unasked, whether or not a background was reported. Settled in the foreground: with the line `shell.notice.signInIncomplete`. Settled in the background: the plain question, no line. |
| (R3, item 94) The exchange fails after an account was chosen | still `signIn`, with P11's error and the pass kept. Only if a deferred background is still in force at the settle: `age`, unasked, no line. |
| (R3, RA-166 hole 3) IN_PROGRESS on a second press | nothing changes: still busy, the pass kept |
| (R3, RA-163, RA-167; DEC-196) The sign-in succeeds while the app is in the background | signed in; the route leaves for onboarding, connect or main, never `age` |
| (R3, RA-166 hole 6) Back on `signIn` while pending | the exit applies, the attempt is abandoned and the latch is free. A late 200 installs nothing (F-ABANDON A). |
| (R3, items 92, 96, 97 and 100; RA-168) The server's policy version, from `/me` or the exchange, is above the bundled one and above the dismissed one | `policyNotice` on `main` (§3). No route changes, and nothing waits for it. |
| The socket drops while a session is live | `reconnecting` after the grace, then `backOnline` or `down` |

## 2. Anatomy of `main`

| Zone | Component | Size (tokens) | Rules |
|---|---|---|---|
| Top row | TopBar (root) + Avatar | `topBar.height` 56 + the top inset | Transparent: no fill, title or hairline. The Avatar sits at the end; the disc (`avatar.size` 36) sits on the end gutter, and its `avatar.target` 48 overhangs by 6. |
| Content | the routed page | flex | Laid out between the chrome rects. A field page's field runs full-bleed beneath the chrome (X-3). |
| Notice slot | ConnectionBanner, the link notice, (R3, item 92) the policy notice, or the readings InlineNotice | 0, or at least `row.min` 56 with 8 above and below | In the layout flow; one at a time. (R3, RA-168) Precedence: the connection banner, then the link notice, then the policy notice, then the readings notice. A waiting one shows when the slot frees, after the hold. |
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
| (R3, items 92, 96, 97 and 100; RA-168, P1-D2, REG-P1-G5R2-2, P1-R2-2) policyNotice.hidden | nothing. This covers: no session; S equal to B; S lower than B; S absent, null or malformed; B null; the server unreachable; S not above the dismissed version; a first install on a current build | — |
| (R3) policyNotice.shown | the policy InlineNotice in the notice slot (anatomy below) | `shell.notice.policyChanged` (R), bound `PRIVACY_POLICY_URL`, `_LABEL`, `shell.notice.dismiss` |
| (R3) policyNotice.behindBanner | the connection banner (or the link notice) holds the slot; the policy notice waits and shows when the slot frees | as their own |
| (R3, item 96) policyNotice.dismissed | the notice leaves; it is not shown again for that version. A failed key write shows it again at the next launch. | — |
| (R3) policyNotice.relaunch | not dismissed, then a relaunch: shown again once S is known | as shown |
| (R3) policyNotice.offTabs | on a pushed or modal screen, and over the reader: not drawn; it waits and shows on return to a tab root | — |
| (R2) strip.tab, strip.pushed, strip.modal, strip.hidden (`showsNowPlaying`), strip.absent | the slot at 72, or 0; with the banner, the notice sits above the strip | — |
| pageError.tab | ErrorState fills the content; TopBar, strip and nav stay | `shell.error.title`, `.retry` |
| pageError.modal / pageError.pushed | a full-page ErrorState: "Try again" (ink) and "Close" (text) | + `shell.error.close` |
| rootError | the splash hides first, then a full-screen ErrorState on the ground with no chrome | `shell.error.title`, `.retry` |
| boot.ending | ground only; after 400 ms a centred ProgressText | `shell.ending` |
| link | no UI. An `error=` link on main shows an InlineNotice until P6 exists. | `shell.link.notConnected` |
| narrow320 / large | the column; on ≥ 600 dp all chrome aligns to `content.maxWidth` 560 | — |

- **(R2, RA-135; QA-121, RA-24)** No `Error.message` is ever rendered or logged. ErrorState shows catalog copy only.
- **The banner** changes state at most once per hold. It is ink only (DSN-020). (R2b) It never shows over the reader. (R3, RA-172) That holds over `main` while the connection is down.
- **ErrorState:** the notice glyph (`icon.m` 24, `text.secondary`), 16, then the title in `ui.title`, centred and one line at 1.0, keeping its alignment as it wraps (L7). Actions sit at the bottom.
- **Font 2.0:** nav labels wrap and the nav grows; the strip grows; the avatar stays fixed.
- **RTL:** the avatar on the left; the nav order mirrored; in a notice, the glyph on the right and the action on the left.

### 3.1 (R3, items 92, 96, 97 and 100) The policy notice
**Job:** tell a signed-in person once per policy version that the privacy policy changed, and where the current text is. It is a notice, never an acceptance, and it never blocks use.

- **Where:** the notice slot of the three tab roots of `main` only (item 100; F-97P A). Never on a pre-sign-in root, on `onboarding` or `connect`, on the splash, on a pushed or modal screen, or over the reader.
- **When:** once S is known, right after sign-in (from the exchange response) and at each later launch (from `/me`), until the person dismisses it. Nothing waits for S: no route, no splash hide and no boot deadline.
- **Anatomy** (InlineNotice, info kind, ink only, as wide as the column):
  1. The notice glyph (`icon.s` 20, `text.secondary`) at the start, top-aligned to the first line.
  2. 12 (`space.s`), then `shell.notice.policyChanged` (R): `ui.body`, `text.primary`, at flex 1. The address inside it is the bound `PRIVACY_POLICY_URL`, LTR-isolated, `selectable`, never underlined.
  3. 8, then the action row, aligned with the text:
     - at the start, a Link with the bound `PRIVACY_POLICY_LABEL` (Hebrew twin, item 73): `ui.body`, `text.primary`, underlined, a row of at least 48. It calls `openURL` with exactly `PRIVACY_POLICY_URL`, nothing appended (T2), pinned by jest. Its accessibility hint is the bound `PRIVACY_POLICY_HINT`, which is true here. It never opens the in-app reader, which holds the older text.
     - at the end, Dismiss (`shell.notice.dismiss`), a text button of at least 48.
     - At font 2.0, or when the two do not fit one row, they stack, each a row of 48, the link first.
  4. 8 above and below the notice, as the slot rule says.
- **A failed open:** nothing new is drawn. The address is already printed and selectable, so the notice is never a dead end.
- **Dismiss:** writes the per-account key (§7), then the notice leaves by the slot's motion. Focus moves to nothing; TalkBack focus falls to the next element.
- **Never:** a tint, the alert role, a modal, a scrim, focus taken from the page, a timer, wording that continuing accepts the policy, or a second showing for a dismissed version.
- **Lab:** the R slot is a ReservedSlot at budget on `fakePolicyPort.ts`, and the address is the sample's reserved example address, never the real hosted one (P1-D10).
- **Charter note:** the link's hint reuses `PRIVACY_POLICY_HINT`. Charter §8's Bound line says that hint is not used on v2; the architect amends it for this one place. The fallback is no link row: the address stays as selectable text and Dismiss stands alone.
- **Component note:** the two-action row is an additive prop of the F10 InlineNotice, owed before any B1 G8. No new component.

## A. P1·AGE, the pre-sign-in age step (R2: moved from P11, DEC-195 P1-I B)

**When it shows:**
- no active session → `age` (every end clears the pass, item 67);
- **(R2, item 66; RA-140; REG-P1-G5-2) a pass** → `signIn`. It sets `age:'passed'` in process memory only, with 0 KV writes, 0 Keychain writes and 0 requests. At SIGNED_IN it goes into the one session record. Process death asks again.
- **(R2b, item 81; RA-159) leaving resets.**
  - Back, Close, or the app going to the background on `age`, `ageBlocked` or `signIn` dispatches `PRE_SIGNIN_EXIT`. The person is asked again on return.
  - A block therefore lasts until the person leaves the screen, not until the process ends.
  - Opening the reader is not leaving (invariant 17).
- **(R3, items 91, 94, 95 and 99; RA-166) a Google step that settles without a sign-in resets.**
  - A cancel or an error of Google's own step returns the person here, unasked: empty fields and the box unticked.
  - Settled in the foreground, the page shows the line `shell.notice.signInIncomplete` above the question. One wording serves a cancel and an error (item 99; F-95E A).
  - Settled in the background, the page shows the plain question with no line.
  - An exchange failure does not come here: it stays on sign-in with its error (item 94).
- **(R3, P1-R2-4) every reset remounts.** The age screen is keyed by `ageEpoch`. A reset from `age` to `age` gives an empty, unticked page with no reader over it. The page reads no `AppState`.
- **(R2, item 69)** The account copy is recorded only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4.
- **(R2b, items 80 and 83)** While it is on, the in-memory attestation also carries the age consent's `{version, language, hash}`, where `language` is the catalog this page rendered. The device keeps only `{over16, on}`.
- **a no-pass** → `ageBlocked`, with nothing stored. **(R2, item 68)** The boundary month blocks.

**Frame:** plain ground; no field, no AI line, no chrome, no banner, no Skip. A ScrollView between an empty top row (56) and a fixed bottom Well. No autofocus.

### A.1 Layout, ask state (start-aligned)
1. The empty top row.
2. (R2, P1-K B) The notice place, drawn from `route.notice` when present: an InlineNotice (info, ink only), as wide as the column, then 24. Without it, 32.
   - An end notice: `shell.notice.sessionEnded` or `shell.notice.accountDeleted`.
   - (R3, items 95 and 99; RA-166 hole 2) The sign-in-incomplete line: `shell.notice.signInIncomplete`, in `ui.body`, `text.primary`, with the notice glyph. It has no action and no dismiss.
     - It shows for a cancel and for a Google-step error alike, and names no cause, no provider and no error kind.
     - The next pass, block or pre-sign-in exit clears it. Typing does not, and no timer does.
     - It is never part of the consent hash (A.5).
3. `age.title` (R): `ui.display`, weight 300, `text.primary`, header.
4. 16, then `age.notice` (R): `ui.legal`, `text.secondary`.
5. (R2, item 78) 8, then `age.controller` (R): `ui.legal`, `text.secondary`, carrying ⟦controller⟧ and ⟦privacy contact⟧. (R2b) The line is `selectable` plain text: the address can be copied, but it is never a link and never underlined. (R3, O-9 answered at G5) So the ask state has no contact row and no open-failed state.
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
   - Never pre-ticked. Page memory only; cleared on submit and on unmount, and (R2b, item 81) on a pre-sign-in exit. (R3) Also on every reset by the Google step, through the remount.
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
   - (R3, REG-P1-G5R2-5) A draft now stands in §7. It is true only once the cutover's runs P1-X1 and P1-X3 pass on every API level shipped.
5. 8, then the contact Link: the bound constant `legal.privacyContact`.
   - **(R2, compliance P11-C7)** It is opened as the bare constant: no query, subject or body, and nothing entered or identifying appended. A jest pin checks the exact string passed to `openURL`.
   - If opening fails, the printed address is selectable.
   - (R2b, item 81) Opening it puts the app in the background, so a return asks again. That is the leaving the mistake line describes, and the page draws nothing extra for it.
   - (R3, O-9) This is the only tappable contact before sign-in. A reset here loses nothing.
6. The fixed bottom: Close (`age.blocked.close`), Button secondary, as wide as the column, 56.
   - (R2b) It dispatches `PRE_SIGNIN_EXIT{cause:'close'}`, then does exactly what back does: it exits the app.

**Never on the blocked state:** a retry control, "change your answer", a threshold, "yet", the word account, a timer, an icon, or the entered values.

**L13 and DSN-048, amended by owner ruling (R2, item 76; R2b, item 81):** a blocked outcome may say that leaving and coming back asks again. It still never names or hints at the threshold.

**(R2b, RA-144, RA-159; F-EXIT A) Remount and recreation:**
- A JS remount of the page while blocked stays blocked.
- A configuration recreation (font scale or locale changed by the OS) passes through the background and asks again.
- `am force-stop` asks again.

**(R2b) A return after an exit draws nothing new.** The age page shows as on first run: no "you were reset" line, no notice and no motion of its own beyond §4's first frame.
- (R3, items 95 and 99) One exception, by ruling: after a Google step cancelled or failed in the foreground, the sign-in-incomplete line shows (A.1 item 2). A return after back, Close or a background still draws nothing new.

### A.5 (R2b, item 83; DEC-194 item 87) The hashed text is rendered verbatim
- `age.notice`, `age.controller` (with its bound constants resolved) and `age.consent.label` are drawn exactly as their catalog strings for the rendered language. They are the text the consent hash covers (P11 C7).
- They are never truncated, and never given `numberOfLines`, `adjustsFontSizeToFit`, `maxFontSizeMultiplier` or a text transform.
- No component adds, joins or re-punctuates any part of them. The " · " separator in the controller line is part of the catalog string, not drawn by a component.
- The age page passes the catalog language it rendered in `submit`, never the device setting.
- (R3, item 95) The sign-in-incomplete line and the end notices are not in the hash: they are not part of the consent text.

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
3. **The meta block**, 24 below the TopBar (or below the tag). (R3, item 97; REG-P1-G5R2-6) Its order is swapped, so the current-text line is the top line:
   - `legal.reader.online` (R) with the hosted address, `ui.legal`, `text.secondary`. It shows in every reader state, for both documents and both languages, and needs no request.
   - 4, then `legal.reader.version` (ICU: version and the document's own preformatted date label), `ui.legal`, `text.secondary`.
   - The address is `selectable`, LTR-isolated, never underlined and never pressable.
   - (R3, P1-R2-5) The address is not in the document. `LegalDocRoute.tsx` passes the bound `PRIVACY_POLICY_URL` or `TERMS_OF_USE_URL` to the reader as a prop. (R3, P1-D10) The lab sample passes a reserved example-domain address.
4. 32, then **the document body**, column `content.maxWidth` 560, gutters as the page grid:
   - **Section heading:** `ui.title`, weight 500, `text.primary`, header role; `reader.headingGapAbove` 32 above (0 for the first), `reader.headingGapBelow` 8 below.
   - **Paragraph:** `ui.body`, `text.primary`, `selectable`; `reader.paragraphGap` 16 between.
   - **List:** each item is a row, with the marker ("•", or the item's number, in `ui.body`, `text.secondary`) in a hanging column of `reader.listIndent` 24, then the text at flex 1. The gap between items is 8.
   - **Addresses and URLs inside the text:** plain `selectable` text, LTR-isolated within RTL. They are never underlined, coloured or pressable, so nothing looks tappable that is not.
5. The end: 24 plus the bottom inset; over `main`, the strip slot (§2) below.

### B.2 Rules
- **Source:** the bundled document for `doc` and the rendered language. (R3, P1-R2-3; this replaces the direct read of `src/legal/documents/**`) It reaches the reader through the injected `ShellPorts.links.resolveLegalDoc(doc, language)`. `LegalDocRoute.tsx` imports nothing under `src/legal/documents`; `src/app/**` binds the real documents and the lab binds `sampleLegalDoc.ts`.
- It makes no request, uses no WebView, Custom Tab or `Linking`, and has no loading state and no spinner. Offline renders the same pixels.
- **Never:**
  - a tappable link inside the document;
  - a tint;
  - the banner, (R3, RA-172) including over `main` while the connection is down;
  - (R3, item 92) the policy notice;
  - a "loading" or "error" state;
  - a truncated line;
  - `maxFontSizeMultiplier`;
  - (R3, P1-D5; CMP-122) voice-role text: the reader uses `ui.title`, `ui.body` and `ui.legal` only;
  - (R3, item 97) a top line that calls the bundled text the same as the online one.
- **Missing document:** no state is designed. (R3, P1-R2-3) In the batch, "every `LegalDocName` × language resolves" is pinned on the injected resolver's type; the pin on the real documents arrives with the held branch. The RA-121 and RA-158 gate keeps the route out of navigation until then.
- (R3, P1-D7) **Labelling:** the bundled privacy document's title contains "Privacy policy" and its Hebrew twin, pinned by jest on the held branch.
- **Selection:** the system selection handles and highlight take the `focus` token, never an emotion hue.
- **Back and Close** pop to the same mounted screen, pixel-equal (invariant 17). Focus returns to the link that opened the reader.
- **The app going to the background** while the reader is open over a pre-sign-in root is an exit (§A). The return lands on `age` unasked, without the reader.
- (R3, P1-R2-4) **Any reset of the age state closes the reader.** A change of `ageEpoch` pops it and remounts the age screen, so the result is an empty, unticked ask with no reader.
- **Large screens:** the 560 column, centred. **RTL:** Hebrew documents right-aligned; the list markers on the right; the close button on the left; addresses LTR-isolated.
- **Font 2.0:** everything reflows and scrolls; the TopBar title wraps and the TopBar grows.

### B.3 States

| State | What shows |
|---|---|
| reader.privacy, reader.terms | top of the document, EN and HE, (R3, item 97) with the current-text line first |
| reader.scrolled | the hairline under the TopBar |
| reader.end | the last block above the inset (and the strip over `main`) |
| reader.font2 | full reflow |
| reader.rtl / reader.ltr | as B.2 |
| reader.offline | identical to reader.privacy |
| reader.select | a long-press selects an address; 0 `openURL` calls, no navigation |
| reader.close | back and Close pop; the opener is pixel-equal and refocused |
| reader.background (pre-sign-in) | the exit; the return is `age` unasked |
| (R3, P1-R2-4) reader.reset | a reset while the reader is open over the ask: the reader is gone, the ask is empty and unticked |
| reader.overMain | from P9 or P14, with the strip at the bottom |
| (R3, RA-172) reader.overMain.down | the same while the connection is down: no banner |
| (R3, P1-D4; CMP-110) reader.edge36 | API 36, 3-button and gesture navigation: the title and Close clear the top inset; the last line clears the bottom inset |

## 4. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Route between roots | native fade at `motion.respond` (350 ms) where the platform honours it; the capture records which | none |
| Tab switch | instant | instant |
| Banner, notice or strip, in or out (R3: the policy notice included) | height reflow + opacity over `motion.respond`; the quiet band covers the union of the rects | instant reflow + `motion.fadeReduced` 150 ms |
| NavItem becomes active | weight switch; dot fades over `motion.respond` | instant |
| Monogram, ErrorState, boot.ending ProgressText | fade over `motion.respond` | 150 ms |
| Age first frame (R2b: also after a pre-sign-in exit; R3: also after a reset by the Google step) | content fades in over `motion.respond` as the splash leaves, or on return | instant |
| Age Well: hint ↔ Continue | crossfade over `motion.respond`, with the 400 ms hold | 150 ms, with the same hold |
| Age invalid line | fade over `motion.respond` | 150 ms |
| (R2) Checkbox tick | fill and check fade over `motion.press` (100 ms) | instant |
| Ask → blocked | crossfade in place over `motion.settle` (600 ms) | 150 ms |
| End notice, (R3, item 95) and the sign-in-incomplete line | arrives with the age page; no fade of its own | the same |
| (R2b) Reader open / close | the reader fades in and out over `motion.respond`; the screen underneath does not move | `motion.fadeReduced` 150 ms |
| (R2b) Reader hairline | fades over `motion.press` | instant |

## 5. Haptics

| Moment | Haptic |
|---|---|
| any (nav, buttons, retry, tick, Continue, Close, the reader, (R3) the policy notice) | none (`haptics.nav`, `haptics.press` and `haptics.consent` are empty in Abyss) |

## 6. Accessibility

| Item | Rule |
|---|---|
| Order on main | Avatar ("Your profile", button) → content → notice → strip → nav |
| Nav | a tablist; each item is a tab with a selected state |
| Banner | polite; one announcement per transition, at most one per 5 s, with the final state announced at the window's end only if it differs; never the alert role; the action is a button |
| "Connected again." | announced only after a down banner was visible (RA-17) |
| (R3, item 92) Policy notice | polite, announced once when it shows; focus is not moved. Order: the text → the privacy-policy link (link role; hint `PRIVACY_POLICY_HINT`) → Dismiss (button). Never the alert role. |
| ErrorState | focus moves to its title |
| Age ask order | end notice, or (R3, item 95) the sign-in-incomplete line → title (header) → notice → controller line → privacy link (link role; hint `legal.reader.hint`) → Month → Year → invalid line → (R2) consent checkbox (role checkbox, checked state; the label is its name) → hint or Continue |
| (R3, item 95) Sign-in-incomplete line | read first in order on arrival; announced politely once; no role beyond text |
| Age blocked order | title (focus) → body → mistake line → contact → Close |
| Age fields | named by their visible labels; the invalid line is polite and announced once per change; focus stays in the field |
| (R2b) Reader order | title (header; focus moves here on open) → Close → (R3) the current-text line with its address → version → the body, each section heading a header so TalkBack moves heading by heading → list items as list members |
| (R2b) Reader close | focus returns to the link that opened it |
| Never | the alert role, `Alert.alert`, an assertive region, a state colour, a time limit; (R2b) a link role inside the document |
| Targets | avatar 48; nav items a third of the width × 64; banner action 48; error buttons 56; strip ≥ 72; age fields 56; link rows 48; consent row 48; Continue and Close 56; (R2b) the reader's close 48; (R3) the policy notice's link 48 and Dismiss 48 |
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
| shell.ending (R3, P1-D3, P1-R2-7: cause-neutral, true after a logout and after an involuntary end; G1 confirms) | One moment… | רגע אחד… |
| shell.notice.readingsRejected | Some readings couldn't be used just now. | חלק מהמדידות לא נקלטו כרגע. |
| shell.notice.dismiss (R3, item 92: also the policy notice's dismiss) | Dismiss | סגירה |
| shell.notice.sessionEnded (R2, REG-P1-G5-3; item 72) | You've been signed out. | נותקת מ-Kokonada. |
| shell.notice.signInIncomplete (R3, items 95 and 99; RA-166 hole 2; proposed N, G5 confirms the class; budget EN ≤ 80, HE ≤ 80; 2 lines at 1.0 and 4 at 2.0) | Sign-in wasn't completed, so the question is shown again. | הכניסה לא הושלמה, ולכן השאלה מופיעה שוב. |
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
| legal.reader.version (R2b; ICU; R3, REG-P1-G5R2-6, P1-R2-6: class N confirmed, in charter §8) | Version {version} · {date} | גרסה {version} · {date} |

**(R3) The sign-in-incomplete line never uses:** the word "account", a hint at age or the threshold, a provider's name, a cause or an error kind (item 95; charter §10).

**Removed (R2, P1-N A):** `shell.offline.title`, `shell.offline.still`. **(R3, REG-P1-G5R2-6)** `legal.reader.online` leaves the N table: it is R, below.

**R keys** (EN PROPOSALS, ReservedSlots in the batch; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 characters and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| shell.notice.accountDeleted (R2, REG P1-4; item 72 allows "account") | only what the deletion completed, after a 2xx (REG-217, OD-8) | Your account was deleted. | notice ui.body | 96 / 100 | 4 / 4 | 7 / 8 |
| shell.notice.policyChanged (R3, items 92 and 96; REG-P1-G5R2-2; ICU: the address; J18, (c), M4) | only that the privacy policy changed, and the hosted address. Never that continuing accepts it; never what changed unless G5 finds the duty | Kokonada's privacy policy has changed. The current version is at {url}. | notice ui.body (beside the glyph) | 110 / 120 | 4 / 5 | 8 / 9 |
| age.title | one neutral question: no reason, number or threshold | When were you born? | ui.display | 32 / 32 | 2 / 2 | 3 / 4 |
| age.notice (R2, items 66, 69 and 71; REG P11-1; R2b, REG-P1-R2-4, item 83; R3, REG-P1-G5R2-3, -4, -7, P1-D8) | asked of everyone; the purpose "to check that the app is open to you", saying "the app" as item 71 rules; voluntariness (s.11) and the result of not answering; (R3) "only" scoped to the answer: from the answer, only a yes-or-no and today's date are kept, never the month or year; where, claiming no more than is true of the database provider (item 43); (R3, item 84) a short withdrawal clause that points to the policy. Never the word "account" (item 72); no threshold hint. (R3) Once recording is on, the consent record is also kept and is named in P11's `who`; the Data safety answers must match. In the hash: any change bumps the age-consent version. | Everyone is asked this, to check that the app is open to you. From your answer, only a yes-or-no and today's date are kept, never the month or year: on this phone and, after sign-in, also with Kokonada. Answering is your choice, but the app can't be used without it. To withdraw, see the privacy policy. | ui.legal | (R3) 320 / 350 | 9 / 10 | 16 / 19 |
| age.controller (R2, item 78; R2b, item 83: in the hash) | who is responsible, and how to reach them | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧ | ui.legal | 110 / 120 | 3 / 4 | 6 / 7 |
| age.consent.label (R2, item 79; R2b, items 82 and 83: in the hash, tickable in the lab and at G11P; regulatory proposal adopted) | the separate, explicit consent to processing the answer for this check, resting on the notice above it; no threshold; no link | I agree that Kokonada uses my answer for this check and keeps the result as described above. | ui.body (300 dp beside the box) | 120 / 130 | 4 / 4 | 8 / 9 |
| age.blocked.title | calm and neutral: no "yet", no account, no threshold | Kokonada isn't available to you. | ui.display | 40 / 40 | 2 / 3 | 4 / 5 |
| age.blocked.body | nothing was kept (true only while QA-173 holds) | Nothing you entered was kept. | ui.body | 60 / 66 | 2 / 2 | 4 / 5 |
| age.blocked.mistake (R2, item 76; R2b, item 81, RA-159; R3, REG-P1-G5R2-5: the draft) | if the answer was a mistake, leaving this screen and coming back asks again, since nothing was kept; true on every Android level shipped, once P1-X1 and P1-X3 pass; no threshold | EN: If your answer was a mistake, leave and come back: Kokonada asks again, because nothing was kept. HE: אם התשובה הייתה טעות, אפשר לצאת ולחזור: Kokonada תשאל שוב, כי שום דבר לא נשמר. | ui.body | 100 / 110 | 3 / 4 | 6 / 7 |
| legal.reader.online (R3, item 97; REG-P1-G5R2-6; ICU: the address; R, on the (c) list) | where the current text always is; stays true on a build older than a policy update; never calls the bundled text the same as the online one | EN: The current version is always at {url} HE: הנוסח העדכני נמצא תמיד בכתובת {url} | ui.legal | 80 / 88 | 2 / 3 | 4 / 5 |
| legal.reader.hint (R2b, items 88 and 89; held branch, J18, (c); R3, P1-R2-6: the name is final) | the v2 accessibility hint on the privacy and terms links: the document opens inside Kokonada. It replaces the false "Opens in your browser" on those links; v1 keeps `PRIVACY_POLICY_HINT` until the cutover | Opens in Kokonada. | TalkBack hint | 40 / 44 | — | — |
| the documents `src/legal/documents/**` (R2b, items 88 and 89; held branch, J18, (c)) | the approved policy and terms, each with title, version, date label and blocks, arriving under the RA-121 gate. (R3, P1-R2-5) No address field. (R3, item 92) The privacy document exports its own integer version. | — (lab: the sample) | LegalReader | — | — | — |

**(R3, REG-P1-G5R2-3)** The age captures P1-A6 and P1-A15 are taken at the 320 / 350 budget.

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_URL`, `_LABEL`, with Hebrew twins (item 73). (R2b, items 88 and 89) On v2, `_URL` shows as text inside the reader, and `_HINT` and `_OPEN_FAILED` are not used.
  - (R3, item 92) `_URL` is also the address in the policy notice, and its link target. `_LABEL` and `_HINT` label that link (§3.1). `_OPEN_FAILED` stays unused.
- `legal.privacyContact`, ⟦controller⟧.
- (R2, compliance P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, and `legalLinks.test.ts` pins the two equal.
- (R2b, compliance R2-6) Carried: at the first Play upload, ⟦controller⟧ matches the Play developer account name (item 29).

**O1:** no page enters navigation while a regulated slot it renders shows anything but the approved text. (R2b) `P1.legalDoc` counts each bundled document as an R key under the same gate. (R3, item 92) `shell.notice.policyChanged` joins the `regulatedKeys` of the `main` routes.

**(R3, REG-P1-G5R2-8)** The "account" rule binds the `age` and `ageBlocked` routes only.

**(R2, REG P1-6; REG-206) Device keys P1 creates or purges** (the charter's list):
- the one session record (Keychain: tokens, uid, and the age pass `{over16, on}` after SIGNED_IN; R2b: never the consent version, language or hash);
- the MMKV key;
- the legacy JWT (purged);
- (R3, regulatory carried row) the legacy MMKV key `koko.onboarding.seen` (purged by `firstBoot.ts`);
- the onboarding keys `koko.onboarding.<uid>.seen` (P10);
- (R3, item 96; F-96K, chartered A) the policy notice's key: per account, under the per-account flags' prefix, holding one integer, the last policy version whose notice the person dismissed.
  - Written only at a dismissal, only for the record's uid, never lowered, and never before `SIGNED_IN`.
  - Removed with the per-account keys on `accountDeleted`; kept on a logout and on an involuntary end.
  - It needs its entry in `docs/design-v2/registry/REG-206.md` (J12, then owner (c)) before the route enters navigation.

## 8. Component inventory

| Component | Mark |
|---|---|
| NavBar, NavItem, TopBar, Avatar, ConnectionBanner, InlineNotice, StatusMark, ErrorState, ProgressText, Button, IconButton, Icon (DT-10 with `person` and `check`), ScreenFrame, Text, Heading, Announcer, ReservedSlot, TextField (numeric), Checkbox (tokens `checkbox.*`, owed by LB), LegalLinks, Link | F10, new |
| (R3, item 92) InlineNotice's two-action row (a link plus a dismiss) | F10, an additive prop, owed before any B1 G8 |
| (R2b, items 88 and 89) LegalReader (tokens `reader.*`, owed by LB; its own additive F10 PR before any B1 G8; designer review under J9). (R3, P1-R2-5) It takes the address as a prop. | F10, new |
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BootFrame (ground only), ChromeHost + `useChromeRects()`, StripSlot, PageErrorBoundary, AgePage, AgeBlockedPage, `ageInput.ts`, (R2b) `LegalDocRoute.tsx`, (R3, items 92 and 96) `system/policyNotice.ts` | new, page (`src/pages/P1/`) |
| NowPlayingStrip | F10, B2 G8-6 (slot only) |
| PlaceholderPage, ground stand-in for P1-22, (R2b) `sampleLegalDoc.ts`, (R3) `fakePolicyPort.ts` | lab only (`src/design/lab/pages/P1/`, X1-B) |

**Ledger:**
- `shell.strip.min` = `row.twoLine`;
- `reserved.hatch` (lab only);
- (R2b) `reader.headingGapAbove` = 32, `reader.headingGapBelow` = 8, `reader.paragraphGap` = 16, `reader.listIndent` = 24 and `reader.measure` = `content.maxWidth`, each an alias of an existing space token, owed by LB;
- (R3) no new token: the sign-in-incomplete line and the policy notice use InlineNotice's tokens.

## 9. Hardest plate placement per face
**(R2, DEC-195 P1-P B)** None. P1 proves the published rects over a ground stand-in, plus a jest pin. The field-inside-the-bands pass belongs to the field pages (P2, and P10 for its own slots). Every P1 state, the reader included, is measured on the ground and surface tokens per face.
- (R3, item 92) The policy notice at budget is the tallest notice. P1-30 records its rect, so the field pages' quiet band can be checked against it.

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
- **(R2, RA-139) P1-24** boot.ending: a filmstrip from the end to the age route, `-D1`, `-D2` and `-LM`. (R3) With the reworded `shell.ending`.
- **P1-25** profileNoLetter Base.
- **P1-26** API 36 back logs on the lab's RootStack: push and pop, modal dismiss, root exit.
- **(R2, RA-135) P1-27** rootError Base: the splash hides first, then ErrorState.
- **(R2, RA-136) P1-28** retryFailed, `-D2` (the longest "still" string).
- **(R2, RA-138) P1-29** link (`shell.link.notConnected`) Base.
- **(R3, items 92, 96 and 100; RA-168, P1-D2) P1-30** policyNotice.shown ★, on the fake policy port (`policy: fake`), the R slot at budget with the sample address:
  - also `-D2` and `-L2` at 320 dp, with the notice rect and the remaining content height in the bounds;
  - the two actions on one row at 1.0 and stacked at 2.0;
  - a TalkBack dump: text, link with its hint, Dismiss.
- **(R3, RA-168) P1-30b** policyNotice.behindBanner, Base filmstrip: the down banner holds the slot; the banner leaves; the policy notice shows after the hold. Then the same with the strip present.
- **(R3, item 96) P1-30c** Base filmstrips:
  - Dismiss: the notice leaves, and a lab relaunch shows nothing;
  - not dismissed, then a lab relaunch: shown again;
  - a push to a pushed screen and back: absent, then shown;
  - a failed open: the notice unchanged, the address selected by a long-press.

**Age step (R2: moved from P11; IDs renamed):**
- **P1-A0** ask.empty ★⊕ (R2, compliance P11-C6: `@36` with 3-button and gesture nav).
- **P1-A1** ask.valid, box unticked (hint) ★.
- **(R2; R2b, item 82: the box actually ticked) P1-A1b** ask.valid and ticked (Continue) ★.
- **P1-A2a / A2b / A2c** invalid month, year and future, Base.
- **P1-A3** IME open: `-D1@30`, `-D1`, `-L1`, `-D1@36` (3-button and gesture nav). Continue on the keyboard, the notice visible.
- **P1-A4** notice.sessionEnded ★.
- **P1-A5** notice.accountDeleted at budget, Base + `-D2`.
- **P1-A6** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest ask state; R2b: with the 120 / 130 consent label; R3, REG-P1-G5R2-3: with the 320 / 350 notice).
- **P1-A7** narrow320 with the IME open, Base.
- **P1-A8** large screen, both orientations, Base.
- **(R2b, items 88 and 89) P1-A9** retired: the privacy row cannot fail to open.
- **P1-A10** blocked ★. (R3) With the mistake line at budget.
- **P1-A11** blocked.contactOpenFailed, Base.
- **(R2; R2b, item 82) P1-A12** the consent checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast.
- **(R2b, RA-144, RA-159; F-EXIT A) P1-A13** revised: blocked survives a JS remount (the lab's remount control), Base filmstrip. (R3, RA-172) The OS recreation case is P1-X5. The `am force-stop` case is in the cutover's "`am kill`" item, with its expected outcome.
- **(R2b, item 81, RA-159) P1-A14** the pre-sign-in exit on the fake lifecycle port (manifest `lifecycle: fake`), `-D1` and `-LM` filmstrips:
  - ask ticked with the sessionEnded notice → background → return: empty, unticked, no notice;
  - blocked → Close → return: ask empty;
  - blocked → back → return: ask empty;
  - ask valid → reader open → background → return: ask empty, no reader. (R3, P1-R2-4) By the `ageEpoch` remount.
- **(R2b, P1-O conditions) P1-A15** the consent row at 2.0, `-D2`, `-L2`, and `-DR` at 2.0: the label wraps beside the box and never under it, with bounds showing the box's top offset from the token. (R3) At the 320 / 350 notice budget.
- **(R3, items 95 and 99; RA-166 hole 2) P1-A16** ask with the sign-in-incomplete line: Base, `-D2`, `-L2`, `-DR`, on the fake sign-in port. Empty fields, the box unticked, the line above the question. Plus `-D1` filmstrips:
  - a cancel in the foreground → this frame;
  - a Google-step error in the foreground → the same frame, pixel-equal to the cancel's;
  - the line → a pass → sign-in; the line is gone on any later visit;
  - the line → a block: gone; the line → back → return: gone;
  - a Google-step error that settles in the background → return: the plain ask, pixel-equal to P1-A0.

**Legal reader (R2b, DEC-194 items 88 and 89; lab, the sample document):**
- **P1-R1** reader.privacy over the age ask, top of the document ★. (R3, P1-D4; CMP-110) Plus `-D2@36` with 3-button and with gesture navigation: the current-text line and Close clear the top inset.
- **P1-R2** reader.scrolled with the hairline, Base.
- **P1-R3** reader.end, Base; plus reader.overMain with the strip at the bottom, Base. (R3, P1-D4) Plus `-D2@36` with 3-button and with gesture navigation: the last line above the inset.
- **P1-R4** reader.font2, `-D2`, `-L2`, `-DR` at 2.0.
- **P1-R5** the sample in HE (`-DR`) and in EN LTR (once X-LTR lands): list markers, addresses LTR-isolated.
- **P1-R6** reader.close: a filmstrip of ask (valid, ticked, with the sessionEnded notice) → open → back, and the same with Close. At 1.0 and 2.0, `-D1`, `-D2`, `-DR`. The ask frame after the return is pixel-equal to the frame before the press, and focus is on the privacy link.
- **P1-R7** a TalkBack log moving heading by heading, with focus on the title at open and on the opener at close.
- **P1-R8** reader.offline in airplane mode: pixel-equal to P1-R1 `-D1`.
- **P1-R9** reader.select: a long-press on an address, the selection in `focus`, and 0 `openURL` calls in the log, Base.
- **P1-R10** narrow320 and large screen, Base.
- **P1-R11** the lab marker "SAMPLE · not the policy" visible on every reader frame (it is asserted on P1-R1 to P1-R13). (R3, P1-D10) Each frame shows the sample address, never the real one.
- **(R3, RA-172) P1-R12** reader.overMain.down: the reader over `main` with the connection down, Base: no banner, and no policy notice.
- **(R3, P1-R2-4) P1-R13** reader.reset, `-D1` filmstrip: the reader open over a ticked ask → a reset → the reader gone, the ask empty and unticked.

**Filmstrips**, `-D1` and `-LM`:
- hint → Continue, including an edit and tick storm in which no turn comes faster than the hold;
- ask → blocked;
- pass → signIn;
- (R2b) reader open and close;
- (R3) the policy notice in and out.

**TalkBack dumps** on P1-01, P1-A0, P1-A10, (R2b) P1-R1, (R3) P1-A16 and P1-30.

**jest:**
- QA-173 (R2, RA-140): a pass and a block each make 0 KV writes, 0 Keychain writes, 0 requests and 0 log lines until SIGNED_IN (shadow.ageNoTrace: remount and isolateModules); every end reason clears the pass (RA-2).
  - (R2b, RA-159) The exit cases: back, Close and background each reset.
  - (R3, RA-166; this replaces "a background exit is deferred while `signInPending`, then applied at the outcome") The settle cases, driven through the sign-in adapter with the Google module's own mocks, never by a hand-dispatched `SIGN_IN_PENDING`:
    - a cancel in the foreground: `unasked`, with the line;
    - an error of the Play services check and an error of the chooser, in the foreground: `unasked`, with the line;
    - a cancel after a reported background and a return: `unasked`;
    - a Google-step error that settles in the background: `unasked`, no line;
    - a result with no idToken: `unasked`, 0 requests;
    - each exchange failure in the foreground: `passed`, still `signIn`;
    - an exchange failure while still in the background: `unasked`;
    - IN_PROGRESS on a second press: `passed`, 0 SDK calls, no `off`;
    - (RA-163) a success in the background: signed in, nothing discarded;
    - (hole 5) on success `SIGNED_IN` precedes the `off`;
    - (hole 6) back while pending: `unasked`, `signInPending` false, the latch free, and a late 200 installs nothing (F-ABANDON A).
  - (R2b, item 88) The reader cases: 0 `openURL` calls and 0 lifecycle transitions; the fields, tick, age state and notice are unchanged.
- The RA-44 table.
- The `yearBounds` threshold-independence pin.
- The `openURL` exact-string pin on the contact.
- Continue cannot fire while the box is unticked, including during a held hide. The box is cleared on submit, on unmount and on an exit.
- (R2b) Close and hardware back (through the BackHandler fake) dispatch the exit. The privacy row calls `openLegalDoc` and never `openURL`.
- (R3, item 95) The line shows for `notice:'signInIncomplete'` and is gone after a pass, a block and an exit. It renders the one key for a cancel and for an error.
- (R3, P1-R2-4) A change of `ageEpoch` remounts the age page empty and closes the reader.
- (R2b, RA-154) With recording on, the attestation carries the consent triple for the rendered language; with it off, none.
- (R2b, item 83; A.5) The rendered `age.notice`, `age.controller` and `age.consent.label` are byte-equal (NFC) to the catalog strings: no truncation props and no transform.
- (R2b, item 89) The reader's closure imports no network module and no `Linking`, and its document text renders no pressable.
- (R3, P1-R2-3) `LegalDocRoute.tsx` imports nothing under `src/legal/documents`, and the injected resolver covers every `LegalDocName` × language.
- (R3, P1-D5) The reader's closure renders no voice-role text, with a planted control.
- (R3, P1-D7; held branch) The bundled privacy document's title contains "Privacy policy" and its Hebrew twin.
- (R3, items 92 and 96; RA-168) The `policyNotice.ts` table: S equal to B; S greater; S lower; S null, absent and malformed; B null; the server unreachable; a first install; dismissed (the key is written, and the next launch shows nothing); S greater than B but not greater than L; a malformed L; a failed write; another uid's key ignored; 0 requests and 0 key writes before `SIGNED_IN`.
- (R3, item 92) The notice slot's precedence: banner, link notice, policy notice, readings notice. The policy notice's link passes exactly `PRIVACY_POLICY_URL` to `openURL` and never calls `openLegalDoc`. The notice is absent on a pushed or modal screen and over the reader.
- (R2b, RA-158) `shadow.regulatedSlots`, with its planted undeclared key and planted route. (R3) `shell.notice.policyChanged` and `legal.reader.online` are in the derived R sets.
- (R2, P1-L B) The composition-root test: every main-group route without `showsNowPlaying` mounts the strip while a track is loaded.
- (R2, X1-B) No `lab/` under `src/pages/`.
- (R2, compliance P1-C3; OPS-506) No release bundle built from `index.js` contains any `src/pages/**` module, proven on a planted import.

**Owed at the cutover's G11e, on the real activity (RA-14; listed in gates.json):**
- deep links (cold, warm, signed out, malformed; R2, RA-138: a link held through the age route for the same uid);
- `am kill` and a relaunch from Recents. (R3, RA-172) On a pre-sign-in root the expected outcome is `age`, unasked, and the same after `am force-stop` and a relaunch;
- an airplane-mode cold start with a session;
- a cold start past the access TTL;
- the P1-20 log from TalkBack's own output;
- keyevent 4 on API 36;
- (R2, RA-133) **P1-C1** a server-side family revoke mid-session: logcat shows one teardown and the health lane stopped;
- (R2, RA-133) **P1-C2** "Don't keep activities";
- **(R2b, RA-159, REG-P1-R2-2; R3) P1-X1 to P1-X10**, the charter's runs 1 to 10 in order, on API 30, 34 and 36, each started from the launcher with no force-stop. Each is NOT VERIFIED until it runs.
  - **P1-X1** block, Close, relaunch: asked again.
  - **P1-X2** pass, back on sign-in, relaunch: age, not sign-in.
  - **P1-X3** pass, Home, return: age.
  - **P1-X4** (R3, items 91, 94, 95 and 99; RA-166, P1-D1, P1-R2-1; flipped) pass, the Google chooser, cancel: `age`, asked again, with the sign-in-incomplete line.
  - **P1-X5** block, a `font_scale` change by adb: the outcome is recorded. F-EXIT A expects asked again, and the frame is judged for calm.
  - **P1-X6** pass, tick, open the terms and the policy (also in airplane mode), back: still sign-in with the tick, and no background transition in the log.
  - **(R3, REG-P1-G5R2-1) P1-X7** pass, open the chooser, Home, return, cancel: `age`.
  - **(R3) P1-X8** pass, open the chooser, choose an account: signed in, and not asked again.
  - **(R3, RA-167) P1-X9** pass, choose an account, Home during the exchange, then success: signed in.
  - **(R3, item 94) P1-X10** pass, choose an account, the exchange fails (airplane mode after the chooser): still sign-in, with its error and the pass.
- **(R3, items 92, 96 and 97; P1-D2) P1-X11** the policy notice with the server's version above the bundled one: shown on `main` right after sign-in, dismissed, and absent at the next launch. It is part of CMP-026's closure evidence.
- (R3, P1-D6) Three consistency checks:
  - G12F compares the bundled version and date with the hosted page;
  - the server's policy version equals the bundled version in the build at upload;
  - no disclosure-changing server change goes live before the hosted page and a release carrying that version are both live.
- (R3, verdict 0021) CMP-026 closes only on all four: hosting at the DEC-186 address; the bundled copy equal to the hosted page in version and date; the reader captures in EN and HE; and P1-X11.
- (R3, compliance and regulatory) The first build anyone receives carries the policy-notice mechanism.

**G11P (phone only):**
- a deep link on the release build;
- predictive back;
- the 50-transition leak loop;
- a cold start of 1000 ms or less;
- (R2, RA-133) **P1-C3** a real network loss;
- the Google chooser after an involuntary end (P11's G11P item);
- (R2b, item 82) the age box ticked on the way to sign-in, with nothing recorded server-side before M4;
- (R3, items 91 and 95) a cancel in the real chooser lands on the age route with the line.
