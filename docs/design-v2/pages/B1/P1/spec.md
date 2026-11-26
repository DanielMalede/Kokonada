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
