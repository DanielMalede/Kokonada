PK round 3 spec errata for B2 (P2, P3, P4, P7) and B3 (P5, P6, P8, P9, P14). Delta only. I worked read-only and edited no files. Every OLD below was copied from the committed file at the HEAD named for its batch. Where something is inserted, OLD is a unique existing substring and NEW repeats it with the new text added, so each edit is a plain find-and-replace.

Read this before applying:
- **F-R3-1 needs a ruling.** CA-B2-16's heart-explain slot is ruled, but where its band sits in the Well is a new design fork (see FORKS). The P2 edits name the slot and point at F-R3-1 instead of fixing a height.
- **CA-B2-16 has no TASKS row.** The wording is marked "owner, M4" by DEC-194 item 134, but no row exists for it: OPS-588 to OPS-601 are B3's RR rows, and OPS-587 is item 125. The scribe should file one.
- **AG4-B2-01 over RA-110.** DEC-201 adopts RA-110 "as written", but its own AG4-B2-01 row overrules RA-110's no-auto-open reading. The P2 edits follow AG4-B2-01 A: the list auto-opens once per app session under a screen reader.
- **RA-112's direction was open.** The row said "SP2 to match the charter, or the reverse". I took the charter's rule: the note is wiped on `none` and held on `unknown`. The charter then needs no change.
- **Item 125's "owner only".** The P4 edits state the rule. How the owner is identified is the architect's call (C-P4-1), not a design fork.
- **T9 still fires.** The edits that rest on DEC-087 (`T_timeout`, "within DEC-087's limit"), DEC-074 (the equal-geometry Try again) and DEC-039 (favourites, familiar) still presume open records.
- **OPS-592 has no spec edit.** AG4-B3-09 keeps the spec's `consent.notice.unavailable`; only the charter changes.
- **What I did not touch.** RB2-R2-P2-1, RB2-R2-P2-2, RB2-R2-P4-1, RB2-R2-P4-2 and RB2-R2-P7-1: DEC-201 does not adopt them. RR-B3R2-3 to -17 and CA-B3W2-06 are not settled anywhere. Each slot they touch is marked "owner, M4" with its OPS row.

=== BEGIN B2/P2 spec edits ===
EDIT 1
OLD:
- (R2, rulings 116 and 109) The heart entry and Live stay. The heart rate goes to the server only to choose music, under the health consent, and the copy says so (`session.live.explain`). P2 never draws a heart-rate number.
NEW:
- (R2, rulings 116 and 109; R3, DEC-194 items 124 and 130, DEC-203 AG4-B3-11) The heart entry and Live stay. The phone sends heart rate only while the effective Live mode is on (§2), or once on a heart press, and only under the health consent. What is sent is also stored and feeds the state estimate; the policy and the consent text say so. Item 124 governs the live channel only: the Health Connect history sync continues under the health consent (item 130). The line beside each sending control says it sends (`session.heart.explain`, `session.live.explain`); their wording is the owner's at M4 (DEC-194 item 134). P2 never draws a heart-rate number.
WHY: DEC-194 items 124, 130, 134; RB2-R2-2; CA-B2-16

EDIT 2
OLD:
| heart | taps 0; grant (R2); lane open with a feed and a live reading; availability `ready` (R2, RA-109); not Live | Button secondary (`session.heart.action`, R), then 8, then Options |
NEW:
| heart | taps 0; grant (R2); lane open (R3: armed, DEC-203 AG4-B3-11) with a live on-phone reading; availability `ready` (R2, RA-109); not Live | (R3, CA-B2-16, DEC-201) `session.heart.explain` (R, `type.ui.meta`, `text.secondary`, start-aligned, never truncated) directly above the button row, in the Well's explain band (geometry: fork F-R3-1); then `spacing.3` 8; then the row: Button secondary (`session.heart.action`, R), then 8, then Options. The line is never only behind Options. |
WHY: CA-B2-16; DEC-203 AG4-B3-11

EDIT 3
OLD:
stored on ∧ app in the foreground ∧ availability `ready` ∧ grant ∧ lane open.
NEW:
stored on ∧ app in the foreground ∧ availability `ready` ∧ grant current ∧ lane open ∧ no owed withdrawal (R3, E-P2-1, E-P2-3). (R3, DEC-203 AG4-B3-11) It is also the phone's send gate for heart rate.
WHY: E-P2-1; E-P2-3; RA-109; DEC-203 AG4-B3-11

EDIT 4
OLD:
(R2, RA-93) It fails closed on `unknown`: with no current grant, no packet carries a note, on a commit, a connect or a reconnect, and a stored note is wiped at hydrate.
NEW:
(R2, RA-93) It fails closed on `unknown`: with no current grant, no packet carries a note, on a commit, a connect or a reconnect. (R3, RA-112, the charter's rule) With the grant `none`, the stored note is wiped at hydrate; with the grant `unknown`, it is held but never shown or sent, until the grant reads `current` or `none`.
WHY: RA-112

EDIT 5
OLD:
(R2, RB2-P2-1, ruling 116) The explanation says that, while Kokonada is open, the heart rate is sent to choose new music. It names the state estimate only if G5 verifies, against the code at the build head, that the Live push path builds its targets with the estimate for a grant holder (A7).
NEW:
(R2, RB2-P2-1, ruling 116; R3, item 124) The explanation says that, while Live is on, the heart rate is sent to choose new music. G5 verified at 4bc06ef that the Live push path also builds its targets with the state estimate for a grant holder (RB2-R2-1). Whether and how the line says so, and its whole wording, are the owner's at M4 (DEC-194 item 134).
WHY: DEC-194 items 124, 134; RB2-R2-1

EDIT 6
OLD:
| | list | EmotionListSheet, opened **only** through PlateEntry (`hero.listEntry`, DEC-195 FY-6). No auto-open and no list chip.
NEW:
| | list | EmotionListSheet, opened through PlateEntry (`hero.listEntry`, DEC-195 FY-6), the only list control; no list chip. (R3, AG4-B2-01 A, DEC-201; QA-127) On P2's first focus in each app session with a screen reader on, the sheet opens once by itself. Close returns focus to PlateEntry. Later focuses in that app session never auto-open it.
WHY: AG4-B2-01 (DEC-201 ruling A); QA-127

EDIT 7
OLD:
| | seeded (P8, lab fake) | the seed replaces the taps; `session.seeded.a11y`; zero emits |
NEW:
| | seeded (P8, lab fake) | the seed replaces the taps; `session.seeded.a11y`; zero emits. (R3, R-P2-6) Lab fake only in B2: SessionPort gains no seed method in B2, and P8's batch adds it with its own contract. |
WHY: R-P2-6

EDIT 8
OLD:
If the withdrawal fails, the session does not start: `session.failure.offline` when offline, otherwise `session.failure.generic`. P2 never names consent here (REG-041, no nudge). While the flag is set, HealthStatePort reports no current grant, so heart, Live and the note are absent.
NEW:
(R3, DEC-203 AG4-B3-04) The withdrawal is B3's one compensating call (P5 §0.11). Its send is bounded by DEC-087's `T_timeout`, and its failure ends Genesis (charter invariant 6). If the withdrawal fails, the session does not start: `session.failure.offline` when offline, otherwise `session.failure.generic`. The CTA stays as the retry, which sends the withdrawal again before any start packet. (R3, RA-111, E-P2-2, DEC-201) This is the only rendering. There is no `session.withdrawalOwed.*` key; the failure kind `withdrawalOwed` stays internal and maps to those two keys. P2 never names consent here (REG-041, no nudge). While the flag is set, the derived predicate `grantCurrent ∧ ¬owedWithdrawal` is false, so heart, Live and the note are absent. (R3, E-P2-3) HealthStatePort keeps `grant` and `owedWithdrawal` as two fields.
WHY: RA-111; E-P2-2; E-P2-3; build note (owed-withdrawal send bounded); DEC-203 AG4-B3-04

EDIT 9
OLD:
It works with no item on screen, through the item-independent store-listing export C-P3-1 lands.
NEW:
It works with no item on screen. The page calls `PlaybackPort.openStoreListing()`, and only the adapter imports C-P3-1's `openSpotifyStoreListingAlone()` (R3, build note: no item-bound link from a page).
WHY: architect B2 build note "No item-bound link from a page"

EDIT 10
OLD:
| Health lane | closed / unknown / open without a feed / open with a reading / Live on / withdrawn at foreground |
NEW:
| Health lane | closed / unknown / open without a reading / open with an on-phone reading / Live on / withdrawn at foreground. (R3, DEC-203 AG4-B3-11) `open` means armed (opt-in ∧ current grant ∧ `healthReadAllowed`), whether or not anything is being sent. |
WHY: DEC-203 AG4-B3-11 (B2's C-P2-4 `open` means armed)

EDIT 11
OLD:
- `commit` on a CTA press that commits. (R2, RA-97) This is input, so QA-070 allows it, but charter §0.4 allows only PlateTouch's three. Fork F-HAPTIC (the orchestrator's): my recommendation keeps `commit` and amends §0.4.
NEW:
- `commit` on a CTA press that commits. (R2, RA-97) This is input, so QA-070 allows it, and charter §0.4 (R2) admits it: fork P2-I, ruled A (R3, R-P2-5). It fires inside SessionPort's commit, only when the commit is accepted, and never on a latched press (R3, build note).
WHY: R-P2-5; architect build note (commit haptic)

EDIT 12
OLD:
7. Well;
NEW:
7. Well (R3, CA-B2-16: in heart mode, `session.heart.explain`, then the heart button, then Options);
WHY: CA-B2-16

EDIT 13
OLD:
`hero.heart`, `hero.live.sentence`
NEW:
`hero.heart`, `hero.heart.explain` (R3), `hero.live.sentence`
WHY: CA-B2-16

EDIT 14
OLD:
| session.heart.action | how music is chosen; no effect | Play from your heart rate | ui.cta | 26/26 · 1/2 |
NEW:
| session.heart.action | how music is chosen; no effect | Play from your heart rate | ui.cta | 26/26 · 1/2 |
| session.heart.explain (R3, CA-B2-16, DEC-201; DEC-194 items 124 and 134) | placement only is ruled: beside the heart button in the Well's heart mode, never only behind Options. What the line says, its intent included, is the owner's at M4 (item 134) | — (owner, M4) | ui.meta | 60/66 · 2/2 · 4/5 |
WHY: CA-B2-16; DEC-194 item 134

EDIT 15
OLD:
| session.live.explain (R2, RB2-P2-1, ruling 116) | while the app is open, the heart rate is sent to choose new music, only with the health consent; the state-estimate clause only if G5 verifies it in the code (A7); the item-54 citation is dropped | While Kokonada is open, your heart rate is sent to choose new music as it changes. | ui.meta | 100/110 · 3/4 · 5/7 |
NEW:
| session.live.explain (R2, RB2-P2-1, ruling 116; R3, item 124, RB2-R2-1) | while Live is on, the heart rate is sent to choose new music, only with the health consent. G5 verified that the estimate also shapes Live's music (RB2-R2-1); whether the line names it is the owner's. The item-54 citation is dropped. Wording: owner, M4 (DEC-194 item 134) | — (owner, M4; the R2 PROPOSAL is withdrawn: under item 124, "While Kokonada is open" is not the trigger) | ui.meta | 100/110 · 3/4 · 5/7 |
WHY: DEC-194 items 124, 134; RB2-R2-1

EDIT 16
OLD:
P3 sets `showsNowPlaying` false)
NEW:
P3 sets `showsNowPlaying: true`, which hides it there (R3, R-P3-1))
WHY: R-P3-1

EDIT 17
OLD:
P1's lab ReservedSlot of 72 becomes 112 (a lab-only note to P1; ChromeHost reads the laid-out height).
NEW:
(R3, build note) P2 reserves `strip.minHeight` in its own `useSessionLayout`, and quiet slot 2 takes the larger of the chrome rect and that reserved band. B2 never edits P1's lab ReservedSlot of 72, which is in B1's PAGE SLICE; ChromeHost reads the laid-out height.
WHY: architect B2 build note "The strip's height"

EDIT 18
OLD:
RadioGroup + ListRow, Icon,
NEW:
RadioGroup + ListRow (R3, E-P2-4: in the SHARED BASE at `mobile/KokonadaHealth/src/design/v2/components/RadioGroup/RadioGroup.tsx` and `mobile/KokonadaHealth/src/design/v2/components/ListRow/ListRow.tsx`), Icon,
WHY: E-P2-4

EDIT 19
OLD:
- **Page:** OptionsSheet, `sessionMachine.ts`, `wellMode.ts`, `quietZones.ts` (one slot table, RA-68).
NEW:
- **Page:** OptionsSheet (`mobile/KokonadaHealth/src/pages/P2/OptionsSheet.tsx`; R3, E-P2-4, never `ContextSheet.tsx`), `sessionMachine.ts`, `wellMode.ts`, `quietZones.ts` (one slot table, RA-68). The Genesis line is VoiceText in the voice box, never ProgressText (E-P2-4).
WHY: E-P2-4

EDIT 20
OLD:
- **P2-05** list via PlateEntry ★, plus the TalkBack log (swipe order, activate opens, focus returns to the plate node).
NEW:
- **P2-05** list via PlateEntry ★, plus the TalkBack log (swipe order, activate opens, focus returns to the plate node). (R3, AG4-B2-01 A) Also the first focus of an app session with the screen-reader fake on: the sheet auto-opens once, close returns focus to PlateEntry, and a second focus does not auto-open it.
WHY: AG4-B2-01; QA-127

EDIT 21
OLD:
- **P2-14** heart ★. **P2-15** live.on ★.
NEW:
- **P2-14** heart ★, re-sized (R3, CA-B2-16): `session.heart.explain` at full budget as pseudo-text above the button row, at 1.0, 1.3, 1.5 and 2.0, in RTL and at 320 dp, with the Well's bounds in dp and the plate centre pixel-equal to P2-01. **P2-15** live.on ★.
WHY: CA-B2-16 (DEC-201: "the heart-mode capture P2-14 is re-sized")

EDIT 22
OLD:
- **P2-32** the plate centre pixel-equal across rest, three, served,
NEW:
- **P2-32** the plate centre pixel-equal across rest, heart (R3), three, served,
WHY: CA-B2-16

EDIT 23
OLD:
the haptic recorder log: place, replace, remove and commit fire per §5; a served set, a Live push and a latched press fire nothing.
NEW:
the haptic recorder log: place, replace, remove and commit fire per §5; a served set, a Live push and a latched press fire nothing.
- **P2-38** (R3, RA-116) restored after process death: the CTA shown at mount and pressable (a press commits), `-D1` and `-L1`.
- **P2-39** (R3, RA-116; QA-018) blurred: `dumpsys gfxinfo reset`, then 10 s on another tab → 0 field frames.
- **P2-40** (R3, RA-116) the heart entry gone on a stale reading (fake port).
- **P2-41** (R3, RA-116) withdrawn at foreground through the fake port: heart, Live and the note vanish, and Live is stored off. No Agree is tapped, so this is allowed before 2026-12-18.
- **P2-42** (R3, RA-116) assembling (Live): `session.genesis.assembling`.
- **P2-43** (R3, RA-116) cannotPlayHere (lab).
- **P2-44** (R3, RA-116) the `session.failure.noProvider` line.
- **P2-45** (R3, item 124; DEC-203 AG4-B3-11) the send log through the fake lane: Live off with a live on-phone reading → 0 heart-rate sends; a heart press → exactly one `request_heart_playlist` carrying a number; Live on → sends; Live off again → no new send starts.
WHY: RA-116; DEC-194 item 124; DEC-203 AG4-B3-11

EDIT 24
OLD:
- the leak loop;
NEW:
- the leak loop;
- (R3, RA-117) the strap removed, then the heart entry gone within DEC-087's limit (RA-62);
- (R3, RA-117) the 10-minute soak;
- (R3, RA-117) Perfetto;
- (R3, RA-117) no vibration across Live pushes (RA-55);
WHY: RA-117
=== END B2/P2 spec edits ===

=== BEGIN B2/P3 spec edits ===
EDIT 1
OLD:
`playbackEvents.ts` is pure, and a static test pins "no emit".
NEW:
(R3, R-P3-2, CA-B2-17) No listening-event model or emitter exists in v1, and `playbackEvents.ts` is struck. The static guard (`shadow.b2Closures`) bans any `playback_event` or `track_skipped` emit.
WHY: R-P3-2; CA-B2-17

EDIT 2
OLD:
- P3 is pushed, with `showsNowPlaying` false: the page itself is the now-playing view.
NEW:
- P3 is pushed and sets `showsNowPlaying: true` (R3, R-P3-1: in P1's contract the strip is hidden when the flag is set), so no strip shows: the page itself is the now-playing view. The composition-root strip test pins it.
WHY: R-P3-1

EDIT 3
OLD:
so a tester on the no-provider path (item 34) never sees it.
NEW:
so a tester on the no-provider path (item 34) never sees it. (R3, build note) The tag renders only on the Spotify adapter; the no-provider adapter's view carries `provider: 'none'`, and the page never infers it.
WHY: architect B2 P3 build note (SourceTag)

EDIT 4
OLD:
an unknown duration gives no bar and no "of".
NEW:
an unknown duration gives no bar and no "of";
    - (R3, RA-118; QA-018, QA-131) `positionClock` stops while P3 is blurred, while P4's modal covers it and while the app is in the background: 0 clock callbacks in each.
WHY: RA-118

EDIT 5
OLD:
a restricted control (compliance X4, PlayerRestrictions) keeps its slot at opacity 0, unfocusable and unpressable;
NEW:
a restricted control (compliance X4, PlayerRestrictions) keeps its slot at opacity 0, unfocusable and unpressable. (R3, E-P3-4) `next` maps from skip-next and `previous` from skip-prev. `toggle` is restricted only if the SDK version C-P3-5 pins exposes a pause/play flag, so the restricted play/pause case is lab-only until then;
WHY: E-P3-4

EDIT 6
OLD:
It keeps the cover, metadata and attribution visible inside the overlay (compliance X3; CMP-002).
NEW:
It keeps the cover, metadata and attribution visible inside the overlay (compliance X3; CMP-002). (R3, CA-B2-19) It is pinned above the scrolling TrackRows, so Spotify metadata never sits in view without the attribution (Policy II.4.1, X2). G8 checks it.
WHY: CA-B2-19

EDIT 7
OLD:
| playing.restricted.body (R2, RA-104; G5 words for compliance) | Spotify doesn't allow some controls for this song. | Spotify לא מאפשר חלק מהפקדים בשיר הזה. | 52/52 · 2/3 |
NEW:
| playing.restricted.body (R2, RA-104; G5 words for compliance; R3, CA-B2-18: restrictions can be account-level, and the line never speaks for Spotify) | Some controls aren't available right now. | חלק מהפקדים לא זמינים כרגע. | 52/52 · 2/3 |
WHY: CA-B2-18

EDIT 8
OLD:
PROPOSAL "Playing through Spotify is in testing." (40/40, 1/2).
NEW:
PROPOSAL "Playing through Spotify is in testing." (40/40, 1/2); (R3, CA-B2-18) HE "הניגון דרך Spotify נמצא בבדיקה.", with the same subject.
WHY: CA-B2-18

EDIT 9
OLD:
then the Play web page, through the item-independent export C-P3-1 lands.
NEW:
then the Play web page. The page calls `PlaybackPort.openStoreListing()`, and only the adapter imports C-P3-1's `openSpotifyStoreListingAlone()` (R3, build note).
WHY: architect B2 build note "No item-bound link from a page"

EDIT 10
OLD:
  - **zero `playback_event`** (H-B2-1);
NEW:
  - **zero `playback_event` and zero `track_skipped`** (H-B2-1; R3, CA-B2-17);
WHY: CA-B2-17
=== END B2/P3 spec edits ===

=== BEGIN B2/P4 spec edits ===
EDIT 1
OLD:
   - the set was estimate-shaped;
NEW:
   - the set was estimate-shaped (R3, E-P4-1: estimate-shaped ≡ `aims.confidenceWord !== null`; no new DTO field);
WHY: E-P4-1; RA-113 (DEC-201)

EDIT 2
OLD:
the readings line (R, `type.ui.meta`), **only when
NEW:
the readings line (R, `type.ui.meta`; R3, RA-113 and E-P4-2, DEC-201: this split is the one rule, confirmed by the owner), **only when
WHY: RA-113; E-P4-2

EDIT 3
OLD:
a Link to Health Connect's App permissions screen through a port action (CMP-070).
NEW:
a Link to Health Connect's App permissions screen through the HealthStatePort action `openHcPermissions()`, which the health-state adapter wraps. No page imports `react-native-health-connect`, and CMP-070's exact target is checked at G9 and G11 (R3, build note).
WHY: architect B2 P4 build note (`receipt.manageHc`)

EDIT 4
OLD:
| favorites | basis favorites; no Why; no brightness |
NEW:
| favorites (R3, DEC-194 item 125, OPS-587: shown to the owner only) | basis favorites; no Why; no brightness |
WHY: DEC-194 item 125; CA-B2-15

EDIT 5
OLD:
| malformed or unknown codes | each block omitted; never a crash |
NEW:
| malformed or unknown codes | each block omitted; never a crash |
| (R3, RA-121) a buffered payload written before C-P4-1 | read as partial: each block it cannot prove is omitted; never a crash |
WHY: RA-121

EDIT 6
OLD:
| receipt.kind.discovery; .familiar (CMP-018 open) |
NEW:
| receipt.kind.discovery; .familiar (CMP-018 open; R3, DEC-194 item 125, OPS-587: `.familiar` shows to the owner only, through the adapter's owner-only fact, the charter's mechanism) |
WHY: DEC-194 item 125; CA-B2-15

EDIT 7
OLD:
| receipt.aim.energy, .acoustic, .instrumental, with their end words (R2: G5 condition, Kokonada's own words, never Spotify field names) | as v1 | as v1 | 16/16 |
NEW:
| receipt.aim.energy, .acoustic, .instrumental, with their end words (R2: G5 condition, Kokonada's own words, never Spotify field names; R3, CA-B2-20: written here, since no v1 source exists) | Energy (Calm · Lively) · Acoustic (Less · More) · Instrumental (Less · More) | אנרגיה (רגוע · תוסס) · אקוסטי (פחות · יותר) · אינסטרומנטלי (פחות · יותר) | 16/16 |
WHY: CA-B2-20

EDIT 8
OLD:
- `receipt.basis.mood|heart|favorites` (50/50 · 2/3).
NEW:
- `receipt.basis.mood|heart|favorites` (50/50 · 2/3). (R3, DEC-194 item 125, OPS-587) `favorites` shows to the owner only. Before Spotify reaches anyone else it is removed, unless Spotify's written permission is held. T9 still fires on DEC-039.
WHY: DEC-194 item 125; CA-B2-15

EDIT 9
OLD:
captions, Garmin credit, a trajectory
NEW:
captions, Garmin credit (R3, CA-B2-21: while ADR-0018's fence keeps Garmin Health API data out of music selection), a trajectory
WHY: CA-B2-21

EDIT 10
OLD:
- **P4-17** (R2, RB2-P4-1) the activity source table: chip, watch with and without a grant, note, and null.
NEW:
- **P4-17** (R2, RB2-P4-1) the activity source table: chip, watch with and without a grant, note, and null.
- **P4-18** (R3, RA-121, RA-113) the heart basis: no brightness. With a current grant and a heart-shaped set that the estimate did not shape, the readings line shows and Why is absent.
- **P4-19** (R3, RA-121) a buffered payload written before C-P4-1: read as partial.
WHY: RA-121; RA-113
=== END B2/P4 spec edits ===

=== BEGIN B2/P7 spec edits ===
EDIT 1
OLD:
(R2, CA-B2-12) The fixture also reserves one optional `type.ui.meta` line under the attribution for a device model, so the layout holds either way until the Garmin API Brand Guidelines PDF is read at G5.
NEW:
(R3, CA-B2-21) The PDF is now read. The fixture renders one listing directly beside the section heading and above the fold at 2.0: "Garmin {model}" when the API supplies the model, and "Garmin" otherwise. It is never a separate meta line. That header attribution covers every row of the section, Body Battery™ included. The device model is an additive fact beside `garminLinked` (C-P7-1, T8, architect).
WHY: CA-B2-21

EDIT 2
OLD:
- Unknown, or a package outside the table, gives "via Health Connect".
NEW:
- (R3, CA-B2-21) The closed table includes Garmin Connect, so a Garmin-origin record reads "From Garmin Connect via Health Connect", never abbreviated (BE-245 RA-4).
- Unknown, or a package outside the table, gives "via Health Connect".
WHY: CA-B2-21

EDIT 3
OLD:
| insufficient access (CMP-071) | the rows read, plus `body.access.partial` (N, G5 condition).
NEW:
| insufficient access (CMP-071) | the rows read, plus `body.access.partial` (N, G5 condition), from the health lane's last known granted set carried to BodyPort. `bodyAdapter.ts` never calls `getGrantedPermissions` itself (R3, build note).
WHY: architect B2 P7 build note (`body.access.partial`)

EDIT 4
OLD:
| network error | InlineNotice `body.error.network` with `body.error.retry`; last data kept with its age |
NEW:
| network error | InlineNotice `body.error.network` with `body.error.retry`; last data kept with its age |
| server error or timeout (R3, RA-114, DEC-201): a 5xx (the server's consent store down included), a non-consent 403 (an HTML, proxy or WAF answer; RA-73), a 429, or a read that ended at DEC-087's `T_timeout` (RA-74) | InlineNotice `body.error.server` with `body.error.retry`; last data kept with its age. Retry honours `Retry-After`: until it passes, the retry action is not shown and focus refresh sends no read; then the action returns in one frame, with no countdown. This is never the consent state: only a `consent_*` 403 clears to the no-grant state. |
WHY: RA-114

EDIT 5
OLD:
- **Added:** `body.access.partial`: "Some readings aren't shared with Kokonada." / "חלק מהמדידות לא משותפות עם Kokonada." (48/48 · 2/3).
NEW:
- **Added:** `body.access.partial`: "Some readings aren't shared with Kokonada." / "חלק מהמדידות לא משותפות עם Kokonada." (48/48 · 2/3).
- **Added (R3, RA-114):** `body.error.server`: "Your readings didn't load." / "המדידות לא נטענו." (40/40 · 2/3). It names no consent and no cause.
WHY: RA-114

EDIT 6
OLD:
(R2, CA-B2-12) with and without the device-model line.
NEW:
(R3, CA-B2-21) with the listing as "Garmin {model}" and as "Garmin", beside the heading and above the fold at 2.0.
WHY: CA-B2-21

EDIT 7
OLD:
- **P7-25** (R2, RA-106) a payload carrying `bodyBattery` and `dailyReadiness` with `garminLinked` absent: no Garmin row and no Readiness.
NEW:
- **P7-25** (R2, RA-106) a payload carrying `bodyBattery` and `dailyReadiness` with `garminLinked` absent: no Garmin row and no Readiness.
- **P7-26** (R3, RA-114) server error and timeout, `-D1` and `-L1`: a 500, an HTML 403, a 429 with `Retry-After` (no retry action until it passes, then one read) and a `T_timeout` read. Each keeps the last data with its age and shows no consent state. Pin: the store table (200, consent_required, consent_stale, a 403 with HTML, a 429 with Retry-After, 500, a network error, a non-JSON body).
WHY: RA-114
=== END B2/P7 spec edits ===

=== BEGIN B3/P5 spec edits ===
EDIT 1
OLD:
- **The flag.** A per-account device flag, `koko.consent.<uid>.owedWithdraw`, is set when a Decline after an ambiguous submit cannot be confirmed (P5 `decline_error`).
NEW:
- **The flag.** A per-account device flag, `koko.consent.<uid>.owedWithdraw`. (R3, DEC-203 AG4-B3-04; RA-128, CA-B3W2-02) It is written before the first compensating send of a Decline after an ambiguous submit, so a kill during `declining` still leaves it. P5's `decline_error` is the state when that send cannot be confirmed.
WHY: AG4-B3-04; RA-128; CA-B3W2-02

EDIT 2
OLD:
- **Retry.** The withdrawal is retried at every launch, after the session restores and before any lane evaluates. It is also retried at each foreground. Each retry is single-flight, with backoff and jitter, and the retries go on until the server confirms there is no consent.
NEW:
- **Retry.** (R3, AG4-B3-04, item 126) The withdrawal is one compensating call carrying `compensates: <requestId>`, the ambiguous grant's own request id; it is never a plain withdrawal. It is retried at every launch, after the session restores and before any lane evaluates, and at each foreground. Each retry is single-flight, with backoff and jitter, and the retries go on until the server answers one of its four confirmations. (R3, RA-145) Once an Agree's answer was not received in a presentation, every later Decline in it uses the compensating call with that request id, including after a re-read that showed no grant. On the server, `compensates` leaves a per-user tombstone for that request id, so a late grant POST carrying it records nothing.
WHY: AG4-B3-04; RA-145; DEC-194 item 126

EDIT 3
OLD:
- **Removal.** The flag is removed on that confirmation, or on account deletion (C-P9-4's list), and never otherwise. It survives logout.
NEW:
- **Removal.** (R3, AG4-B3-04, item 126) The flag is removed on any of the server's four confirmations, or on account deletion (C-P9-4's list). The confirmations are `compensated`, `notRecorded`, `alreadyWithdrawn` and `superseded` (a newer grant from another request stands, and nothing is written). The flag is never removed on a network error or a 401, and never at logout: it survives logout.
WHY: AG4-B3-04; RA-128; CA-B3W2-02

EDIT 4
OLD:
One gate, `healthReadAllowed(uid)`, means a current grant, plus the read switch on, plus no owed flag. It is checked at every read site:
NEW:
One gate, `healthReadAllowed(uid)`. (R3, AG4-B3-05, the charter's B3X-3 rule 2) It is synchronous and checks presence only: no owed flag, plus the Health Connect read switch on, for Health Connect reads only. It makes no network call; the current grant is checked by the lane's fresh GET, which arms the lane. It is checked at every read site:
WHY: AG4-B3-05

EDIT 5
OLD:
  - the strap token mint;
NEW:
  - the strap token mint;
  - (R3, build note 7) the push start and the heart press's `oneShot()`;
WHY: DEC-203 build note 7 (AG4-B3-11)

EDIT 6
OLD:
Its `checking` state sends the withdrawal first; a failure is `check_error`, and a success clears the flag before the check continues.
NEW:
Its `checking` state sends the compensating call first. A failure is `check_error`, and any of the four confirmations clears the flag before the check continues (`superseded` settles `proceed`, build note 19).
WHY: AG4-B3-04; build note 19

EDIT 7
OLD:
So a retry can only withdraw the grant the person refused, which closes RA-128 for a single device. The case of another device is fork P5-G.
NEW:
So a retry can only withdraw the grant the person refused, which closes RA-128 for a single device. (R3) Another device is ruled by item 126: the compensating call cancels only the grant it came to correct, and a newer grant answers `superseded`.
WHY: DEC-194 item 126; RA-128

EDIT 8
OLD:
- **Records owed:** a REG-206 entry (J12, (c)) and the pin `shadow.owedWithdraw`.
NEW:
- **Records owed:** a REG-206 entry (J12, (c)), and the pins `shadow.owedWithdraw` and (R3, RA-145, RA-147) `backend/tests/shadow.consentCompensate.test.js`. RA-145's tombstone is new persisted personal data: its retention and its place in the account-deletion cascade are set in the code PR that builds it.
WHY: RA-145; RA-147; DEC-203 "Not ruled here" (RR317-9)

EDIT 9
OLD:
- **(R2) P5-G (legal, owner): a grant made on another device while this device holds a flag.** My recommendation: the flag records the time of the ambiguous request, and a retry withdraws only when the server's latest grant is not newer than that time. This needs `grantedAt` on `GET /api/consent/status`, a T8 change the architect owns.
NEW:
- **(R2) P5-G (legal, owner): a grant made on another device while this device holds a flag.** (R3) Ruled by DEC-194 item 126, through C-P5-6's `compensates: <requestId>` (DEC-203 AG4-B3-04). When a newer grant exists, the server writes nothing and answers `superseded`, and the flag is removed. The `grantedAt` proposal is struck, and the status DTO does not change.
WHY: DEC-194 item 126; AG4-B3-04; CA-B3W2-02; RA-128

EDIT 10
OLD:
- **(R2, orchestrator) `decline_error` offers no Agree.** Recommended. The person has already declined, so offering Agree there makes neither choice harder. Without it, P5-G's problem would also arise on one device.
NEW:
- **(R2, orchestrator) `decline_error` offers no Agree.** Recommended. The person has already declined, so offering Agree there makes neither choice harder. Without it, P5-G's problem would also arise on one device.
- **(R3) `submit_error`: ruled A (DEC-203 AG4-B3-01, confirmed by the owner).** The pair is Decline + Try again, with equal geometry. Try again re-reads with 0 grant POSTs, and a grant is sent only from a question state (§4).
- **(R3) P5-H: ruled by DEC-194 item 127.** Item 118 applies at renewal too. The learned taste is kept; the readings and the personal baseline from the earlier period are erased, and the copy before the refusal says only that. "After the grant" is judged on the server's insertion time, never the reading's device time (DEC-203 RA-147).
WHY: AG4-B3-01; DEC-194 item 127; AG4-B3-03; RA-147

EDIT 11
OLD:
- Order: Decline, then Agree. Both use the `secondary` look
NEW:
- Order: Decline, then Agree. (R3, AG4-B3-01 A) In `submit_error`, the order is Decline, then Try again (`consent.retry`), with the same geometry. Both use the `secondary` look
WHY: AG4-B3-01

EDIT 12
OLD:
the state notice: none, `consent.error.submit` or `consent.error.submit.renew`;
NEW:
(R3, AG4-B3-01 A) no error notice: `consent.error.submit` and `.renew` sit above Decline + Try again, never above Agree, so they are never hashed;
WHY: AG4-B3-01; RA-148

EDIT 13
OLD:
the privacy link's label.
NEW:
the privacy link's label. (R3, AG4-B3-07, build note 20) The archive scope is the union of this list and the charter's; the charter's controller and contact lines sit inside the document here. `consentTextLockstep` asserts `PRIVACY_POLICY_LABEL` per locale. The owner checks the lists at M4 (OPS-591).
WHY: AG4-B3-07; build note 20; OPS-591 (RR-B3R2-6, not ruled here)

EDIT 14
OLD:
The client declares (version, locale, intent, notice key) and never sends a hash of its own.
NEW:
The client declares `{clientVersion, locale, intent, textRevision}` and never sends a hash of its own. (R3, AG4-B3-01 A) There is no notice key, and a wording-only change adds a `textRevision` (item 120).
WHY: AG4-B3-01; RA-148

EDIT 15
OLD:
a failure gives check_error, and a success clears the flag before the check continues.
NEW:
a failure gives check_error, and any of the four confirmations clears the flag before the check continues. (R3, build note 19) With `superseded`, the check reads `ready` and settles `proceed`, and the modal is never presented.
WHY: AG4-B3-04; build note 19

EDIT 16
OLD:
with the pair. Agree is the retry. (v2, item 24) Decline → `declining`.
NEW:
with the pair Decline + Try again (R3, AG4-B3-01 A, DEC-203; equal geometry, §2.2). Try again re-reads status with 0 grant POSTs, then settles `proceed` or returns to the question state with the notice gone. A grant is sent only from a question state. (v2, item 24) Decline → `declining`.
WHY: AG4-B3-01; RA-148

EDIT 17
OLD:
The notice is `consent.error.submit.renew` for intent `renew` and `consent.error.submit` for every other intent.
NEW:
(R3, AG4-B3-02) The notice is `consent.error.submit.renew` whenever submit_error was entered from `consent_stale`, whatever the route's intent, and `consent.error.submit` otherwise. The declared `intent` is the framing on screen.
WHY: AG4-B3-02

EDIT 18
OLD:
The adapter re-reads status; if a grant was recorded, it records a withdrawal at once. (R2) At first consent, the server's same-request rule keeps the learned taste (item 118). At renewal, the withdrawal erases what was collected (item 115), as the notice said beforehand.
NEW:
(R3, AG4-B3-04, RA-128) The flag is written first (§0.11). Then the adapter sends the one compensating call, `compensates: <requestId>`, and the server decides atomically. (R2) At first consent, the server's same-request rule keeps the learned taste (item 118). (R3, item 127; CA-B3W2-01, RA-149) At renewal the learned taste is kept too; the readings and the personal baseline from the earlier period are erased, as the notice said beforehand.
WHY: AG4-B3-04; RA-128; DEC-194 item 127; CA-B3W2-01; RA-149

EDIT 19
OLD:
(R2, §0.11) The flag is set. The bottom block holds
NEW:
(R2, §0.11) The flag stands (R3: it was written before the first compensating send). The bottom block holds
WHY: AG4-B3-04; RA-128

EDIT 20
OLD:
(R2) In `decline_error`, the order ends with Try again → Close.
NEW:
(R2) In `decline_error`, the order ends with Try again → Close. (R3, AG4-B3-01 A) In `submit_error`, it ends with Decline → Try again.
WHY: AG4-B3-01

EDIT 21
OLD:
| consent.title.renew | renew after a version switch |
NEW:
| consent.title.renew | renew after a version switch. (R3) Its framing: owner, M4 (OPS-593) |
WHY: OPS-593 (RR-B3R2-8, not ruled here)

EDIT 22
OLD:
(R2) Used for every intent except `renew`.
NEW:
(R3, AG4-B3-02) Used unless submit_error was entered from `consent_stale`. (R3, AG4-B3-01 A) It sits above Decline + Try again.
WHY: AG4-B3-02; AG4-B3-01

EDIT 23
OLD:
| consent.error.submit.renew (R2, ruling 115; RR-B3W1-3; RA-138; CA-B3W1-03) | true whether or not the grant was recorded; says before the refusal that Don't agree now also erases what the earlier grant collected | Kokonada couldn't confirm your choice. If you choose Don't agree now, Kokonada also deletes the readings, baseline and learned taste it kept from before. |
NEW:
| consent.error.submit.renew (R2, ruling 115; RR-B3W1-3; RA-138; CA-B3W1-03; R3, item 127, AG4-B3-02, AG4-B3-03, CA-B3W2-01, RA-149) | shown whenever submit_error was entered from `consent_stale`. True whether or not the grant was recorded. Before the refusal, it says that Don't agree now also erases the readings and the personal baseline from the earlier period, and says only that: the learned taste is kept. Wording: owner, M4 (OPS-588) | Kokonada couldn't confirm your choice. If you choose Don't agree now, Kokonada also deletes the readings and baseline it kept from before. |
WHY: DEC-194 item 127; AG4-B3-03; CA-B3W2-01; RA-149; OPS-588

EDIT 24
OLD:
| consent.error.decline (v2, item 24; R2, items 112 and 119) |
NEW:
| consent.error.decline (v2, item 24; R2, items 112 and 119; R3: wording owner, M4, OPS-594) |
WHY: OPS-594 (RR-B3R2-9, not ruled here)

EDIT 25
OLD:
what withdrawal erases (learned taste included) and what stays, true of the code at the cutover head.
NEW:
what withdrawal erases and what stays, true of the code at the cutover head (R3: the learned-taste clause is the owner's at M4, OPS-590).
WHY: OPS-590 (CA-B3W2-06 against RR-B3R2-5; DEC-194 item 133)

EDIT 26
OLD:
(R2) Also: heart rate goes to Kokonada's server only to choose music, under this consent, and the number shown on Body comes from the phone (item 116);
NEW:
(R2) Also: the number shown on Body comes from the phone (item 116). (R3, items 124 and 130) The phone sends heart rate to Kokonada's server only while Live is on, or once on a "from your heart rate" press. What is sent is stored and feeds the estimate, and the Health Connect history sync continues under this consent. The purpose wording, "only" included, is the owner's at M4 (OPS-589);
WHY: DEC-194 items 124, 130; OPS-589 (RR-B3R2-4, not ruled here)

EDIT 27
OLD:
a Decline at renewal after an unclear send erases what was collected (item 115).
NEW:
a Decline at renewal after an unclear send erases the readings and the personal baseline from the earlier period, and keeps the learned taste (items 115 and 127; CA-B3W2-01; wording: owner, M4, OPS-588).
WHY: DEC-194 item 127; CA-B3W2-01; OPS-588

EDIT 28
OLD:
- Link, ReservedSlot (heldCopy) and the LegalReader through `openLegalDoc`.
NEW:
- Link, ReservedSlot (heldCopy) and the LegalReader through `openLegalDoc`, on B1's shell port `mobile/KokonadaHealth/src/app/ports/shell.ts`. (R3, AG4-B3-06, build note 21) The shell port is in the SHARED BASE; `AiDisclosure` and `LegalLinks` leave it.
WHY: AG4-B3-06; build note 21

EDIT 29
OLD:
P5-05 submit_error ★. (R2) Captured for the first intent and for `renew`.
NEW:
P5-05 submit_error ★, with Decline + Try again (R3, AG4-B3-01 A) and the Try again log: 0 grant POSTs, then `proceed` or the question state. (R2) Captured for the first intent and for `renew`. (R3, AG4-B3-02) Also a route intent `connectHealth` over a stale status, which shows the renew framing and `consent.error.submit.renew`.
WHY: AG4-B3-01; AG4-B3-02; RA-148

EDIT 30
OLD:
a failure gives check_error and no pair; a success leads to consent_required
NEW:
a failure gives check_error and no pair. (R3, build note 19) The fake models all four confirmations: `compensated`, `notRecorded` and `alreadyWithdrawn` lead to consent_required, and `superseded` settles `proceed` with no modal. (R3, RA-145) Also: an ambiguous Agree, then Try again, then the question state, then Decline → 1 POST carrying `compensates`
WHY: build note 19; RA-145; RA-128

EDIT 31
OLD:
- **Pins named by the charter (R2):** `shadow.owedWithdraw`, `shadow.consentHashLockstep`,
NEW:
- **Pins named by the charter (R2):** `shadow.owedWithdraw`, (R3, RA-145, RA-147, RA-149) `shadow.consentCompensate`, `shadow.consentHashLockstep`,
WHY: RA-145; RA-147; RA-149

EDIT 32
OLD:
a seeded owed flag, then a relaunch, giving one withdrawal and the flag removed.
NEW:
a seeded owed flag, then a relaunch, giving one compensating call and the flag removed. (R3, AG4-B3-08) This run uses a build and a local backend made from the held branch's head, records that SHA in the manifest, and taps no Agree.
WHY: AG4-B3-08; build note 20

EDIT 33
OLD:
airplane mode during submitting, then Decline (item 24's revoke): the flag is set, and a relaunch sends one withdrawal; P5 then reopened, which clears the flag before the pair;
NEW:
airplane mode during submitting, then Decline (item 24's revoke): the flag is set before the first compensating send, and a relaunch sends one compensating call; P5 then reopened, which clears the flag before the pair;
    - (R3, item 126; RA-128) two emulators: a grant on B while A holds a flag → `superseded`, A's flag removed, B's grant stands;
    - (R3, RA-145) a grant POST held on a throttled proxy, Decline, then the late delivery → not granted;
WHY: DEC-194 item 126; RA-128; RA-145
=== END B3/P5 spec edits ===

=== BEGIN B3/P6 spec edits ===
EDIT 1
OLD:
  - Ruling 116 keeps both lanes. Heart rate goes to the server only to choose music, under the health consent. Only the number shown on Body stays on the phone, which is B2's P7. RA-126 closes.
NEW:
  - Ruling 116 keeps both lanes. (R3, DEC-194 items 124 and 130; DEC-203 AG4-B3-11) The phone reads while the lane is armed. It sends heart rate (`/watch/hr`, the `whr_` mint and the Health Connect fallback) only while B2's effective Live mode is on, or once on a heart press, under the health consent. What is sent is stored and feeds the estimate. The Health Connect history sync is outside item 124 and continues under the health consent. Only the number shown on Body stays on the phone, which is B2's P7. RA-126 closes.
WHY: DEC-194 items 124, 130; AG4-B3-11

EDIT 2
OLD:
While a session plays, Health Connect also feeds near-live heart rate, and its row discloses this.
NEW:
(R3, item 124) While Live is on, Health Connect also feeds near-live heart rate, and its row discloses this. The lane-rule test gains item 124's cases (AG4-B3-14).
WHY: DEC-194 item 124; AG4-B3-14; CA-B3W2-03

EDIT 3
OLD:
- **(v2) Garmin consent first** (DEC-194 item 51). The Garmin tile is a lab placeholder until Garmin answers in writing (item 60).
NEW:
- **(v2) Garmin consent first** (DEC-194 item 51). The Garmin tile is a lab placeholder until Garmin answers in writing (item 60).
- **(R3) P6-H, the strap in the background: ruled A (DEC-203 AG4-B3-12, confirmed by the owner).** On `AppState` background, the strap's Bluetooth link stops and the CDM association stays. On return, it reconnects by address when the lane is armed. No foreground service, no Play declaration and no notification (DEC-064 holds). The disclosure's background sentence is the owner's at M4 (OPS-595).
- **(R3) C-P6-1 carries `garmin:{linked}` only (DEC-203 AG4-B3-13 A).** The strap's status is local: the `koko.liveHr.<uid>.device` key and the last reading on the phone. No strap status is ever read from the server.
WHY: AG4-B3-12; AG4-B3-13; build note 11

EDIT 4
OLD:
`connect.garmin.desc` always visible (DEC-047) |
NEW:
`connect.garmin.desc` always visible (DEC-047). (R3, CA-B3W2-04) In every build beyond the lab that has no official tile from the asset manifest, this section and the Garmin block are absent; no `unconfigured` row shows there. |
WHY: CA-B3W2-04

EDIT 5
OLD:
→ connect by address, with no scan (RA-104) → receiving.
NEW:
→ connect by address, with no scan (RA-104) → the first strap reading on the phone → Connected. (R3, AG4-B3-10, build note 3) This sends nothing: no `/watch` request and no `whr_` mint. The mint happens lazily, at the first push the send gate allows.
WHY: AG4-B3-10; RA-146; build note 3

EDIT 6
OLD:
(R2, RA-131) or derived at boot by comparing `getGranted` with the stored requested set, if X-3 shows that a revocation kills the process)
NEW:
(R2, RA-131) or derived at boot, if X-3 shows that a revocation kills the process: (R3, AG4-B3-15) `koko.liveHr.<uid>.link` linked here ∧ `getGranted` empty → revoked; no new key and no REG-206 entry)
WHY: AG4-B3-15; build note 12

EDIT 7
OLD:
| receiving (v2, RA-108: the last accepted push is within DEC-087's limit) | "Connected" · device name · "Last signal {time}" · Disconnect |
NEW:
| receiving, Live on (R3, AG4-B3-10, RA-146, DEC-203: the last strap reading on the phone is within DEC-087's limit, independent of any push) | "Connected" · device name · "Last signal {time}" · Disconnect |
| connected, Live off (R3, AG4-B3-10: the new state; nothing is sent, item 124) | "Connected" · device name · "Last signal {time}" · Disconnect. It is the same row as receiving on purpose: neither claims sending. In `connect` mode it resolves the gate after the hold, with 0 `/watch` requests. |
WHY: AG4-B3-10; RA-146

EDIT 8
OLD:
| lost, or pushes refused (v2, RA-108) | `strap.lost` · "Try again" |
NEW:
| lost, or pushes refused (v2, RA-108; R3, AG4-B3-10: lost = no strap reading on the phone within DEC-087's limit; refused (MB-048, a 401 or 403) shows only after a push was attempted, and clears on the next accepted push or a re-consent) | `strap.lost` · "Try again" |
WHY: AG4-B3-10; RA-146

EDIT 9
OLD:
| consent not current (403 consent_*) | `health.off` · "Turn on" (P5) |
NEW:
| consent not current (403 consent_* on a push, or (R3, AG4-B3-10) ConsentPort's status read) | `health.off` · "Turn on" (P5) |
WHY: AG4-B3-10

EDIT 10
OLD:
| unconfigured | circle-dash · `garmin.unconfigured` · no action |
NEW:
| unconfigured (R3, CA-B3W2-04: the lab only; beyond the lab without the tile, the block is absent) | circle-dash · `garmin.unconfigured` · no action |
WHY: CA-B3W2-04

EDIT 11
OLD:
| (R2, RA-135) Disconnect Dialogs | strap, Garmin and Spotify each take P5 §0.4's open guard |
NEW:
| (R2, RA-135) Disconnect Dialogs; (R3, RA-150) the disclosure Dialogs | strap, Garmin and Spotify each take P5 §0.4's open guard, and so do `connect.hc.disclosure` and `connect.strap.disclosure` (CMP-078) |
WHY: RA-150

EDIT 12
OLD:
| connect.strap.btOff / .btUnsupported / .locationOff (v2) |
NEW:
| connect.strap.btOff / .btUnsupported / .locationOff (v2; R3: `.locationOff`'s wording owner, M4, OPS-597) |
WHY: OPS-597 (RR-B3R2-13, not ruled here)

EDIT 13
OLD:
| connect.moodOnly.desc | what mood only does without health data; true at M4. (R2, RR-B3W1-7) It lists what is used. |
NEW:
| connect.moodOnly.desc | what mood only does without health data; true at M4. (R2, RR-B3W1-7) It lists what is used. Wording: owner, M4 (OPS-597) |
WHY: OPS-597 (RR-B3R2-13, not ruled here)

EDIT 14
OLD:
| connect.hc.desc | all five types and history; the origin named (P6-M3). (R2, P6-G B) Says that heart rate updates every few minutes while a session plays. | Heart rate, resting heart rate, heart-rate variability and sleep from Health Connect on this phone, including about 6 months back. While a session plays, heart rate updates every few minutes. |
NEW:
| connect.hc.desc | all five types and history; the origin named (P6-M3). (R3, items 124 and 130; AG4-B3-14, CA-B3W2-03) Says that heart rate updates every few minutes only while Live is on, and, separately, that the history is synced under the health consent. Wording: owner, M4 (OPS-595) | — (owner, M4; the R2 PROPOSAL named the wrong trigger) |
WHY: DEC-194 items 124, 130; AG4-B3-14; CA-B3W2-03; OPS-595

EDIT 15
OLD:
| connect.strap.desc | live use and storage. (R2, ruling 116) Says that heart rate goes to Kokonada only to choose music. | Live heart rate from the strap you choose. While you listen, it goes to Kokonada to choose music and is kept as readings. |
NEW:
| connect.strap.desc | live use and storage. (R3, item 124; AG4-B3-14, CA-B3W2-03) Says that heart rate goes to Kokonada only while Live is on, or when you start from your heart rate, to choose music, and is kept as readings for up to 90 days. Wording: owner, M4 (OPS-595) | — (owner, M4; the R2 PROPOSAL named the wrong trigger) |
WHY: DEC-194 item 124; AG4-B3-14; CA-B3W2-03; OPS-595

EDIT 16
OLD:
| connect.strap.disclosure.title / .body | CMP-078: the data, its use and storage, whether streaming continues in the background, and the OS ask that follows on that API level (P6-M5). (R2, ruling 116; CA-B3W1-02) "Only from the strap you choose" is rescoped to the connection, and the background sentence must be true of the code at M4. | Before you pair a strap / Kokonada connects only to the strap you choose. While a session plays, it reads live heart rate, sends it to Kokonada to choose music, and keeps the readings. ⟦background: true of the code at M4, for example "It keeps reading with the screen off, and stops when the session ends."⟧ Android then asks to let Kokonada connect to nearby devices. |
NEW:
| connect.strap.disclosure.title / .body | CMP-078: the data, its use and storage, and the OS ask that follows on that API level (P6-M5). (R2, ruling 116; CA-B3W1-02) "Only from the strap you choose" is rescoped to the connection. (R3, items 124 and 134; AG4-B3-12, AG4-B3-14, CA-B3W2-03) Heart rate goes to Kokonada only while Live is on, or when you start from your heart rate, to choose music. Readings are kept for up to 90 days. Nothing is sent while Kokonada is in the background, which replaces the ⟦background⟧ slot (P6-H A: no foreground service). Wording: owner, M4 (OPS-595) | Before you pair a strap / — (body: owner, M4; the R2 PROPOSAL named the wrong trigger and the wrong background behaviour) |
WHY: AG4-B3-12; AG4-B3-14; CA-B3W2-03; DEC-194 items 124, 134; OPS-595

EDIT 17
OLD:
| connect.disconnect.garmin.title / .body | what is erased, true while BE-031 is open |
NEW:
| connect.disconnect.garmin.title / .body | what is erased, true while BE-031 is open. (R3) Whether it names the strap's readings stored as `garmin`: owner, M4 (OPS-596) |
WHY: OPS-596 (RR-B3R2-12, not ruled here)

EDIT 18
OLD:
compliance owns the provider-side wording, which covers Kokonada-side disconnects only (CMP-139). |
NEW:
compliance owns the provider-side wording, which covers Kokonada-side disconnects only (CMP-139). (R3, DEC-194 item 129; CA-B3W2-05) The disconnect also erases the skip fields recorded on Spotify sessions, so what stays must be true of that code. The wording is the owner's at M4. |
WHY: DEC-194 item 129; CA-B3W2-05

EDIT 19
OLD:
| connect.health.off / .stale | the consent state |
NEW:
| connect.health.off / .stale | the consent state. (R3) `.stale`'s framing: owner, M4 (OPS-593) |
WHY: OPS-593 (RR-B3R2-8, not ruled here)

EDIT 20
OLD:
P6-09 hc.readFailed ★, plus revoked, noData and read off
NEW:
P6-09 hc.readFailed ★, plus revoked, noData, read off and (R3, RA-152) `health.stale` · Review
WHY: RA-152

EDIT 21
OLD:
P6-10 strap.disclosure ★ at 2.0, on `-N320` and `-LS`, with CMP-078's logs: back → 0 chooser calls; Continue → exactly 1
NEW:
P6-10 strap.disclosure ★ at 2.0, on `-N320` and `-LS`, with CMP-078's logs: back → 0 chooser calls; Continue → exactly 1. (R3, RA-150) Also a double tap within 100 ms on Set up and on Pair, with P5 short-circuiting on `ready` → 0 chooser calls and 0 Health Connect sheets
WHY: RA-150

EDIT 22
OLD:
P6-13 receiving and lost, including refused pushes
NEW:
P6-13 receiving with Live on, and lost, including refused pushes, which show only after a push attempt (R3, AG4-B3-10)
WHY: AG4-B3-10

EDIT 23
OLD:
P6-28 a double tap within 100 ms on each Disconnect row: 0 DELETEs
NEW:
P6-28 a double tap within 100 ms on each Disconnect row: 0 DELETEs
  - (R3, AG4-B3-10, RA-146) P6-29 the strap connected with Live off ★: "Connected" and "Last signal {time}", never `strap.lost`, with 0 `/watch` requests in the log. In `connect` mode, the first phone reading resolves the gate after the hold, with 0 `/watch` requests. No phone reading past DEC-087's limit → `strap.lost`
WHY: AG4-B3-10; RA-146

EDIT 24
OLD:
two straps: only the chosen one streams and no LE scan starts;
NEW:
two straps: only the chosen one connects and no LE scan starts;
  - (R3, build note 9; AG4-B3-12) Live off for 10 minutes with a strap paired → 0 `/watch/hr` requests, and Body shows the on-phone number;
  - (R3, AG4-B3-12) the screen off with Live on → 0 pushes after the background edge; on return the strap reconnects by address and pushes resume;
WHY: build note 9; AG4-B3-12; RA-146
=== END B3/P6 spec edits ===

=== BEGIN B3/P8 spec edits ===
EDIT 1
OLD:
- Heading, VoiceText, Text and Icon (C).
NEW:
- Heading, VoiceText, Text and Icon (C). (R3, AG4-B3-17, build note 21) The SHARED BASE gains `VoiceText` and P1's banner signal (the shell port or `useChromeRects`), which suppresses the refresh line.
WHY: AG4-B3-17; build note 21
=== END B3/P8 spec edits ===

=== BEGIN B3/P9 spec edits ===
EDIT 1
OLD:
"Connections" (a summary from the lanes, never from `biometricProvider`, + chevron → `P6.integrations`)
NEW:
"Connections" (a summary from the lanes, never from `biometricProvider`, + chevron → `P6.integrations`; (R3, AG4-B3-13 A, AG4-B3-18) Garmin comes from C-P6-1's `garmin:{linked}`, and the strap from the local `koko.liveHr.<uid>.device` key and the last on-phone reading)
WHY: AG4-B3-13; AG4-B3-18

EDIT 2
OLD:
It never reads On, whatever the server answers. |
NEW:
It never reads On while the flag stands, whatever the server answers. (R3, AG4-B3-19, item 126) When `settleOwed()` gets `superseded`, the flag is cleared, a re-read shows `granted`, and the row reads On. |
WHY: AG4-B3-19; DEC-194 item 126

EDIT 3
OLD:
says what is deleted (readings, baseline, nightly summaries, learned taste)
NEW:
says what is deleted (readings, baseline, nightly summaries; (R3) the learned-taste clause is the owner's at M4, OPS-590)
WHY: OPS-590 (CA-B3W2-06 against RR-B3R2-5; DEC-194 item 133)

EDIT 4
OLD:
| you.health.status.on / .off / .stale | the consent state |
NEW:
| you.health.status.on / .off / .stale | the consent state. (R3) `.stale`'s framing: owner, M4 (OPS-593) |
WHY: OPS-593 (RR-B3R2-8, not ruled here)

EDIT 5
OLD:
| you.withdraw.confirm.title / .body / .action | REG-039: what goes and what stays, true of the code (regulatory §0.1) |
NEW:
| you.withdraw.confirm.title / .body / .action | REG-039: what goes and what stays, true of the code (regulatory §0.1). (R3) Not settled here: the learned-taste clause (CA-B3W2-06 against RR-B3R2-5; owner, M4, OPS-590) and the notes clause (owner, M4, OPS-598) |
WHY: OPS-590; OPS-598 (DEC-203 "Not ruled here")

EDIT 6
OLD:
| you.rights.label / .desc (v2) | REG-050: correction, objection, complaint; privacy@kokonada.com (item 22) |
NEW:
| you.rights.label / .desc (v2) | REG-050: correction, objection, complaint; privacy@kokonada.com (item 22). (R3) `.desc`'s wording: owner, M4 (OPS-599) |
WHY: OPS-599 (RR-B3R2-15, not ruled here)

EDIT 7
OLD:
(R2, RR-B3W1-14) `.desc` names what is deleted, and that some logs stay. |
NEW:
(R2, RR-B3W1-14) `.desc` names what is deleted, and that some logs stay. (R3) Its wording against the confirm: owner, M4 (OPS-599) |
WHY: OPS-599 (RR-B3R2-15, not ruled here)

EDIT 8
OLD:
- StatusMark, InlineNotice, ProgressText and Skeleton (E).
NEW:
- StatusMark, InlineNotice, ProgressText and Skeleton (E). (R3, AG4-B3-18, build note 21) The SHARED BASE gains `mobile/KokonadaHealth/src/app/ports/integrations.ts`, `mobile/KokonadaHealth/src/app/adapters/integrationsAdapter.ts` and `Skeleton`.
WHY: AG4-B3-18; build note 21

EDIT 9
OLD:
P9-23 a double tap within 100 ms on the Delete row and on the age-consent row, at 2.0 on `-N320` and `-LS`: no deleting state
NEW:
P9-23 a double tap within 100 ms on the Delete row and on the age-consent row, at 2.0 on `-N320` and `-LS`: no deleting state
  - (R3, AG4-B3-19) P9-24 an owed flag on the fake, then `settleOwed()` → `superseded`: the flag is cleared, a re-read shows `granted`, and the row reads On
WHY: AG4-B3-19
=== END B3/P9 spec edits ===

=== BEGIN B3/P14 spec edits ===
EDIT 1
OLD:
`about.garmin.tm` (R; `ui.legal`, `text.secondary`; only while a Garmin surface ships)
NEW:
`about.garmin.tm` (R; `ui.legal`, `text.secondary`; only while a Garmin surface ships, and beyond the lab a Garmin surface needs the official tile from the asset manifest: R3, CA-B3W2-04)
WHY: CA-B3W2-04

EDIT 2
OLD:
| about.whatItIs | a capability statement;
NEW:
| about.whatItIs (R3: wording owner, M4, OPS-600) | a capability statement;
WHY: OPS-600 (RR-B3R2-16, not ruled here)

EDIT 3
OLD:
| about.accessibility.statement (v2, item 55; reg. 35ה) |
NEW:
| about.accessibility.statement (v2, item 55; reg. 35ה; R3: wording owner, M4, OPS-601) |
WHY: OPS-601 (RR-B3R2-17, not ruled here)

EDIT 4
OLD:
- ListRow, Sheet and TopBar.
NEW:
- ListRow, Sheet (R3, AG4-B3-21: `Sheet/Sheet.tsx` is in P14's SHARED BASE) and TopBar.
WHY: AG4-B3-21; build note 21

EDIT 5
OLD:
- (R2, RA-143) The generated notices file lives outside P14's PAGE SLICE, at the path the charter names. The view stays in the slice.
NEW:
- (R3, AG4-B3-20, RA-151) The generated notices file `notices.generated.ts` stays in P14's PAGE SLICE, as the charter says. RA-143 is withdrawn: `package-lock.json` is COMMON, so any dependency PR already makes every page stale.
WHY: AG4-B3-20; RA-151
=== END B3/P14 spec edits ===

FORKS
- **F-R3-1 · B2/P2 · where the band for `session.heart.explain` sits in the Well (CA-B2-16).** DEC-201 rules that the slot exists beside the heart button and that P2-14 is re-sized. It does not rule the geometry. P2's plate law fixes D once per window and locale and keeps the plate centre still across well modes (P2-32). The predicted D at 360×800 EN (≈294) is height-bound, so any band costs plate size or clips the plate.
  - **A (I recommend this):** the Well reserves one explain band in every mode: `spacing.3` 8 plus two `type.ui.meta` lines at font 1.0, a planned token `well.explainBand` [≈40]. The band counts in H_free. Nothing moves or clips when heart mode appears. The cost is a smaller D: 360×800 EN goes from [≈294] to the 264 floor and scrolls a little; HE is already at the floor. The prediction table changes, and G11e measures it.
  - **B:** the Well grows upward by the band in heart mode only. D and the plate centre hold, but the plate's lower edge is clipped by the band at rest until the person scrolls. That is the first frame a heart user sees.
  - **C (rejected):** a second line inside the heart button. Its budget of about 36 characters is too tight for wording the owner has not written yet.
  - If A is ruled, these change: the zone table's Well height, the H_free definition and the D predictions. If B is ruled, P2-32 adds the heart-mode clip measurement.

AUTHORED: B2 specs r3 @ eb6b0c9094bc708ae57deff1e79999e6728b7f63; B3 specs r3 @ 03ecfd9d554fdc7a5b4053357ec1039cfc838bc1

Files the edits apply to:
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P2/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P3/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P4/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/P7/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P5/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P6/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P8/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P9/spec.md
- C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/P14/spec.md

Sources: the verdict files in C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/verdicts/ (0009 to 0012) and C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/verdicts/ (0009 to 0012); the rulings in C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records/docs/design-v2/decisions/DEC-201.md, DEC-203.md and DEC-194.md; the OPS rows in C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records/TASKS.md.