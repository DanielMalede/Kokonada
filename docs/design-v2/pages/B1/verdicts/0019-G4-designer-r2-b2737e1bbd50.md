B1 PK round 2: designer authoring revision (G0 ONE JOB lines and G4 spec.md) for P1, P12, P11 and P10, at G = 45a6c7998087609c3df3218391761b3368b45b49 in `.claude/worktrees/v2-b1` (branch `design/v2-b1`).

## Covering note

**What I read at G.** All paths are relative to the repository root.
- `docs/design-v2/pages/B1/verdicts/0007-G5-compliance-auditor-r1-279aeee337f2.md`
- `0008-G5-regulatory-researcher-r1-279aeee337f2.md`
- `0009-G4-architect-r1-279aeee337f2.md`
- `0010-G4-resilience-auditor-r1-279aeee337f2.md`
- `docs/design-v2/decisions/DEC-194.md` (items 66–79) and `DEC-195.md`
- the copy sections of `docs/design-v2/pages/B1/P1/charter.md`, `P11/charter.md` and `P10/charter.md`, for key names

I did not re-read the code. Facts about the code at G are taken from the verdicts and cited to them.

**What changed.** Every change is marked "(R2)", with the finding ID beside it.
1. **The age step moved to P1** (DEC-195 P1-I B; architect P1-1 and P11-1; RA-134; compliance P1-C6). P11's §A is now P1·AGE, and its captures are renamed P1-A0 to P1-A13. P11 no longer has an age section.
2. **The age page draws the end notice from `route.notice`; BootFrame draws nothing** (P1-K B; RA-132). `idle.reason`, P11-02 and P11-02b are removed (RA-143; REG-P1-G5-1). The age route is always first after an end (item 67).
3. **The "offline" state is gone** (P1-N A; RA-130; compliance P1-C2; REG-P1-5). There is one cause-neutral down state, `down`, and `shell.backOnline` now reads "Connected again."
4. **The strip shows on every main-group screen** (tabs, pushed and modal) unless the route sets `showsNowPlaying` (P1-L B; RA-131; compliance P1-C1).
   - Its presence comes from the injected `ShellPorts.nowPlaying.Strip` (architect P1-5).
   - The tap and the link-back belong to B2 G8-6 (compliance P1-C4).
5. **Late facts never re-route the running process** (DEC-195; architect P1-4).
6. **Age data** (items 66, 67 and 69; RA-140; REG-P1-G5-2):
   - the pass is held in memory only until SIGNED_IN, then kept in the one session record;
   - there are 0 writes before sign-in;
   - every end clears it;
   - recording is off until M4.
   `age.notice` now states what the build actually does (compliance P11-C9).
7. **Age-screen copy:**
   - the separate consent checkbox before Continue (item 79);
   - the controller line with the privacy address (item 78);
   - the purpose "to check that Kokonada is open to you" (item 71);
   - the s.11 voluntariness item, with the larger budget EN ≤ 300 / HE ≤ 330 (REG P11-1);
   - the mistake line reworded as "close and reopen" (item 76; this amends L13 and DSN-048 by owner ruling);
   - `yearBounds` that never move with the threshold (REG P11-2).
8. **Sign-in:**
   - the `signIn.parental` R slot (item 70);
   - "keeps" in place of "shares" (REG P11-4);
   - a recipients line plus the one shared AI constant `legal.aiDisclosure.short`, budget EN ≤ 140 / HE ≤ 150 (REG P11-5 and P10-2);
   - "at any time" dropped (REG P11-6);
   - the terms label renamed `signIn.terms.label`, with `TERMS_OF_USE_*` bound (architect P11-5; REG P11-10);
   - `age.field.*` names (architect P11-6);
   - busy ends only on the port's typed outcome, with the 15 s deadline in the port (architect P11-3; RA-142);
   - the echo-and-refuse state (RA-120, RA-141), with FY-5 dropped in favour of P11-E A;
   - a malformed 200, and process death in the chooser (RA-144);
   - QA-176 for the terms gate (RA-145);
   - every settled frame of the Google image at opacity 1 and native scale (compliance P11-C2; DEC-195 FY-1);
   - the bare contact and the `openURL` pin (P11-C7);
   - the `GoogleSignin.configure` pin (P11-C8);
   - the DEC-186 address change (P11-C3);
   - Hebrew twins for the link texts (item 73).
9. **Captures:**
   - API 36 ⊕ on P1-A0, P1-A3, P11-01, P11-01b and P10-D (compliance P11-C6 and P10-C4);
   - U+05F4 guards on every voice-role key (P11-C5, P10-C3);
   - the OPS-506 release proof (P1-C3, P10-C5);
   - every capture and state RA-133 to RA-139 and RA-146 to RA-153 list;
   - P1-22 over a ground stand-in, with the field-in-band proof moved to P10 (DEC-195 P1-P B).
10. **P10:**
    - the CTA starts in fallback (F1, present at G per 0010 RA-150; P10-F2);
    - the AI line is a held R slot that never imports `legalCopy.ts` (P10-E A; REG P10-1);
    - the consent place renders nothing in app builds, and in the lab it is inert and marked "RESERVED · not final" (items 74 and 75; P10-C2);
    - back closes the sheet first (RA-153);
    - the haptics port is named (architect P10-2);
    - the late-exit and reading-order states depend on the integration branch's successor of 13635c2 being merged before P10's G7 (RA-152).
11. **P12:**
    - cold-start routes corrected (architect P12-1; RA-149);
    - P12-05 dropped (P12-J no);
    - one vector per face (P12-I A);
    - the DEC-090 marker stays local (REG P12-1);
    - `@320` and `@600` frames (RA-146);
    - a locale switch while backgrounded (RA-147);
    - the RA-148 test note.
12. **The designer's confirmed EXIT_MIN_MS:** `EXIT_MIN_MS` = `motion.respond` = 350 ms. A late bead exit plays over what is left of its timeline, never less than 350 ms: compressed, never skipped. I confirm this value. The P10 spec records it.

**Answered rather than absorbed:**
- **DEC-195's FY-3 row says "clamped to 1–15 s".** I read this as minutes: the limiter's window is 15 minutes, and both the charter and 0009 say minutes. The spec uses minutes, and the scribe or the orchestrator should correct the DEC's wording.
- **Architect P1-7:** `shell.ending` ("Signing out…") stays. It is true on every end, because every end signs out of Google (P1-B B′). The architect adds it to charter §8, and G1 confirms it.
- **Not designer items, carried as obligations in the specs:**
  - architect P1-9 (charter §0.8 recording);
  - compliance P11-C4 (Credential Manager: a TASKS row and a `play-services-auth` pin);
  - the RA-120 G7 backend contract test;
  - the `/signup` and `/login` bypass;
  - the owner of RA-25's native half.
- **REG P10-4 and P1-C5** are closed by items 75 and 72.

**Not verified:**
- I had no shell, so I did not confirm that G resolves.
- The successor of 13635c2 is not on G.
- Line counts are predictions from the budget basis.
- Contrast figures are arithmetic.

ONE JOB P1: Put every person in the right place inside one quiet, uncoloured frame: ask the one neutral question before anything else, and when the connection or the session fails, say so plainly and without blame.
ONE JOB P12: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.
ONE JOB P11: Let a person start with one official Google button, having read before the tap who keeps what and why, and having accepted the terms by their own separate act.
ONE JOB P10: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

=== BEGIN P1 spec ===
# P1 · Shell, system states and the age step (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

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

## 1. Boot routes (R2: P1 owns `age` and `ageBlocked`, DEC-195 P1-I B)
Routes show no chrome. The banner shows on `connect` and `main` only.

| Route | Shows |
|---|---|
| `boot` | P12's native splash while reading. While an end tears down: `boot.ending`, the ground alone, then after `feedback.progressDelay` (400 ms) one centred ProgressText `shell.ending`, announced politely once. (R2, RA-137) A v1-era record without a uid holds `boot` once, until /me answers or the deadline passes. |
| `age` | P1·AGE (§A below), `src/pages/P1/age/` |
| `ageBlocked` | P1·AGE's blocked state, terminal for the process |
| `signIn` | P11 |
| `onboarding` | P10 |
| `connect` | P6; a lab PlaceholderPage until B3 |
| `main` | MainTabs |

- **(R2, P1-K B; RA-132) The end notice is drawn by the age page from `route.notice`. BootFrame draws nothing; it is the ground only.**
  - Every end (logout, sessionEnded, accountDeleted) clears the age pass (item 67), so `age` is always the first route after an end.
  - A voluntary logout carries no notice. Precedence: accountDeleted, then loggedOut, then sessionEnded.
- **Back:** on `age`, `ageBlocked`, `signIn` and every root of `main`, back exits the app. A pushed screen pops; a modal dismisses.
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
| The socket drops while a session is live | `reconnecting` after the grace, then `backOnline` or `down` |

## 2. Anatomy of `main`

| Zone | Component | Size (tokens) | Rules |
|---|---|---|---|
| Top row | TopBar (root) + Avatar | `topBar.height` 56 + the top inset | Transparent: no fill, title or hairline. The Avatar sits at the end; the disc (`avatar.size` 36) sits on the end gutter, and its `avatar.target` 48 overhangs by 6. |
| Content | the routed page | flex | Laid out between the chrome rects. A field page's field runs full-bleed beneath the chrome (X-3). |
| Notice slot | ConnectionBanner, or the readings InlineNotice | 0, or `row.min` 56 with 8 above and below | In the layout flow; one at a time; the banner wins. |
| Strip slot (X-2) | NowPlayingStrip (B2, G8-6) | 0, or `row.twoLine` 72 | (R2, P1-L B; RA-131; compliance P1-C1) It shows on every main-group screen (tabs, pushed and modal) unless the route sets `showsNowPlaying`. (R2, architect P1-5) The injected `ShellPorts.nowPlaying.Strip` owns its presence; ChromeHost reads only its laid-out height. (R2, compliance P1-C4) P1 defines the slot only; the tap and the link-back are B2 G8-6's. The lab shows a ReservedSlot of 72 tagged "RESERVED · not final". |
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
- **The banner** changes state at most once per hold. It is ink only (DSN-020).
- **ErrorState:** the notice glyph (`icon.m` 24, `text.secondary`), 16, then the title in `ui.title`, centred and one line at 1.0, keeping its alignment as it wraps (L7). Actions sit at the bottom.
- **Font 2.0:** nav labels wrap and the nav grows; the strip grows; the avatar stays fixed.
- **RTL:** the avatar on the left; the nav order mirrored; in a notice, the glyph on the right and the action on the left.

## A. P1·AGE, the pre-sign-in age step (R2: moved from P11, DEC-195 P1-I B)

**When it shows:**
- no active session → `age` (every end clears the pass, item 67);
- **(R2, item 66; RA-140; REG-P1-G5-2) a pass** → `signIn`. It sets `age:'passed'` in process memory only, with 0 KV writes, 0 Keychain writes and 0 requests. At SIGNED_IN it goes into the one session record. Process death asks again.
- **(R2, item 69)** The account copy is recorded only while `AGE_ATTESTATION_RECORDING` is on, which is off until M4.
- **a no-pass** → `ageBlocked` for the life of the process, with nothing stored. **(R2, item 68)** The boundary month blocks.

**Frame:** plain ground; no field, no AI line, no chrome, no banner, no Skip. A ScrollView between an empty top row (56) and a fixed bottom Well. No autofocus.

### A.1 Layout, ask state (start-aligned)
1. The empty top row.
2. (R2, P1-K B) The end notice, drawn from `route.notice` when present: an InlineNotice (info, ink only), as wide as the column, then 24. Without it, 32.
3. `age.title` (R): `ui.display`, weight 300, `text.primary`, header.
4. 16, then `age.notice` (R): `ui.legal`, `text.secondary`.
5. (R2, item 78) 8, then `age.controller` (R): `ui.legal`, `text.secondary`, carrying ⟦controller⟧ and ⟦privacy contact⟧.
6. 8, then the privacy row: LegalLinks with the bound `PRIVACY_POLICY_LABEL` (Hebrew twin on the held branch, item 73).
   - `ui.body`, `text.primary`, underlined, a row of at least 48.
   - openURL only, never canOpenURL (RA-36). On failure: `PRIVACY_POLICY_OPEN_FAILED` plus the address as selectable text.
7. 24, then the date row, 16 between the fields:
   - Month: the label `age.field.month` (R2: charter key), 8, then a TextField at least 96 wide;
   - Year: the label `age.field.year`, then a TextField at least 144 wide.
8. 8, then the invalid line when present: the notice glyph (`icon.xs` 16, `text.primary`), 8, `ui.body`, `text.primary`. Its row is reserved while a field is focused.
9. **(R2, item 79) 16, then the consent row:** the Checkbox plus `age.consent.label` (R), `ui.body`, `text.primary`.
   - The whole row is one target of at least 48.
   - Box: 24 (`icon.m`), a keyline of 1.5 in `input.keyline`, radius `radius.xs` 6, `input.fill`. Checked: filled `text.primary` with the `check` glyph in `text.onInk`.
   - Never pre-ticked. Page memory only; cleared on unmount.
   - Ink only, never tinted: a legal surface.
10. **The bottom Well** (host `'button'`, `hintAlign 'start'`), min `well.height` 56, then 24 plus the inset. It rides on the keyboard (F5).
    - (R2) Until the date is valid and the box is ticked: `age.hint`.
    - Then: Continue (`age.continue`), Button ink, as wide as the column, 56.
    - The Well changes state at most once per `well.hold` (400 ms). A press during a held hide is re-checked by the page: valid date and ticked box, or nothing happens.

### A.2 Fields
- `input.fill`; a keyline of `input.field.keyline` 1.5 in `input.keyline`; radius `input.field.radius` 14; min height 56; padding 16.
- Focused: a 2 dp keyline in `focus`. Invalid: the keyline is unchanged; words and the glyph carry the state.
- Digits in `ui.title`, tabular, LTR-isolated, start-aligned. No placeholder, example or default.
- The number pad; the month takes at most 2 digits and the year 4.
- `ageInput.ts`: `\p{Nd}` digits are normalised to ASCII, input is trimmed, and other characters are dropped (RA-44).
- IME: "next" on the month. "done" on the year submits only when the date is valid and the box is ticked; with an invalid date it shows the invalid line; with the box unticked it only closes the keyboard.
- No auto-advance. Autofill and autocorrect off. Values stay in page memory, are cleared on submit and on unmount, and are never logged.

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
4. 24, then **(R2, item 76)** `age.blocked.mistake` (R): `ui.body`, `text.secondary`. It says that closing and reopening Kokonada asks again, because nothing was kept.
5. 8, then the contact Link: the bound constant `legal.privacyContact`.
   - **(R2, compliance P11-C7)** It is opened as the bare constant: no query, subject or body, and nothing entered or identifying appended. A jest pin checks the exact string passed to `openURL`.
   - If opening fails, the printed address is selectable.
6. The fixed bottom: Close (`age.blocked.close`), Button secondary, as wide as the column, 56. It does exactly what back does: it exits the app.

**Never on the blocked state:** a retry control, "change your answer", a threshold, "yet", the word account, a timer, an icon, or the entered values.

**L13 and DSN-048, amended by owner ruling (R2, item 76):** a blocked outcome may say that reopening the app asks again. It still never names or hints at the threshold.

**(R2, RA-144) Remount:** a font-scale change while blocked stays blocked. `am force-stop` asks again.

## 4. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Route between roots | native fade at `motion.respond` (350 ms) where the platform honours it; the capture records which | none |
| Tab switch | instant | instant |
| Banner, notice or strip, in or out | height reflow + opacity over `motion.respond`; the quiet band covers the union of the rects | instant reflow + `motion.fadeReduced` 150 ms |
| NavItem becomes active | weight switch; dot fades over `motion.respond` | instant |
| Monogram, ErrorState, boot.ending ProgressText | fade over `motion.respond` | 150 ms |
| Age first frame | content fades in over `motion.respond` as the splash leaves | instant |
| Age Well: hint ↔ Continue | crossfade over `motion.respond`, with the 400 ms hold | 150 ms, with the same hold |
| Age invalid line | fade over `motion.respond` | 150 ms |
| (R2) Checkbox tick | fill and check fade over `motion.press` (100 ms) | instant |
| Ask → blocked | crossfade in place over `motion.settle` (600 ms) | 150 ms |
| End notice | arrives with the age page; no fade of its own | the same |

## 5. Haptics

| Moment | Haptic |
|---|---|
| any (nav, buttons, retry, tick, Continue, Close) | none (`haptics.nav`, `haptics.press` and `haptics.consent` are empty in Abyss) |

## 6. Accessibility

| Item | Rule |
|---|---|
| Order on main | Avatar ("Your profile", button) → content → notice → strip → nav |
| Nav | a tablist; each item is a tab with a selected state |
| Banner | polite; one announcement per transition, at most one per 5 s, with the final state announced at the window's end only if it differs; never the alert role; the action is a button |
| "Connected again." | announced only after a down banner was visible (RA-17) |
| ErrorState | focus moves to its title |
| Age ask order | end notice → title (header) → notice → controller line → privacy link → Month → Year → invalid line → (R2) consent checkbox (role checkbox, checked state) → hint or Continue |
| Age blocked order | title (focus) → body → mistake line → contact → Close |
| Age fields | named by their visible labels; the invalid line is polite and announced once per change; focus stays in the field |
| Never | the alert role, `Alert.alert`, an assertive region, a state colour, a time limit |
| Targets | avatar 48; nav items a third of the width × 64; banner action 48; error buttons 56; strip ≥ 72; age fields 56; link rows 48; consent row 48; Continue and Close 56 |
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

**Removed (R2, P1-N A):** `shell.offline.title`, `shell.offline.still`.

**R keys** (EN PROPOSALS, ReservedSlots in the batch; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 characters and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| shell.notice.accountDeleted (R2, REG P1-4; item 72 allows "account") | only what the deletion completed, after a 2xx (REG-217, OD-8) | Your account was deleted. | notice ui.body | 96 / 100 | 4 / 4 | 7 / 8 |
| age.title | one neutral question: no reason, number or threshold | When were you born? | ui.display | 32 / 32 | 2 / 2 | 3 / 4 |
| age.notice (R2, items 66, 69 and 71; REG P11-1) | asked of everyone; the purpose "to check that Kokonada is open to you" (item 71); voluntariness (s.11); only a yes-or-no and today's date are kept, never the month or year; held in the app's memory until sign-in, then with the sign-in on this phone; the account copy is claimed only once recording is on; the result of not answering; no threshold hint | Kokonada asks everyone this before sign-in, to check that Kokonada is open to you. It keeps only a yes-or-no result and today's date, never your month or year, on this phone. You don't have to answer, but without an answer Kokonada can't be used. | ui.legal | 300 / 330 | 8 / 9 | 15 / 18 |
| age.controller (R2, item 78) | who is responsible, and how to reach them | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧ | ui.legal | 110 / 120 | 3 / 4 | 6 / 7 |
| age.consent.label (R2, item 79) | the separate, explicit consent to processing the answer for this check; no threshold; no link | I agree that Kokonada uses my answer for this check. | ui.body (300 dp beside the box) | 70 / 77 | 3 / 3 | 5 / 5 |
| age.blocked.title | calm and neutral: no "yet", no account, no threshold | Kokonada isn't available to you. | ui.display | 40 / 40 | 2 / 3 | 4 / 5 |
| age.blocked.body | nothing was kept (true only while QA-173 holds) | Nothing you entered was kept. | ui.body | 60 / 66 | 2 / 2 | 4 / 5 |
| age.blocked.mistake (R2, item 76) | if the answer was a mistake, closing and reopening Kokonada asks again, since nothing was kept; no threshold | If that was a mistake, close Kokonada and open it again to answer once more. | ui.body | 100 / 110 | 3 / 4 | 6 / 7 |

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED`, with Hebrew twins (item 73);
- `legal.privacyContact`, ⟦controller⟧.
- (R2, compliance P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, and `legalLinks.test.ts` pins the two equal.

**O1:** no page enters navigation while a regulated slot it renders shows anything but the approved text.

**(R2, REG P1-6; REG-206) Device keys P1 creates or purges** (the charter's list):
- the one session record (Keychain: tokens, uid, and the age pass after SIGNED_IN);
- the MMKV key;
- the legacy JWT (purged);
- the onboarding keys `koko.onboarding.<uid>.seen` (P10).

## 8. Component inventory

| Component | Mark |
|---|---|
| NavBar, NavItem, TopBar, Avatar, ConnectionBanner, InlineNotice, StatusMark, ErrorState, ProgressText, Button, IconButton, Icon (DT-10 with `person` and `check`), ScreenFrame, Text, Heading, Announcer, ReservedSlot, TextField (numeric), Checkbox (tokens `checkbox.*`, owed by LB), LegalLinks, Link | F10, new |
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BootFrame (ground only), ChromeHost + `useChromeRects()`, StripSlot, PageErrorBoundary, AgePage, AgeBlockedPage, `ageInput.ts` | new, page (`src/pages/P1/`) |
| NowPlayingStrip | F10, B2 G8-6 (slot only) |
| PlaceholderPage, ground stand-in for P1-22 | lab only (`src/design/lab/pages/P1/`, X1-B) |

**Ledger:** `shell.strip.min` = `row.twoLine`; `reserved.hatch` (lab only).

## 9. Hardest plate placement per face
**(R2, DEC-195 P1-P B)** None. P1 proves the published rects over a ground stand-in, plus a jest pin. The field-inside-the-bands pass belongs to the field pages (P2, and P10 for its own slots). Every P1 state is measured on the ground and surface tokens per face.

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
- **(R2) P1-A1b** ask.valid and ticked (Continue) ★.
- **P1-A2a / A2b / A2c** invalid month, year and future, Base.
- **P1-A3** IME open: `-D1@30`, `-D1`, `-L1`, `-D1@36` (3-button and gesture nav). Continue on the keyboard, the notice visible.
- **P1-A4** notice.sessionEnded ★.
- **P1-A5** notice.accountDeleted at budget, Base + `-D2`.
- **P1-A6** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest ask state).
- **P1-A7** narrow320 with the IME open, Base.
- **P1-A8** large screen, both orientations, Base.
- **P1-A9** privacy.openFailed, with the browser disabled (`pm disable-user`), Base.
- **P1-A10** blocked ★.
- **P1-A11** blocked.contactOpenFailed, Base.
- **(R2) P1-A12** the consent checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast.
- **(R2, RA-144) P1-A13** blocked survives a `font_scale` change; asked again after `am force-stop`. Base filmstrip.

**Filmstrips**, `-D1` and `-LM`:
- hint → Continue, including an edit and tick storm in which no turn comes faster than the hold;
- ask → blocked;
- pass → signIn.

**TalkBack dumps** on P1-01, P1-A0 and P1-A10.

**jest:**
- QA-173 (R2, RA-140): a pass and a block each make 0 KV writes, 0 Keychain writes, 0 requests and 0 log lines until SIGNED_IN (shadow.ageNoTrace: remount and isolateModules); every end reason clears the pass (RA-2);
- the RA-44 table;
- the `yearBounds` threshold-independence pin;
- the `openURL` exact-string pin;
- Continue cannot fire while the box is unticked, including during a held hide;
- (R2, P1-L B) the composition-root test: every main-group route without `showsNowPlaying` mounts the strip while a track is loaded;
- (R2, X1-B) no `lab/` under `src/pages/`;
- (R2, compliance P1-C3; OPS-506) no release bundle built from `index.js` contains any `src/pages/**` module, proven on a planted import.

**Owed at the cutover's G11e, on the real activity (RA-14; listed in gates.json):**
- deep links (cold, warm, signed out, malformed; R2, RA-138: a link held through the age route for the same uid);
- `am kill` and a relaunch from Recents;
- an airplane-mode cold start with a session;
- a cold start past the access TTL;
- the P1-20 log from TalkBack's own output;
- keyevent 4 on API 36;
- (R2, RA-133) **P1-C1** a server-side family revoke mid-session: logcat shows one teardown and the health lane stopped;
- (R2, RA-133) **P1-C2** "Don't keep activities".

**G11P (phone only):**
- a deep link on the release build;
- predictive back;
- the 50-transition leak loop;
- a cold start of 1000 ms or less;
- (R2, RA-133) **P1-C3** a real network loss;
- the Google chooser after an involuntary end (P11's G11P item).
=== END P1 spec ===

=== BEGIN P12 spec ===
# P12 · Splash, mark and icon (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

ONE JOB: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.

Capture ID grammar: P1 §0. LTR lab shots wait on DEC-195 X-LTR A.

## 1. The interim mark (DEC-024)
- **Geometry** (`src/design/v2/brand/markGeometry.ts`, new; units of the lens radius R; y down):
  - lens: a disc of radius R;
  - bead: a disc of radius 0.22R centred at (+0.354R, +0.354R), in the calm lower-right quadrant (L16, DSN-031);
  - nothing else;
  - labelled "interim";
  - never mirrored; unchanged by font scale.
- **Colour:**

| Face | Lens | Bead |
|---|---|---|
| dark | `field.restGlow` #6E8A9F | `text.primary` #E1EEF2 |
| light | `plate.rim.base` #516676 | `bead.setting` #FFFFFF |

  - Never an emotion hue.
  - Predicted contrast (arithmetic): lens on ground 5.4 (dark) and 5.5 (light); bead on lens 3.1 (dark) and 6.0 (light).
- **Sizes:**
  - splash mark: `brand.mark.splash` 128 on `brand.mark.splashCanvas` 288 (owed by LB), inside the 192 dp circle (CMP-116);
  - BrandMark: `brand.mark.page` 80;
  - adaptive lens: 60 on 108, inside the 66 dp safe circle.

## 2. Splash
- **Ground:**
  - `values` holds dark #030C15, which is also the undefined-night default (DEC-034);
  - `values-notnight` holds light #EFF7F8;
  - no `values-night` defines `bootsplash_background` (RA-28).
- **(R2, DEC-195 P12-I A) One VectorDrawable per face,** from `markGeometry.ts`: `drawable/` (dark) and `drawable-notnight/` (light). Each is a 288 × 288 viewport with the 128 lens centred, and each file pins its own colours to its tokens in a resource test. No literal colour outside the pinned resources. One source serves API 28 to 36.
- **The density PNGs `drawable-<dpi>/bootsplash_logo.png` are retired,** because they would beat the vector. Their deletion needs J14 evidence.
- **(R2, RA-148)** The adapted shadow.bootsplashResources test asserts one vector per qualifier and no `drawable-<dpi>/bootsplash_logo.png`.
- Mark only, with no icon background. Hand-authored resources only.
- **AppTheme's windowBackground** is the ground in each qualifier (RA-31). (R2, architect P12-5) It depends on F2's `styles.xml`, which lands before P12-01 and P12-02.

## 3. Launcher
- **Adaptive icon:** the background is the dark ground in both faces; the foreground is the dark treatment.
- **Monochrome:** the lens silhouette with the bead knocked out. It replaces v1's rings.
- **(R2, DEC-195 P12-J no)** The legacy `mipmap-<dpi>/ic_launcher*.png` files are not re-cut. At minSdk 26, `mipmap-anydpi-v26` always wins. The custodian proves their death under J14.
- No colour literals (DSN-045).

## 4. Handoff (`splashHandoff.ts`, page)
- **When it hides:** after the first routed screen's first layout plus one frame. **(R2, architect P12-1; RA-149)** On a cold start that screen is `age`, `onboarding`, `connect` (lab placeholder) or `main`, never `signIn`, because a pass lives only in process memory. Each paints the same ground.
- **Fade:** the library's fixed 250 ms at the full and low tiers; none at the still tier.
- **Fallbacks:** it hides at the deadline and on a root error.
- **At most one successful hide per native showing:**
  - on every root mount, if `isVisible()`, it hides after the first routed layout (RA-25);
  - the latch flips only on a resolved hide; after a throw it retries once at the deadline;
  - a pending hide never blocks routing (RA-26).
- **The DEC-090 marker:** hideCalledAt, hideResolvedAt, tier and reason (RA-27). **(R2, REG P12-1)** It is local, test-only evidence: never transmitted and never logged off-device.
- No JS splash.
- **Carried:** RA-25's native half (`configChanges`, `android/app/src/main/AndroidManifest.xml:65`) needs an owner, which the architect names.

## 5. States (both faces; scale-dependent states at 1.0 and 2.0)

| State | Notes |
|---|---|
| splash.dark, splash.light | API 28, 30, 34, 36; (R2, RA-146) at 320 dp and at ≥ 600 dp |
| handoff.fade / handoff.noFade | full and low / still |
| hide.deadline, hide.rootError | the fallbacks |
| recreation | re-shows and hides again; (R2, RA-147) also after a locale switch from en to he while backgrounded |
| icon.adaptive.square, .round | masks, API 28 and 34 |
| icon.monochrome | Android 13+ |
| brandMark | both faces, 1.0 and 2.0, LTR and RTL: pixel-identical |
| page16k | a launch on 16 KB pages |

(R2) `icon.legacy.round` is removed. It cannot occur at minSdk 26; the API 28 round mask is `icon.adaptive.round`.

## 6. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| Splash hide | library fade, 250 ms | none |
| Mark | still | still |

## 7. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## 8. Accessibility

| Item | Rule |
|---|---|
| Splash | system UI; nothing focusable |
| BrandMark beside the wordmark | decorative, hidden |
| BrandMark alone | an image labelled `brand.mark.a11y` |
| Launcher label | R on a J18 path; changes only with the cutover under (c) (DEC-075, to be recorded) |

## 9. Copy

| Key | Class | EN | HE |
|---|---|---|---|
| brand.mark.a11y | N | Kokonada | Kokonada (Latin, bidi-isolated) |
| launcher label | R (strings.xml, J18) | unchanged until the cutover | — |

## 10. Component inventory

| Component | Mark |
|---|---|
| BrandMark (Views only, two discs, root `direction:'ltr'`) | F10, new |
| `markGeometry.ts` | new, shared v2 |
| `splashHandoff.ts` | new, page |
| two splash vectors, adaptive foreground, monochrome | new resources (J9, J11) |

## 11. Hardest plate placement per face
None. There is no field and no plate. Contrast is measured on the ground token per face.

## 12. Capture list
- **P12-01** splash.dark ⊕ and **P12-02** splash.light ⊕:
  - from the real app variant (BootTheme), never the lab;
  - via `adb shell cmd uimode night yes|no`;
  - mark 128 ± 1 dp;
  - the ground and both mark colours sampled against their tokens;
  - (R2, RA-146) plus `@320` and `@600` frames, with the mark centred.
- **P12-03** icon.adaptive, square and round masks, `@28` and API 34.
- **P12-04** icon.monochrome, API 34 and `@36`.
- **(R2) P12-05** retired.
- **P12-06** brandMark lab scene: `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, plus light RTL. Pixel-identical. The LTR half waits on X-LTR.
- **P12-08** badge check: a test notification on API 34; the launcher dot and the bead read as two things.
- **P12-09** the 16 KB check:
  - `zipalign -c -P 16 -v 4` passes;
  - every `.so` has a LOAD alignment of at least 0x4000;
  - a launch on the 16 KB AVD (API 35+), with `getconf PAGE_SIZE` = 16384.

**At the cutover's G11e, on the real activity:**
- **P12-07** handoff filmstrip, `-D1` and `-LM`.
- **P12-10** `font_scale 2.0` set with the app in the foreground: the routed page shows, with no RNBootSplashView in `dumpsys activity top`. Then a relaunch from Recents after `am kill`.
- **(R2, RA-147) P12-11** a locale switch from en to he while backgrounded, then resume: no RNBootSplashView, and the direction is applied.

**G11P (phone only):** a cold start of 1000 ms or less, as the median of 10 at the hide-call marker.

**Compliance:** CMP-029 and CMP-129 (no resemblance to Spotify, YouTube or Garmin); CMP-137 open (no Play track before it is ruled and before the cutover); CMP-120 listed.
=== END P12 spec ===

=== BEGIN P11 spec ===
# P11 · Sign-in (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

ONE JOB: Let a person start with one official Google button, having read before the tap who keeps what and why, and having accepted the terms by their own separate act.

**(R2, DEC-195 P1-I B)** The age step and its captures moved to P1's pack (P1·AGE, P1-A*). This pack holds sign-in only.

Capture ID grammar: P1 §0. Plain ground: no field, no AI line drawn as a separate row, no chrome, no banner. Both faces are equal; every value is a token.

**Reached:** only after a pass in this process (P1). **(R2, P1-K B; RA-143)** It never shows an end notice.

## S.1 Layout
A ScrollView whose content is at least the viewport tall, laid out as space-between. When the content is taller than the viewport, it is top-aligned and scrolls, with the scroll indicator shown.

**Identity, centred in the free space:**
1. BrandMark 80, decorative.
2. 24, then the wordmark `brand.wordmark`: `ui.display`, Heebo 300, `text.primary`, header, bidi-isolated.
3. 12, then the tagline `signIn.tagline` (R): `voice.m`, centred, at most 2 lines at 1.0 (L7).

**Bottom, start-aligned:**
1. **The first layer** (R), `ui.legal`, `text.secondary`, 8 apart, with no links inside the text:
   - `signIn.notice.firstLayer.who` (R2: "keeps");
   - (R2, REG P11-5) `signIn.notice.firstLayer.recipients`;
   - (R2) the shared AI constant `legal.aiDisclosure.short` (the same held slot as P10's, never re-typed);
   - `signIn.notice.firstLayer.choice`.
2. **(R2, item 70) 8, then `signIn.parental` (R):** `ui.legal`, `text.secondary`, shown to everyone.
3. 8, then LegalLinks:
   - "Privacy policy" (bound `PRIVACY_POLICY_*`, with Hebrew twins, item 73);
   - (R2, architect P11-5) "Terms of use" (bound `TERMS_OF_USE_URL`, `_LABEL`, `_HINT`, `_OPEN_FAILED`, which the held branch adds to `legalLinks.ts`).
   - `ui.body`, `text.primary`, underlined; rows of at least 48, side by side, 24 apart, wrapping. openURL only.
4. **16, then the terms row (items 30 and 31):** a Checkbox plus `signIn.terms.label` (R2: charter key), `ui.body`, `text.primary`.
   - One target of at least 48.
   - Box: 24, a keyline of 1.5 in `input.keyline`, radius `radius.xs` 6. Checked: `text.primary` fill with the `check` glyph in `text.onInk`.
   - Never pre-ticked. It survives a cancelled or failed attempt within the mount, and is cleared on unmount (RA-123 residual, accepted).
   - Ink only, never tinted.
5. The status slot, only when there is something to show: 16, ProgressText or the error InlineNotice, then 16. Otherwise a 24 gap.
6. **The sign-in Well** (DEC-195 FY-1 A: host `'button'`, `hintAlign 'start'`), min 56:
   - until ticked, `signIn.terms.hint`;
   - once ticked, the Google image, 180 × 40, centred in a 180 × 48 target. Never tinted, dimmed, padded or mirrored (CMP-099, CMP-127); the face picks the file.
   - **(R2, compliance P11-C2)** Every settled frame of the image is at opacity 1 and native scale. It is below 1 only during the `motion.respond` crossfade, and never rests dimmed.
   - A press while a hide is held is ignored unless the box is ticked.
7. 24, plus the inset.

**Other rules:**
- The first layer sits above the button, so it is read before the tap (REG-201, REG-044, REG-252).
- The button never moves under the finger; the status shifts the text above it.
- **Font 2.0:** everything reflows and scrolls. The image bounds stay equal to those at 1.0 within ±0.5 dp (QA-159).
- **RTL:** text right-aligned. The image is not mirrored, and its label stays English (DEC-051, DEC-195 P11-A). The wordmark stays Latin. The checkbox sits at the right.
- **Large screens:** the 560 column.

## S.2 States (each in both faces, at every font scale from 1.0 to 2.0)

| State | What shows |
|---|---|
| idle | as laid out; box unticked; the hint in the Well |
| idle.ticked | the Google button in the Well |
| busy | The image is unchanged and inert (a port-module latch, RA-33). "Signing in…" appears after 400 ms, announced once; the button exposes busy; the box ignores toggles. (R2, architect P11-3; RA-142) Busy ends only on the port's typed outcome. The exchange's 15 s deadline is built in the port and starts after the Google step (`src/auth/auth.ts:21-41`), and arrives as `network`. There is no page timer. |
| cancelled, inProgress | back to idle silently (#309) |
| error.network, .playServices, .noEmail, .rateLimited, .rateLimitedLater, .server, .rejected, .generic (kind `unknown`, and DEVELOPER_ERROR) | an InlineNotice in the status slot, ink only; one polite announcement; focus stays on the Google button. Never `message` (RA-34). |
| (R2, RA-144; RA-22) error.malformed | a 200 without a token, without a refresh, or with an id that is not 24 hex installs nothing → `signIn.error.server` |
| (R2, RA-120, RA-141) error.echoMismatch | only while recording is on: a success whose response lacks the stored terms version, or carries a different one, installs nothing → `signIn.error.server`. With recording off (item 69; O-6, version null), nothing is sent and nothing is expected. |
| (R2, RA-144; QA-017) chooserProcessDeath | a fresh process after death in the chooser lands on `age`, unasked (the pass was in memory only), with no error |
| privacy.openFailed / terms.openFailed | `PRIVACY_POLICY_OPEN_FAILED` or `TERMS_OF_USE_OPEN_FAILED`, plus the selectable address under the links |
| R slots | batch: ReservedSlots at budget; cutover: only the approved text (O1) |
| success | the route changes; no success screen |

**(R2, RA-141)** FY-5 is withdrawn. Terms and age travel in the exchange body (P11-E A; T4, owner (c)), with the server echo and the client's refusal as above. B1's fake SignInPort records nothing.

**(R2) Removed:** `idle.reason` (RA-143; REG-P1-G5-1).

## M. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| First frame | fade in over `motion.respond` | instant |
| Well: hint ↔ Google button | crossfade over `motion.respond`, with a `well.hold` of 400 ms; settled frames at opacity 1 | `motion.fadeReduced` 150 ms, with the same hold |
| Checkbox tick | fill and check over `motion.press` 100 ms | instant |
| Status in or out | fade + height reflow over `motion.respond` | instant reflow + 150 ms fade |
| Success | the P1 route fade | none |

## H. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## X. Accessibility

| Item | Rule |
|---|---|
| Order | wordmark (header) → tagline → who → recipients → AI line → choice → parental → privacy link → terms link → terms checkbox (role checkbox, checked state) → status → hint or the Google button ("Sign in with Google", DEC-104) |
| Status | polite, once per change; focus stays on the Google button (WCAG 4.1.3) |
| Never | the alert role, `Alert.alert`, a state colour, a time limit |
| Links | link role, with the bound hint in the locale's language |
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
| signIn.error.rateLimited (ICU; DEC-195 FY-3 A) | Too many tries. Try again in {minutes, plural, one {# minute} other {# minutes}}. | יותר מדי ניסיונות. אפשר לנסות שוב בעוד {minutes, plural, one {דקה} two {שתי דקות} other {# דקות}}. |
| signIn.error.rateLimitedLater | Too many tries. Try again a little later. | יותר מדי ניסיונות. אפשר לנסות שוב מאוחר יותר. |
| signIn.error.server | Kokonada isn't responding right now. Try again in a moment. | Kokonada לא מגיבה כרגע. אפשר לנסות שוב בעוד רגע. |
| signIn.error.rejected | Sign-in didn't go through. Try again. | הכניסה לא הצליחה. אפשר לנסות שוב. |
| signIn.error.generic | Something went wrong. Try again. | משהו השתבש. אפשר לנסות שוב. |

**The `rateLimited` rule:**
- `minutes` = ceil(retryAfterSec / 60), clamped to 1–15 minutes. DEC-195's "1–15 s" is read as minutes: the limiter's window is 15 minutes.
- With no Retry-After, the screen shows `rateLimitedLater`.
- Pin: Retry-After 900 gives 15; 61 gives 2; no header gives `rateLimitedLater`.

**R keys** (EN PROPOSALS; the regulatory-researcher drafts EN and HE; ⟦controller⟧ counts 48 and ⟦privacy contact⟧ 32):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| signIn.tagline | voice; truth-gated at M4 | Music tuned to how you feel. | voice.m, centred | 40 / 40 | 2 / 2 | 4 / 4 |
| signIn.notice.firstLayer.who (R2, REG P11-4: "keeps") | the controller and contact; what Kokonada keeps from Google; the purpose | Responsible for your data: ⟦controller⟧ · ⟦privacy contact⟧. When you sign in, Kokonada keeps your Google name, email address and Google account ID, to create and protect your account. | ui.legal | 230 / 253 | 6 / 7 | 11 / 14 |
| signIn.notice.firstLayer.recipients (R2, REG P11-5; item 43) | the recipients (hosting, database, error reports, email) and where data is stored (Sydney, no backup); the health clause optional and truth-gated on BE-264 (item 37); no undertaking claim (item 40) | Kokonada's providers for hosting, its database, error reports and email receive it; the database is in Sydney, Australia, with no backup. | ui.legal | 170 / 190 | 5 / 6 | 9 / 11 |
| legal.aiDisclosure.short (R2: one shared constant with P10; held slot, never `legalCopy.ts`; items 38 and 77) | one sentence true for everyone: the AI chooses music from the points marked, also estimates the state when health data is shared, and can be wrong | An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong. | ui.legal | 140 / 150 | 4 / 5 | 8 / 9 |
| signIn.notice.firstLayer.choice (R2, REG P11-6) | voluntariness and the s.11 legal-duty item; the result of refusing; the rights; a pointer to the policy | Signing in is your choice and no law requires it, but Kokonada can't be used without an account. You can see, correct or delete your data; the privacy policy explains how. | ui.legal | 190 / 209 | 5 / 6 | 10 / 12 |
| signIn.parental (R2, item 70) | for everyone: a user under 18 uses Kokonada with a parent's consent | If you're under 18, use Kokonada with a parent's consent. | ui.legal | 90 / 100 | 3 / 3 | 5 / 6 |
| signIn.terms.label (R2: charter key) | the person accepts the terms of use; no age wording, no link | I accept the terms of use. | ui.body (300 dp beside the box) | 60 / 66 | 2 / 2 | 4 / 4 |

**First-layer totals (R2):**
- EN: at most 820 characters, about 23 lines at 1.0 and 43 at 2.0.
- HE: at most 902 characters, about 27 lines at 1.0 and 52 at 2.0.
- At 1.0 in EN, the page scrolls on phones shorter than about 960 dp. At 2.0 in HE, the tallest state is about 2,500 dp.

**Bound read-only** (held branch, J18, (c)):
- `PRIVACY_POLICY_*` and `TERMS_OF_USE_*`, each with a Hebrew twin (item 73); `legal.privacyContact`; ⟦controller⟧.
- (R2, P11-C3) The DEC-186 address change moves `src/legal/legalLinks.ts:15` and `android/app/src/main/res/values/strings.xml:6` together, with a test pinning them equal. The same address goes in the Play Console field and on the OAuth consent screen.
- A tester build needs the published policy at the linked address (DEC-186).

**Removed:** `signIn.notice.age` (Q5); every `age.*` key (moved to P1); `signIn.links.terms` and `signIn.terms.openFailed` (R2: now the bound `TERMS_OF_USE_*`).

## I. Component inventory

| Component | Mark |
|---|---|
| Well (host `'button'`, `hintAlign 'start'`) | shared v2, on G |
| BrandMark | F10, new (P12) |
| GoogleSignInButton (image-only, no ActivityIndicator), AppleSignInSlot (0 nodes on Android) | F10, new |
| Checkbox, Icon `check` | F10, new (the legal group's G8) |
| LegalLinks, Link, ReservedSlot, InlineNotice, ProgressText, Heading, VoiceText, Text, ScreenFrame, Announcer | F10, new |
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
- **(R2, RA-141) P11-08f** error.echoMismatch (fake port with recording on), Base.
- **P11-09** privacy.openFailed ★, from a real failure (`pm disable-user` on the browser).
- **P11-09b** terms.openFailed, Base.
- **P11-10** R slots at budget: `-D2`, `-L2`, plus `-DR` at 2.0 with HE pseudo-text (the tallest state).
- **P11-11** narrow320, Base; **P11-12** large screen, both orientations, Base.
- **P11-13** TalkBack log of an error: one polite announcement, no alert role, focus on the button.
- **(R2, P11-C2) P11-14** image bounds at 1.0 and 2.0 (±0.5 dp), pixel equality under RTL, and pixel equality of the settled P11-01b frame with the asset.
- **P11-15** the checkbox unticked, ticked and focused: `-D1`, `-L1`, `-D2`, `-DR`, with keyline contrast.

**Filmstrips**, `-D1` and `-LM`: tick → Google button and untick → hint, with a storm (no turn faster than the hold).

**TalkBack dumps** on P11-01 and P11-01b.

**jest:**
- (R2, RA-145) **QA-176:** an unticked box makes 0 requests and 0 Google calls, including during a held hide;
- the `rateLimited` minutes table;
- C7: a cancel makes 0 requests; IN_PROGRESS is silent; 400/401 → rejected, 422 → noEmail, 429 → rateLimited, 5xx → server, a rejected fetch → network; the RA-33 mock-gap guard (`jest.setup.js:30-37`);
- (R2, RA-144) a malformed 200 installs nothing; process death in the chooser lands on `age`, unasked;
- (R2, RA-120) echo-and-refuse: a missing or different terms echo installs nothing;
- (R2, P11-C5; CMP-122) a catalog guard on every voice-role key (`signIn.tagline`, EN and HE) against Bellefair's cmap: no U+05F4, with a planted ״ that must fail;
- (R2, P11-C8) `GoogleSignin.configure` carries only `webClientId`: no `scopes`, `offlineAccess` or `forceCodeForRefreshToken`;
- no module under `src/pages/P11/**` reads `message` (RA-34);
- (R2, P1-C3; OPS-506) the release-bundle planted-import proof (P1's test).

**Obligations carried, not design:**
- (P11-C4) a TASKS row and a decision before the cutover on Credential Manager, plus an explicit `play-services-auth` version pin;
- the RA-120 G7 backend contract test (version, server time and age result persisted; a mobile-v2 request without them rejected, required for new accounts at the cutover);
- the `/api/auth/signup` and `/login` bypass of the age step and the terms (a BE-256 amendment or a new row).

**G11P (phone only):** a real release sign-in, a silent cancel, the Play services dialog, and the chooser after an involuntary end.
=== END P11 spec ===

=== BEGIN P10 spec ===
# P10 · Onboarding (spec.md v4, B1, at 45a6c7998087609c3df3218391761b3368b45b49)

ONE JOB: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

Capture ID grammar: P1 §0.

**Reached only** with an active session and `!seen(uid)`. Steps 1 to 3, then `markSeen(uid)` through the flags port (DEC-195 CTA wiring), then P1 resolves the next route.

**(R2, REG-206)** The device key is `koko.onboarding.<uid>.seen` (P10-A A: a per-uid device flag, no backend field).

**(R2, RA-152) Precondition:** the integration branch's successor of 13635c2 merges into `design/v2-b1` before P10's G7. Until then, the states marked ⟐ below have no source: the structural reading order (`Plate/readingOrder.ts`) and the late-exit rule (`EXIT_MIN_MS`, `exitPlayMs`).

## 1. The frame, top to bottom
1. The top row, 56, with Skip (`onboarding.skip`, Button text) at the end, on all three steps.
2. **The AI line** (R2, P10-E A; REG P10-1 and P10-2; compliance P10-C1):
   - the held R slot `legal.aiDisclosure.short`, a heldCopy ReservedSlot that never collapses and never imports `legalCopy.ts`;
   - the same constant as P11's first layer (items 38 and 77);
   - `ui.legal`, `text.secondary`, with a 16 info glyph;
   - pinned and present in step 1's first frame (QA-126), with no entrance of its own.
3. 24 (`layout.gap.aiToVoice`), then the step line: `voice.m`, `text.primary`, centred.
4. 24, then the Plate group: PlateEntry, RimLabels, BeadLayer and PlateTouch (child order per ruling 9). PlateTouch takes the `haptics: PlateHaptics` port from `src/app/ports/onboarding.ts`; the lab injects a recording fake (R2, architect P10-2).
5. 32, then the Well (host `'commit'`, `hintAlign 'center'`), min 56:
   - before a placement, `onboarding.plate.hint`, with its accessibility label `onboarding.plate.hint.a11y` through the additive `hintAccessibilityLabel` prop (DEC-195 FY-4, merged through the F10 lane before any B1 page's G8);
   - after one, CommitCTA "Continue", or "Begin" on step 3 (`radius.pill`, `cta.height` 56).
6. 16, then the pager row (48) with PagerDots.

**Plate anchoring (ruling 6b):**
- The block [step line, plate, Well] is centred between the AI line's bottom and the pager's top:
  - the step line is reserved at the height of the tallest of the three resolved step lines, at least 2 lines;
  - the Well is counted at `well.height`.
- The plate's centre is then fixed for the page's life at that size, scale and locale.
- A taller Well grows downward. If the block does not fit, the content scrolls.
- (R2) The AI line at its full budget only moves the centring input, which is the same on every step.

**Steps** change in place. The step line holds no placement words. There is no Genesis rehearsal.

**Plate behaviour (sacred, visual layer only):**
- taps are page-local: at most 3, with the oldest evicted;
- never emitted or persisted (RA-39);
- every placing touch goes through `screenToCircumplex`, which the page passes as `toPoint` (QA-087, QA-088);
- they persist across steps and are discarded at the exit;
- 16 dp of reach past the rim places a point, and 17 dp places nothing;
- a drag places at release.

**The list (DEC-195 FY-6):** PlateEntry (`hero.listEntry`) is the only path to EmotionListSheet. ListEntry leaves P10's SHARED BASE. A choice places a point through the same `onPlace`, under the same cap.

**CommitCTA (DEC-174; DEC-195 CTA wiring):**
- `onStart={cta.start}`;
- it shows and tints on admitted starts from these local taps only, and hides when no point is left;
- Continue moves to the next step; Begin and Skip call `markSeen(uid)`;
- **(R2, RA-150) the CTA also starts in fallback,** because F1's JS ledger is present at G (`src/design/v2/field/FieldView.tsx:27-30`, per 0010). There is no dead end.

**Field:**
- FieldView: the direction from `useTokens()`, the face, the statics and the local taps; stress 0, confidence null, genesis false; the tier from MotionPorts.
- Before the first tap, only the rest glow shows. At the still tier, a fixed clock at t*.
- **(R2, RA-151)** The real `active` prop (`FieldView.tsx:102-121`, per 0010) is bound to focus and app state, so blurred or backgrounded means 0 Skia frames.
- **Quiet slots:** 0 top row; 1 AI line; 3 step line; 4 Well; 2 pager; 5 unused.

**Reserved consent place (DEC-066; items 74 and 75; compliance P10-C2; architect P10-4):**
- **App builds:** it renders nothing and takes no space.
- **Lab only** (a dial, default off): on step 1 the Well becomes `well.consentSlotHeight` 108, holding a hatched line plus two equal 48 dp pill outlines, decline-side first. They are inert: no role, no label, no action, not focusable. They carry the "RESERVED · not final" marker (the reservedPlace kind).
- The plate is inert and PlateEntry hidden while it shows. No copy.

**Back:**
- **(R2, RA-153)** With EmotionListSheet open, back closes the sheet first.
- On steps 2 and 3, back returns to the previous step and keeps the points.
- On step 1, back exits the app, with no sign-out.

## 2. States (each in both faces, at every font scale from 1.0 to 2.0)

| Group | States |
|---|---|
| Steps and points | steps 1, 2 and 3 × 0, 1 or 3 points; replace (a 4th evicts the oldest); remove the latest; remove the last one (focus to the plate node) |
| CTA | hidden; shown in each tint quadrant; neutral |
| Consent place | app: absent; lab: off or on |
| Field tier | full, low, still; (R2, RA-150) fallback with the CTA starting |
| Slow (⟐) | a JS thread under load: a late bead exit is compressed, never skipped |
| Exits | skip, begin |
| Failures | a failed KV write: completes in memory and shows again next launch, with no UI |
| List | the sheet open; a point chosen from it; back closes the sheet |

- **Font 2.0:** scrolls between the fixed rows; the rim band is 56; the step line runs to at most 4 lines; the Well grows downward.
- **RTL:** Skip on the left; the AI line right-aligned with its glyph on the right; the pager runs right to left; the plate stays LTR (R7).
- **Large screens:** the 560 column; the plate scales by the short side, between 264 and 340.

## 3. Motion

| Moment | Full and low tier | Reduced (still tier) |
|---|---|---|
| Entry | the P1 route fade brings the whole page; then the rest glow rises over `motion.drift` | the still at t*, with one `fadeReduced` ramp |
| Step change | the step line and the pager crossfade over `motion.respond`; the plate stays put | 150 ms |
| Bead entrance | the grey twin (OKLab L of the fill, chroma 0) 0→1 over `motion.press` 100 ms; then, from the frame it is opaque, the colour disc 0→1 over `motion.respond` 350 ms; scale from 0.6 to 1 on `motion.settle` (`motion.placement`). Never translucent in colour (F1, P0). | one frame, opaque, full colour |
| Bead exit (⟐ for the late case) | the colour disc 1→0 over `motion.press`, then the grey opacity 1→0 over `motion.respond`, scale held. A bead caught translucent fades at once with no colour. **(R2) A late exit plays over what is left of its timeline, never less than `EXIT_MIN_MS` = `motion.respond` = 350 ms, which the designer confirms:** compressed, never skipped. | gone in one frame |
| Rim letters | knocked out in the frame a bead appears. Near a leaving bead they return with opacity 1 − (bead opacity ÷ its opacity when the fade began), on the UI thread, only during an exit. They stay out near any live bead. | they return in the frame the bead goes |
| CTA show, hide and tint | DEC-174 | `fadeReduced` |
| Well hint | gives way on the CTA's show ramp (`motion.settle`) and returns on its hide ramp (`motion.respond`) | `fadeReduced` |
| Sheet | over `motion.respond` | 150 ms |
| Exit | the P1 route fade | none |
| Field | the breath law | the still at t* |

All bead motion runs on the native driver.

## 4. Haptics (Abyss; `haptics.minEventGap` 80 ms; through the injected port)

| Moment | Token | Pattern |
|---|---|---|
| Place (tap, drag release, list choice) | haptics.place | TICK@0:0.50 |
| Replace | haptics.replace | TICK@0:0.50, TICK@60:0.30 |
| Remove | haptics.remove | TICK@0:0.30 |
| Continue, Begin, Skip, the consent place, the sheet | — | none |

## 5. Accessibility

| Item | Rule |
|---|---|
| Order (⟐ structural) | Skip → the AI line (not a live region) → the step line → the plate node (PlateEntry: button, `plate.a11y.label`, `plate.a11y.hint`; activate opens the list) → the rim words top, bottom, right, left, in every locale → the latest bead (Remove action) → the CTA while shown → the pager as one node, "Step n of 3" |
| Focus | to the step line on a step change; to the plate node when Remove leaves no point; back to the plate node when the sheet closes |
| Placements | announced politely (`announce.*`) |
| Never | a screen-reader user is never told to tap the plate |
| Targets | Skip 48; CTA 56; latest bead 48; the plate node D × D |
| AI line | 4.5:1 over the worst field frame (DSN-024; C(2026) 7702 ¶142) |
| Font | no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` on the step line, the AI line, the hint or the CTA (QA-013) |
| Element IDs | `hero.cta`, `hero.cta.label`, `hero.plate.bead.<0–2>` (+ `.setting`), `hero.plate.bead.leaving`, `hero.plate.touch`, `hero.plate.bead.latest.a11y`, `hero.listEntry`, `hero.well`, `hero.aiLine`, `hero.voiceLine`, `hero.plate.word.<top/bottom/right/left>`, `hero.plate.rim` |

## 6. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| onboarding.continue | Continue | המשך |
| onboarding.begin | Begin | להתחיל |
| onboarding.skip | Skip | דילוג |
| onboarding.pager.a11y (ICU) | Step {n} of {m} | שלב {n} מתוך {m} |
| onboarding.plate.hint | Tap the plate to place a point. | אפשר לגעת בלוח כדי לסמן נקודה. |
| onboarding.plate.hint.a11y | Open the plate's list to place a point. | אפשר לפתוח את רשימת הלוח כדי לסמן נקודה. |

**R keys** (EN PROPOSALS; ReservedSlots in the batch):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| legal.aiDisclosure.short (R2: held slot shared with P11; items 38 and 77) | one sentence true for everyone (ruling 38) | An AI chooses music from the points you mark and, if you share health data, also estimates your emotional state; it can be wrong. | ui.legal (312 dp beside the glyph) | 140 / 150 | 4 / 5 | 8 / 9 |
| onboarding.step.1.line | invite one placement | Place a point for how you feel right now. | voice.m, centred | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.2.line | the cap, and that the newest can be undone | Add up to three. The newest can be taken back. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.3.line | a capability claim, truth-gated at M4 (DAN-135) | Each time, Kokonada tunes the music to your points. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| plate.a11y.label (shared with P2) | names the plate | The plate | TalkBack label | 30 / 33 | — | — |
| plate.a11y.hint (shared with P2; P2's G1 classifies it) | the plate holds up to three points; a double-tap opens a list; never "tap the plate" | Holds up to three points. Double-tap to pick from a list. | TalkBack hint | 90 / 100 | — | — |

**Shared P2 keys** (budgets owed at P2's G4): `plate.rim.*`, `plate.rim.a11y.*`, `announce.*`, `bead.latest.*`, `placement.*`, `list.*`.
- Provisional: `list.title` ≤ 24 / 26; each `list.item.*` ≤ 24 / 26; `list.close` ≤ 12 / 14.

## 7. Component inventory

| Component | Mark |
|---|---|
| Plate, RimLabels, Bead + BeadLayer + `useBeadPresence`, PlateTouch, PlateEntry, CommitCTA, Well | shared v2, on G (⟐ `readingOrder.ts` and the late exit arrive with the 13635c2 successor) |
| FieldView (with `active` and F1's fallback ledger), FieldFallback | shared v2, on G |
| Well `hintAccessibilityLabel` | an additive shared v2 change (FY-4, F10 lane, before any page G8) |
| Sheet, EmotionListSheet | F10, new |
| VoiceText, Button (text), PagerDots, AiDisclosure, ReservedSlot (heldCopy and reservedPlace kinds), Heading, Text, ScreenFrame, Announcer | F10, new |
| OnboardingPanel, `onboardingModel.ts` | new, page |
| ListEntry | (R2) removed from P10's SHARED BASE |

## 8. Hardest plate placement per face (`design-tokens/direction.abyss.tokens.json` `hardest`)
- **dark:**
  - `reach.top`, beads I (−0.5, 0.85), J (0, 0.98), J (0.5, 0.85), genesis hold: for `hero.aiLine` and `hero.voiceLine`;
  - `word.top`, J (0.02, 0.948) at 1.0 and (0.02, 0.872) at 2.0;
  - `reach.bottom`: for `hero.cta.label`;
  - `edge.rim`, C (0, −1), at 3:1.
- **light:**
  - `reach.top`;
  - `word.top`, I (−0.02, 0.948) at 1.0 and (−0.02, 0.872) at 2.0;
  - `reach.bottom`;
  - `edge.rim`, R (−0.01, −1).
- The contrast report takes the minimum over one full field cycle at these placements.

## 9. Capture list (P1 §0 grammar)

**Steps:**
- **P10-S1** step 1 at rest ★.
- **P10-S1b** one point with the CTA ★.
- **P10-S2** three points ★.
- **P10-S3** Begin ★.

**Plate:**
- **P10-P1** the hardest word placements per face, `-D1`, `-L1`, `-D2`, `-L2`, with the band edges outlined and no ink crossing them. Hebrew in Heebo at `-DR` 1.0 and 2.0.
- **P10-P3** reach and sweep, Base.
- **P10-E** `edge.rim` per face, Base.
- **P10-A** anchoring: the plate centre pixel-equal across S1, S2, S3 and the lab consent place, at `-D1` and `-D2`.

**Field, CTA and text:**
- **(R2, DEC-195 P1-P B) P10-Q** the field is 0 inside P10's quiet bands (slots 0, 1, 3, 4 and 2) in every frame at `reach.top` and `reach.bottom`, `-D1` and `-L1`.
- **P10-C** CTA tints in each quadrant, including light joy deep mid-transition, Base.
- **P10-F** the field at full, low, still and fallback, `-D1` and `-L1`.
- **(R2, RA-150) P10-F2** forced fallback: one tap shows Continue, and Begin completes. Base.
- **P10-D** the AI line at `reach.top` ★, plus (R2, compliance P10-C4) `-D2@36` with Skip.
- **(R2) P10-D2** the AI line at its full budget (140 / 150) with pseudo-text at 2.0, `-D2`, `-L2`, `-DR`: the plate does not move.

**RTL, consent place, list and sizes:**
- **P10-R** the plate LTR under RTL ★.
- **(R2) P10-K** the lab consent place (inert, marked "RESERVED · not final"), Base + `-D2`.
- **(R2) P10-K2** an app-variant frame of step 1: nothing rendered, no space taken (the cutover's G11e).
- **P10-L** the list sheet at 2.0, `-D2`, `-L2`.
- **P10-L2** a point placed from the sheet, Base.
- **(R2, RA-153) P10-L3** back closes the sheet, Base.
- **P10-N** narrow320, Base; **P10-W** large screen, Base.

**P10-NR, never red (F1):**
- seam-pair filmstrips (`neverRedScenes.seam`) and `ringHalo`, both faces, entrance and exit;
- every translucent frame is grey, and the sampled-colour list shows none in the red band;
- a planted coloured-fill case fails the sweep (jest, float and 8-bit).

**Filmstrips**, `-D1` and `-LM`:
- entry → step 1;
- a step change;
- place, replace and remove with the grey-then-colour seam;
- ⟐ a late exit under a loaded JS thread (compressed to no less than 350 ms, never skipped);
- rim letters returning;
- skip; begin.

**TalkBack:**
- dumps with the field paused (RA-43) on S1, S1b and S2;
- ⟐ a swipe log of the plate node → top → bottom → right → left → latest bead, in EN and forced HE;
- focus on the plate node after removing the last point.

UI idle within 5 s.

**jest:**
- the brief's page test 10 (fallback CTA, RA-129);
- the RA-128 sheet-back test;
- (R2, P10-C3; CMP-122) the voice guard on `onboarding.step.*.line` and `plate.rim.*`, EN and HE, against Bellefair's cmap: no U+05F4, with a planted ״ that must fail;
- no import of `legalCopy.ts` (`legalSingleSource.test.ts`, `labExclusion.test.ts`);
- the RA-40 AST guard with its planted file;
- blurred, backgrounded and still each give 0 frame callbacks through the real `active` prop;
- (R2, P10-C5; OPS-506) the release-bundle planted-import proof (P1's test).

**G11P (phone only):** field, ring, dither and never-red; Perfetto timing; QA-088 on a Hebrew-locale phone; 0 Skia frames while still or blurred.
=== END P10 spec ===

AUTHORED @ 45a6c7998087609c3df3218391761b3368b45b49