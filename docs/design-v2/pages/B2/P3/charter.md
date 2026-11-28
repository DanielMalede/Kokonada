# P3 charter: Playing, Up Next and the now-playing strip (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `wip/v2-hero-lab` `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Line references follow P2's rule. D: `docs/design-v2/pages/B2/P3/`.

## 0. Common rules
B1 P1 §0 and B2 §0 (`docs/design-v2/pages/B2/P2/charter.md` §0), by reference.

## 1. Page
**ONE JOB:** the designer names it.

**Page entry:** `mobile/KokonadaHealth/src/pages/P3/PlayingPage.tsx`. Route `P3.playing`, pushed group, `showsNowPlaying:true`.

**PAGE SLICE:**
- `mobile/KokonadaHealth/src/pages/P3/PlayingPage.tsx`, `.../route.ts`, `.../UpNextSheet.tsx`, `.../model/transportModel.ts`, `.../model/upNextModel.ts`, `.../copy/keys.ts`, `.../__tests__/`.
- (P1-L B: B2 owns the strip's content, tap and link-back) (planned) `mobile/KokonadaHealth/src/app/nowPlaying/StripBinding.tsx`, bound to `ShellPorts.nowPlaying.Strip`, with its test.
- Lab: `mobile/KokonadaHealth/src/design/lab/pages/P3/scenes.tsx`, `.../fakePlaybackPort.ts`. Synthetic art only.
- **The playback seam** (P3-L writes it; reviewed with P3; in no page slice except where the page imports it): `src/app/ports/playback.ts`, `src/app/adapters/spotifyPlaybackAdapter.ts`, `src/app/adapters/noProviderPlaybackAdapter.ts`, `src/net/playlistReady.ts`, `src/playback/model/types.ts`, `.../positionClock.ts`, `.../playbackEvents.ts`, `.../availabilityKeys.ts`. All planned, under `mobile/KokonadaHealth/`, each with tests.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `mobile/KokonadaHealth/src/app/ports/playback.ts`, `mobile/KokonadaHealth/src/playback/model/types.ts`, `.../availabilityKeys.ts`, `.../positionClock.ts`.
- F10 G8-6, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `CoverArt/CoverArt.tsx`, `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `TrackRow/TrackRow.tsx`, `Transport/Transport.tsx`, `ProgressTrack/ProgressTrack.tsx`, `SourceTag/SourceTag.tsx`, `NowPlayingStrip/NowPlayingStrip.tsx` (StripBinding's closure).
- Also planned: `Sheet/Sheet.tsx`, `IconButton/IconButton.tsx`, `Button/Button.tsx`, `Heading/Heading.tsx`, `InlineNotice/InlineNotice.tsx`, `EmptyState/EmptyState.tsx`, `ProgressText/ProgressText.tsx`, `Icon/Icon.tsx`.
- `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_White.png`, `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png`. Provenance hashes go in `manifest.ts` (compliance X5).

## 2. PlaybackPort (provider-neutral, QA-134)
As in the draft, plus:
- `NowPlayingView.restrictions: {next, previous, toggle: boolean}` (P3-F);
- `cover: {uri}|'retrying'|'none'` (RA-71);
- `position: … | null`, clamped (RA-79);
- `itemWebUrl` for the title and cover link (DEC-193).

The no-provider adapter returns `noProvider` and an empty set (CMP-001). It is the tester path in policy v1 (item 34).

## 3. CONTRACT paths
Test-first and additive; each v1 file goes to main in its own PR.
- **C-P3-1** (J11, J2). Files: `mobile/KokonadaHealth/src/experience/player/spotifyController.ts`, `.../spotifyRemoteAdapter.ts`, and their tests.
  - (RA-53) Interactivity is a controller policy dependency: on by default for v1, off in v2. Only `signIn()` passes a one-shot interactive request, and it never joins a non-interactive connect in flight.
  - (RA-72) `notInstalled` comes from the install probe (`spotifyLinkBack.ts:14`, 4bc06ef). The controller exposes a reason channel.
  - Tests drive the real controller over `installSpotifyFake`.
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test.
  - `autoContinue` is false in v2 (CMP-034).
  - (RA-54) A push the conductor may not play is never loaded.
  - (RA-89) `isPlaying` comes from the command's result.
  - (RA-55) No haptic on a biometric `playlist_ready` (`playbackServices.ts`, wiring).
- **C-P3-3** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/nowPlayingStore.ts`, `.../coverArtResolver.ts`, `playbackServices.ts` (wiring), and tests.
  - Position, duration and a monotonic `positionAt`.
  - (RA-71) The cover gets a bounded, jittered retry and `coverStatus`. The terminal state after the cap is ruled by compliance at G5.
- **C-P3-4** (J3, J13; T8 additive client emitter). Files: `mobile/KokonadaHealth/src/net/playlistReady.ts`, its test, `src/net/socketClient.ts` (`emitPlaybackEvent`; never buffered, RA-86).
  - The parser reads the committed backend fixture `backend/tests/fixtures/playlistReady.v2.json`. Compare only; it writes under a flag CI never sets (RA-75).
  - `playbackEvents.ts`: `complete` only within `END_EPSILON` of the end (RA-70); nothing for a foreign track.
  - (H-B2-1) No emit from `spotifyPlaybackAdapter` until DEC-039 is ruled and BE-061 lands. A static test pins this.
- **C-P3-5** (new; J6, J11, J2; compliance X4). Files: `mobile/KokonadaHealth/modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt`, `spotifyRemoteAdapter.ts`, and tests. Forward `playbackRestrictions` as one additive event field.
- **Pinned:** `spotifyContentLink.ts`; `spotifyLinkBack.ts` (`foregroundSpotify :26`, `openSpotifyWebPage :51`, `openSpotifyStoreListing :73`, 4bc06ef); `upNextGate.ts` (v1 stays hidden until the cutover); `backend/app/agents/runtime/learning/playbackEvent.js`.

## 4. Where each displayed field comes from
| Field | Source |
|---|---|
| Cover | `nowPlaying().cover`, paired with its URI. CoverArt, `radius.art` 4/8, never cropped, covered or animated. ♪ only while `retrying`. Tapping it opens `itemWebUrl` (DEC-193) |
| Title, artist | provider metadata in full, bidi-isolated. The title links to `itemWebUrl` |
| Attribution | AttributionSlot: the full logo ≥ 70 dp, clear space, on a solid token plate. Also in the Up Next header |
| Link-back | installed: OPEN SPOTIFY (G1 picks among DEC-053's), foregrounding the exact item. Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193). Rendered only after the probe, re-probed on foreground (MB-070) |
| Transport | `transportModel` with restrictions: a restricted control is not displayed. Glyphs are never mirrored. Hide and say why; never disabled |
| Progress | ProgressTrack (read-only, linear) plus "m:ss of m:ss" through ICU. Feeds nothing visual |
| Up Next | TrackRows for Spotify-track URIs only (RA-77), each with its own LinkBack. Jump only on a playable row |
| More like this | offered only while the cold lane holds the set's intent byte-equal, single-flight (RA-78); otherwise it routes to P2 |
| Why this music | a Link to `P4.receipt {trackId}` |
| Availability | `provider.*` shared with P2, plus SourceTag `provider.beta` |
| Strip (StripBinding) | cover, title and artist (truncation allowed; the tap opens P3), attribution, its own LinkBack. Single-flight navigate (RA-92) |

## 5. States
- playing · paused · connecting · cover retrying · cover terminal · foreign (no transport, no metadata).
- disconnected with Reconnect · notInstalled · needsSignIn · noProvider (an action to `P6.integrations`).
- nothing playing · end of set (More like this) · pushed Live set in the foreground (≤ 150 ms visual crossfade, a rate-limited announcement) · restricted controls.
- Up Next open or closed · notice slot (P1).
- The strip: absent · on tabs · on pushed and modal screens.
- Both faces, 2.0, LTR and RTL, 320 dp, ≥ 600 dp, still, low.

## 6. Permissions, providers, ADRs
- OS permissions and consent: none.
- No AI line while P3 shows no state word and no receipt line (QA-126).
- **Providers:** Spotify, temporary (DEC-042 and CMP-033 are NEEDS OWNER), and the backend.
- **Outbound:** `spotify:track:<id>`, `https://open.spotify.com/track/<id>`, `market://details?id=com.spotify.music`, and the Play web listing. No token, no query (DAN-041, OQ-4).
- **No deep link in, exported activity or export.**
- **ADR-0005 and ADR-0013:** nothing displayed on P3.
- **G9:** security-auditor and compliance-auditor (X9: J11 does not cover `src/app/**`, `src/playback/**` or `src/pages/P3/**`, so `gates.json` names compliance at G5, G9 and G12).

## 7. Copy
- **N:** `playing.*` (no health, mood or effect words). Covers transport accessibility, position, Up Next, why, empty, end of set, more, foreign, disconnected, reconnect, cover retrying.
- **Compliance words:** `provider.beta`.
- **Locked English:** the link-back labels and "Spotify".
- **Back:** pops; the sheet closes first.
- **Analytics:** none.

## 8. Cannot be drawn
Seek, Up Next covers, captions, track features, the DEC-092 split, the media notification, auto-continue, offline playback, visuals synced to the music, YouTube, and the final provider.

## 9. Captures
- P3-01 playing ★⊕
- P3-02 paused
- P3-03 connecting
- P3-04 cover retrying ★
- P3-05 foreign
- P3-06 disconnected ★
- P3-07 notInstalled ★
- P3-08 nothing playing
- P3-09 end of set
- P3-10 Up Next ★
- P3-11 long metadata at 2.0 ★
- P3-12 RTL ★
- P3-13 320 dp
- P3-14 ≥ 600 dp
- P3-15 the strip on P2 and P7 ★
- P3-16 restricted controls
- P3-17 cover terminal state

The attribution bounds are measured at G11e (RA). G11P: the real cover and its retry; the exact-item link-back; a skip from the notification; the leak loop.

## 10. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P3-A seam home | A. pages import the runtime; B. ports and adapters (§0.2); C. P3 owns the model | **B** |
| P3-B listening events | A. both events; B. `playback_event` only; C. `track_skipped` only | **B, built pure and not emitted until H-B2-1 clears.** OQ-3 decides the scope |
| P3-C field on P3 | ground / still / live | **ground** |
| P3-D end of queue | auto / person-started | **person-started** |
| P3-E Up Next | re-enable with per-row LinkBack / hide | **re-enable** (RA-77 rule) |
| P3-F restrictions (new) | A. forward native `playbackRestrictions` (C-P3-5, J6); B. infer them from command failures (shows controls that fail); C. never hide | **A.** Blast radius: the native module, the adapter and NowPlayingView; additive; reversible |
