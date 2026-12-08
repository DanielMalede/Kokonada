Input SHAs: B2 `291aaa917a8f4187deb8b0cc4c1c66dff503cb91` (worktree `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2`), B3 `54010c1e93ea4e708765d84e9ce55c53c0524e25` (worktree `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3`). I have no shell, so I could not confirm that the files on disk equal those HEADs. I read the committed charter.md and spec.md in place. I grep-confirmed that the round-3 text from 0013 and 0014 is present: `session.heart.explain`, `track_skipped`, the CA-B2-18 wording, the owner-only lines on P4, "Garmin {model}", and on B3 `superseded`, the item-124 rescoping and the CA-B3W2-04 tile condition.

Covering note (outside the markers):
- **Sources fetched today, 2026-11-28:**
  - **Spotify Developer Policy**, "Effective as of 15 May, 2025": III.13, II.1, II.4.1, II.4.2 and I.1.2 match my round-2 quotes.
  - **Spotify Design Guidelines** (logo 70px, exclusion zone, white/black logo, link-back labels, app store, artwork radius, truncation, PlaybackRestrictions, progress bar): match.
  - **Google Play User Data** (Prominent Disclosure, privacy policy): match.
  - **Garmin API Brand Guidelines PDF**: the fetch returned binary that cannot be read here, and the HTML page names only the scope. Every Garmin clause below rests on the quotes in B2 verdict 0011 (round 2) and is **UNVERIFIED this session**.
- **Rulings read:** DEC-194 items 124–140, DEC-201 and DEC-203 at `C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records/docs/design-v2/decisions/`.
- **Item 137 postdates the round-3 P4 edits.** Those edits still frame item 125's interim. See CA-B2R3-01.

=== BEGIN B2/P2 G1 brief-compliance ===
# P2 Session: G1 compliance brief, round 2 (replaces round 1) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **Socket wire:**
  - `emotion_update {taps, textPrompt, activity}`, `request_playlist`, `request_heart_playlist {reqId, heartRate}` and `live_mode`;
  - the heart-rate push `/watch/hr` with the `whr_` mint, now gated by item 124.
- **Spotify on the hand-off strip:** the full logo, the cover, title and artist, the link-back, and the store listing through `PlaybackPort.openStoreListing()`.
- **Held keys:** `legal.aiDisclosure.short`, which is in the health-consent hash (items 115 and 139).
- **Not on this page:** OS permissions (they are P6's), exports, analytics.

## MUST
1. **Heart rate leaves the phone only while the effective Live mode is on, or once on a heart press, under a current grant.**
   - Source: DEC-194 items 116 and 124; DEC-201 item-124 row; charter C-P2-3 and C-P2-4.
   - Item 130 keeps item 124 to the live channel.
   - The Play Data safety form declares the heart rate as collected and stored (Play User Data: "Must describe the data being accessed or collected"; "Must explain how the data will be used and/or shared"). TASKS: the existing Data safety row (charter §0.7), J11/J18, owner (c).
2. **Disclosure beside every sending control.**
   - `session.heart.explain` sits in the Well's heart mode next to the button, never only behind Options. `session.live.explain` sits beside the Live control.
   - Source: DEC-201 CA-B2-16. Play: "Must be within the app itself… displayed in the normal usage of the app and not require the user to navigate into a menu or settings."
   - Wording is the owner's at M4 (item 134). G5 pre-clears the frozen words against item 124's code at the build head.
3. **Availability rule** (DEC-201 RA-109): heart, Live and the effective Live mode need `ready`; a commit accepts `{ready, disconnected}`. Under `disconnected` nothing authorizes (CMP-035).
4. **Grant gates** (item 108; charter §6):
   - heart, Live and the note render only on `grantCurrent ∧ ¬owedWithdrawal` and fail closed on `unknown`;
   - the note is wiped on `none` and held, never sent, on `unknown` (RA-112).
   - Play "Health Content and Services": no misleading capability claim (CMP-086).
5. **Owed withdrawal** (RA-111, item 119): it renders only `session.failure.offline` or `.generic`, with the CTA as the retry. No consent wording and no nudge (REG-041).
6. **The strip** (CMP-008, CMP-009):
   - two rows on a solid plate;
   - the visible logo mark at least 70 dp, with an exclusion zone of half the icon's height (Design Guidelines: "never be smaller than 70px in digital"; "The exclusion zone is equal to half the height of the icon");
   - the white logo on dark, the black logo on light;
   - its own link-back (Policy II.4.2: "Metadata, cover art… must be accompanied by a link back");
   - the X5 SHA-256 provenance in `manifest.ts` (CA-B2-05, measured at G11e).
7. **Not installed:** exactly `GET SPOTIFY FREE`, item-free, with no parameter. It opens `market://details?id=com.spotify.music`, then the Play web listing (DEC-193, item 111; Design Guidelines: "the user should be directed to the app store"). Only the playback adapter imports `openSpotifyStoreListingAlone()`.
8. **Overlays:** the Options sheet and its scrim stop at the strip's top. The artwork is never overlaid ("Don't overlay images or text on top of the artwork").
9. **A late READY never plays** (RA-60, CMP-034).
10. **Lab fixtures are fake ports.** No Agree is tapped before 2026-12-18 (item 114). Lab covers and metadata are synthetic (CMP-037).
11. **Fonts:** Bellefair only for the voice line at weight 400 or below (DEC-052).

## MUST NOT
- A heart-rate number, a state label, a confidence or an inferred tint (ADR-0005, ADR-0013, CMP-086).
- The Spotify logo on the field or over artwork, or used as the link itself (CMP-009).
- Any persistence of Spotify content. Developer Terms IV.3.2 is cited from the round-1 read; it was not re-fetched today.
- A tracking parameter on any Spotify or store URL (item 111).
- Any heart-rate send with Live off, other than one heart press. Any `whr_` mint at boot or at pairing (item 124; AG4-B3-11).

## Open questions
- **F-R3-1 A** (DEC-202, to be recorded): the band height under font scaling. See CA-B2R3-02.
- **The M4 wording** of `session.heart.explain` and `session.live.explain`: owner (c), item 134. It has no TASKS row yet (CA-B2R3-03).
- **DEC-087 `T_timeout` and the `LIVE_HR_MAX_AGE` limit:** OPEN, T9.

## Locked strings
`GET SPOTIFY FREE`, `OPEN SPOTIFY`, "Spotify" (DEC-053 OPEN, so T9 fires).

## Reserved slots
- `legal.aiDisclosure.short` (held).
- `session.heart.explain` and `session.live.explain` (R, owner M4).
- `strip.minHeight` band in `useSessionLayout`.
- consentSlot (lab dial only).

## HALTs on this page's surfaces (DEC-192 ruling 6: lab-only passes with them listed)
- CMP-086 (claims copy).
- CMP-008 (strip link-back, MB-201 device proof).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. Round-1 CA-B2-02 and CA-B2-03 are closed (items 116 and 124; spec §3). CA-B2-04 and CA-B2-13 are closed. CA-B2-05 is owed at G11e.
=== END B2/P2 G1 brief-compliance ===

=== BEGIN B2/P2 G5 r3 ===
Delta judged: charter EDITs 1–37 and spec EDITs 1–24 (0013, 0014) against CA-B2-16.
- **CA-B2-16: CLOSED in the documents.**
  - The slot exists in the Well's heart mode, above the button row, never only behind Options (spec §3 row `heart`; charter §3 and §7).
  - P2-14 is re-sized at 1.0, 1.3, 1.5 and 2.0, RTL and 320 dp.
  - The wording moves to M4 (item 134).
  - G8's SHIP on the re-sized P2-14 is valid only after this pass.
- **Item 124 lines (spec EDIT 1, 3, 5, 15; charter EDIT 1, 11, 16): COMPLIANT.**
  - Withdrawing the round-2 `session.live.explain` proposal is correct: "While Kokonada is open" is no longer the trigger.
- **FK-B2-1 A, the interim push demand (v1 Live preference ∧ foreground): COMPLIANT.** It sends only while Live is on, which item 124 allows. The lane's armed gate still requires the grant.
- **RA-111 (no `session.withdrawalOwed.*` key) and the store-listing port: COMPLIANT.**
- **CA-B2R3-02 (P2, row only; does not fail the line).** F-R3-1 A sizes `well.explainBand` as two `type.ui.meta` lines at font 1.0 [≈40]. The key's budget is 4/5 lines at 2.0, and the spec says "never truncated". A band fixed at font 1.0 clips the disclosure at 1.3–2.0, which breaks Play's "displayed in the normal usage of the app".
  - Fix: when the scribe writes F-R3-1 A into the spec (DEC-202), the band is computed per font scale, at the line count of the key's budget at the current scale. P2-14's 2.0 capture proves the whole line is visible, with no ellipsis or clip.
  - TASKS: a new designer row, "P2 spec: encode F-R3-1 A with a font-scaled `well.explainBand`".
- **CA-B2R3-03 (P3, row only).** `session.heart.explain` and `session.live.explain` have no TASKS row for their M4 wording.
  - Fix: file one. The wording is owner (c), item 134. It must be true of item 124's send rule at the build head. G5 pre-clears the frozen words.
  - TASKS: a new OPS row (scribe assigns).

Verdict P2: COMPLIANT @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (lab-only; rows CA-B2R3-02 and -03).
=== END B2/P2 G5 r3 ===

=== BEGIN B2/P3 G1 brief-compliance ===
# P3 Playing, Up Next and the strip: G1 compliance brief, round 2 @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **Spotify App Remote:** play, pause, next, previous, PlayerState and `playbackRestrictions` (C-P3-5).
- **Spotify content:** the cover, title and artist; the full logo PNGs in `mobile/KokonadaHealth/assets/brand/spotify/`.
- **URIs:** `spotify:track:<id>`, `https://open.spotify.com/track/<id>`, `market://details?id=com.spotify.music` and the Play web listing.
- **SourceTag `provider.beta`:** shown on the Spotify adapter only.
- **`PlaybackPort.moreLikeThis`:** routes through SessionPort's commit path.
- **Server-side Spotify content:** PlaylistSession, ServeEvent and MusicProfile (CMP-022, CMP-138, CMP-018).

## MUST
1. **Cover art** (Design Guidelines):
   - never cropped, overlaid or blurred;
   - radius 4, or 8 at ≥ 600 dp ("Small & medium devices should use a 4px corner radius… large devices… 8px");
   - Transport sits below the art.
2. **Attribution** (Policy II.4.1: "clearly attribute the content as being supplied and made available by Spotify"):
   - AttributionSlot `.m` on P3, and `.s` on the strip and in Up Next.
   - In Up Next it sits on the header, or on a now-playing row pinned above the scrolling TrackRows (CA-B2-19).
3. **Link-backs** (Policy II.4.2; CMP-008; DEC-193):
   - one per item;
   - `OPEN SPOTIFY` opens `spotify:track:<id>` when installed, and `GET SPOTIFY FREE` opens the store listing when not;
   - title and cover open `open.spotify.com/track/<id>`;
   - never a bare `spotify:`;
   - no query string (item 111).
4. **Restrictions** follow PlaybackRestrictions ("Use the restrictions returned in PlaybackRestrictions").
   - A restricted control is hidden, unfocusable and unpressable.
   - `toggle` is restricted only if the pinned SDK exposes a pause or play flag (E-P3-4). The first test asserts the real field names.
5. **Progress is for information only** ("there should be no indication that the user can seek"): no thumb, no seek, no adjustable role (CMP-016). `positionClock` stops on blur, under P4 and in the background (RA-118).
6. **No device persistence** of nowPlaying, the queue, positionClock or the cover pair. Each is cleared on a uid change and on a Spotify disconnect.
7. **`autoContinue` is off,** and every `requestMore` is gated on it (E-P3-3, CMP-034).
8. **`provider.beta` implies no endorsement by Spotify** (Policy II.1: "don't build an SDA which implies or suggests any endorsement").

## MUST NOT
- **No listening-event model or emitter in v1.** The static guard bans any `playback_event` or `track_skipped` emit (H-B2-1, items 117 and 122; Policy III.13).
- No Up Next covers, seek, captions, tempo or energy readouts, visuals synced to the music, or our own media notification.
- No YouTube (CMP-021).
- No wording that speaks for Spotify (CA-B2-18).

## Open questions
- **CMP-018 / DEC-039: the Spotify-derived taste model.** Item 137 ruled it off now by a code PR (`OPS-587`). Until that PR merges, the Policy III.13 risk is open. See CA-B2R3-01.
- **DEC-053's link-back label set:** OPEN, T9.

## Locked strings
`OPEN SPOTIFY`, `GET SPOTIFY FREE`, "Spotify".

## Words cleared at G5
- `playing.restricted.body`: "Some controls aren't available right now." / "חלק מהפקדים לא זמינים כרגע."
- `provider.beta`: "Playing through Spotify is in testing." / "הניגון דרך Spotify נמצא בבדיקה."

## Reserved slots
- AttributionSlot `.m` and `.s`.
- The R keys as in the spec.

## HALTs on this page's surfaces
- CMP-008.
- CMP-022.
- CMP-138.
- H-B2-1 (a permanent guard; it clears at G12F with the guard green at H).
- **CMP-018: HALT, BAN RISK.** It moves from NEEDS OWNER to HALT, because item 137 rules the fix and the fix is not yet merged.

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. CA-B2-01 has become the H-B2-1 permanent guard. CA-B2-06 stays a G11P condition. CA-B2-09 (J11 widening, owner (a)) stays an open row.
=== END B2/P3 G1 brief-compliance ===

=== BEGIN B2/P3 G5 r3 ===
Delta judged: charter EDITs 1–11 and spec EDITs 1–10 against CA-B2-15, -17, -18 and -19.
- **CA-B2-17: CLOSED.** The spec strikes `playbackEvents.ts`, and P3-23 asserts zero `playback_event` and zero `track_skipped`.
- **CA-B2-18: CLOSED.** The `playing.restricted.body` EN and HE match my wording. The HE twin of `provider.beta` keeps the same subject (Policy II.1).
- **CA-B2-19: CLOSED.** The now-playing row is pinned above the TrackRows and checked at G8 (Policy II.4.1).
- **CA-B2-15, P3 side: CLOSED in the documents.**
  - CMP-018 and DEC-039 are on P3 in `gates.json`.
  - Charter §0.8 now limits item 117 to the listening-event half.
- **E-P3-3 (`moreLikeThis` through the commit path), E-P3-4 (restriction mapping, toggle lab-only), RA-118 and E-P3-5: COMPLIANT.**
- **CA-B2R3-01, P3 side (P0 ledger, BAN RISK, HALT).** Item 137 postdates these edits. Today the server builds a taste profile from Spotify top artists and genres: `backend/app/services/musicProfileService.js:139-182`, read in the B2 worktree.
  - **Rule:** Policy III.13, re-fetched today: "Do not analyze the Spotify Content or the Spotify Service for any purpose… building profiles of users". The policy has no single-user or owner exception (DEC-201, CA317-1).
  - **Consequence:** the client ID can be suspended or terminated, and the temporary Spotify path with it.
  - **Compliant alternative:** the `OPS-587` code PR turns the model off. That PR also decides the stored Spotify-derived MusicProfile fields (`topArtists`, `topGenres`, `genreSet`, `knownArtistIds`): delete them, because continuing to read a profile built from Spotify Content is continued analysis.
  - Registry: CMP-018 status becomes HALT, with item 137 cited; its re-verify date becomes today, since the III.13 text matches.
  - TASKS: amend `OPS-587`'s scope with the stored-profile purge; file a registry-update row.
  - P3 draws no taste, so the lab build is not stopped.

Verdict P3: COMPLIANT @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (lab-only; HALT CMP-018 listed).
=== END B2/P3 G5 r3 ===

=== BEGIN B2/P4 G1 brief-compliance ===
# P4 Receipt: G1 compliance brief, round 2 @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **Spotify:** metadata, the cover (64, the playing track only), AttributionSlot `.m` and LinkBack.
- **The wire:** `receipt.codes` and `aims` (C-P4-1); `setAimsStore` is memory only.
- **The Health Connect link** through HealthStatePort's `openHcPermissions()`.
- **Held lines:** the medical lines and the AI line.

## MUST
1. **The item** carries its own attribution and link-back (CMP-008; Policy II.4.1 and II.4.2; DEC-193). The modal keeps the strip and the playing cover visible.
2. **The aims are Kokonada's own targets, in plain words:** "Energy (Calm · Lively) · Acoustic (Less · More) · Instrumental (Less · More)", with the HE twins (CA-B2-20). There are no Spotify field names, per-track values or match %.
   - Code read in round 2: `backend/app/services/features/featureService.js:26-40,72` drops Spotify recordings before the measured fetch. The ReccoBeats HALT re-audit (`BE-043`) is outside B2.
3. **Display rule** (DEC-201 RA-113, E-P4-1, E-P4-2):
   - Why and the confidence word need grant ∧ `confidenceWord !== null` ∧ `whyKey ∈ Map`;
   - the readings line needs grant ∧ `shapedByReadings`;
   - every one fails closed on `unknown`.
4. **The confidence word** sits in the frame "It can be wrong". It is never "accurate", "certain" or "precise" (CMP-086; Play "Health Content and Services": "misleading or potentially harmful").
5. **The medical lines are held and never truncated.** The store description's not-a-medical-device sentence is a `docs/store/**` row, owner (c).
6. **The Health Connect link** opens when Health Connect shaped the set (CMP-070). Its exact target is checked at G9 and G11. No page imports `react-native-health-connect`.
7. **`setAimsStore`** is memory only, cleared on logout, on a Spotify disconnect and on a new set.

## MUST NOT
- A caption (DEC-061 OPEN), a state name, a coverage or confidence number, a TrajectoryFigure.
- Garmin credit while ADR-0018's fence holds. Once DEC-047's permission lands, the readings line names Garmin as a contributing source (CA-B2-21; Garmin combined-data rule, round-2 read, UNVERIFIED today).
- Scalar aims on a set the readings shaped.
- **`receipt.basis.favorites` or `receipt.kind.familiar` to anyone but the owner.** Neither to anyone once `OPS-587` merges (item 137).

## Open questions
- **CMP-018 / DEC-039** (item 137, `OPS-587`). See CA-B2R3-01.
- **DEC-061 captions:** OPEN, T9.

## Locked strings
"Spotify", `OPEN SPOTIFY`, `GET SPOTIFY FREE`.

## Reserved slots
- `receipt.basis.*`, the why line, `receipt.trust` and `receipt.aim.tempo` (R).
- `legal.medical.disclaimer` and `legal.medical.consult` (held).
- `legal.aiDisclosure.short` (held).

## HALTs on this page's surfaces
- CMP-008.
- CMP-086 (until the R copy freezes).
- CMP-018: HALT, BAN RISK (item 137 not yet built).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91.
=== END B2/P4 G1 brief-compliance ===

=== BEGIN B2/P4 G5 r3 ===
Delta judged: charter EDITs 1–10 and spec EDITs 1–10 against CA-B2-15, -20 and -21.
- **CA-B2-20: CLOSED.** The words are plain-English targets with no Spotify field names. I clear them: Energy (Calm · Lively), Acoustic (Less · More), Instrumental (Less · More), and the HE as written.
- **CA-B2-21, P4 side: CLOSED.** The words "while ADR-0018's fence holds" are in charter §7 and the spec.
- **E-P4-1, E-P4-2, E-P4-3, the `openHcPermissions()` port and RA-121: COMPLIANT.**
- **CA-B2-15, P4 side: CLOSED as recorded under item 125.**
- **CA-B2R3-01, P4 side (P2, row only; it carries the P0 HALT on P3).**
  - **Problem:** charter EDITs 4–5 and spec EDITs 4, 6 and 8 implement item 125's interim. Spec EDIT 8, "Before Spotify reaches anyone else it is removed, unless Spotify's written permission is held", keeps a branch that item 137 closes. FK-B2-2 A's "revisit at `OPS-587`" also needs re-anchoring.
  - **Fix:**
    - Cite item 137.
    - "Until the `OPS-587` code PR merges, the two codes show to the owner only (FK-B2-2 A) and the III.13 risk is open, not accepted. After it merges, the server emits neither code for anyone, and a contract test pins their absence."
    - Strike the written-permission branch.
  - TASKS: a new architect/designer row, "P4 charter and spec to item 137".
  - Lab fixtures are synthetic, so the lab build is not stopped.

Verdict P4: COMPLIANT @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (lab-only; row CA-B2R3-01; HALT CMP-018 listed).
=== END B2/P4 G5 r3 ===

=== BEGIN B2/P7 G1 brief-compliance ===
# P7 Body: G1 compliance brief, round 2 @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

## External surfaces
- **`GET /api/pulse/state`**, gated by C-P7-1 `requireConsent`.
- **Health Connect:** records, their origins and the last known granted set, carried to BodyPort.
- **The strap:** the on-phone live heart-rate number. It is never sent to show it (items 109 and 116).
- **Garmin, lab fixture only:** the "Garmin {model}" or "Garmin" listing and "Body Battery™".
- **The strip.**
- **Held lines:** the AI line and the medical lines.

## MUST
1. **Numbers and the headline need a current grant.** The server enforces it and the client fails closed. No `/api/pulse/state` refresh goes out while a withdrawal is owed (E-P7-2).
2. **Readiness is dropped** (BE-013). Garmin values are dropped at parse while `garminLinked` is absent (RA-106).
3. **Garmin attribution** (CA-B2-21; Garmin API Brand Guidelines V 6.30.2025, round-2 read, UNVERIFIED today):
   - one listing directly beneath or beside the section heading, above the fold at 2.0;
   - "Garmin {model}" when the API supplies the model, "Garmin" otherwise;
   - never a separate meta line;
   - the header covers every row, Body Battery™ included;
   - no Garmin logo (item 60).
4. **Garmin rows are hidden in app builds** until the `garminLinked` fact and the device-model fact land (C-P7-1, FK-B2-3).
5. **The source line** comes from the closed table, which includes "Garmin Connect" ("From Garmin Connect via Health Connect", never abbreviated). Unknown sources read "via Health Connect". There is no `QUERY_ALL_PACKAGES`, `<queries>` or PackageManager lookup (CA-B2-10).
6. **Health Connect:**
   - the app-permissions link when a Health Connect source exists (CMP-070);
   - the named insufficient-access state, with an action to P6 (CMP-071);
   - nothing logged or persisted (Play "Health Content and Services": personal and sensitive user data).
7. **The error row** (RA-114): `body.error.server` names no consent and no cause. Only a `consent_*` 403 clears to the no-grant state.
8. **The headline** comes from the closed Map, with no clinical wording (CMP-086).

## MUST NOT
- Drift, alerts, confidence or coverage numbers, value colour, gauges, SpO₂, respiration or stress.
- Pull-to-refresh.
- A Garmin prompt to a non-Garmin user.
- A Garmin logo.
- Showing Garmin data beyond the lab before CMP-052's 30-day notice plus 30 days.

## Open questions
- **FK-B2-3 A's source** (CA-B2R3-04).
- **DEC-087 `LIVE_HR_MAX_AGE`:** OPEN, T9.
- **BE-245 RA-4:** whether Garmin-origin data that arrives through Health Connect is "Garmin device-sourced data" (UNVERIFIED).

## Locked strings
"Body Battery™", "Garmin", "Garmin Connect", "Health Connect" (Latin script, bidi-isolated).

## Words cleared at G5
- `body.access.partial`.
- `body.error.server`: "Your readings didn't load." / "המדידות לא נטענו."

## Reserved slots
- The Garmin listing line in the lab fixture.
- The R headline keys.
- The held AI and medical lines.

## HALTs on this page's surfaces
- CMP-086.
- CMP-008 (strip).
- **Cutover conditions, not HALTs:**
  - CMP-052 (NEEDS OWNER, the Garmin 30-day notice);
  - C-P7-1's device-model fact;
  - CA-B2-09 (J11 widening to `src/pages/P7/**` and `bodyAdapter.ts`, owner (a)).

## Verdict
COMPLIANT for lab-only design @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91. CA-B2-10, -11 and -12 are closed; CA-B2-12 became CA-B2-21, which round 3 closes in the documents.
=== END B2/P7 G1 brief-compliance ===

=== BEGIN B2/P7 G5 r3 ===
Delta judged: charter EDITs 1–11 and spec EDITs 1–7 against CA-B2-09 and CA-B2-21.
- **CA-B2-21: CLOSED in the documents.**
  - The device-model clause is struck.
  - The one-listing fixture is placed beside the heading and above the fold at 2.0, with header coverage.
  - "Garmin Connect" is in the closed table.
  - Capture P7-06 shows both forms.
- **RA-114, E-P7-1, E-P7-2 and the `body.access.partial` source: COMPLIANT.**
- **CA-B2-09: STILL OPEN.** The J11 widening is a class (a) row. Name compliance at P7's G9 and G12 in `gates.json` until it lands.
- **CA-B2R3-04 (P1, Garmin; a condition before any Garmin row leaves the lab; row only).** FK-B2-3 A fills `sources.garminDevice.model` "only from what the server already stores".
  - The guideline, as quoted in round 2, requires "Garmin [device model]" unless "the device model is not provided or unknown via the API".
  - So if the Garmin payloads Kokonada ingests carry a device model and the server drops it, A gives a permanent "Garmin" where the model was provided, which is non-compliant.
  - Fix: G9 reads the Garmin adapter's payload fields at the head. If any carries a device model, the ingest keeps it. That is FK-B2-3 B, which brings T4 and owner (c).
  - TASKS: a new row on C-P7-1, tied to BE-245.
- **CA-B2R3-05 (P3, registry).** The Garmin PDF could not be read today.
  - Mark the clause text of CMP-051, CMP-052 and CMP-060 UNVERIFIED this session, and extend their re-verify-by dates.
  - Add CMP-052 to P7's cutover conditions in `gates.json`.
  - TASKS: a registry row.

Verdict P7: COMPLIANT @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91 (lab-only; rows CA-B2R3-04, -05; CA-B2-09 open).
=== END B2/P7 G5 r3 ===

=== BEGIN B3/P5 G1 brief-compliance ===
# P5 Consent: G1 compliance brief, round 3 (replaces round 2) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **The consent routes:**
  - grant, `compensates: <requestId>` and its four confirmations;
  - the per-user lock (FK-B3-1 A);
  - the ConsentTombstone collection (FK-B3-2 B).
- **Health Connect**, as a source label only.
- **The privacy link** through `ShellPorts.links.openLegalDoc('privacy')`, as bundled text.
- **The held AI line,** which is in the consent hash (items 115 and 139).
- **Not on this page:** OS permissions (P5 opens no OS sheet), marks, deep links, exports.

## MUST
1. **No consent pair before M4** (DEC-192 ruling 8; item 58). An Agree is tapped only on the M4-approved head, after 2026-12-18, on the emulator against the local backend (item 114). The pre-M4 owed-flag run taps no Agree (AG4-B3-08).
2. **The category list is exactly what a grant sends,** history included (CMP-075). There are no Garmin categories and no `daily_readiness` (item 23).
3. **The privacy policy is in the app:** "a privacy policy link or text within the app itself" (Play User Data, fetched today).
   - The bundled text renders once its document is bundled at M4, and equals the hosted policy at the same version (CMP-081).
   - The Play Console field points to the hosted "active, publicly accessible and non-geofenced URL (no PDFs)" (CMP-066).
4. **Disclosure truth** (Play: "Must describe the data being accessed or collected"; "Must explain how the data will be used and/or shared"):
   - heart rate is sent only while Live is on, or once on a heart press, and what is sent is stored and feeds the estimate (item 124);
   - the Health Connect history sync continues under this consent (item 130);
   - the renewal erase line names only the readings and the baseline (item 127).
   - All wording is the owner's at M4 (OPS-588, -589, -590, -593, -594).
5. **Owed withdrawal** (items 112, 119, 126; DEC-203 AG4-B3-04):
   - the marker is written before the first compensating send;
   - it clears only on `compensated`, `notRecorded`, `alreadyWithdrawn` or `superseded`, or on account deletion;
   - it is never removed on a network error, on a 401 or at logout.
6. **Health Connect** is named in Latin script, bidi-isolated, never "Connect to Health Connect". Errors are neutral and never show a raw code.
7. **Callers ask for OS permissions only on `proceed`, exactly once** (QA-099).

## MUST NOT
- Rendering the v1 consent text (item 58).
- Hashing a state notice (item 140; AG4-B3-01).
- Offering Agree in `decline_error`.
- Withdrawing a newer grant from another device (item 126).

## Open questions (owner, not settled here)
- OPS-588 to OPS-594 (DEC-203 "Not ruled here"; item 132).
- RA-145's tombstone retention and its place in the deletion cascade (RR317-9).
- The REG-206 entries (J12, (c)).
- DEC-074 (equal geometry) and DEC-087 (`T_timeout`): T9.

## Locked strings
"Health Connect" (Latin script, bidi-isolated).

## Reserved slots
- The consent document.
- `consent.error.submit` and `consent.error.submit.renew` (R; OPS-588).
- `consent.title.renew` (OPS-593).
- The held AI line.
- The privacy-link label (in the hash).

## HALTs on this page's surfaces
- CMP-066.
- CMP-067.
- CMP-081.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-03, -04 and -05 are closed. The REG-206 entry stays owed.
=== END B3/P5 G1 brief-compliance ===

=== BEGIN B3/P5 G5 r3 ===
Delta judged: charter EDITs 1–32 and spec EDITs 1–33 against CA-B3W2-01 and -02.
- **CA-B3W2-02: CLOSED.**
  - §0.11 removal now covers the four confirmations or deletion, never a network error, a 401 or logout.
  - The retry is one compensating call.
  - P5-G is ruled by item 126, and `grantedAt` is struck.
  - The two-emulator `superseded` capture and the `shadow.consentCompensate` pins are added.
  - Built as now specified, the pin encodes the owner's rule.
- **CA-B3W2-01: CLOSED.** The `consent.error.submit.renew` proposal, the `declining` row and the document row now say "readings and baseline", with the learned taste kept (item 127). The wording is the owner's at M4 (OPS-588).
- **AG4-B3-01, AG4-B3-02, AG4-B3-06 (bundled privacy text via `openLegalDoc`; LegalLinks dropped) and RA-147: COMPLIANT.**
  - Play's "link or text within the app itself" is met.
- **FK-B3-1 A** (a per-user Redis lock that fails closed with a 503, the client keeping its marker): COMPLIANT. It is compliance-neutral and errs toward no grant.
- **CA-B3R3-03 (P3, row only).** FK-B3-2 B's `ConsentTombstone {userId, requestId, at}` is account-linked data.
  - Fix: the building PR adds it to the account-deletion cascade, so P9's delete copy stays true. Play's account-deletion requirement covers "associated data"; that clause was read on 2026-11-25 and not re-fetched today. The PR also states whether the export includes it.
  - It belongs to RR317-9's code PR (owner (b) for the TTL index, (c) for the path).

Verdict P5: COMPLIANT @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (lab-only; row CA-B3R3-03).
=== END B3/P5 G5 r3 ===

=== BEGIN B3/P6 G1 brief-compliance ===
# P6 Connect services: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **Health Connect:** the logo on a MarkChip, the permission sheet, Manage access and the onboarding alias (C-P6-3, J6).
- **The BLE strap:**
  - `BLUETOOTH_CONNECT` and the CDM chooser;
  - the lazy `whr_` mint and `/watch/hr`, sent only while Live is on or on a heart press;
  - local status only, with no `/watch/status` (AG4-B3-13).
- **Garmin:** OAuth 2.0 with PKCE in the system browser, and the tile placeholder.
- **Spotify:** status, and a disconnect that also erases the skip fields of Spotify sessions (C-P6-5, item 129).
- **YouTube:** status only.
- **Deep link:** `kokonada://integrations`.

## MUST
1. **The strap chooser:**
   - CDM with a 0x180D filter, connecting by address with no scan;
   - `BLUETOOTH_CONNECT` right after the disclosure;
   - SCAN and FINE_LOCATION removed;
   - `disassociate()` on Disconnect, logout and deletion;
   - on background the Bluetooth link stops; no foreground service and no notification (AG4-B3-12; DEC-064).
2. **Sending is gated by item 124.**
   - Disclosures name the real trigger: Play's "[in what scenario]" and "Must describe the data being accessed or collected".
   - `connect.strap.desc`, `connect.strap.disclosure.body` and `connect.hc.desc` say Live on or a heart press, the 90-day storage, and, separately, the Health Connect history sync (item 130).
   - Wording is the owner's at M4 (OPS-595).
3. **Health Connect:**
   - a disclosure Dialog when P5 short-circuits, with the open guard against double taps (RA-150);
   - only missing types requested;
   - "needs update" kept distinct from "not installed";
   - `ACTION_MANAGE_HEALTH_PERMISSIONS` with `EXTRA_PACKAGE_NAME`;
   - no `readRecords` with the read switch off.
4. **Garmin:**
   - consent first (item 51), in the system browser, never a WebView (CMP-102);
   - absent from `connect` mode;
   - no history promised.
   - Beyond the lab, with no official tile from the asset manifest, the "More readings" section and the Garmin block are absent, with no `unconfigured` row. CMP-060's "use the full app name and tile to display the connection" is the registry's quote; the PDF is UNVERIFIED today.
5. **Strap states are truthful** (AG4-B3-10, item 138): "Connected · Last signal" with Live off claims no sending; "refused" shows only after a push attempt.
6. **Marks** come only from the asset manifest. Spotify and YouTube are names only, never "YouTube Music" (CMP-038).
7. **Spotify disconnect** erases Spotify personal data, skips included (Policy I.1.2, fetched today: "you agree to delete and no longer request or process any of that user's personal data"; item 129).

## MUST NOT
- Notifications (DEC-064).
- A foreground service.
- A `whr_` mint at pairing.
- Any send with Live off other than one heart press.
- A Garmin surface without the tile beyond the lab.
- A disconnect claim covering a revocation made on Spotify's side (CMP-139).

## Open questions (owner, M4)
- OPS-593, OPS-595, OPS-596, OPS-597 and OPS-602.
- CA-B3R3-02.

## Locked strings
"Health Connect", "Garmin Connect", "Spotify", "YouTube".

## Reserved slots
- The strap and Health Connect descriptions and disclosure bodies (owner, M4).
- The Garmin tile placeholder.
- The `connect.disconnect.*` bodies.

## HALTs on this page's surfaces
- CMP-021.
- CMP-023.
- CMP-038.
- CMP-046.
- CMP-066.
- CMP-067.
- CMP-139 (C-P6-5 joins it; T6, owner (b)).

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-01 and -02 are closed (items 116, 124 and 134; P6-H A). CA-B3W1-10 is closed by B2 P7 r3 (CA-B2-21). CA-B3W1-12 (J11 widening, owner (a)) stays open. HALT for any build beyond the owner.
=== END B3/P6 G1 brief-compliance ===

=== BEGIN B3/P6 G5 r3 ===
Delta judged: charter EDITs 1–23 and spec EDITs 1–24 against CA-B3W2-03, -04 and -05.
- **CA-B3W2-03: CLOSED.** The three R2 proposals that named the wrong trigger are withdrawn, and their intents now state item 124's trigger and item 130's history sync. The ⟦background⟧ slot is replaced by P6-H A.
- **CA-B3W2-04: CLOSED.** The `unconfigured` row exists in the lab and X-3 only, and the block is absent beyond the lab without the tile.
- **CA-B3W2-05: CLOSED in the documents.** C-P6-5 erases the skips of Spotify sessions before the item-59 disconnect, and joins CMP-139.
- **AG4-B3-10, -11, -12, -13 and -15, RA-146, RA-150 and RA-152: COMPLIANT.** Dropping the server-side strap status reduces the data sent.
- **CA-B3R3-02 (P2, a condition on the M4 wording; row only).** "Nothing is sent while Kokonada is in the background" is true of the strap under AG4-B3-12.
  - The Health Connect history sync runs on the bootstrap path with a 12-hour throttle (`mobile/KokonadaHealth/src/health/healthSync.ts:77,87-117`, read in the B3 worktree), not from a background scheduler.
  - Fix: the M4 wording scopes the background sentence to the live heart rate. If any background scheduler is added before the cutover, Play's prominent disclosure applies ("if data collection occurs in the background"), and `connect.hc.desc` must say so.
  - TASKS: note it on OPS-595.

Verdict P6: COMPLIANT @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (lab-only; row CA-B3R3-02).
=== END B3/P6 G5 r3 ===

=== BEGIN B3/P8 G1 brief-compliance ===
# P8 Archive: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- `GET /api/sessions` through the archive adapter, plus C-P8-1's `taps`.
- P1's down-banner signal.
- No provider drawn, and no mark, permission, link or export.

## MUST
1. **The adapter allowlist** (`shadow.archiveAllowlist`) maps only `{id, createdAt, source, taps, erased}`. It drops tracks, provider, the note, activity and `skipCount`.
2. **No device cache** (CMP-022, QA-097).
3. **"From your points"** shows only with real taps.
4. **Beginning again goes through P2.**

## MUST NOT
- Spotify metadata, links or attribution. If any returns, CMP-008 returns with it.
- The note (item 108).
- Skip data (items 110 and 117).

## Open questions
None for compliance.

## Locked strings
None.

## Reserved slots
None of mine.

## HALTs on this page's surfaces
- CMP-022.
- CMP-086.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25.
=== END B3/P8 G1 brief-compliance ===

=== BEGIN B3/P8 G5 r3 ===
Delta judged: charter EDITs 1–2 and spec EDIT 1 (VoiceText and the banner signal in the SHARED BASE).
- There is no external surface, and nothing changes against round 2.

Verdict P8: COMPLIANT @ 54010c1e93ea4e708765d84e9ce55c53c0524e25.
=== END B3/P8 G5 r3 ===

=== BEGIN B3/P9 G1 brief-compliance ===
# P9 You and Vault: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **Account:** `/me`, the export (C-P9-1, C-P9-2 through SAF, with no storage permission) and deletion.
- **Withdrawals:** the health-consent withdrawal, including the owed and `superseded` states, and the age-consent withdrawal.
- **Google:** `signOut` and `revokeAccess`.
- **Health Connect:** Manage access.
- **Mail:** `mailto:` to the privacy contact.
- **The policy and terms** through P1's reader.
- **The Connections summary,** through IntegrationsPort: `garmin:{linked}` and the local strap key.

## MUST
1. **Export:**
   - Garmin attribution travels with Garmin rows;
   - CMP-052's 30-day notice applies before any Garmin data appears;
   - Spotify personal data is exported as stored, with no derived metric, cover art or audio;
   - `you.export.desc` says "everything" only if Redis is covered (BE-041).
2. **H-B3-2 stands:** BLE rows export as `garmin` (`backend/app/services/privacy/userDataExport.js:59`) until BE-030 and BE-031 land.
3. **Age-consent withdrawal:** one row, one Dialog, two taps, the same server-first deletion (items 84, 106, 113).
4. **Deletion:**
   - `revokeAccess` and CDM `disassociate()`;
   - the cascade includes the ConsentTombstone (CA-B3R3-03);
   - the copy is true only once DAN-050, BE-122 and BE-123 land.
5. **The withdraw confirm says what goes and what stays, true of the code** (REG-039). The learned-taste clause is the owner's at M4 (OPS-590, item 133), and the notes clause is OPS-598.
6. **The living-background disclosure** is true only once BE-264 and BE-266 land (CA-B3W1-09, item 108).

## MUST NOT
- The connections summary from `biometricProvider`.
- Notification settings.
- "On" while an owed flag stands.

## Open questions
- OPS-590, OPS-593, OPS-598 and OPS-599.
- Item 137's effect on the export and on the confirm (CA-B3R3-01).

## Locked strings
`legal.privacyContact` (bound).

## Reserved slots
- `you.withdraw.confirm.*`, `you.rights.desc`, `you.delete.desc` and `you.health.status.stale` (owner, M4).

## HALTs on this page's surfaces
- CMP-023.
- CMP-026.
- CMP-038.
- CMP-043.
- CMP-081.
- CMP-139.
- H-B3-2.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-09 stays a truth gate. CA-B3W1-11 is closed. CA-B3W1-12 stays open.
=== END B3/P9 G1 brief-compliance ===

=== BEGIN B3/P9 G5 r3 ===
Delta judged: charter EDITs 1–8 and spec EDITs 1–9 against CA-B3W2-06.
- **CA-B3W2-06: MOVED to the owner** (DEC-203; item 133; OPS-590). There is no compliance objection: the slot is held, and the CMP-052 condition is written in (charter EDIT 4).
- **AG4-B3-13, -18 and -19 (`superseded` → On after the flag clears): COMPLIANT.**
- **CA-B3R3-01 (P2, row only).** Under item 137, the truth of the confirm's learned-taste clause (OPS-590) and of the export's "what Kokonada inferred" depends on whether the `OPS-587` PR purges the stored Spotify-derived profile (see CA-B2R3-01).
  - Fix: OPS-590 is ruled after OPS-587 states the purge. Until then, the export reaching anyone but the owner carries no Spotify-derived taste rows.
  - TASKS: note it on OPS-590 and OPS-587.

Verdict P9: COMPLIANT @ 54010c1e93ea4e708765d84e9ce55c53c0524e25 (lab-only; row CA-B3R3-01).
=== END B3/P9 G5 r3 ===

=== BEGIN B3/P14 G1 brief-compliance ===
# P14 About: G1 compliance brief, round 3 @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

## External surfaces
- **The Garmin trademark line.**
- **Licence notices:** the generated `notices.generated.ts`, in the PAGE SLICE; the curated native list; the OFL texts.
- **Fonts:** Heebo and Bellefair.
- **Content:** the medical disclaimer, the controller line, and the contact through `mailto:`.
- **Links:** the policy and terms through P1's reader.
- **The Sheet.**

## MUST
1. **The curated native list is never empty at the cutover:** Spotify App Remote SDK 0.8.0 (Apache-2.0, with a LICENSE beside the AAR), the AndroidX and Kotlin NOTICE, rxandroidble, Play services and Skia. The bundle-subset CI step fails on any unlisted package.
2. **Per-family OFL texts** (CMP-117). No General Sans (CMP-120).
3. **`about.whatItIs`** makes no health or effect claim, and is true once BE-264 lands (OPS-600).
4. **`about.garmin.tm`:** "Garmin® and Garmin Connect™ are trademarks of Garmin Ltd. or its subsidiaries."
   - It shows only while a Garmin surface ships, and beyond the lab only with the official tile (CA-B3W2-04).
   - Whether the API Brand Guidelines require another form is UNVERIFIED; the PDF is unreadable today.
5. **The `mailto:`** is exactly the bound constant.

## MUST NOT
- A health, therapy or effect claim.
- The Garmin line with no Garmin surface shipping.

## Open questions
- OPS-600 and OPS-601 (owner, M4 and G12F).

## Locked strings
`about.garmin.tm` as above, with both marks in Latin script, bidi-isolated, in HE.

## Reserved slots
- `about.whatItIs`, `about.accessibility.statement` and `about.garmin.tm` (R).

## HALTs on this page's surfaces
- CMP-026.
- CMP-081.
- CMP-120.

## Verdict
COMPLIANT for lab-only design @ 54010c1e93ea4e708765d84e9ce55c53c0524e25. CA-B3W1-06 is closed in copy; the guideline form is UNVERIFIED.
=== END B3/P14 G1 brief-compliance ===

=== BEGIN B3/P14 G5 r3 ===
Delta judged: charter EDITs 1–4 and spec EDITs 1–5.
- **The tile condition on `about.garmin.tm`** (CA-B3W2-04): COMPLIANT.
- **The Sheet in the SHARED BASE, OPS-600 and -601, and the notices file kept in the PAGE SLICE** (RA-143 withdrawn): COMPLIANT. There is no licence-notice change.
- **CA-B3R3-04 (P3, registry).** As CA-B2R3-05: the Garmin PDF is unreadable today, so CMP-060's clause text is UNVERIFIED and its re-verify date is extended.

Verdict P14: COMPLIANT @ 54010c1e93ea4e708765d84e9ce55c53c0524e25.
=== END B3/P14 G5 r3 ===

G1 B2: COMPLIANT (lab-only, DEC-192 ruling 6; HALTs listed) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
G5 B2 r3: COMPLIANT (lab-only; rows CA-B2R3-01 to -05) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
G1 B3: COMPLIANT (lab-only, DEC-192 ruling 6; HALTs listed) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25
G5 B3 r3: COMPLIANT (lab-only; rows CA-B3R3-01 to -04) @ 54010c1e93ea4e708765d84e9ce55c53c0524e25

HALT lists per page:
- **B2:**
  - P2: CMP-086, CMP-008.
  - P3: CMP-008, CMP-022, CMP-138, H-B2-1 (permanent guard), CMP-018 (HALT, BAN RISK, item 137).
  - P4: CMP-008, CMP-086, CMP-018 (HALT, BAN RISK).
  - P7: CMP-086, CMP-008. Cutover conditions: CMP-052, the device-model fact, CA-B2-09.
- **B3:**
  - P5: CMP-066, CMP-067, CMP-081.
  - P6: CMP-021, CMP-023, CMP-038, CMP-046, CMP-066, CMP-067, CMP-139.
  - P8: CMP-022, CMP-086.
  - P9: CMP-023, CMP-026, CMP-038, CMP-043, CMP-081, CMP-139, H-B3-2.
  - P14: CMP-026, CMP-081, CMP-120.

**HALT warning (production, outside the lab): CA-B2R3-01.**
- **Rule:** Spotify Developer Policy III.13, re-fetched today: "Do not analyze the Spotify Content or the Spotify Service for any purpose", including "building profiles of users". The policy has no owner or single-user exception.
- **State today:** the owner's account builds a taste profile from Spotify top artists and genres today (`backend/app/services/musicProfileService.js:139-182`).
- **Consequence:** the Spotify client ID can be suspended or terminated.
- **Compliant alternative:** merge the `OPS-587` code PR that item 137 ordered, and purge the stored Spotify-derived profile fields. Until it merges, the risk is open and not accepted.
- **Effect on the batches:** it does not stop the lab-only batches. It stops any build or Spotify use beyond the status quo.

TASKS rows owed (the scribe assigns IDs):
1. **P0:** `OPS-587` scope amended with the stored-profile purge. Registry CMP-018 to HALT, citing item 137, with today's re-verify date (CA-B2R3-01).
2. **P2:** P4 charter and spec aligned to item 137, with the written-permission branch struck (CA-B2R3-01).
3. **P2:** P2 spec encodes F-R3-1 A with a font-scaled `well.explainBand`, proven by P2-14 at 2.0 (CA-B2R3-02).
4. **P3:** the M4 wording row for `session.heart.explain` and `session.live.explain` (CA-B2R3-03).
5. **P1:** the C-P7-1 / FK-B2-3 payload check for a Garmin device model, tied to BE-245 (CA-B2R3-04).
6. **P3:** registry re-verify for CMP-051, CMP-052 and CMP-060 (UNVERIFIED today); CMP-052 into P7's cutover conditions (CA-B2R3-05, CA-B3R3-04).
7. **P3:** the ConsentTombstone in the deletion cascade, plus the export decision, in RR317-9's PR (CA-B3R3-03).
8. **P2:** note on OPS-595: the background sentence is scoped to the live heart rate (CA-B3R3-02).
9. **P2:** note on OPS-590 and OPS-587: rule the taste clause after the purge is stated (CA-B3R3-01).
10. **Carried:**
    - CA-B2-09 and CA-B3W1-12: J11 widening, owner (a);
    - the REG-206 entries;
    - the CMP-008 re-verify date.

Sources:
- [Spotify Developer Policy](https://developer.spotify.com/policy)
- [Spotify Design Guidelines](https://developer.spotify.com/documentation/design)
- [Google Play User Data](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Garmin API Brand Guidelines page](https://developer.garmin.com/brand-guidelines/api-brand-guidelines/)
- [Garmin API Brand Guidelines PDF (unreadable this session)](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)

Files relied on:
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/pages/B2/` — `gates.json`; `verdicts/0011`, `0013` and `0014`; `P2`, `P3`, `P4` and `P7` charter, spec and brief.
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/docs/design-v2/pages/B3/` — `gates.json`; `verdicts/0009`, `0013` and `0014`; the `P5`, `P6`, `P8`, `P9` and `P14` briefs.
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/b2b3-dec-records/docs/design-v2/decisions/DEC-194.md`, `DEC-201.md` and `DEC-203.md`.
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/docs/design-v2/registry/` — CMP-008, CMP-018, CMP-022, CMP-052, CMP-060 and CMP-086.
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b2/backend/app/services/musicProfileService.js`
- `C:/Users/danie/Videos/Kokonada/.claude/worktrees/v2-b3/mobile/KokonadaHealth/src/health/healthSync.ts`

The open registry HALTs (CMP-008, -018, -022, -086, -138; CMP-021, -023, -026, -038, -043, -046, -066, -067, -081, -120, -139; H-B2-1, H-B3-2) bind every build beyond the lab. So the merge-rule lines are:

VERDICT: BLOCK @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
VERDICT: BLOCK @ 54010c1e93ea4e708765d84e9ce55c53c0524e25