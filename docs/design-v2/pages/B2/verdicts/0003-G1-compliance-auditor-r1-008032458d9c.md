## Covering note (outside the markers)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3` (`design/v2-b1`, worktree `.claude/worktrees/v2-b1`). I started from `Kokonada-private/design-v2/B2_PK_compliance_G1_2026-11-24.md`, which was written at 306b746. I changed only what the wave-1 charters and specs (`Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`, `Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`) and rulings 108–115 require. I did not repeat the rest of my research.

**Sources I fetched again today (2026-11-28).** I fetched each one because a ruling changed the question or because a registry re-verify date falls today.
- **Spotify Developer Policy** (https://developer.spotify.com/policy), "Effective as of 15 May, 2025":
  - I.1.1, I.1.2;
  - II.4.1, II.4.2 ("Metadata, cover art and Audio Preview Clips must be accompanied by a link back to the applicable album, content or playlist");
  - III.5;
  - III.13 ("Do not analyze the Spotify Content or the Spotify Service for any purpose", "building profiles of users");
  - III.14 ("Do not use the Spotify Platform or any Spotify Content to train a machine learning or AI model").
- **Spotify Developer Terms** (https://developer.spotify.com/terms), Version 10, effective 15 May 2025:
  - II.8, the definition of Spotify Content: "any content, data, information or material made available through the Spotify Platform, Spotify Service or by Spotify";
  - IV.2.1 item 1 (machine-learning training and ingestion);
  - IV.3.1 item 1 ("Do not store Spotify Content indefinitely"), IV.3.2;
  - V.3, V.8, Appendix A ¶5(c), IX.8 item 7.
- **Spotify Design Guidelines** (https://developer.spotify.com/documentation/design): logo size (70px digital), the exclusion zone, logo backgrounds, metadata truncation, the cover-art rules, linking, and the Spotify Free restrictions.
- **Google Play "Health Content and Services"** (https://support.google.com/googleplay/android-developer/answer/16679511): "We don't allow apps with health and medical related functionalities that are misleading or potentially harmful". This re-verifies CMP-086, whose date falls today.
- **Garmin:** the official guidelines page (https://developer.garmin.com/brand-guidelines/api-brand-guidelines/) holds no rule text, and the PDF could not be read. Garmin stays UNVERIFIED.

**Registry dates for the scribe.** CMP-008, CMP-022 and CMP-086 were due to be re-verified by 2026-11-28, and CMP-138 by 2026-11-29. All four quotes are unchanged at the live sources today. Amend `re-verify by` to the next cycle and cite today's retrieval.

### What changed since my 2026-11-24 draft
1. **Ruling 110 widens H-B2-1** (CA-B2-01, P0). The owner chose learning from skips, skip points and natural ends "on the contract basis". That settles the legal basis only. It does not settle the provider's terms:
   - A Spotify track ID, its position and its end state, read from the App Remote PlayerState, are Spotify Content (Terms II.8).
   - Learning a taste from them is barred by Policy III.13 and III.14 and by Terms IV.2.1.
   - So the ruling can apply to a future, non-Spotify provider only, under that provider's own terms. H-B2-1 stands for Spotify even after DEC-039 is decided, unless Spotify gives written permission.
2. **Ruling 109 against P2's heart path** (CA-B2-02). At 4bc06ef, `request_heart_playlist` sends `heartRate` (`mobile/KokonadaHealth/src/net/socketClient.ts:407-415`). Ruling 109 says live heart rate is not sent to the server. The scope needs the owner (question 1 below).
3. **Ruling 108** makes the server gates (BE-264, BE-266) binding before any build reaches anyone but the owner, on P2 and P4. It also makes a grant condition mandatory in P2's heart, Live and note rules (CA-B2-03).
4. **Ruling 111** closes DAN-041 and OQ-4 for this batch: no tracking parameter on any Spotify link. That is COMPLIANT, and it is pinned by P3-23's byte-equal URI test.
5. **Ruling 114:** every grant fixture is a fake port. No "Agree" is tapped before the final text (after 2026-12-18), and then only on the emulator.
6. **Ruling 115:** the shared `legal.aiDisclosure.short` is coupled to P5's consent hash. This is a B3 cross-note (CA-B2-14).
7. **The HALT ledger changes in one way:** CMP-008 is added to P2 and P7, because the strip renders Spotify metadata on both (CA-B2-13).
8. **Two corrections to my draft:**
   - The Spotify text allows a restricted control to be shown disabled or to be hidden. My draft said "not displayed at all". The spec's way of hiding complies.
   - Policy II.4.2 says "accompanied by a link back". So a strip whose row 1 opens P3 is COMPLIANT, because row 2 carries its own LinkBack.

### What I could not verify
- The Garmin API Brand Guidelines' primary text (the PDF). A search snippet suggests the device model must be shown when the API supplies it. That conflicts with the P7 charter's "the Garmin device model cannot be drawn" (CA-B2-12). Press reports say Garmin paused new developer API access in September 2026. Both are secondary sources only.
- Whether the shipped Spotify PNG (3432×940, per `mobile/KokonadaHealth/src/experience/player/SpotifyAttribution.tsx:25`) has built-in padding. Its SHA-256 has not been compared against Spotify's official pack (X5).
- The Google Play User Data policy's Data safety clause, and the Permissions policy on `QUERY_ALL_PACKAGES`. I did not fetch either today; they are cited from my draft and are UNVERIFIED in this brief.
- The exact field names of PlayerRestrictions. The Design Guidelines extract was truncated after "disabled state".
- Whether `open.spotify.com/track/<id>` opens the installed Spotify app on the owner's phone (an Android App Link). This is G11P.
- Whether the backend filters Spotify tracks by audio features for P4's aims. That would be analysis under Policy III.13, so it is checked at G9 in the backend.
- Any device evidence for CMP-008 (MB-201).
- CI on 4bc06ef. I have no shell.
- The local main checkout reads 97549f6, not 5d36d02. The registry statuses were read there.

### Owner questions (plain Hebrew)
**שאלה 1 (פריט 109 והדופק במסך הסשן).** קבעת שהדופק החי מוצג בטלפון ולא נשלח לשרת. אבל כפתור "לנגן לפי הדופק" ומצב Live במסך הסשן שולחים היום את הדופק לשרת, כדי לבחור את המוזיקה.
- (א) מומלץ: הפסיקה חלה רק על מסך הגוף. במסך הסשן הדופק ממשיך להישלח, רק עם הסכמה בריאותית, וכך זה מוצהר בטופס בטיחות הנתונים ב-Google Play.
- (ב) הפסיקה חלה בכל מקום. כפתור הדופק ומצב Live נשארים במעבדה בלבד, עד שיהיה מסלול בלי שליחת הדופק.

**שאלה 2 (פריט 110 ולמידה מהאזנה ב-Spotify).** התנאים של Spotify אוסרים ללמוד טעם מנתוני ההשמעה שלהם, כלומר מדילוג, מנקודת הדילוג ומסיום שיר.
- (א) מומלץ: הלמידה מהאזנה תחול רק על ספק מוזיקה עתידי שהתנאים שלו מתירים אותה. מנגן Spotify לא שולח אירוע לעולם.
- (ב) מבקשים מ-Spotify אישור בכתב, ועד שמגיע אישור לא שולחים כלום.

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

This is a lab-only batch. Under DEC-192 ruling 6 it passes G1 with the HALTs below listed per page in `docs/design-v2/pages/B2/gates.json`. Every one binds at the cutover's G1 refresh and at G12F.

Open HALTs by page:
- **P2:** CMP-086; CMP-008 (via the strip).
- **P3:** CMP-008; CMP-022; CMP-138; H-B2-1 (widened by ruling 110, CA-B2-01).
- **P4:** CMP-008; CMP-086.
- **P7:** CMP-086; CMP-008 (via the strip).

=== BEGIN P2 brief-compliance ===
# P2 Session — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Charter and spec: `Kokonada-private/design-v2/B2_round1/` (P2). Sources re-read 2026-11-28, as in the covering note.

## External surfaces
- Socket wire: `emotion_update {taps, textPrompt, activity}`, `request_playlist`, `request_heart_playlist {reqId, heartRate}` (`mobile/KokonadaHealth/src/net/socketClient.ts:407-415`), `live_mode`.
- Server-side LLM receiving closed tags (BE-229, BE-261).
- Spotify in the provider notice actions and in the hand-off strip (P3's StripBinding):
  - the Spotify full logo, the cover, title and artist;
  - the locked labels;
  - `market://details?id=com.spotify.music`, then the Play web listing.
- The held `legal.aiDisclosure.short`.
- No OS permission, deep link, export or analytics.

## MUST
1. **The strip.**
   - Two rows (F-STRIP A) on a solid ground plate.
   - The full logo is white on the dark face and black on the light face. Its visible mark is at least 70 dp wide, with an exclusion zone of half the icon's height on every side. Spotify Design Guidelines: "never be smaller than 70px in digital"; "The exclusion zone is equal to half the height of the icon"; "The white logo should be used on dark colored backgrounds", "The black logo should be used on light colored backgrounds".
   - The cover is never cropped, overlaid or blurred, at radius 4 (8 at ≥ 600 dp).
   - The strip carries its own LinkBack (Developer Policy II.4.2, CMP-008, CMP-009).
2. **Notice actions.**
   - The not-installed action is exactly `GET SPOTIFY FREE`. It opens `market://details?id=com.spotify.music`, then `https://play.google.com/store/apps/details?id=com.spotify.music`, with no parameters (DEC-193; Design Guidelines: "the user should be directed to the app store so that they can install Spotify"; ruling 111).
   - Sign in is the only interactive authorize path (CMP-035).
3. **Overlays.** The Options sheet and its scrim stop at the strip slot's top. Cover, metadata and attribution stay visible: "Don't overlay images or text on top of the artwork… This includes applying overlays and blurring."
4. **A late reply never plays.** A READY after the 30 s settle, or one re-sent after the app was backgrounded, never starts playback (RA-60, CMP-034). P2-33 proves it.
5. **The grant decides three things** (ruling 108; charter §6; OD-10):
   - Heart, Live and the note render only while HealthStatePort reports a current grant.
   - `session.live.explain` says Live follows the state estimate. That is true only where the server estimates, which after ruling 108 means only with consent.
   - A rendered Live row without a grant would be a misleading capability claim: Play "Health Content and Services", "misleading or potentially harmful"; CMP-086.
6. **Server gates.** BE-264 and BE-266 land before any build reaches anyone but the owner (ruling 108). Record this in `gates.json` as a pre-distribution condition.
7. **Fixtures.** Grant fixtures are fake ports only. No "Agree" is tapped before 2026-12-18 (ruling 114).
8. **Fonts.** Bellefair (DEC-052) is used only for the voice line at `type.voice.m`. It is never used for labels, buttons, numbers or legal copy, and never above weight 400.
9. **Lab data.** Strip covers and metadata in the lab are synthetic (CMP-037; X6).

## MUST NOT
- A heart-rate number, a state label, a confidence or an inferred tint (ADR-0005, ADR-0013, CMP-086).
- The Spotify logo on the field, over artwork, or as the link itself. F-STRIP B is rejected: CMP-009 (SETTLED) requires a text link, and the labels must be one of the guideline strings.
- Any persistence of Spotify content (X7; Terms IV.3.2: "Do not locally cache any Spotify Content, except as strictly necessary").
- A tracking parameter on any Spotify or store URL (ruling 111).
- A consent prompt or nudge (item 58, REG-041).

## Findings
- **CA-B2-02 (P1, NEEDS CHANGE, open owner question 1).** Ruling 109 says live heart rate "is not sent to the server". P2's heart entry sends `heartRate` at `socketClient.ts:407-415`, and Live streams readings.
  - The Play Data safety section must declare the heart rate if it is sent. The User Data policy was not re-fetched today, so that clause is UNVERIFIED.
  - Fix: the owner rules the scope. Until then, heart and Live stay lab-only. If option (b) is chosen, they are removed from the cutover.
- **CA-B2-03 (P1, NEEDS CHANGE, spec).** The spec's well modes `heart` and `liveSentence` and the Options Live row are conditioned only on "lane open". Add "∧ HealthStatePort current grant" to match charter §6 and ruling 108.
- **CA-B2-04 (P1, ruling on the designer's forks).**
  - F-STRIP A is the only compliant option.
  - The designer's G5 question 1: row 1 opening P3 is COMPLIANT. The metadata is "accompanied by" the LinkBack in row 2 (Policy II.4.2), and truncation is allowed because P3 shows the full strings ("You may truncate metadata if space is limited… The user should always be able to view the entire metadata").
- **CA-B2-05 (P2, verify at G11e).**
  - 20 dp × (3432/940) = 73.0 dp holds only if the PNG has no built-in padding. Measure the visible mark at least 70 dp wide.
  - Measure the exclusion zone from the icon's own height, not from the PNG box.
  - X5 provenance is owed: record the SHA-256 against Spotify's official pack in `AttributionSlot/manifest.ts`.
- **CA-B2-13 (P2, ledger).** CMP-008 is added to P2's HALTs, because the strip on P2 carries Spotify metadata and a link-back.

## Locked strings
`GET SPOTIFY FREE`, `OPEN SPOTIFY` (on the strip), "Spotify", exact-string tested (DEC-053 is OPEN, so T9 fires).

## Reserved slots
- `legal.aiDisclosure.short` (held).
- consentSlot (lab dial only; nothing in app builds).
- The R keys as in the spec.

## Copy under a G5 condition
- `activity.*` are contexts, never states.
- `session.note.label` and `session.note.helper` invite no health or mood disclosure.
- `provider.*` wording.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Wire (emotion, playlist) | COMPLIANT |
| Heart and Live path | NEEDS CHANGE (CA-B2-02, CA-B2-03) |
| Strip (via P3) | NEEDS CHANGE (CA-B2-05 proof) + HALT CMP-008 |
| Provider notices | COMPLIANT (DEC-193, ruling 111) |
| Options sheet overlay | COMPLIANT |
| Claims and copy | HALT CMP-086 until G5 freezes the copy |

HALTs for `gates.json`: CMP-086, CMP-008 (strip).
=== END P2 brief-compliance ===

=== BEGIN P3 brief-compliance ===
# P3 Playing, Up Next and the strip — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

## External surfaces
- Spotify App Remote: play, pause, next, previous, PlayerState, and `playbackRestrictions`. The latter is forwarded by C-P3-5 from `mobile/KokonadaHealth/modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt`.
- Cover art, title and artist; the Spotify full logo (both PNGs in `mobile/KokonadaHealth/assets/brand/spotify/`).
- Outbound URIs:
  - `spotify:track:<id>`;
  - `https://open.spotify.com/track/<id>`;
  - `market://details?id=com.spotify.music`;
  - the Play web listing.
- `playback_event`, built pure and never emitted.
- The backend stores Spotify content in PlaylistSession, ServeEvent and MusicProfile.

## MUST
1. **Cover art** (Design Guidelines: "Don't crop the artwork in any way"; "Don't overlay images or text on top of the artwork"; "Don't cover the artwork with playback controls"; "Small & medium devices should use a 4px corner radius, whereas large devices should use a 8px"):
   - shown whole, radius 4, or 8 at ≥ 600 dp;
   - no press scale, animation, scrim or blur;
   - Transport sits below it.
2. **Attribution** (Policy II.4.1; X2): AttributionSlot `.m` on P3 and `.s` in the Up Next now-playing row and on the strip, on a solid plate, with the logo at least 70 and the exclusion zone at half the icon's height.
3. **Link-backs** (CMP-008; Policy II.4.2; Design Guidelines: "OPEN SPOTIFY, PLAY ON SPOTIFY or LISTEN ON SPOTIFY", "GET SPOTIFY FREE", "always link to the Spotify app"):
   - Every item has its own link-back: P3, each Up Next row and the strip.
   - Installed: `OPEN SPOTIFY` opens `spotify:track:<id>`.
   - Not installed: `GET SPOTIFY FREE` opens the store listing.
   - The title and cover open `open.spotify.com/track/<id>` (DEC-193).
   - The link-back renders only after the install probe and is re-probed on foreground (MB-070).
   - It never opens a bare `spotify:`.
4. **Restricted controls** follow the forwarded PlaybackRestrictions (Design Guidelines: "Use the restrictions returned in PlaybackRestrictions"; "Play controls must either have a disabled state to indicate that they are restricted" or be hidden). The spec hides them (opacity 0, unfocusable, unpressable): COMPLIANT.
5. **Progress** is "for information only" (Design Guidelines):
   - no thumb or handle, and no seek;
   - an accessibility role that is never adjustable;
   - nothing visual is synced to position (CMP-016).
   - The 1 Hz stepped readout is COMPLIANT. This answers the designer's G5 question 3.
6. **The cover-failure terminal state.** Playback pauses with a reason and a user Retry, and art is resolved again before play resumes. A placeholder on the strip while paused is COMPLIANT (the designer's G5 question 2).
7. **No persistence on the device** of nowPlaying, the queue, positionClock or the cover pair (X7; Terms IV.3.1 item 1, IV.3.2). Each is cleared on a uid change and on Spotify disconnect.
8. **`autoContinue` is off.** A push the conductor may not play is never loaded (CMP-034).
9. **URI tests.** P3-23's URIs are byte-equal to the expected ones, with no query string or referrer (ruling 111).

## MUST NOT
- **Emit `playback_event` or `track_skipped` from `spotifyPlaybackAdapter`.** See H-B2-1 below. A static test pins this.
- Up Next covers, seek, captions, tempo or energy readouts, visuals synced to the music, or our own media notification.
- YouTube in any form (CMP-021; Policy III.5).
- Wording that implies Spotify runs the beta. For `provider.beta`, prefer "Playing through Spotify is in testing, for invited testers." This is G5 wording. The endorsement clause was not fetched today, so it is advice only.

## Findings
- **CA-B2-01 (P0, HALT, re-issued: H-B2-1 widened by ruling 110).**
  - **Rule:** Policy III.13 ("Do not analyze the Spotify Content or the Spotify Service for any purpose… building profiles of users"); Policy III.14 and Terms IV.2.1 item 1 (no training or ingesting Spotify Content into a machine-learning or AI model); Terms II.8 (Spotify Content includes "data… made available through the Spotify Platform").
  - **Problem:** Skips, skip points and natural ends observed through App Remote, keyed to Spotify track IDs, are Spotify Content. Learning taste from them builds a profile from it.
  - **Consequence:** the API can be suspended. On termination the Terms require us to "immediately cease and desist from using the Spotify Platform and delete all Spotify Content" (IX.8 item 7).
  - **Compliant alternative:**
    - `playbackEvents.ts` stays pure;
    - the only emitter is a future non-Spotify adapter, after that provider's terms are verified;
    - DEC-039's record quotes these clauses;
    - for Spotify, nothing is emitted unless Spotify gives written permission (owner question 2);
    - BE-061's disconnect purge still lands (Terms V.8; Appendix ¶5(c), within five days).
- **CA-B2-06 (P2, G11P condition).**
  - When Spotify is installed, the `open.spotify.com` title and cover link must land in the Spotify app ("always link to the Spotify app").
  - If it opens a browser on the owner's phone, the installed branch uses `spotify:track:<id>` for the title and cover too.
  - This joins CMP-008's MB-201 proof.
- **CA-B2-09 (P1, gate).** The following are outside J11, so `gates.json` names compliance at G5, G9 and G12 for them, and a TASKS row asks to widen J11 (owner (a)):
  - `src/app/**`, `src/playback/**`, `src/net/playlistReady.ts`, `src/pages/P3/**`;
  - the F10 media components `src/design/v2/components/{CoverArt,AttributionSlot,LinkBack,TrackMeta,TrackRow,Transport,ProgressTrack,SourceTag,NowPlayingStrip}/**`.
- **CA-B2-05:** applies to P3's slot `.m` and the sheet's `.s` (P3-21).

## Locked strings
`OPEN SPOTIFY` (chosen from DEC-053's set, which is OPEN, so T9 fires), `GET SPOTIFY FREE`, "Spotify".

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Cover and metadata | COMPLIANT |
| Attribution | NEEDS CHANGE (X5 provenance, CA-B2-05) |
| Link-backs | HALT CMP-008 (device proof MB-201) + CA-B2-06 |
| Transport and restrictions | COMPLIANT once C-P3-5 forwards the field |
| Progress | COMPLIANT |
| Listening events | **HALT H-B2-1 (CA-B2-01)** |
| Server retention | HALT CMP-022, CMP-138 (Terms IV.3.1 re-read today) |

HALTs for `gates.json`: CMP-008, CMP-022, CMP-138, H-B2-1.
=== END P3 brief-compliance ===

=== BEGIN P4 brief-compliance ===
# P4 Receipt — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

## External surfaces
- Spotify metadata, cover (64, playing track only), AttributionSlot `.m` and LinkBack.
- `receipt.codes` and `aims` on the wire (C-P4-1), and `setAimsStore` (memory only).
- The Health Connect app-permissions link (`receipt.manageHc`).
- The held AI and medical lines.

## MUST
1. **The item.** It carries its own AttributionSlot and LinkBack, with the title and cover linked to the item page (CMP-008; Policy II.4.1, II.4.2; DEC-193). The modal keeps the strip, and with it the playing cover, visible (X3).
2. **The aims are Kokonada's own targets.**
   - They are labelled as what the set aimed for, in plain words.
   - No Spotify field names (`energy`, `acousticness`), no per-track audio values, no match %.
   - AttainmentBar shows the aim only (Policy III.13).
   - G9 check: confirm the backend does not filter Spotify tracks by audio features. That would be analysis of Spotify Content; it is UNVERIFIED.
3. **`targetBpm` is null on heart and Live sets** (RA-56). The tempo is never next to heart wording. This resolves my draft's near-raw-heart-rate flag; G5 confirms it with the security and regulatory reviews.
4. **The confidence word** comes from the affect engine only. It is never "accurate", "certain" or "precise", and always sits in the frame "It can be wrong" (CMP-086; Play "Health Content and Services": "misleading or potentially harmful").
5. **The Why block, the confidence and the readings line** render only with a current grant and an estimate-shaped set, and fail closed. Ruling 108 makes this match the server: there is no estimate without consent.
6. **The medical lines.** The held `legal.medical.disclaimer` and `legal.medical.consult` are never truncated. Play also requires the store description to say the app "is not a medical device and does not diagnose, treat, cure, or prevent any medical condition". That is a `docs/store/**` row, owner (c).
7. **The Health Connect link** is shown when Health Connect data shaped the set (CMP-070, SETTLED). Health Connect is never called "live".
8. **`setAimsStore`** is memory only, cleared on logout, on Spotify disconnect and on a new set (Terms IV.3.2).

## MUST NOT
- A caption (DEC-061 OPEN), a state name, a coverage or confidence number, inferred magnitudes, Garmin credit, or a TrajectoryFigure.
- Scalar aims on a set shaped by readings.

## Findings
- **CA-B2-13:** none new for P4. CMP-008 is already listed.
- **Fork P4-B, option C:** COMPLIANT from the compliance side.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Item and link-back | HALT CMP-008 (MB-201) |
| Aims | COMPLIANT under MUST 2, with the G9 backend check UNVERIFIED |
| Confidence, Why and readings | HALT CMP-086 until G5 freezes the R copy |
| Health Connect link | COMPLIANT |
| Medical and AI lines | COMPLIANT (held) |

HALTs for `gates.json`: CMP-008, CMP-086.
=== END P4 brief-compliance ===

=== BEGIN P7 brief-compliance ===
# P7 Body — G1 compliance brief (B2, wave 1)
Input SHA `4bc06ef61f4541815983d8ce86d555785bf6bfb3`.

## External surfaces
- GET `/api/pulse/state` (gated by C-P7-1).
- Health Connect reads and record origins (C-P7-3).
- Live BLE heart rate shown on the phone only (ruling 109).
- Garmin, lab fixture only: "Garmin" as text and "Body Battery™".
- The strip.
- The held AI and medical lines.

## MUST
1. **Numbers and the headline need a current grant**, enforced on the server (C-P7-1, `requireConsent`) and failing closed on the client.
2. **Watch values are owner-only numbers** (ruling 109, ADR-0019 planned).
3. **Readiness is dropped** (BE-013).
4. **Garmin rows stay hidden in app builds** until a `garminLinked` fact exists (X10).
5. **The lab Garmin fixture:**
   - the text attribution "Garmin" sits beside or beneath the section heading, above the fold at font 2.0;
   - "Body Battery™" is exact;
   - no Garmin logo (DEC-194 item 60).
6. **The source line** names "via Health Connect", plus the origin app only for categories this phone read. A package ID is never shown, and there is never a "from" clause on BLE rows.
7. **Health Connect actions.** The app-permissions link is shown when a Health Connect source exists (CMP-070). The insufficient-access state is named (CMP-071). Health Connect data is "personal and sensitive user data" (Play "Health Content and Services"), so nothing is logged or persisted.
8. **Consent and integrations actions** are reservedPlaces until P5 and P6 exist. There is no dead-end action.
9. **The headline words** come from a closed `Map` keyed from `affect`. No clinical or stress-domain wording, with a G5 copy check (CMP-086).

## MUST NOT
- Drift or alerts, confidence or coverage numbers, value colour, gauges, SpO₂, respiration or stress.
- Pull-to-refresh.
- "Not shared by your watch" or a Garmin prompt to a non-Garmin user.
- `QUERY_ALL_PACKAGES` or `<queries>`.

## Findings
- **CA-B2-10 (P2, NEEDS CHANGE, spec).** The spec says origins are "labelled through PackageManager". Charter C-P7-3 says "a closed client table of known apps". Align the spec on the charter's table:
  - The Play Permissions policy restricts `QUERY_ALL_PACKAGES`. That clause was not re-fetched today, so it is UNVERIFIED.
  - On Android 11 and later, a label lookup without package visibility fails. An unknown app therefore gives "via Health Connect".
  - P7-C option C stays limited to the lab and the Israel stage.
- **CA-B2-11 (P3, NEEDS CHANGE, spec).** The R key `body.garmin.readiness` ("held for later") contradicts "Readiness dropped" (BE-013). Remove it.
- **CA-B2-12 (P1, UNVERIFIED, binds at the cutover).**
  - The charter's "the Garmin device model cannot be drawn" may conflict with the Garmin API Brand Guidelines. A secondary snippet says the device model is shown when the API supplies it, and Garmin is named otherwise.
  - Read the official PDF, https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf, before any Garmin row leaves the lab. That reading is the Garmin pre-clearance at G5.
  - Reports of a Garmin developer API pause (September 2026, secondary) bear on BE-030 and BE-031.
- **CA-B2-13 (P2, ledger).** CMP-008 is added via the strip on P7.
- **CA-B2-14 (cross-batch to B3, P5).** Ruling 115 puts the AI line in the health-consent hash. If P5 uses the shared `legal.aiDisclosure.short`, any edit to it for P2, P4 or P7 forces re-consent. P5 should hash a versioned copy of its own.

## Verdict per surface @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
| Surface | Verdict |
|---|---|
| Grant gate | COMPLIANT as chartered (C-P7-1 owed before any non-owner build) |
| Health Connect source and links | NEEDS CHANGE (CA-B2-10) |
| Garmin | NEEDS CHANGE (CA-B2-11) + UNVERIFIED (CA-B2-12); app builds hide it |
| Headline and claims | HALT CMP-086 until G5 |
| Strip | HALT CMP-008 |

HALTs for `gates.json`: CMP-086, CMP-008 (strip).
=== END P7 brief-compliance ===

## TASKS rows to file (scribe; next free IDs)
1. P0: CA-B2-01, H-B2-1 widened; the DEC-039 record quotes Policy III.13 and III.14 and Terms IV.2.1.
2. P1: CA-B2-02, ruling 109's scope against `request_heart_playlist`.
3. P1: CA-B2-03, grant conditions in P2's spec.
4. P1: CA-B2-09, widen J11 to `src/app/**`, `src/playback/**`, `src/pages/P3/**`, `src/pages/P4/**` and the F10 media components (owner (a)).
5. P1: CA-B2-12, read the Garmin PDF.
6. P2: CA-B2-05, measure the logo's visible width and exclusion zone, with the X5 SHA-256.
7. P2: CA-B2-06, App Link landing when Spotify is installed.
8. P2: CA-B2-10, the origin table in P7's spec.
9. P3: CA-B2-11, remove `body.garmin.readiness`.
10. P3: CA-B2-14, P5's hashed AI line.
11. P3: re-verify dates for CMP-008, CMP-022, CMP-086 and CMP-138.
12. P2: the Play store description's non-medical-device line in `docs/store/**`.
13. Carried from the 11-24 draft and still open: P0 CMP-008 closure route; P1 forward `playbackRestrictions`; P1 Garmin-linked wire fact; P2 schedule ARCH-012 D.

Files relied on:
- `docs/design-v2/registry/CMP-008.md`, `docs/design-v2/registry/CMP-022.md`, `docs/design-v2/registry/CMP-086.md`, `docs/design-v2/registry/CMP-138.md`
- `mobile/KokonadaHealth/src/net/socketClient.ts`, `mobile/KokonadaHealth/src/experience/player/SpotifyAttribution.tsx`
- `Kokonada-private/design-v2/B2_round1/architect_G0_at_4bc06ef.txt`, `Kokonada-private/design-v2/B2_round1/designer_G0_G4_at_4bc06ef.txt`
- `Kokonada-private/design-v2/B2_PK_compliance_G1_2026-11-24.md`
- `Kokonada-private/design-v2/rulings/owner-rulings-2026-11-24-age-step.md` (Rounds 25 and 26)

Sources:
- [Spotify Developer Policy](https://developer.spotify.com/policy)
- [Spotify Developer Terms](https://developer.spotify.com/terms)
- [Spotify Design Guidelines](https://developer.spotify.com/documentation/design)
- [Google Play Health Content and Services](https://support.google.com/googleplay/android-developer/answer/16679511)
- [Garmin API Brand Guidelines page](https://developer.garmin.com/brand-guidelines/api-brand-guidelines/)
- [Garmin API Brand Guidelines PDF](https://developer.garmin.com/downloads/brand/Garmin-Developer-API-Brand-Guidelines.pdf)
- [Garmin brand attribution requirement (secondary)](https://docs.tryterra.co/faq/help-topics/data-api-sdk/account-config-environments-and-going-live/garmin-brand-attribution-requirement)
- [Garmin developer API pause report (secondary)](https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/)

VERDICT: BLOCK @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3
