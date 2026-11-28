# P2 · Session: place and Genesis (spec.md v2, B2, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Let a person mark how they feel, up to three points on the plate, and turn that into music with one press, under one plain line that says an AI chooses it and can be wrong. Nothing else is asked of them.

**Direction and base rules**
- Direction is Abyss (DEC-130; ADR-0017 Proposed). Both faces are equal; an unreported OS face reads dark (DEC-034).
- Every value is a token read through `useTokens()`. Where a number appears here, it is that token's value at the SHA, given for the reader.
- B1 §0 applies by reference (`docs/design-v2/pages/B1/P1/charter.md` §0.1–0.8): seam, lab-only, copy and slots, Always.
- Lab scenes live under `mobile/KokonadaHealth/src/design/lab/pages/P2/` (X1-B, DEC-195).
- The capture grammar is P1 §0. LTR captures only after X-LTR (DEC-195).
- HALTs live in `docs/design-v2/pages/B2/gates.json` (planned), per DEC-192 ruling 6: CMP-086, and CMP-008 through the strip (R2, CA-B2-13).
- (R2, ruling 108; CA-B2-03, RB2-1) Pre-distribution condition, recorded in `gates.json` beside the HALTs: before any build reaches anyone but the owner, the server stops the state estimate and the use of the note without a current health grant (BE-264, BE-266).
- (R2, ruling 114; RA-103) Every grant state in this spec's lab scenes comes from a fake port. No "Agree" is tapped before the final text (after 2026-12-18), and then only on the emulator.
- (R2, rulings 116 and 109; R3, DEC-194 items 124 and 130, DEC-203 AG4-B3-11) The heart entry and Live stay. The phone sends heart rate only while the effective Live mode is on (§2), or once on a heart press, and only under the health consent. What is sent is also stored and feeds the state estimate; the policy and the consent text say so. Item 124 governs the live channel only: the Health Connect history sync continues under the health consent (item 130). The line beside each sending control says it sends (`session.heart.explain`, `session.live.explain`); their wording is the owner's at M4 (DEC-194 item 134). P2 never draws a heart-rate number.

## 1. Composition
- **One light.** The field, coloured only by the person's beads (REG-057, ADR-0013). The adapter passes `stress: 0, confidence: null` (P2-M5).
- **The plate** is the hero, on the centre axis.
- **The voice line** (Bellefair, `type.voice.m`) names the latest point in the person's own axis words (DEC-139).
- **CommitCTA** is the only tinted control. It tints from the latest live placement only (DEC-174).
- Everything else is ink on ground.
- **At open** (DEC-032): the field, the plate, the AI line and the shell, nothing else. The voice line, the CTA and Options arrive with the first point.
- **Music arrives at the edge:** the strip appears in P1's strip slot. There is no route change.

## 2. Frame at 360 dp, top to bottom (field full-bleed beneath transparent chrome, X-3)

| Zone | Content | Height | Quiet slot (DEC-169) |
|---|---|---|---|
| Top | P1 TopBar root + Avatar | top inset + `topBar.height` 56 | 0 |
| Header, pinned | AI line: the held R slot `legal.aiDisclosure.short`. It is one sentence true for everyone (DEC-194 items 38 and 77; DEC-195 P10-E A). It is a heldCopy ReservedSlot that never collapses and never imports `legalCopy.ts`. | `spacing.3` 8 + text + 8: [EN 4 lines = 96; HE 5 lines = 126 at 1.0] | 1 |
| Scroll region | the block [voice box, plate] | flex | 3 (voice box) |
| Well, pinned (new) | the Well (host `'commit'`) | `spacing.3` + `well.height` 56 + `spacing.3` | 4 |
| Notice slot | P1's slot: banner, link notice, policy notice or readings notice, in P1 §2 precedence | 0, or as P1 | 5 |
| Strip slot | NowPlayingStrip (§8), **always reserved on P2** at `strip.minHeight` (planned, 112) | 112 | 2 = from the strip slot's top − `quiet.grow` 8 to the screen bottom |
| Nav | P1 NavBar | `nav.height` 64 + inset | 2 |

- **AI line:**
  - `type.ui.legal`, `text.secondary`, with a 16 dp info glyph at the start and an 8 gap;
  - present in the first frame and never truncated, tinted, collapsed or placed in a live region (QA-126, DSN-024);
  - one accessibility node, read before the plate;
  - at least 4.5:1 at the worst field frame;
  - element `hero.aiLine`.
  - (R2, rulings 115 and 120; RB2-4, RA-107, CA-B2-14) The key's EN and HE text is inside the health-consent hash, because P5 renders the same key above its buttons. A test locks the text to the consent version. No page's G5 rewords it for its own reasons. A change that widens its meaning raises the consent version; a wording-only change is kept as an additional hash; every change needs the owner's approval.
- **The Well is pinned (change).** It sits directly above the strip slot and outside the scroll region, so the CTA is always in view, even when the block scrolls.

**The block, centred in the scroll region at font-1.0 metrics, then fixed:**
1. `spacing.3` 8.
2. **Voice box** (zone 3, centred, `hero.voiceLine`). It reserves **one** `type.voice.m` line (EN 32, HE 34) × the font scale. A longer line grows upward into the free space above the block. The plate never moves. In priority order it holds:
   - the Genesis line (`type.voice.m`);
   - the failure line (`type.ui.body`, `text.primary`, with the notice glyph `icon.xs` at the start);
   - the voice line;
   - nothing.

   At font 1.5 and above, the voice box moves below the plate and reserves nothing.
3. `spacing.5` 16.
4. **Plate group**, root `direction:'ltr'` (QA-088), child order [PlateEntry, RimLabels, BeadLayer, PlateTouch] (designer ruling 9).
5. Free space down to the pinned Well.

**P2 plate law** (a height clause added to DSN-025):
- D = clamp(min(W − 2·`plate.viewportMargin` 16, H_free − R), `plate.minDiameter` 264, `plate.maxDiameter` 340).
- H_free is the scroll region at font 1.0, with the strip slot and the pinned Well counted.
- R = 8 + one voice.m line + 16.
- D is computed once per window and locale. Font scale, strip, notice, well mode and failure lines never change D or the plate's centre.
- If H_free − R < 264, D = 264 and the region scrolls. The Well stays pinned.
- Predictions (never evidence; G11e measures):

  | Window | D (EN) | D (HE) |
  |---|---|---|
  | 360×800 | [≈294] | [≈264] |
  | 412×915 | [340] | [≈332] |
  | 320×640 | [264], scrolls | [264], scrolls |

**Well modes** (one at a time; they crossfade in place). (R2, CA-B2-03, ruling 108) "Grant" below means HealthStatePort reports a current grant; it fails closed on `unknown`. (R2, RA-109) One availability rule: commit needs availability ∈ {ready, disconnected}; heart, Live and the Live sentence need availability `ready` (the charter's rule).

| Mode | When | Content |
|---|---|---|
| none | taps 0, and no heart entry | empty (no hint: DEC-032) |
| commit | taps > 0; availability ∈ {ready, disconnected}; not (Live sentence) | CommitCTA (flex, `session.commit`), then 8, then Options IconButton 48 |
| heart | taps 0; grant (R2); lane open (R3: armed, DEC-203 AG4-B3-11) with a live on-phone reading; availability `ready` (R2, RA-109); not Live | (R3, CA-B2-16, DEC-201) `session.heart.explain` (R, `type.ui.meta`, `text.secondary`, start-aligned, never truncated) directly above the button row, in the Well's explain band (geometry: fork F-R3-1); then `spacing.3` 8; then the row: Button secondary (`session.heart.action`, R), then 8, then Options. The line is never only behind Options. |
| liveSentence | Live on; grant (R2); lane open; availability `ready` (R2, RA-109) | `session.live.sentence` (R) at the start; Button text `session.live.off` at the end |
| providerNotice | taps > 0, availability ∉ {ready, disconnected} | InlineNotice (info) with its action. **RA-57:** these availabilities bar commit, heart and Live in every rule, and set the socket's `live_mode` false. |
| consentSlot (lab dial) | DEC-066; items 74 and 75 | `well.consentSlotHeight` 108; inert outlines marked "RESERVED · not final". The plate is inert, PlateEntry hidden, Options hidden. App builds: nothing, and no space. |

- (R2, RA-96) **Live on the wire is the effective mode, never the stored preference:** stored on ∧ app in the foreground ∧ availability `ready` ∧ grant current ∧ lane open ∧ no owed withdrawal (R3, E-P2-1, E-P2-3). (R3, DEC-203 AG4-B3-11) It is also the phone's send gate for heart rate. Whenever any input changes, and on every (re)connect, the server is told the effective mode. The stored choice is kept. With Live stored on and availability `disconnected`, the Well falls to commit or none, and the server is told Live is off.
- **CommitCTA** (`hero.cta`):
  - `onStart={cta.start}` (DEC-195 CTA wiring).
  - It shows at mount when the store already holds taps: after process death, a remount, the fallback tier or fieldOff, through the JS twin of the ledger's spacing (RA-58). (R2, RA-58b) The same holds after a mid-life switch to the fallback: new placements still show the CTA within one show ramp.
  - After a commit it is **latched** with `busy` (`CommitCTA.busy`): no visual change, and TalkBack hears busy. The latch holds until the set is served or failed, or the taps change.
- **Options IconButton:**
  - the `options` glyph (DT-10, planned), `icon.m`, `text.primary`, label `session.options.open`;
  - with an activity or a note set, `badge.dot` (planned, 6) at the top end and the a11y value `session.options.contextAdded.a11y`.
- **Heart entry reveal:**
  - On the first focus of each app session it fades in over `motion.drift`, starting one `motion.drift.duration` after the field's first frame. Later focuses show it at once.
  - A placement hides it at once.

**Options sheet** (page-local `OptionsSheet.tsx`). A Sheet that fades in place, with its scrim. **The scrim and the sheet stop at the top of the strip slot and never cover the strip** (compliance X3).
1. `session.options.title`, with a close control.
2. `session.activity.title`: a RadioGroup of `activity.none` plus the six activities (`activity.*`, contexts only, no work or study, P2-N3). Rows 56. Writes `setActivity`.
3. **Only while HealthStatePort reports a current grant** (P2-M2, DEC-190 OD-10): `session.note.label`, a TextField with at least 3 lines, `maxLength` 500, and `session.note.helper`. It writes on blur or Done. When the grant is lost, the field is gone, the adapter clears the stored note, and nothing replaces it. (R2, RA-93) It fails closed on `unknown`: with no current grant, no packet carries a note, on a commit, a connect or a reconnect. (R3, RA-112, the charter's rule) With the grant `none`, the stored note is wiped at hydrate; with the grant `unknown`, it is held but never shown or sent, until the grant reads `current` or `none`.
4. **Only while a current grant holds, the lane is open and availability is `ready`** (R2, CA-B2-03, RA-109): a Toggle row with `session.live.toggle` (R) and `session.live.explain` (R, `type.ui.meta`). (R2, RB2-P2-1, ruling 116; R3, item 124) The explanation says that, while Live is on, the heart rate is sent to choose new music. G5 verified at 4bc06ef that the Live push path also builds its targets with the state estimate for a grant holder (RB2-R2-1). Whether and how the line says so, and its whole wording, are the owner's at M4 (DEC-194 item 134).
5. `session.options.done` (ink, full width). The sheet rides above the IME.

## 3. States (each in both faces, at fonts 1.0, 1.3, 1.5 and 2.0, RTL, 320 dp and ≥ 600 dp)

| Area | State | Shown |
|---|---|---|
| Session | idle | rest glow, plate, AI line, shell; Well none or heart |
| | 1–3 beads | bead + halo, the voice line from the latest, CTA, Options |
| | 4th replaces oldest | `announce.replaced` |
| | remove latest (tap the latest bead) | `announce.removed` / `removedLast`; at 0 the CTA hides and focus goes to the plate node |
| | list | EmotionListSheet, opened through PlateEntry (`hero.listEntry`, DEC-195 FY-6), the only list control; no list chip. (R3, AG4-B2-01 A, DEC-201; QA-127) On P2's first focus in each app session with a screen reader on, the sheet opens once by itself. Close returns focus to PlateEntry. Later focuses in that app session never auto-open it. Keyboard focus on PlateEntry draws the focus ring on the plate circle (`focus.width` 2, `focus.offset` 2). |
| | Options open, with or without the note row, with or without the Live row | the sheet |
| | restored after process death | beads from the cold lane; CTA shown (RA-58); no Genesis |
| | seeded (P8, lab fake) | the seed replaces the taps; `session.seeded.a11y`; zero emits. (R3, R-P2-6) Lab fake only in B2: SessionPort gains no seed method in B2, and P8's batch adds it with its own contract. |
| Generation | generating | CTA latched; `genesis=true` (`motion.gather` 2400, then hold); after `feedback.progressDelay` 400 the voice box crossfades to `session.genesis.finding` |
| | building (only for the code LIBRARY_BUILDING; RA-65) | `session.genesis.building`; Genesis stays on |
| | assembling (Live) | `session.genesis.assembling` (R) |
| | served | release over `motion.drift`; the voice line returns; the strip appears in one frame; `session.ready.a11y` |
| | failed: timeout, offline, noProvider, noPlayableProvider, noHeartRate, empty, generic | the failure line from closed codes only (P2-M8, RA-64). The CTA stays as the retry. The line yields on the next taps change, commit or blur. |
| | auto-settle at 30 s | timeout, or offline when offline. **The request is abandoned in the runtime, and a late READY is ignored, never played** (RA-60; CMP-034; this replaces v1's "late READY served"). |
| | superseded | the latest reqId wins (RA-66) |
| | a biometric READY during a manual Genesis | ignored by the manual machine (RA-67); no haptic (RA-55) |
| | (R2, rulings 112 and 119) owed withdrawal: a commit or heart press while this account's device flag for an unclear refusal is set | The CTA latches and Genesis starts as usual. The withdrawal is sent first, and zero `emotion_update`, `request_playlist` or `request_heart_playlist` leave the phone until the server confirms no consent. (R3, DEC-203 AG4-B3-04) The withdrawal is B3's one compensating call (P5 §0.11). Its send is bounded by DEC-087's `T_timeout`, and its failure ends Genesis (charter invariant 6). If the withdrawal fails, the session does not start: `session.failure.offline` when offline, otherwise `session.failure.generic`. The CTA stays as the retry, which sends the withdrawal again before any start packet. (R3, RA-111, E-P2-2, DEC-201) This is the only rendering. There is no `session.withdrawalOwed.*` key; the failure kind `withdrawalOwed` stays internal and maps to those two keys. P2 never names consent here (REG-041, no nudge). While the flag is set, the derived predicate `grantCurrent ∧ ¬owedWithdrawal` is false, so heart, Live and the note are absent. (R3, E-P2-3) HealthStatePort keeps `grant` and `owedWithdrawal` as two fields. |
| Provider | noProvider | providerNotice `provider.none.*`, action → `P6.integrations` (a dead end until P6: the lab shows it inert) |
| | notInstalled (from the install probe, RA-72) | `provider.notInstalled.body`, action GET SPOTIFY FREE → `market://details?id=com.spotify.music`, then the Play web page, no parameters (DEC-193). (R2, RA-101) It works with no item on screen. The page calls `PlaybackPort.openStoreListing()`, and only the adapter imports C-P3-1's `openSpotifyStoreListingAlone()` (R3, build note: no item-bound link from a page). |
| | needsSignIn | `provider.needsSignIn.*`, action Sign in, the only interactive authorize path (RA-53, CMP-035) |
| | cannotPlayHere (lab) | `provider.cannotPlayHere.body`, no action |
| | disconnected mid-session | commit stays; heart and Live are hidden (R2, RA-109); reconnect lives on the strip and P3 |
| Health lane | closed / unknown / open without a reading / open with an on-phone reading / Live on / withdrawn at foreground. (R3, DEC-203 AG4-B3-11) `open` means armed (opt-in ∧ current grant ∧ `healthReadAllowed`), whether or not anything is being sent. | none / Live hidden, preference kept (RA-61) / Live row in Options / heart / liveSentence / heart, Live and note vanish, Live stored off. (R2, CA-B2-03) Every non-none outcome also needs a current grant; no grant, or `unknown`, gives none. |
| Connection | down (P1) | P1's banner in zone 5; the plate does not move |
| Policy notice | shown (P1 §3.1) | in zone 5; the plate does not move (zone 5 is sized from P1-30's rect) |
| Field | full, low, still, fallback, fieldOff, blurred | the field clock runs only while focused, the app is active and the tier is not still (RA-59). (R2, RA-59) P2 passes FieldView `active = focused ∧ appActive` explicitly; it never relies on the prop's default. |
| Power (R2, RA-102) | battery saver on / off | the low tier within 1 s of the OS power-save signal; the tier restores on exit (QA-011, QA-035) |
| | thermal (forced status) | the tier from the fixed thermal table (QA-012, QA-036); proven at G11P |

## 4. Motion

| Moment | Full and low tier | Reduced |
|---|---|---|
| Bead in / out | as P10 §3 (F1: grey twin first, colour only when opaque; exit in reverse) | one frame |
| Rim letters | as P10 §3 | return in the frame the bead goes |
| Voice line, well mode, failure, Genesis lines | crossfade over `motion.respond` | `motion.fadeReduced` 150 |
| CTA | DEC-174 | fadeReduced |
| Genesis | gather, hold, release over drift | one fadeReduced ramp to the Genesis still |
| Strip arrival | one frame (art) | one frame |
| Sheets | fade with the scrim over respond, never a slide | 150 |

## 5. Haptics (Abyss; `haptics.minEventGap` 80)
- `place`, `replace` and `remove`, from the plate and the list.
- `commit` on a CTA press that commits. (R2, RA-97) This is input, so QA-070 allows it, and charter §0.4 (R2) admits it: fork P2-I, ruled A (R3, R-P2-5). It fires inside SessionPort's commit, only when the commit is accepted, and never on a latched press (R3, build note).
- (R2, RA-97) No `ready` haptic. A served set is a server event (QA-070); the release, the strip and `session.ready.a11y` carry it.
- None for a Live push (RA-55), a latched press, Options, a toggle, provider actions or nav.

## 6. Accessibility
- **Order:**
  1. avatar;
  2. AI line;
  3. voice box (when it holds text);
  4. the plate node (PlateEntry: `plate.a11y.label`, `plate.a11y.hint`);
  5. rim words: top, bottom, right, left;
  6. latest bead (Remove action);
  7. Well (R3, CA-B2-16: in heart mode, `session.heart.explain`, then the heart button, then Options);
  8. notice;
  9. strip;
  10. nav.
- **Polite announcements:** placements, `session.genesis.finding` once, ready, failure, the provider notice. Never the AI line. Rate-limited by the Announcer (RA-92).
- **Targets:** CTA and heart 56; Options 48; beads 48; list cells 72; sheet rows 56.
- **Back:** a root exits the app; an open sheet closes first; back during Genesis exits, and the request continues until its settle.
- **Element IDs:** P10 §5's set, plus `hero.options`, `hero.options.dot`, `hero.heart`, `hero.heart.explain` (R3), `hero.live.sentence`, `hero.live.off`, `hero.notice.provider`, `hero.failure`, `hero.genesisLine`, `hero.strip*` (LB adds them).

## 7. Copy (budgets: EN / HE characters · lines at 1.0 / 2.0 on a 312 dp column)

**N keys:**

| Key | EN | HE | Budget |
|---|---|---|---|
| session.commit | Tune the music | לכוונן את המוזיקה | 20/20 · 1/2 |
| session.options.open; .title | Options | אפשרויות | 16/16 |
| session.options.contextAdded.a11y | Activity or note added | נוספו פעילות או הערה | a11y |
| session.activity.title | What you're doing | מה עושים עכשיו | 24/24 · 1/2 |
| activity.none | Nothing in particular | שום דבר מיוחד | 24/24 · 1/2 |
| activity.running, walking, commuting, workout, resting, windingDown (G5 condition: contexts, not states; R2, RB2-P2-2: `windingDown` stays a context in the Hebrew too) | Running · Walking · Commuting · Workout · Resting · Winding down | ריצה · הליכה · בדרכים · אימון · מנוחה · לקראת סוף היום | 18/18 · 1/1 |
| session.note.label; .helper (G5 condition: invites no health or mood disclosure) | A note for the music · Optional. Up to 500 characters. | הערה למוזיקה · לא חובה. עד 500 תווים. | 36/36 · 1/2 |
| session.options.done | Done | סיום | 10/10 |
| session.genesis.finding | Tuning to this moment… | מכוונים לרגע הזה… | 24/24 · 1/2 |
| session.genesis.building | Preparing your first set… | מכינים את הסט הראשון שלך… | 28/28 · 1/2 |
| session.ready.a11y | Your music is ready. | המוזיקה שלך מוכנה. | a11y |
| session.failure.timeout | The music took too long. Try again. | המוזיקה התעכבה. אפשר לנסות שוב. | 40/40 · 1/2 |
| session.failure.offline (changed, RA-60) | You're offline. Try again once you're connected. | אין חיבור לרשת. אפשר לנסות שוב כשהחיבור יחזור. | 52/52 · 2/3 |
| session.failure.empty | Nothing matched this time. Try again. | הפעם לא נמצאה התאמה. אפשר לנסות שוב. | 44/44 · 2/3 |
| session.failure.noPlayableProvider | This set couldn't be played here. Try again. | לא ניתן היה לנגן כאן את הסט הזה. אפשר לנסות שוב. | 52/52 · 2/3 |
| session.failure.noHeartRate | No heart rate is coming in right now. | כרגע לא מתקבל דופק. | 40/40 · 1/2 |
| session.failure.noProvider; .generic | No music service is connected. · Something went wrong. Try again. | אין שירות מוזיקה מחובר. · משהו השתבש. אפשר לנסות שוב. | 36/36 · 1/2 |
| provider.none.body; .action | No music service is connected. · Connections | אין שירות מוזיקה מחובר. · חיבורים | 40/40 · 2/3 |
| provider.notInstalled.body | Spotify isn't installed on this phone. | אפליקציית Spotify לא מותקנת בטלפון הזה. | 48/48 · 2/3 |
| provider.needsSignIn.body; .action | Sign in to Spotify to play music here. · Sign in | כדי לנגן כאן מוזיקה, צריך להתחבר ל-Spotify. · התחברות | 52/52 · 2/3 |
| provider.cannotPlayHere.body (lab) | Playback isn't available on this phone right now. | אי אפשר לנגן בטלפון הזה כרגע. | 52/52 · 2/3 |
| session.live.off | Turn off | כיבוי | 12/12 |
| session.seeded.a11y | The points from that moment are on the plate. | הנקודות מאותו רגע מסומנות על הלוח. | a11y |
| list.title, list.removeLatest, list.clear, list.close (P10's provisional budgets hold) | Place a point · Remove the latest point · Clear all points · Close | סימון נקודה · הסרת הנקודה האחרונה · ניקוי כל הנקודות · סגירה | 24/26 · 1/2 |

**Locked:** GET SPOTIFY FREE, and "Spotify" (DEC-053, exact-string test).

**R keys** (EN PROPOSALS; ReservedSlots in the batch: inline as pseudo-text at budget, block as a hatch):

| Key | Intent | PROPOSAL | Role | Budget |
|---|---|---|---|---|
| legal.aiDisclosure.short (shared with P10, P11, P4, P7, and P5's consent screen) | items 38 and 77; (R2) locked to the health-consent version (items 115 and 120): no page rewords it | P10 §6's text | ui.legal | 140/150 · 4/5 · 8/9 |
| session.heart.action | how music is chosen; no effect | Play from your heart rate | ui.cta | 26/26 · 1/2 |
| session.heart.explain (R3, CA-B2-16, DEC-201; DEC-194 items 124 and 134) | placement only is ruled: beside the heart button in the Well's heart mode, never only behind Options. What the line says, its intent included, is the owner's at M4 (item 134) | — (owner, M4) | ui.meta | 60/66 · 2/2 · 4/5 |
| session.live.toggle | names Live | Follow your heart rate | ui.body | 28/28 · 1/2 |
| session.live.explain (R2, RB2-P2-1, ruling 116; R3, item 124, RB2-R2-1) | while Live is on, the heart rate is sent to choose new music, only with the health consent. G5 verified that the estimate also shapes Live's music (RB2-R2-1); whether the line names it is the owner's. The item-54 citation is dropped. Wording: owner, M4 (DEC-194 item 134) | — (owner, M4; the R2 PROPOSAL is withdrawn: under item 124, "While Kokonada is open" is not the trigger) | ui.meta | 100/110 · 3/4 · 5/7 |
| session.live.sentence; .off.a11y | Live is on | Following your heart rate. · Turn off Live | ui.body | 32/32 · 1/2 |
| session.genesis.assembling | progress | Tuning to your heart rate… | voice.m | 28/28 · 1/2 |
| placement.* (budgets set here for P10's shared keys) | the person's axis words (DEC-139) | the regulatory-researcher drafts | voice.m | 22/20 · **1**/2 |
| plate.rim.*, plate.rim.a11y.*, plate.a11y.*, announce.*, bead.latest.* | as P10 §6 | — | — | as P10 |

**Never drawn:** a heart-rate number, a state label, a confidence, an inferred tint, captions, a disabled CTA, or a nudge to consent (REG-041). `session.plate.hint` is dropped (DEC-032).

## 8. NowPlayingStrip (F10 G8-6, drawn in P1's strip slot on every main-group screen; P3 sets `showsNowPlaying: true`, which hides it there (R3, R-P3-1))

**Job:** say what is playing, credited to Spotify, with a way to P3 and a way to that track in Spotify.

**Plate:** an opaque, full-width plate in `color.<face>.ground`. It is solid, so the logo never sits on the field (compliance X2). There is no hairline and no card.

**Two rows** (F-STRIP A; R2, CA-B2-04: compliance rules A the only compliant option, so B is closed):
- **Row 1** (min 56): CoverArt `cover.strip` 48 at `radius.art.phone` 4 (8 at ≥ 600 dp), 12, then title (ui.body, `text.primary`) over artist (ui.body, `text.secondary`). Each is one line with a tail ellipsis, never scaled (DSN-037 exception E1; the full strings are in the a11y label and on P3). The whole row is one button that pushes `P3.playing`, single-flight (RA-92). (R2, CA-B2-04) Compliance confirms row 1 opening P3 is compliant, because row 2 carries the link-back (Policy II.4.2).
- **Row 2** (min 48): AttributionSlot `.s` at the start (full logo, height 20, width [≈73 ≥ 70], exclusion 10 on every side, white on dark and black on light). LinkBack at the end: OPEN SPOTIFY → `spotify:track:<id>`; GET SPOTIFY FREE → the store listing (DEC-193).
  - The LinkBack renders only after the install probe and re-probes on foreground, with no wrong-label flash (MB-070).
  - (R2, CA-B2-05) The 70 dp floor is measured on the visible mark, not the PNG box, and the exclusion zone is half the icon's own visible height. AttributionSlot's `manifest.ts` records the asset's SHA-256 against Spotify's official pack (X5).
- **Size:** padding 8. `strip.minHeight` (planned) = 112, [≈160 at 2.0]. (R3, build note) P2 reserves `strip.minHeight` in its own `useSessionLayout`, and quiet slot 2 takes the larger of the chrome rect and that reserved band. B2 never edits P1's lab ReservedSlot of 72, which is in B1's PAGE SLICE; ChromeHost reads the laid-out height.

**States:**

| State | Shown |
|---|---|
| playing | title / artist |
| paused | title / `strip.paused` |
| disconnected | title / `strip.disconnected` |
| end of set | title / `strip.endOfSet` |
| cover retrying | the `media.note` placeholder |
| cover failed (after the retry cap; compliance rules the terminal state) | title / `strip.coverFailed`. (R2, RA-98) The pause is issued once, by the adapter alone, and only when the failure is for Kokonada's own track that is now playing. The strip never issues a command. A foreign track is never paused. (R2) Compliance confirms the placeholder while paused is compliant. |
| foreign, or nothing loaded | absent |

**Art and motion (CMP-013, QA-128):**
- CoverArt and its ancestors carry no animated opacity, transform, overlay or press scale.
- Press feedback is the focus ring.
- The strip appears, changes and leaves in one frame.

**RTL:** the order mirrors. The logo and art are never mirrored, and metadata is bidi-isolated.

**Accessibility:** row 1 is one button (`strip.a11y` + its state, `strip.hint`); the logo is an image labelled "Spotify"; the LinkBack is a link.

## 9. Components
- **On the branch at 4bc06ef** (`src/design/v2/components/`): Plate, RimLabels, Bead + BeadLayer, PlateTouch + PlateEntry, CommitCTA, Well. Also FieldView and FieldFallback.
- **F10, planned:** VoiceText, AiDisclosure, ReservedSlot, Sheet, EmotionListSheet, InlineNotice, Button, IconButton, Toggle, TextField, RadioGroup + ListRow (R3, E-P2-4: in the SHARED BASE at `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/RadioGroup.tsx` and `mobile/KokonadaHealth/src/design/v2/components/ListRow/ListRow.tsx`), Icon, Announcer, NowPlayingStrip, CoverArt, AttributionSlot, LinkBack.
- **P1:** TopBar, NavBar, the notice slot, the strip slot, `useChromeRects`.
- **Page:** OptionsSheet (`mobile/KokonadaHealth/src/pages/P2/OptionsSheet.tsx`; R3, E-P2-4, never `ContextSheet.tsx`), `sessionMachine.ts`, `wellMode.ts`, `quietZones.ts` (one slot table, RA-68). The Genesis line is VoiceText in the voice box, never ProgressText (E-P2-4).
- **Not on P2:** ListEntry (removed).

## 10. Capture list (P1 §0 grammar)
- **P2-01** rest ★⊕.
- **P2-02** `one.joy`, `one.neutral` ★.
- **P2-03** `three` ★, plus the hardest set (P10 §8 probes, plus `reach.bottom` for `hero.options`, the `hero.heart` keyline at 3:1, `hero.failure`, `hero.notice.provider`, and `hero.strip.title`/`.artist` on the ground plate).
  - **Contrast:** on the lab's fixed-clock frames at the probes, on the emulator. Field pixel parity is claimed only at G11P (RA-85).
- **P2-04** replace filmstrip, `-D1` and `-LM`.
- **P2-05** list via PlateEntry ★, plus the TalkBack log (swipe order, activate opens, focus returns to the plate node). (R3, AG4-B2-01 A) Also the first focus of an app session with the screen-reader fake on: the sheet auto-opens once, close returns focus to PlateEntry, and a second focus does not auto-open it.
- **P2-06** Genesis filmstrip ★. **P2-07** building.
- **P2-08** failed.timeout ★. **P2-09** offline, empty, noHeartRate, noPlayableProvider, generic, Base.
- **P2-10** notInstalled ★. **P2-11** needsSignIn. **P2-12** noProvider ★. **P2-13** disconnected mid-session (R2: no heart entry, no Live row).
- **P2-14** heart ★, re-sized (R3, CA-B2-16): `session.heart.explain` at full budget as pseudo-text above the button row, at 1.0, 1.3, 1.5 and 2.0, in RTL and at 320 dp, with the Well's bounds in dp and the plate centre pixel-equal to P2-01. **P2-15** live.on ★. **P2-16** served with the strip ★, with row 2's bounds and exclusion zone in dp (R2, CA-B2-05: the visible mark's width and the icon-height exclusion).
- **P2-17** full, low, still, fallback and fieldOff × both faces, with the CTA reachable in each (RA-58), (R2) plus a mid-life switch to the fallback followed by a new placement.
- **P2-18** plate LTR under RTL ★. **P2-19** 320 dp. **P2-20** ≥ 600 dp, both orientations.
- **P2-21** down banner in slot 5 ★. **P2-22** Options with the IME.
- **P2-23** heart reveal filmstrip.
- **P2-24** Options with the Live row and the note row (grant fixture, a fake port; R2, ruling 114) ★, and without the grant (no note row and no Live row; R2, CA-B2-03).
- **P2-25** consentSlot, `-D1`, `-L1`, `-D2`, `-L2`.
- **P2-26** CTA tints, 4 quadrants + neutral, Base.
- **P2-27** QA-023 pairs.
- **P2-28** superseded re-commit.
- **P2-29** seeded.
- **P2-30** bounds at 1.3 and 1.5 (voice box below the plate at 1.5).
- **P2-31** announcement log.
- **P2-32** the plate centre pixel-equal across rest, heart (R3), three, served, down banner, policy notice, providerNotice and a failure line, with D against the prediction.
- **P2-33** wire log through the fake SessionPort: a commit emits exactly `emotion_update` then `request_playlist`; zero emits for place, undo, clear, list or Options; after an auto-settle, a late READY plays nothing (RA-60). (R2) Plus: with the grant `unknown` or `closed`, no packet carries a note across connect, reconnect and commit (RA-93); Live stored on, then background and a transport drop, then reconnect → `live_mode` false on the wire and the stored choice kept, then foreground → true (RA-96).
- **P2-34** (R2, RA-102) battery saver on and off: the low-tier still and the frame count, `-D1` and `-L1`.
- **P2-35** (R2, rulings 112 and 119) owed withdrawal: a commit with the flag set and the withdrawal failing → zero session packets, and the offline or generic failure line; with the flag set, no heart entry, no Live row and no note row.
- **P2-36** (R2, CA-B2-03) the grant pair: the same open lane with a live reading, with and without a current grant → heart shown / none.
- **P2-37** (R2, RA-97) the haptic recorder log: place, replace, remove and commit fire per §5; a served set, a Live push and a latched press fire nothing.
- **P2-38** (R3, RA-116) restored after process death: the CTA shown at mount and pressable (a press commits), `-D1` and `-L1`.
- **P2-39** (R3, RA-116; QA-018) blurred: `dumpsys gfxinfo reset`, then 10 s on another tab → 0 field frames.
- **P2-40** (R3, RA-116) the heart entry gone on a stale reading (fake port).
- **P2-41** (R3, RA-116) withdrawn at foreground through the fake port: heart, Live and the note vanish, and Live is stored off. No Agree is tapped, so this is allowed before 2026-12-18.
- **P2-42** (R3, RA-116) assembling (Live): `session.genesis.assembling`.
- **P2-43** (R3, RA-116) cannotPlayHere (lab).
- **P2-44** (R3, RA-116) the `session.failure.noProvider` line.
- **P2-45** (R3, item 124; DEC-203 AG4-B3-11) the send log through the fake lane: Live off with a live on-phone reading → 0 heart-rate sends; a heart press → exactly one `request_heart_playlist` carrying a number; Live on → sends; Live off again → no new send starts.
- **P2-Q** (DEC-195 P1-P B) the field is 0 inside slots 0–5 in every frame at `reach.top` and `reach.bottom`, `-D1` and `-L1`, with the strip present and absent.
- **P2-AI** the AI line at full budget (140/150) as pseudo-text, `-D2`, `-L2`, `-DR`: the plate does not move.

(R2, ruling 114; RA-103) Every grant state above comes from a fake port. Cutover G11e rows that need a fresh grant (an account switch with a grant, a withdrawal at foreground) are owed after 2026-12-18, on the emulator only.

**G8d** (direction, counted): rest, `one.joy`, `three`, the Genesis hold, served with the strip, and noProvider, at `-D1` and `-L1`; plus `three` `-D2`; plus landscape.

**G11P:**
- field, ring, dither and never-red under the CTA, strip plate and sheet scrim;
- frame timing;
- the rim-letter lead defect, accepted as open (DEC-194 item 104);
- BLE heart rate for heart and Live, on the owner's existing grant only (R2, ruling 114);
- (R2, RA-102) thermal: the forced status gives the fixed table's tier;
- the Spotify temporary path to the real strip cover;
- the leak loop;
- (R3, RA-117) the strap removed, then the heart entry gone within DEC-087's limit (RA-62);
- (R3, RA-117) the 10-minute soak;
- (R3, RA-117) Perfetto;
- (R3, RA-117) no vibration across Live pushes (RA-55);
- a cold start.
