# P3 · Playing and Up Next (spec.md v2, B2, at 4bc06ef61f4541815983d8ce86d555785bf6bfb3)

ONE JOB: Show what is playing (its cover, title and artist, credited to Spotify, with a way to that exact track there) and let the person steer it. Kokonada never plays on its own.

**Base rules**
- B1 §0 applies by reference. Lab scenes live under `src/design/lab/pages/P3/`.
- Capture grammar: P1 §0.
- HALTs (gates.json): CMP-008, CMP-022, CMP-138, and H-B2-1. (R2, rulings 110 and 117; CA-B2-01) H-B2-1 stands for Spotify for good: the Spotify adapter never emits `playback_event` or `track_skipped`, whatever DEC-039 rules. Listening-event learning applies only to a future provider whose terms allow it. (R3, R-P3-2, CA-B2-17) No listening-event model or emitter exists in v1, and `playbackEvents.ts` is struck. The static guard (`shadow.b2Closures`) bans any `playback_event` or `track_skipped` emit.
- Lab data is synthetic only (compliance X6, CMP-037).
- (R2, ruling 111) No link carries a tracking parameter, a query string or a referrer. P3-23 pins exact equality.

## 1. Composition
- **Ground only.** The one light is the cover, which is someone else's art. There is no field (two lights would clash).
- Ink everything else. Details are start-aligned under the cover. Transport sits on the centre axis. Actions sit low.
- P3 is pushed and sets `showsNowPlaying: true` (R3, R-P3-1: in P1's contract the strip is hidden when the flag is set), so no strip shows: the page itself is the now-playing view. The composition-root strip test pins it.

## 2. Layout at 360 dp (scrolls when it does not fit)
1. TopBar, pushed: back and `playing.title`.
2. `spacing.5` 16.
3. **CoverArt**, side S, centred.
   - Pressable: it opens `https://open.spotify.com/track/<id>` in either install state (DEC-193).
   - Press feedback is the focus ring only.
   - (R2, CA-B2-06) If G11P shows that the web URL opens a browser rather than the installed Spotify app, the installed branch uses `spotify:track:<id>` for the cover and the title too. The not-installed branch keeps the web URL.
4. 24.
5. **TrackMeta:**
   - the title (`type.ui.title`, 2-line reserve, in full, pressable → the same item page, DEC-193);
   - 4, then the artist (`type.ui.body`, `text.secondary`).
   - Both are bidi-isolated and never truncated (CMP-014).
   - Missing metadata or server placeholders show `track.unknownTitle` / `track.unknownArtist` (RA-88).
6. 12.
7. **Attribution row** (min 48): AttributionSlot `.m` (logo height 24, exclusion 12) at the start; LinkBack at the end. (R2, CA-B2-05) The 70 dp floor is measured on the visible mark, and the exclusion zone is half the icon's own visible height.
8. 4.
9. SourceTag `provider.beta` (`type.ui.meta`). (R2, RB2-P3-3) It renders only while the Spotify adapter is the active provider, so a tester on the no-provider path (item 34) never sees it. (R3, build note) The tag renders only on the Spotify adapter; the no-provider adapter's view carries `provider: 'none'`, and the page never infers it.
10. 24.
11. **ProgressTrack:**
    - 4 dp; fill `text.primary`, rest `line.hairline`;
    - elapsed and duration in `ui.label` tabular, LTR;
    - steps at 1 Hz from `positionClock` (QA-131): clamped to [0, duration], extrapolated only while playing (RA-79);
    - an unknown duration gives no bar and no "of";
    - (R3, RA-118; QA-018, QA-131) `positionClock` stops while P3 is blurred, while P4's modal covers it and while the app is in the background: 0 clock callbacks in each.
    - (R2) Compliance confirms that the stepped, read-only readout complies (CMP-016). It has no thumb, no seek, and an accessibility role that is never adjustable.
12. 24.
13. **Transport** (64):
    - previous 48, 24, play/pause 64 (an ink disc), 24, next 48; always LTR; glyphs never mirrored;
    - a restricted control (compliance X4, PlayerRestrictions) keeps its slot at opacity 0, unfocusable and unpressable. (R3, E-P3-4) `next` maps from skip-next and `previous` from skip-prev. `toggle` is restricted only if the SDK version C-P3-5 pins exposes a pause/play flag, so the restricted play/pause case is lab-only until then;
    - (R2, RA-104) it is also out of the accessibility tree (`importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, `pointerEvents="none"`). While at least one control is restricted, the line `playing.restricted.body` (`type.ui.meta`, `text.secondary`, centred) sits 8 below the transport, so the person is told why;
    - `isPlaying` comes from the command's result (RA-89).
14. 24.
15. **Actions row** (48): `playing.why` (text, start) → `P4.receipt{trackId}`; `playing.upNext.open` (text, end).
16. 16 + inset.

**Cover law:**
- S = clamp(min(stage, H_v − R), `cover.min` 200, `cover.max` 360) (planned tokens).
- R = 440 at font 1.0. S is computed once per window, so a long title never resizes the art.
- Predictions: [360×800 → 256; 412×915 → 360; 320×640 → 200, scrolls].

**Landscape at ≥ 600 dp:** two panes 48 apart (cover at the start, details pane at most 400 at the end), with `radius.art.large` 8.

## 3. States

| State | Shown |
|---|---|
| playing / paused | the glyph swaps instantly; nothing else changes |
| connecting | the placeholder until the art resolves; after 400 ms, ProgressText `playing.connecting` in the transport slot |
| cover retrying | the `media.note` placeholder on bounded, jittered backoff (RA-71, QA-129) |
| cover failed (the retry cap) | playback paused; the transport slot becomes an InlineNotice `playing.coverFailed.body` with the action `playing.coverFailed.retry` (compliance terminal state; G5 confirms). (R2, RA-98) One owner, the adapter, decides through a pure `coverFailureCommand`: a pause goes out only when the failure is for the URI now playing, that URI is in Kokonada's queue, it is playing, and no pause was sent for this failure yet. Retry re-runs the resolver and never resumes on its own. A foreign track, or a failure that lands after an advance, gets no pause. |
| track change, or a Live set | atomic in one frame for art, title, artist and links; text crossfades ≤ 150 ms; `playing.trackChanged.a11y` (rate-limited) |
| a pushed set the conductor may not play | never loaded (RA-54); nothing changes on P3 |
| foreign | EmptyState `playing.foreign.*` with `playing.empty.action` → P2; no transport (QA-104) |
| disconnected | the last item kept; InlineNotice `playing.disconnected.body` with `playing.reconnect` (non-interactive connect, RA-53) |
| notInstalled (install probe, RA-72) | with a set: the item, no cover, LinkBack GET SPOTIFY FREE → store listing (DEC-193); without a set: EmptyState `playing.notInstalled.body` with the same action. (R2, RA-101) Without a set, the action opens exactly `market://details?id=com.spotify.music`, then the Play web page. The page calls `PlaybackPort.openStoreListing()`, and only the adapter imports C-P3-1's `openSpotifyStoreListingAlone()` (R3, build note). |
| needsSignIn | EmptyState `playing.needsSignIn.body` with `playing.signIn` (the only interactive authorize) |
| noProvider | EmptyState `playing.noProvider.body` with an action → `P6.integrations` (inert in the lab) |
| nothing playing | EmptyState `playing.empty.title` with an action → P2; zero requests |
| end of set | the last item; `playing.endOfSet.title`, plus `playing.more` (ink) only while the cold lane holds the producing intent byte-equal; otherwise `playing.empty.action` → P2 (RA-78); single-flight |
| end of set, offline | `playing.more.offline`, with no button |
| restricted controls (R2, RA-104) | each restricted control hidden and out of the tree; `playing.restricted.body` below the transport |
| Up Next | the sheet |
| offline | P1's banner; the transport still works |

**Up Next sheet** (`UpNextSheet.tsx`; it fades in place):
1. Header: `playing.upNext.title` and close.
2. A **now-playing row**: cover 48, title and artist, AttributionSlot `.s`, LinkBack. It keeps the cover, metadata and attribution visible inside the overlay (compliance X3; CMP-002). (R3, CA-B2-19) It is pinned above the scrolling TrackRows, so Spotify metadata never sits in view without the attribution (Policy II.4.1, X2). G8 checks it.
3. TrackRows (min 72):
   - only rows whose URI parses as a Spotify track (RA-77);
   - each with its own LinkBack;
   - the text area jumps to the row;
   - at font 1.5 and above, the link moves below the text;
   - no per-row covers.
4. `playing.upNext.empty`.
5. Disconnected: an InlineNotice at the top; rows are not pressable; links still work.

**LinkBack:**
- `ui.label` 500, `text.primary`, underlined, a trailing `link-out` glyph, target at least 48.
- Locked labels (never translated, bidi-isolated):
  - OPEN SPOTIFY → `spotify:track:<id>`;
  - GET SPOTIFY FREE → `market://details?id=com.spotify.music`, then the Play web page.
- It renders only after the install probe and never opens a bare `spotify:`.

## 4. Motion, haptics, RTL
- **Motion:** non-art parts crossfade over respond (150 reduced); art changes in one frame; progress steps at 1 Hz at every tier; sheets fade; button press scale is `cta.pressScale`, never on art.
- **Haptics:** none.
- **RTL:** back and actions mirror; the attribution row mirrors positions; Transport and ProgressTrack stay LTR; metadata and English labels are isolated.

## 5. Accessibility
- **Order:**
  1. back;
  2. title (header);
  3. cover (image link, `playing.cover.a11y`);
  4. title (link), artist;
  5. "Spotify" (image), LinkBack (link), beta;
  6. progress (one node, `playing.position.a11y`, never a live region);
  7. previous, play/pause, next (R2, RA-104: only the unrestricted ones);
  8. (R2, RA-104) `playing.restricted.body`, when shown;
  9. Why this music, Up next.
- **Targets:** 48 and 64; rows 72.
- **Back:** a sheet closes first, then the page pops.

## 6. Copy
**N keys:** as v1 (`playing.title`, transport labels, `playing.cover.a11y`, `coverRetrying.a11y`, `position.a11y`, `connecting`, `trackChanged.a11y`, `liveArrived.a11y`, `empty.*`, `endOfSet.title`, `more`, `more.offline`, `foreign.*`, `disconnected.body`, `reconnect`, `notInstalled.body`, `needsSignIn.body`, `signIn`, `noProvider.*`, `why`, `upNext.*`, `strip.*`, `linkBack.hint.app` "Opens Spotify"), with these changes:

| Key | EN | HE | Budget |
|---|---|---|---|
| linkBack.hint.store (replaces `.web`, DEC-193) | Opens Spotify in the Play Store | פתיחת Spotify בחנות Play | a11y |
| playing.title.hint, playing.cover.hint | Opens this song on the Spotify website | פתיחת השיר באתר של Spotify | a11y |
| playing.coverFailed.body; .retry | The cover didn't load, so playback is paused. · Try again | העטיפה לא נטענה, ולכן הניגון הושהה. · לנסות שוב | 52/52 · 2/3; 12 |
| strip.coverFailed | Paused · cover didn't load | מושהה · העטיפה לא נטענה | 1 line (E1) |
| track.unknownTitle; .unknownArtist | Untitled song · Unknown artist | שיר ללא שם · אמן לא ידוע | 20/20 |
| playing.restricted.body (R2, RA-104; G5 words for compliance; R3, CA-B2-18: restrictions can be account-level, and the line never speaks for Spotify) | Some controls aren't available right now. | חלק מהפקדים לא זמינים כרגע. | 52/52 · 2/3 |

- If CA-B2-06's G11P result moves the installed branch to `spotify:track:<id>`, `playing.title.hint` and `playing.cover.hint` read "Opens this song in Spotify" / "פתיחת השיר ב-Spotify" on that branch (R2).
- **Locked:** OPEN SPOTIFY, GET SPOTIFY FREE, "Spotify".
- **G5 words:** `provider.beta`. (R2, RB2-P3-3 and compliance's advice) PROPOSAL "Playing through Spotify is in testing." (40/40, 1/2); (R3, CA-B2-18) HE "הניגון דרך Spotify נמצא בבדיקה.", with the same subject. It no longer says "for invited testers", which is untrue under item 34, and it does not imply that Spotify runs the beta. It is not T11.
- **No R strings.** P3-M1: no health, mood or effect words.
- **Never drawn:** seek or scrub, Up Next covers, captions, tempo or energy, auto-continue, visuals synced to the music, our own media notification.

## 7. Components
- **F10, planned:** CoverArt, AttributionSlot, LinkBack, TrackMeta, TrackRow, Transport, ProgressTrack, SourceTag, NowPlayingStrip, Sheet, Button, IconButton, InlineNotice, EmptyState, ProgressText, Icon, Announcer.
- **Page:** UpNextSheet, `transportModel.ts`, `upNextModel.ts`.

## 8. Capture list
- **P3-01** playing ★⊕. **P3-02** paused. **P3-03** connecting. **P3-04** retrying ★. **P3-04b** cover failed ★.
- **P3-05** foreign. **P3-06** disconnected ★. **P3-07** notInstalled, with and without a set ★ (R2, RA-101: the no-set action opens exactly the Play listing, read from the START line).
- **P3-08** nothing playing.
- **P3-09** end of set: `more` shown, and `more` replaced by "Go to Session". **P3-10** Up Next with the now-playing row and per-row links ★.
- **P3-11** long metadata at 2.0 ★. **P3-12** RTL ★. **P3-13** 320 dp. **P3-14** ≥ 600 dp, both orientations.
- **P3-15** the strip on P2 and P7, both rows, ★.
- **P3-16** needsSignIn, noProvider. **P3-17** end of set offline.
- **P3-18** track change, atomic. **P3-19** Live arrival, `-D1` and `-LM`. **P3-20** Up Next disconnected.
- **P3-21** attribution bounds, logo width ≥ 70 and exclusion zones at 1.0 and 2.0, on P3, in the sheet and on the strip (layout; an AVD proves it). (R2, CA-B2-05) The visible mark's width and the icon-height exclusion, with the asset's SHA-256 in the manifest.
- **P3-22** art pixels identical over 5 s.
- **P3-23** port command log:
  - zero play commands and zero interactive authorizes unless pressed;
  - **zero `playback_event` and zero `track_skipped`** (H-B2-1; R3, CA-B2-17);
  - the LinkBack, title and cover URIs byte-equal to the expected ones for installed and not installed, with no query string (R2, ruling 111);
  - a restricted control hidden.
- **P3-24** the red synthetic cover against the never-red mask (masked, it passes; unmasked, it fails), with the mask rects in the manifest.
- **P3-25** (R2, RA-104) restricted controls: each restricted case, with the TalkBack log showing no hidden control and the `playing.restricted.body` line, both faces, 2.0, RTL.
- **P3-26** (R2, RA-98) the cover cap reached on a foreign track and after an advance (lab fake): zero pause commands; on Kokonada's own playing track, exactly one.

**G8 (G8-6):** the media components in both faces, at 1.0 and 2.0, in RTL; the strip in every state.

**G8d:** playing, paused, Up Next and end of set at `-D1` and `-L1`; playing at `-D2`.

**G11P:**
- the real cover and its retry;
- the link-back landing on the exact track, and GET SPOTIFY FREE landing on the store listing (Spotify disabled);
- the title and cover opening the item page, and (R2, CA-B2-06) whether, with Spotify installed, they land in the Spotify app; if they open a browser, the installed branch moves to `spotify:track:<id>`;
- coexistence with Spotify's notification;
- a real disconnect and reconnect;
- a foreign track, (R2, RA-98) with the cover cap reached and no pause;
- a skip from the notification (RA-70), with no event emitted (R2, ruling 117);
- the leak loop.
