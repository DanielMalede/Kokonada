B1 PK round 1, wave 1: designer authoring (G0 ONE JOB and G4 spec.md) for P1, P12, P11 and P10 at Y = ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3.

## Covering note

**Sources I read.**
- On Y, in the page worktree `.claude/worktrees/v2-b1` (branch `design/v2-b1`, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3); paths relative to the repository root:
  - `.claude/commands/page.md` (BATCH MODE, G4 and G8d);
  - `mobile/KokonadaHealth/src/design/v2/components/Well/Well.tsx` and `wellMotion.ts`;
  - `components/PlateTouch/PlateEntry.tsx`;
  - `components/Bead/beadTimeline.ts`;
  - `src/design/v2/tokens/tokens.generated.ts`;
  - `design-tokens/direction.abyss.tokens.json:332-588` (`hardest` and `neverRedScenes`);
  - `src/auth/authErrors.ts`;
  - `src/auth/authSession.ts:18-43`;
  - `src/legal/legalCopy.ts:15` and `legalLinks.ts:15-18`;
  - `src/design/lab/scenes/HeroScene.tsx`.
- On 13635c2, in `.claude/worktrees/v2-hero-lab`: `components/Bead/Bead.tsx:1-25`, `beadTimeline.ts` (`EXIT_MIN_MS`, `exitPlayMs`) and `components/Plate/readingOrder.ts`.
- Private sources, cited as sources only:
  - my `Kokonada-private/design-v2/B1_SPECS_rev_designer_2026-11-24.md`;
  - `Kokonada-private/design-v2/F10_G8_hero_designer_rulings_2026-11-25.md` and `Kokonada-private/design-v2/F10_G8_hero_architect_rulings_2026-11-25.md`;
  - `Kokonada-private/design-v2/B1_CHARTERS_rev_architect_2026-11-24.md`;
  - `Kokonada-private/design-v2/B1_PK_resilience_QA_2026-11-24.md`;
  - the two G1 summaries;
  - `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md`, items 1 to 65.

**What changed since my 11-24 drafts.** Every change is marked "(Y)" in the specs.
1. **The age screen moves from P1's pack into P11's** (P11·AGE). This follows the architect's charter, which puts `age/AgePage.tsx` and `age/AgeBlockedPage.tsx` in P11's PAGE SLICE, and P1's `BootFrame` shows the reason notice. P1 keeps the `age` and `ageBlocked` routes and the reason-notice rule. The capture IDs follow the architect's numbering: P11-A0 to A9 and B0 to B1, with P1-12 an alias of P11-A4.
2. **#309 is mapped into P1's states.** `authSession.ts:18-23`: `unavailable` keeps the session and shows `unreachable` or `offline`; `dead` gives `boot.ending`, then the age route with the `sessionEnded` notice; `cleared` shows no notice.
3. **#310 has landed,** so P11's first layer no longer names the profile picture (ruling 6).
4. **Rulings 30 to 33 add a separate terms-of-use checkbox to P11.**
   - It is never pre-ticked, and the terms link becomes a real R link.
   - A Well (host `button`) holds the Google button's place until the box is ticked.
   - The version and time stored are T4 under owner (c), not B1.
5. **Ruling 38:** the AI line becomes one sentence that is true for everyone. P10 budgets for it, and the plate never moves when it lands.
6. **Rulings 22 and 28:** the privacy contact and the controller line now have known forms. Both stay bound constants from the held branch (J18), never typed into a key.
7. **Ruling 58:** the reserved consent slot's two pills become inert outlines with no role.
8. **F10 G8 rulings folded in:**
   - the plate's TalkBack order: plate node, then top, bottom, right, left, then the latest bead;
   - focus goes to the plate node when Remove leaves no point;
   - the PlateEntry list button replaces the visible ListEntry;
   - the bead's grey-while-translucent entrance and exit rows;
   - a late exit is compressed to no less than `motion.respond`, never skipped (13635c2);
   - the Well's host kinds and hint alignment;
   - P10's plate anchoring;
   - the `plate.a11y.hint` intent;
   - the element IDs (F2) and `radius.pill`.
9. **`signIn.error.rateLimited` no longer promises a flat 15 minutes.** The limiter is shared with refresh, so Retry-After can be shorter (RA-35). The copy now uses the minutes from Retry-After, with a fallback key that names no duration.
10. **P10's step 2 line no longer says "tap",** under ruling 9's never-tell-a-screen-reader-user-to-tap rule. The Well's visible hint gets a separate accessibility label.
11. **Each spec names the hardest plate placement per face,** from the token file's `hardest` list.

**Forks (G2).** None is a law, privacy or consent fork except where marked.
- **FY-1 (P11):** how the terms tick gates sign-in.
  - Option A (recommended): a button-host Well, with the hint in place until the box is ticked.
  - Option B: the Google button always shows, and a tap without the tick shows a status line and moves focus to the box.
  - Both meet ruling 31. A is consistent with L9 and never puts an error under the finger. The regulatory-researcher confirms at G5 that A meets "ticked before sign-in".
- **FY-2 (P11·AGE):** three specific invalid lines, or the architect's single `age.invalid`. I recommend three (WCAG 3.3.1 and 3.3.3).
- **FY-3 (P11):** `rateLimited` with minutes from Retry-After, or no duration. G1 decides under RA-35. I recommend minutes, with the no-duration fallback.
- **FY-4 (P10, component):** the Well gains an optional `hintAccessibilityLabel`. This is a G8 change to `Well.tsx`.
- **FY-5 (P11, architect; T4 and owner (c)):** how the terms acceptance travels. I suggest P11-E's option A: the same exchange body, with the server stamping the version and time.
- **FY-6 (P10):** no visible list button; PlateEntry is the only path to the list. Compliance and regulatory confirm at G5.
- **Owed before a batch PR presumes them (T9):** DEC files for rulings 21 to 63.

**Not verified.**
- I have no shell, so I did not check that Y resolves or confirm 13635c2's full diff.
- `Bellefair-Regular.ttf` and v2 `BrandMark` and `markGeometry.ts` are absent on Y, as expected; they are new.
- Contrast figures are arithmetic from the token hex values, not evidence.
- The M4 AI line text, Google's Hebrew label, and ADR-0017 on #312 (not read).
- The boundary-month rule (O-1) is still open, and the screen is the same either way.

ONE JOB P1: Keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame.
ONE JOB P12: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.
ONE JOB P11: Let a person start honestly: one neutral question, then the terms and one official Google button, having read before each tap what is kept, who keeps it and on what terms.
ONE JOB P10: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

=== BEGIN P1 spec ===
# P1 · Shell and system states (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: Keep every person in the right place inside one quiet, uncoloured frame, and when the connection or the session fails, say so plainly and without blame.

Direction: Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal and follow the OS, with dark when the OS reports nothing (DEC-034). Every value below is a token from `design-tokens/*.tokens.json`, read through `useTokens()`. A number given here is that token's value on Y, for the reader only.

## 0. Capture ID grammar (used by every capture list in this spec)
- An ID such as `P1-05` names one state. Its suffix names one capture:
  - `-D1`: dark, font 1.0, full motion, LTR, API 34;
  - `-L1`: light, 1.0, full, LTR, API 34;
  - `-D2` and `-L2`: font 2.0;
  - `-DR`: dark, forced RTL (HE), 1.0;
  - `-LM`: light, reduced motion (still tier), 1.0;
  - `-DB`: dark, battery saver (low tier), 1.0.
- **What the marks expand to:**
  - Base = `-D1`, `-L1`.
  - ★ = Base + `-D2`, `-L2`, `-DR`, `-LM`, `-DB`.
  - ⊕ adds `@28`, `@30` and `@36` to `-D1` and `-L1`.
- **Every capture carries:** bounds in dp, contrast (foreground from the token value, background sampled inside the element's bounds), and the manifest fields of page.md G11e.
- Every `-D1` also carries a TalkBack dump.
- Lab limits (RA-48): the lab forces RTL, so a capture that wants LTR uses the launch-argument direction. The manifest records the `isRTL` and the tier that JS observed, and a capture whose observed state differs from the one requested is refused.

## 1. Boot routes (Y: route names aligned with the architect's charter)
Routes show no chrome. The banner shows on `connect` and `main` only.

| Route | Shows |
|---|---|
| `boot` | P12's native splash while reading. (Y) While an end tears down (`session==='ending'`): `boot.ending`, the ground alone, then after `feedback.progressDelay` (400 ms) one centred ProgressText `shell.ending`, announced politely once. |
| `age` | P11·AGE (P11's slice), inside P1's BootFrame |
| `ageBlocked` | P11·AGE's blocked state, terminal for the process |
| `signIn` | P11, inside BootFrame |
| `onboarding` | P10 |
| `connect` | P6; a lab PlaceholderPage until B3 |
| `main` | MainTabs |

- **(Y) The reason notice.** BootFrame shows the one-time end notice above the first pre-sign-in route after an end with reason `sessionEnded` or `accountDeleted`. That route is the age step, or P11 if the attestation survived the end (G1 question carried).
  - The notice is an InlineNotice (info, ink only), as wide as the column, followed by 24 (`spacing.7`).
  - A voluntary logout shows no notice.
  - Precedence follows the charter: accountDeleted, then loggedOut, then sessionEnded.
- **Back:** on `age`, `ageBlocked`, `signIn` and every root of `main`, back exits the app. On a pushed screen it pops. On a modal it dismisses.
- **Late facts (RA-10):** a route change caused by facts that land after the deadline waits for a quiet moment (no focused field, no open sheet, no press in progress), then uses the route fade.
- **Health Connect:** its onboarding intent never routes to P10.

### (Y) Session facts → what the shell shows (#309: `src/auth/authSession.ts:18-23`)

| Fact | Shell |
|---|---|
| A cold start, refresh `ok` | `main` |
| A cold start, refresh `unavailable`, the network offline | `main` with the session kept, plus the `offline` banner after the grace |
| A cold start, refresh `unavailable`, the network online (429, 5xx, a throw) | `main` with the session kept, plus the `unreachable` banner after the grace. Never shown as offline (RA-18). |
| A refresh `dead` (401) | `boot.ending`, then `age` (or the first pre-sign-in route) with the `sessionEnded` notice |
| `cleared` (a voluntary logout) | `boot.ending`, then `age`, with no notice |
| `accountDeleted` (a 2xx DELETE) | `boot.ending`, then `age` with the `accountDeleted` notice (R) |
| The socket drops while a session is live | `reconnecting` after the grace, then `backOnline` or `offline` / `unreachable` |

## 2. Anatomy of `main`

| Zone | Component | Size (tokens) | Rules |
|---|---|---|---|
| Top row | TopBar (root) + Avatar | `topBar.height` 56 + the top inset | Transparent: no fill, title or hairline. The Avatar sits at the end; the disc (`avatar.size` 36) sits on the end gutter, and its `avatar.target` 48 overhangs by 6. |
| Content | the routed tab page | flex | Laid out between the chrome rects. A field tab's field runs full-bleed beneath the chrome (X-3). |
| Notice slot | ConnectionBanner, or the readings InlineNotice | 0, or `row.min` 56 with `spacing.3` 8 above and below | In the layout flow; one at a time; the banner wins. |
| Strip slot (X-2) | NowPlayingStrip (B2, G8-6) | 0, or `row.twoLine` 72 | Shows on every main tab while PlaybackPort reports a loaded item, playing or paused. A tap pushes P3. B1 builds the slot only; the lab shows a ReservedSlot of 72 tagged "RESERVED · not final". |
| Nav | NavBar + 3 NavItems | `nav.height` 64 + the bottom inset | Bare (`nav.surfaceOpacity` 0, no top line). Each item: a 24 icon, a 4 gap, the `ui.nav` label, and a dot zone of 8. Active: `nav.activeLabel`, weight 600, a 4 dp dot (`nav.active.dot`). Inactive: `nav.inactive`, weight 500. |

- **The bottom stack**, top to bottom: notice slot, strip slot, nav. The three are contiguous; the notice and the strip move the content's bottom edge, and the nav never moves.
- **Chrome rects (X-3):** `useChromeRects()` returns the top row, the notice, and nav ∪ strip.
  - Each rect is as wide as the window.
  - The top rect runs from the window's top, status bar included. The nav ∪ strip rect runs to the window's bottom, inset included.
  - During a reflow, a rect is the union of its start and end rects.
  - Rects update in the same layout frame as a change of font scale, rotation or insets.
  - Only the field law adds `quiet.grow` (8) and the feather.
  - Slot map: the top row is quiet slot 0, nav ∪ strip slot 2, the notice slot 5. The bands meet with no visible seam.
- **TopBar variants:**
  - pushed: a back IconButton at the start (mirrored in RTL), then a `ui.title`, start-aligned;
  - modal: the title at the start, a close IconButton at the end.
- **Avatar:**
  - pending (before /me answers): the `person` glyph (`icon.s` 20, `text.secondary`) in an `avatar.fill` disc with a 1 dp `line.control` ring;
  - ready: the monogram crossfades in (`ui.label`, weight 500, `text.primary`, `allowFontScaling` off, decorative);
  - a name with no usable letter keeps the glyph;
  - never a photo (#310: no picture is stored);
  - label "Your profile", role button.
- **Monogram (RA-23), with no Intl.Segmenter:**
  1. NFC-normalise.
  2. Drop the bidi controls (U+200E, U+200F, U+202A–U+202E, U+2066–U+2069) and whitespace.
  3. Take the first letter or digit, with its following combining marks, upper-cased if it has case.
  4. If none exists, show the person glyph.

## 3. States (each is designed in both faces and for every font scale from 1.0 to 2.0)

| State | What shows | Copy |
|---|---|---|
| main.session, main.body, main.archive | the active item; PlaceholderPage in the lab | `shell.nav.*` |
| profilePending → profileReady | the glyph crossfades to the monogram | `shell.nav.you` |
| profileNoLetter | the glyph stays | the same |
| offline (after the grace) | banner: cloud-off glyph, text, "Try again" | `shell.offline.title`, `.body`, `.retry` |
| unreachable (online; refresh or server `unavailable`) | banner: notice glyph, text, "Try again" | `shell.unreachable.title`, `shell.offline.retry` |
| reconnecting | banner: cloud glyph + ProgressText; no action | `shell.reconnecting` |
| backOnline | cloud-check glyph, hidden after the hold; only after an offline or unreachable banner was visible | `shell.backOnline` |
| retryFailed | back to offline or unreachable, with one polite announcement | `shell.offline.still` / `shell.unreachable.still` |
| offline.coldStart (Y: session kept, #309) | main, plus the banner after the grace | as offline |
| unreachable.coldStart (Y, #309) | main, plus the unreachable banner after the grace | as unreachable |
| readingsNotice | InlineNotice (info) with dismiss; once per window; only for an account whose health lane is open | `shell.notice.readingsRejected`, `.dismiss` |
| strip.present / strip.absent | the slot at 72, or 0. With the banner, the notice sits above the strip and the nav stays put. | — |
| pageError.tab | ErrorState fills the content; TopBar, strip and nav stay | `shell.error.title`, `.retry` |
| pageError.modal / pageError.pushed | a full-page ErrorState: "Try again" (Button ink) and "Close" (Button text) | + `shell.error.close` |
| rootError | the splash hides, then a full-screen ErrorState on the ground with no chrome | `shell.error.title`, `.retry` |
| boot.ending (Y: renamed from `ending`) | ground only; after 400 ms a centred one-line ProgressText; the teardown finishes regardless | `shell.ending` |
| reasonNotice.sessionEnded / .accountDeleted (Y: BootFrame) | InlineNotice above the first pre-sign-in route | `shell.notice.sessionEnded` (N) / `shell.notice.accountDeleted` (R) |
| link | no UI. An `error=` link on main shows an InlineNotice until P6 exists. | `shell.link.notConnected` |
| narrow320 / large | the column; on ≥ 600 dp all chrome aligns to `content.maxWidth` 560 | — |

- **The banner** changes state at most once per hold. Its text is ink only (DSN-020): never `state.*`, never red.
- **ErrorState:** the notice glyph (`icon.m` 24, `text.secondary`), 16, then the title in `ui.title`, centred and one line at 1.0. It wraps at 2.0 and keeps its alignment (L7: one-line statement). The actions sit at the bottom.
- **Font 2.0:** nav labels wrap and the nav grows; the strip grows; the avatar stays fixed (no font scaling).
- **RTL:** the avatar on the left; the nav order mirrored; in a notice, the glyph on the right and the action on the left.

## 4. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Route between roots | native fade at `motion.respond` (350 ms) where the platform honours it; the capture records which | none |
| Tab switch | instant | instant |
| Banner, notice or strip, in or out | height reflow + opacity over `motion.respond`; the quiet band covers the union of the two rects for the whole reflow | instant reflow + `motion.fadeReduced` (150 ms, linear) |
| NavItem becomes active | weight switch; dot fades over `motion.respond` | instant |
| Monogram, ErrorState, boot.ending ProgressText | crossfade or fade over `motion.respond` | 150 ms |
| Reason notice | arrives with its route, with no fade of its own | the same |

## 5. Haptics

| Moment | Haptic |
|---|---|
| Nav select, button press, banner retry, every state change | none (`haptics.nav` and `haptics.press` are empty in Abyss) |

## 6. Accessibility

| Item | Rule |
|---|---|
| Order on main | Avatar ("Your profile", button) → content → notice → strip → nav |
| Nav | the container is a tablist; each item is a tab with a selected state |
| Banner | polite; one announcement per transition; at most one per 5 s, with the final state announced at the window's end only if it differs; never the alert role; the action is a button |
| "Back online." | announced only after an offline or unreachable banner was visible (RA-17) |
| ErrorState | focus moves to its title |
| boot.ending | the ProgressText is announced politely once |
| Reason notice | read first on its route; not a live region (it arrives with the page) |
| Never | `accessibilityRole="alert"`, `Alert.alert`, an assertive region, a state colour |
| Targets | avatar 48; nav items a third of the width × 64; banner action and dismiss 48; error buttons 56; strip ≥ 72 with its own controls ≥ 48 (B2) |
| Status messages | announced without moving focus (WCAG 4.1.3) |
| Floor | WCAG 2.2 AA plus 48 dp targets |

## 7. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| shell.nav.session | Session | סשן |
| shell.nav.body | Body | גוף |
| shell.nav.archive | Archive | ארכיון |
| shell.nav.you | Your profile | הפרופיל שלך |
| shell.offline.title | You're offline. | אין חיבור לרשת. |
| shell.offline.body | Music needs a connection. | המוזיקה צריכה חיבור. |
| shell.offline.retry | Try again | לנסות שוב |
| shell.offline.still | Still offline. | עדיין אין חיבור. |
| shell.unreachable.title (G1 confirms N) | Kokonada can't be reached right now. | אי אפשר להתחבר ל-Kokonada כרגע. |
| shell.unreachable.still (G1 confirms N) | Still can't reach Kokonada. | עדיין אין חיבור ל-Kokonada. |
| shell.reconnecting | Reconnecting… | מתחברים מחדש… |
| shell.backOnline | Back online. | החיבור חזר. |
| shell.ending | Signing out… | מתנתקים… |
| shell.notice.readingsRejected | Some readings couldn't be used just now. | חלק מהמדידות לא נקלטו כרגע. |
| shell.notice.dismiss | Dismiss | סגירה |
| shell.notice.sessionEnded | You've been signed out. Sign in to continue. | החיבור לחשבון הסתיים. אפשר להתחבר שוב. |
| shell.error.title | This page didn't load. | הדף לא נטען. |
| shell.error.retry | Try again | לנסות שוב |
| shell.error.close | Close | סגירה |
| shell.link.notConnected | That connection wasn't completed. | החיבור לא הושלם. |
| shell.back | Back | חזרה |
| shell.modal.close | Close | סגירה |

**R key** (a ReservedSlot at its budget in the batch):
- **`shell.notice.accountDeleted`.**
  - Intent: states only what the deletion completed, after a 2xx DELETE (REG-217, OD-8).
  - PROPOSAL: "Your account was deleted."
  - Role: ui.body in a notice.
  - Budget: EN ≤ 80 and HE ≤ 88 characters; lines at 1.0: EN 3, HE 4; at 2.0: EN 6, HE 7.

**ReservedSlot rule:** it lays out pseudo-text of exactly the budget in the slot's role at the current scale (EN under LTR, Hebrew pseudo-glyphs under RTL), paints `reserved.hatch` over it, and keeps the slot's role.

**O1 (rulings 10 and 14):** no page enters navigation while a regulated slot it renders shows anything but the approved text.

## 8. Component inventory

| Component | Mark |
|---|---|
| NavBar, NavItem, TopBar, Avatar, ConnectionBanner, InlineNotice, StatusMark, ErrorState, ProgressText, Button, IconButton, Icon (DT-10 with `person`; nav.session's point lower right), ScreenFrame, Text, Heading, Announcer, ReservedSlot | F10, new at G8 (none on Y) |
| BootFrame, ChromeHost + `useChromeRects()`, StripSlot, PageErrorBoundary | new, page (P1 slice) |
| NowPlayingStrip | F10, B2 G8-6 (slot only in B1) |
| FieldView (P1-22 only) | shared v2 (on Y) |
| PlaceholderPage | lab only |

**Ledger additions (Y):** `shell.strip.min` = `row.twoLine`; `reserved.hatch` (`line.hairline`, width 1, 45°, pitch `spacing.8`, lab only).

## 9. Hardest plate placement per face (for P1-22, the chrome over the field)
- **dark:** `reach.top`, beads I (−0.5, 0.85), J (0, 0.98), J (0.5, 0.85), genesis hold, for the top row. `reach.bottom`, beads R (−0.5, −0.85), C (0, −0.98), C (0.5, −0.85), for `hero.nav.item.*`: text 4.5:1, icons 3:1.
- **light:** the same two scenes on the light face.
- Every other P1 state is on the plain ground, and its contrast is measured on the ground token.

## 10. Capture list (G11e; ID grammar in §0)
- **P1-01** main.session ★⊕, with 3-button nav on API 30, gesture nav on 34, and forced edge-to-edge on 36.
- **P1-02** main.body Base; **P1-03** main.archive Base; **P1-04** profilePending (person glyph) Base.
- **P1-05** offline ★; **P1-06** reconnecting Base; **P1-07** backOnline Base.
- **P1-08** offline.coldStart ★. **(Y) P1-08b** unreachable.coldStart ★.
- **P1-09** readingsNotice ★.
- **P1-10** pageError.tab ★; **P1-11** pageError.modal Base.
- **P1-12** reasonNotice.sessionEnded ★: the same frame as P11-A4, one capture under two IDs.
- **P1-12b** reasonNotice.accountDeleted, the slot at budget, Base + `-D2`.
- **P1-13** narrow320 Base; **P1-14** large screen, both orientations, Base.
- **P1-15** route filmstrip age → signIn → onboarding → main: `-D1`, `-LM`.
- **P1-16** pushed TopBar Base; **P1-17** modal TopBar Base.
- **P1-18** the monogram, `-D1` and `-DR`, on the Hermes release build, with the RA-23 name table.
- **P1-19** bounds dumps at font 1.3 and 1.5 on P1-01 and P1-05 (dark).
- **P1-20** announcement log: offline → reconnecting → backOnline → retryFailed, plus the unreachable path (dark).
- **P1-21** strip slot ★: alone, and with the offline banner.
- **P1-22** chrome rects:
  - a debug outline over FieldView at `reach.top` and `reach.bottom`, `-D1`, `-L1`, `-D2`, `-L2`, with the notice and the strip each present and absent;
  - plus a filmstrip of the notice entering;
  - pass: the field is 0 inside every band in every frame.
- **P1-23** unreachable ★.
- **P1-24** boot.ending: a filmstrip from the end to the age route, before and after 400 ms, `-D1` and `-LM`.
- **P1-25** profileNoLetter Base.
- **P1-26** API 36 back logs on the lab's RootStack scene: push and pop, modal dismiss, root exit.

**Owed at the cutover's G11e, on the real activity (RA-14):**
- deep links: cold, warm, signed out and malformed;
- `am kill`, then a relaunch from Recents;
- an airplane-mode cold start with a session;
- a cold start past the access TTL;
- the P1-20 log from TalkBack's own output;
- keyevent 4 on API 36.

These are listed by ID in gates.json.

**G11P (real phone only):** a deep link on the release build, predictive back, the 50-transition leak loop, and a cold start of 1000 ms or less.
=== END P1 spec ===

=== BEGIN P12 spec ===
# P12 · Splash, mark and icon (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: Open as Kokonada: one still, colourless mark on the face's own ground, gone into the first real screen within a second, never a second splash.

Capture ID grammar: as P1 §0 (`-D1`, `-L1`, `-D2`, `-L2`, `-DR`, `-LM`, `-DB`; ⊕ adds `@28`, `@30` and `@36`).

## 1. The interim mark (DEC-024: the final, plate-derived mark comes after B3, and its re-render is mechanical)
- **Geometry** (`markGeometry.ts`, new; units of the lens radius R; y down):
  - lens: a disc of radius R;
  - bead: a disc of radius 0.22R centred at (+0.354R, +0.354R), in the lower-right (calm) quadrant (L16, DSN-031: never a top corner, where a launcher draws its badge);
  - nothing else: no rings, stroke, glow, gradient or text;
  - labelled "interim" in the module and in the asset manifest;
  - never mirrored; unchanged by font scale.
- **Colour (tokens on Y):**

| Face | Lens | Bead |
|---|---|---|
| dark | `field.restGlow` #6E8A9F | `text.primary` #E1EEF2 |
| light | `plate.rim.base` #516676 | `bead.setting` #FFFFFF |

  - Never an emotion hue.
  - Predicted contrast (arithmetic): lens on ground 5.4 (dark) and 5.5 (light); bead on lens 3.1 (dark) and 6.0 (light).
- **Sizes:**
  - splash mark: `brand.mark.splash` 128 on a 288 canvas (Y gap: `brand.mark.splashCanvas` 288 is not in the tokens yet; LB adds it), inside the 192 dp circle (CMP-116);
  - in-app BrandMark: `brand.mark.page` 80;
  - adaptive icon lens: 60 on the 108 canvas, inside the 66 dp safe circle.

## 2. Splash
- **Ground:**
  - `values` holds dark #030C15, which is also the undefined-night default (DEC-034);
  - `values-notnight` holds light #EFF7F8;
  - no `values-night` defines `bootsplash_background` (RA-28).
- **The logo is a VectorDrawable from `markGeometry.ts`:** a 288 × 288 viewport with the 128 lens centred.
  - Either dark under `drawable/` and light under `drawable-notnight/`, or one vector with `@color` fills per qualifier.
  - No literal colour; a resource test pins every colour to its token.
  - One vector serves API 28 to 36.
- **(Y) The density PNGs are still on Y and are retired** (`res/drawable-{m,h,xh,xxh,xxxh}dpi/bootsplash_logo.png`), because density matching would beat the vector. Their deletion needs J14 evidence.
- Mark only, with no icon background. Hand-authored resources only: never the generator's paid options and never a patched key check.
- **AppTheme's windowBackground** is the ground in each qualifier (RA-31; F2 owns `styles.xml`).

## 3. Launcher
- **Adaptive icon:** the background is the dark ground in both faces; the foreground is the dark treatment.
- **Monochrome:** the lens silhouette with the bead knocked out. It replaces v1's rings at `res/drawable/ic_launcher_monochrome.xml`.
- **Legacy square and round PNGs** come from the same geometry. They are unreachable under minSdk 26 (charter item 28, custodian).
- The renderer holds no colour literals (DSN-045).

## 4. Handoff (`splashHandoff.ts`, page)
- **When it hides:** after the first routed screen's first layout plus one frame. The first routed screen is P11·AGE, P11, P10 or main, and every one of them paints the same ground.
- **How it fades:** at the full and low tiers, the library's fixed 250 ms (recorded). At the still tier, no fade.
- **Fallbacks:** it hides at the deadline and on a root error.
- **At most one successful hide per native showing:**
  - on every root mount, if `isVisible()`, it hides after the first routed layout, because activity recreation re-shows the splash (RA-25);
  - the latch flips only on a resolved hide; after a throw it retries once at the deadline;
  - a pending hide never blocks routing (RA-26).
- **The DEC-090 marker** at the hide call records hideCalledAt, hideResolvedAt, the tier and the reason (RA-27).
- There is no JS splash.

## 5. States (each is designed in both faces and for every font scale from 1.0 to 2.0, where scale applies)

| State | Notes |
|---|---|
| splash.dark, splash.light | API 28, 30, 34 and 36 |
| handoff.fade / handoff.noFade | full and low tiers / still tier |
| hide.deadline, hide.rootError | the fallbacks |
| recreation | the splash re-shows and hides again |
| icon.adaptive.square, .round | masks |
| icon.monochrome | Android 13+ themed icons |
| icon.legacy.round | API 28 |
| brandMark | both faces, 1.0 and 2.0, LTR and RTL: pixel-identical across scale and direction |
| page16k | a launch on a 16 KB page size |

## 6. Motion

| Moment | Full and low | Reduced (still) |
|---|---|---|
| Splash hide | library fade, 250 ms | no fade |
| Mark | still, always | still |

## 7. Haptics

| Moment | Haptic |
|---|---|
| any | none |

## 8. Accessibility

| Item | Rule |
|---|---|
| Splash | system UI; nothing focusable |
| BrandMark beside the wordmark | decorative, hidden |
| BrandMark standing alone | an image labelled `brand.mark.a11y` |
| Launcher label | R, on a J18 path; it changes only with the cutover under (c) (DEC-075, still to be recorded) |

## 9. Copy

| Key | Class | EN | HE |
|---|---|---|---|
| brand.mark.a11y | N | Kokonada | Kokonada (Latin, bidi-isolated) |
| launcher label | R (strings.xml, J18) | unchanged until the cutover | — |

## 10. Component inventory

| Component | Mark |
|---|---|
| BrandMark (Views only, two discs; root `direction:'ltr'`) | F10, new (v1's `src/experience/brand/BrandMark.tsx` is not reused) |
| `markGeometry.ts` | new, shared v2 (`src/design/v2/brand/`) |
| `splashHandoff.ts` | new, page |
| Splash VectorDrawable, adaptive foreground, monochrome, legacy PNGs | new resources (J9, J11) |

## 11. Hardest plate placement per face
None. P12 has no field and no plate. Contrast is measured on the ground token per face.

## 12. Capture list
- **P12-01** splash.dark ⊕ and **P12-02** splash.light ⊕:
  - from the real app variant (BootTheme), never the lab;
  - the pair made with `adb shell cmd uimode night yes|no`;
  - mark bounds 128 ± 1 dp;
  - the ground and both mark colours sampled against their tokens.
- **P12-03** icon.adaptive, square and round masks, `@28` and API 34.
- **P12-04** icon.monochrome, API 34 and `@36`.
- **P12-05** icon.legacy.round `@28`.
- **P12-06** brandMark lab scene: `-D1`, `-L1`, `-D2`, `-L2`, `-DR`, plus light RTL. Pixel-identical.
- **P12-08** the badge check: a test notification on API 34. The launcher dot and the bead read as two things.
- **P12-09** the 16 KB check (RA-30):
  - `zipalign -c -P 16 -v 4` passes;
  - every `.so` has an ELF LOAD alignment of at least 0x4000;
  - the app launches on the 16 KB AVD (API 35+), with `getconf PAGE_SIZE` = 16384.

**At the cutover's G11e, on the real activity:**
- **P12-07** the handoff filmstrip, `-D1` and `-LM`.
- **P12-10** `font_scale 2.0` set with the app in the foreground: the routed page shows, and `dumpsys activity top` has no RNBootSplashView. Then a relaunch from Recents after `am kill`.

**G11P (phone only):** a cold start of 1000 ms or less, as the median of 10 at the hide-call marker, counting routed runs only.

**Compliance:**
- no resemblance to Spotify, YouTube or Garmin (CMP-029, CMP-129);
- CMP-137 is open: no build with P12's resources goes to any Play track before it is ruled and before the cutover.
=== END P12 spec ===

=== BEGIN P11 spec ===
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
=== END P11 spec ===

=== BEGIN P10 spec ===
# P10 · Onboarding (spec.md v3, B1, at ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3)

ONE JOB: In three calm steps on the real plate, let a person feel that a placed point becomes their music, chosen by an AI that says so, while asking for nothing.

Capture ID grammar: as P1 §0.

**Reached only** with an active session and `!seen(uid)`. Flow: steps 1 to 3, then `markSeen(uid)`, then P1 resolves the next route. There is no age stage.

## 1. The frame, top to bottom
1. The top row, 56, with Skip (`onboarding.skip`, Button text, quiet tone) at the end, on all three steps.
2. The AI line: AiDisclosure short, bound `legal.aiDisclosure.short`, `ui.legal`, `text.secondary`, with a 16 info glyph.
   - Pinned and present in step 1's first frame (QA-126), with no entrance of its own.
   - (Y) Ruling 38: at M4 it becomes one sentence true for everyone (the AI chooses music from the points marked, with health data also estimates the state, and can be wrong). On Y it is `legalCopy.ts:15`.
   - Its budget: EN ≤ 120 / HE ≤ 132 characters; at 1.0, EN 3 / HE 4 lines; at 2.0, EN 7 / HE 8.
3. 24 (`layout.gap.aiToVoice`), then the step line: `voice.m`, `text.primary`, centred.
4. 24 (`gap.voiceToPlate`), then the Plate group: Plate, RimLabels, BeadLayer, PlateTouch and PlateEntry.
5. 32 (`gap.plateToWell`), then the Well (host `'commit'`, `hintAlign 'center'`), min `well.height` 56:
   - before a placement, `onboarding.plate.hint` (`ui.body`, `text.secondary`);
   - after one, CommitCTA "Continue", or "Begin" on step 3 (`radius.pill`, `cta.height` 56).
6. 16 (`gap.wellToNav`), then the pager row (`pager.row` 48) with PagerDots.

**(Y) Plate anchoring** (ruling 6b):
- The block [step line, plate, Well] is centred between the AI line's bottom and the pager's top:
  - the step line is reserved at the height of the tallest of the three resolved step lines, and never less than 2 lines;
  - the Well is counted at `well.height`.
- The plate's centre is then fixed for the page's life at that layout size, font scale and locale. It never moves between steps, when the CTA shows, or when the consent slot shows.
- A taller Well (the consent slot's 108, or a 2.0 CTA) grows downward into the gap above the pager.
- If the block does not fit, the content scrolls between the fixed top row and the pager.
- The AI line's M4 length changes only the centring input, which is the same on all three steps.

**Steps** change in place, with no swipe pager. The step line holds no placement words; placements are announced. There is no Genesis rehearsal.

**Plate behaviour (sacred, visual layer only):**
- taps are page-local: at most 3, with the oldest evicted;
- never emitted or persisted; PlateTouch takes callbacks only (RA-39);
- every placing touch goes through `screenToCircumplex`, which the page passes as `toPoint` (QA-087, QA-088);
- they persist across steps and are discarded at the exit;
- 16 dp of reach past the rim places a point at 12, 3, 6 and 9 o'clock, and 17 dp places nothing;
- a drag places at release.

**(Y) The list.** PlateEntry (`hero.listEntry`) is the only path to EmotionListSheet.
- It is a TalkBack and keyboard node over the plate: role button, `plate.a11y.label` / `plate.a11y.hint`, `pointerEvents` none.
- The visible ListEntry is gone (FY-6).
- A choice in the sheet places a point through the same `onPlace`, under the same 3-point cap.

**CommitCTA (DEC-174):** it shows and tints on the field's admitted starts from these local taps only, and hides when no point is left. The CTA tints only from the person's own placement, and no legal surface on this page is tinted.

**Field:**
- FieldView: the direction from `useTokens()`, the face, the statics and the local taps; stress 0, confidence null, genesis false.
- The tier comes from MotionPorts. Before the first tap, only the rest glow shows.
- At the still tier, a fixed clock at t* (`field.stillTime`). Otherwise the clock runs only while the page is focused and the app is active (RA-41; architect F5: blurred means 0 Skia frames).
- **Quiet slots:** 0 the top row; 1 the AI line; 3 the step line; 4 the Well; 2 the pager; 5 unused.

**Reserved consent slot (DEC-066), a lab dial, default off:**
- On step 1 the Well becomes `well.consentSlotHeight` 108: a hatched line plus two equal 48 dp pill outlines, decline-side first.
- (Y) Ruling 58: the pills are inert outlines with no role, no label and no action.
- The plate is inert, and PlateEntry hidden, while it shows. There is no copy.

**Back:** on steps 2 and 3, back returns to the previous step and keeps the points. On step 1 it exits the app, with no sign-out.

## 2. States (each in both faces, at every font scale from 1.0 to 2.0)

| Group | States |
|---|---|
| Steps and points | steps 1, 2 and 3 × 0, 1 or 3 points; replace (a 4th evicts the oldest); remove the latest; remove the last one left (focus goes to the plate node) |
| CTA | hidden; shown in each tint quadrant; neutral (centre) |
| Consent slot | off; on |
| Field tier | full, low, still, fallback (no CTA start in fallback unless F1's JS ledger lands: architect F1) |
| Exits | skip, begin |
| Failures | a failed KV write: onboarding completes in memory and shows again next launch, with no UI |
| List | the sheet open; a point chosen from it |

- **Font 2.0:** the content scrolls between the fixed rows; the rim band is 56 (`labelBand.min` × 2); the step line runs to at most 4 lines; the Well grows downward.
- **RTL:** Skip on the left; the AI line right-aligned with its glyph on the right; the pager runs right to left; the plate is unchanged (LTR, R7).
- **Large screens:** the 560 column; the plate scales by the short side, within `plate.minDiameter` 264 and `plate.maxDiameter` 340.

## 3. Motion

| Moment | Full and low tier | Reduced motion (still tier) |
|---|---|---|
| Entry (from P11 or boot) | the P1 route fade brings the whole page, the AI line included; then the rest glow rises over `motion.drift` | the still at t*, with one `fadeReduced` ramp |
| Step change | the step line and the pager crossfade over `motion.respond`; the plate stays put | 150 ms |
| (Y) Bead entrance (place, replace's new point, a list choice) | the grey twin (OKLab L of the fill, chroma 0) rises 0→1 opacity over `motion.press` (100 ms); then, from the frame it is opaque, the colour disc 0→1 over `motion.respond` (350 ms); scale from `motion.placement.scaleFrom` 0.6 to 1 on `motion.settle`. Never translucent in colour (F1, P0). | one frame: opaque, in full colour |
| (Y) Bead exit (remove; replace's evicted point) | the colour disc 1→0 over `motion.press`, then the grey opacity 1→0 over `motion.respond`, with scale held. A bead caught translucent fades at once with no colour. A late exit is compressed, never skipped: it plays at least `motion.respond` (`EXIT_MIN_MS`, 13635c2). | gone in one frame |
| (Y) Rim letters near a bead | they knock out in the frame a bead appears. Near a leaving bead they return with opacity 1 − (bead opacity ÷ its opacity when the fade began), on the UI thread, only while an exit runs. Near any live bead they stay out. | they return in the frame the bead goes |
| Halo and lobe | follow the field over `motion.drift` | the still |
| CTA show, hide and tint | DEC-174 | `fadeReduced` |
| Well hint (commit host) | gives way on the CTA's show ramp (`motion.settle`) and returns on its hide ramp (`motion.respond`) | `fadeReduced` |
| Sheet open and close | over `motion.respond` | 150 ms |
| Exit | the P1 route fade | none |
| Field | the breath law | the still at t* |

Everything bead-related runs on the native driver.

## 4. Haptics (Abyss tokens; `haptics.minEventGap` 80 ms)

| Moment | Token | Pattern |
|---|---|---|
| Place (tap, drag release, list choice) | haptics.place | TICK@0:0.50 |
| Replace (a 4th point) | haptics.replace | TICK@0:0.50, TICK@60:0.30 |
| Remove | haptics.remove | TICK@0:0.30 |
| Continue, Begin, Skip, consent slot, the sheet | — | none |

## 5. Accessibility

| Item | Rule |
|---|---|
| (Y) Order | Skip → the AI line (not a live region) → the step line → the plate node (PlateEntry: button, `plate.a11y.label`, `plate.a11y.hint`; activate opens the list) → the rim words top, bottom, right, left, in every locale (`RIM_READING_ORDER`, structural at 13635c2) → the latest bead (`hero.plate.bead.latest.a11y`, with a Remove action) → the CTA, exposed only while shown → the pager as one node, "Step n of 3" |
| (Y) Focus | to the step line on a step change; to the plate node when Remove leaves no point |
| Placements | announced politely (`announce.*`, P2's keys) |
| (Y) Never | a screen-reader user is never told to tap the plate. The Well hint's accessibility label is `onboarding.plate.hint.a11y` (FY-4: Well gains `hintAccessibilityLabel`). |
| Targets | Skip 48; CTA 56; latest bead `bead.hitTarget` 48; the plate node D × D |
| AI line | G12 evidence of clear and distinguishable: 4.5:1 over the worst field frame (DSN-024; the Commission's Art. 50 Guidelines, C(2026) 7702 final, ¶142) |
| Font | no `numberOfLines`, `adjustsFontSizeToFit` or `maxFontSizeMultiplier` on the step line, the AI line, the hint or the CTA (QA-013) |
| (Y) Element IDs | `hero.cta`, `hero.cta.label`, `hero.plate.bead.<0–2>` (+ `.setting`), `hero.plate.bead.leaving`, `hero.plate.touch`, `hero.plate.bead.latest.a11y`, `hero.listEntry`, `hero.well`, `hero.aiLine`, `hero.voiceLine`, `hero.plate.word.<top/bottom/right/left>`, `hero.plate.rim` |

## 6. Copy

**N keys:**

| Key | EN | HE |
|---|---|---|
| onboarding.continue | Continue | המשך |
| onboarding.begin | Begin | להתחיל |
| onboarding.skip | Skip | דילוג |
| onboarding.pager.a11y (ICU) | Step {n} of {m} | שלב {n} מתוך {m} |
| onboarding.plate.hint (G1) | Tap the plate to place a point. | אפשר לגעת בלוח כדי לסמן נקודה. |
| onboarding.plate.hint.a11y (Y, G1) | Open the plate's list to place a point. | אפשר לפתוח את רשימת הלוח כדי לסמן נקודה. |

**R keys** (EN PROPOSALS; ReservedSlots in the batch):

| Key | Intent | PROPOSAL | Role | Characters EN / HE | Lines at 1.0, EN / HE | Lines at 2.0, EN / HE |
|---|---|---|---|---|---|---|
| onboarding.step.1.line | invite one placement | Place a point for how you feel right now. | voice.m, centred | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.2.line (Y: no "tap") | the cap, and that the newest can be undone | Add up to three. The newest can be taken back. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| onboarding.step.3.line | a capability claim, truth-gated at M4 | Each time, Kokonada tunes the music to your points. | voice.m | 52 / 46 | 2 / 2 | 4 / 4 |
| plate.a11y.label (shared with P2) | names the plate as the place for how you feel | The plate | TalkBack label | 30 / 33 | — | — |
| plate.a11y.hint (Y, ruling 9; shared with P2) | the plate holds up to three points, and a double-tap opens a list of every place; never "tap the plate". The regulatory-researcher drafts it. | Holds up to three points. Double-tap for a list of every place. | TalkBack hint | 90 / 100 | — | — |

**Shared P2 R keys** (budgets owed at P2's G4; P10's sheet G8 waits on them): `plate.rim.*`, `plate.rim.a11y.*`, `announce.*`, `bead.latest.*`, `placement.*`, `list.*`.
- Provisional for the sheet: `list.title` ≤ 24 / 26 characters; each `list.item.*` ≤ 24 / 26, one line at 1.0 and two at 2.0; `list.close` ≤ 12 / 14.

**Bound read-only:** `legal.aiDisclosure.short` (J18, held branch; ruling 38).

## 7. Component inventory

| Component | Mark |
|---|---|
| Plate, RimLabels, Bead + BeadLayer + `useBeadPresence`, PlateTouch, PlateEntry, CommitCTA, Well | shared v2, on Y (13635c2's reading-order slots and late exit merge in later) |
| FieldView, FieldFallback | shared v2, on Y |
| Well `hintAccessibilityLabel` (Y) | change to a shared v2 component (G8, FY-4) |
| Sheet, EmotionListSheet | F10, new |
| VoiceText, Button (text), PagerDots, AiDisclosure, ReservedSlot, Heading, Text, ScreenFrame, Announcer | F10, new |
| OnboardingPanel, `onboardingModel.ts` | new, page |
| Static guard (RA-40): an AST walk for permission, BLE, Health Connect and NativeModules entry points | page test |

## 8. Hardest plate placement per face (`direction.abyss.tokens.json` `hardest`)
- **dark:**
  - `reach.top`, beads I (−0.5, 0.85), J (0, 0.98), J (0.5, 0.85), genesis hold: for `hero.aiLine` and `hero.voiceLine`, text 4.5:1;
  - `word.top`, J (0.02, 0.948) at 1.0 and (0.02, 0.872) at 2.0, sweep T@4Hz: the rim words;
  - `reach.bottom`: `hero.cta.label`;
  - `edge.rim`, C (0, −1): the rim at 3:1.
- **light:**
  - `reach.top`, the same beads;
  - `word.top`, I (−0.02, 0.948) at 1.0 and (−0.02, 0.872) at 2.0;
  - `reach.bottom`;
  - `edge.rim`, R (−0.01, −1).
- The G11 contrast report takes the minimum over one full field cycle at these placements.

## 9. Capture list
**Steps:**
- **P10-S1** step 1 at rest ★.
- **P10-S1b** one point with the CTA ★.
- **P10-S2** three points ★.
- **P10-S3** Begin ★.

**Plate:**
- **P10-P1** the hardest word placements per face (§8), `-D1`, `-L1`, `-D2`, `-L2`, with the band edges outlined and no ink crossing them (Hebrew in Heebo, `-DR` at 1.0 and 2.0).
- **P10-P3** reach (16 dp places, 17 dp does not) and sweep, Base.
- **P10-E** `edge.rim` per face, Base.
- **(Y) P10-A** the plate anchoring: the plate centre pixel-equal across S1, S2, S3 and the consent slot, at `-D1` and `-D2`.

**CTA, field and text:**
- **P10-C** CTA tints in each quadrant, including light joy deep mid-transition, Base.
- **P10-F** the field at full, low, still and fallback, `-D1`, `-L1`.
- **P10-D** the AI line at `reach.top` ★.
- **(Y) P10-D2** the AI line at its M4 budget with pseudo-text at 2.0, `-D2`, `-L2`, `-DR`: the plate does not move.

**RTL, slot, list and sizes:**
- **P10-R** the plate LTR under RTL ★.
- **P10-K** the consent slot (inert pills), Base + `-D2`.
- **P10-L** the list sheet at 2.0, `-D2`, `-L2`.
- **(Y) P10-L2** a point placed from the sheet, Base.
- **P10-N** narrow320, Base; **P10-W** large screen, Base.

**(Y) P10-NR** never red (F1):
- seam-pair filmstrips (`neverRedScenes.seam`: I (−0.15, 0.8), J (0.15, 0.8)) and `ringHalo` (I (−0.02, 0.948)), both faces, entrance and exit;
- every translucent frame is grey, and the sampled-colour list shows none in the red-exclusion band;
- a planted coloured-fill case fails the sweep (jest, float and 8-bit).

**Filmstrips**, `-D1` and `-LM`:
- entry → step 1;
- a step change;
- (Y) place, replace and remove with the grey-then-colour seam;
- (Y) a late exit under a loaded JS thread (compressed, never skipped);
- rim letters returning;
- skip; begin.

**TalkBack:**
- dumps with the field paused (RA-43), on S1, S1b and S2;
- (Y) a swipe log: plate node → top → bottom → right → left → latest bead, in EN and forced HE;
- (Y) focus on the plate node after removing the last point.

UI idle within 5 s.

**G11P (phone only):** field, ring, dither and never-red; Perfetto timing; QA-088 on a Hebrew-locale phone; 0 Skia frames while still or blurred.
=== END P10 spec ===

AUTHORED @ ba8c303ca2593a248b1a6e3bb07c1adc95fd37e3