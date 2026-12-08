# P3 charter: Playing, Up Next and the now-playing strip (B2, G0)

Input SHA (dispatch): `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. Also read main `97549f6` and `wip/v2-hero-lab` `8bf78e9d684dc708b7a226cc2a565fd7870cace9`. Line references follow P2's rule. D: `docs/design-v2/pages/B2/P3/`. (R2) Main is now at `5d36d02`.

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
  - (R2, P3-B C; items 117 and 122) `.../playbackEvents.ts` is struck; no v1 build models or emits a listening event.
  - (R2, RA-98) `.../coverFailure.ts` (pure) is added.

**SHARED BASE:** B2 §0.5, plus:
- (planned) `mobile/KokonadaHealth/src/app/ports/playback.ts`, `mobile/KokonadaHealth/src/playback/model/types.ts`, `.../availabilityKeys.ts`, `.../positionClock.ts`.
- F10 G8-6, planned, under `mobile/KokonadaHealth/src/design/v2/components/`: `CoverArt/CoverArt.tsx`, `AttributionSlot/AttributionSlot.tsx`, `AttributionSlot/manifest.ts`, `LinkBack/LinkBack.tsx`, `TrackMeta/TrackMeta.tsx`, `TrackRow/TrackRow.tsx`, `Transport/Transport.tsx`, `ProgressTrack/ProgressTrack.tsx`, `SourceTag/SourceTag.tsx`, `NowPlayingStrip/NowPlayingStrip.tsx` (StripBinding's closure).
- Also planned: `Sheet/Sheet.tsx`, `IconButton/IconButton.tsx`, `Button/Button.tsx`, `Heading/Heading.tsx`, `InlineNotice/InlineNotice.tsx`, `EmptyState/EmptyState.tsx`, `ProgressText/ProgressText.tsx`, `Icon/Icon.tsx`.
- `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_White.png`, `mobile/KokonadaHealth/assets/brand/spotify/Spotify_Full_Logo_RGB_Black.png`. Provenance hashes go in `manifest.ts` (compliance X5).

## 2. PlaybackPort (provider-neutral, QA-134)
As in the draft, plus:
- `NowPlayingView.restrictions: {next, previous, toggle: boolean}` (P3-F);
  - (r3, E-P3-4) `next` maps from the SDK's skip-next and `previous` from its skip-prev. `toggle` is false unless the SDK version C-P3-5 pins exposes a pause or play restriction; that field is not verified in the repo. Until then the spec's restricted play/pause case is lab-only.
- `cover: {uri}|'retrying'|'none'` (RA-71);
- `position: … | null`, clamped (RA-79);
- `itemWebUrl` for the title and cover link (DEC-193).
- (R2, RA-98) `coverFailed: {uri, reason} | null`, plus `retryCover()`. Retry re-runs the resolver and never resumes playback on its own.
- (R2, RA-101) `openStoreListing()`, item-free, for the notInstalled notice and the no-set EmptyState.
  - (r3, build note) It is the only store action a page calls, on P2 and on P3. Only the Spotify adapter imports C-P3-1's `openSpotifyStoreListingAlone()`.
- (r3, E-P3-3) `moreLikeThis: {available: boolean; request(): void}`. The adapter owns RA-78's byte-equal intent check and the single-flight, and delegates `request()` to SessionPort's commit path, so the item-119 gate (P2's C-P2-3) covers it. The page never imports SessionPort, and no adapter emits `request_playlist` on its own.
- (r3, build note) The no-provider adapter's view carries `provider: 'none'`. SourceTag `provider.beta` renders only on the Spotify adapter's view; the page never infers the provider.

The no-provider adapter returns `noProvider` and an empty set (CMP-001). It is the tester path in policy v1 (item 34).

## 3. CONTRACT paths
Test-first and additive; each v1 file goes to main in its own PR.
- **C-P3-1** (J11, J2). Files: `mobile/KokonadaHealth/src/experience/player/spotifyController.ts`, `.../spotifyRemoteAdapter.ts`, and their tests.
  - (RA-53) Interactivity is a controller policy dependency: on by default for v1, off in v2. Only `signIn()` passes a one-shot interactive request, and it never joins a non-interactive connect in flight.
  - (RA-72) `notInstalled` comes from the install probe (`spotifyLinkBack.ts:14`, 4bc06ef). The controller exposes a reason channel.
  - Tests drive the real controller over `installSpotifyFake`.
  - (R2, RA-101; fork P3-H A) `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts` gains one additive export, `openSpotifyStoreListingAlone()`.
    - It opens exactly `market://details?id=com.spotify.music`, then falls back to the Play web listing, with no parameters (item 111).
    - The item-bound `openSpotifyStoreListing` (`:73-74`, 4bc06ef) and its null pin (`spotifyLinkBack.test.ts:24-30`) stay unchanged.
    - Pin: `shadow.storeListingNoItem.test.ts`.
- **C-P3-2** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/playbackOrchestrator.ts` and its test, and (r3, RA-120) `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts` (wiring: removing `fireHaptic('success')` at `:69`, 4bc06ef). It lands on day 0, beside C-P2-1 (P2 §11).
  - `autoContinue` is false in v2 (CMP-034).
  - (r3, E-P3-3) Every `requestMore` is gated on `autoContinue` (`playbackOrchestrator.ts:403-407` at 4bc06ef calls `this.socket.requestPlaylist()` directly). So its two end-of-queue calls (`:261`, `:300`) never fire in v2. P2's C-P2-3 pin table carries the {More, end-of-queue} rows: 0 start packets while a withdrawal is owed.
  - (RA-54) A push the conductor may not play is never loaded.
  - (RA-89) `isPlaying` comes from the command's result.
  - (RA-55) No haptic on a biometric `playlist_ready` (`playbackServices.ts`, wiring). (R2, P2-I A) No haptic on any `playlist_ready`.
- **C-P3-3** (J2). Files: `mobile/KokonadaHealth/src/experience/playback/nowPlayingStore.ts`, `.../coverArtResolver.ts`, `playbackServices.ts` (wiring), and tests.
  - Position, duration and a monotonic `positionAt`.
  - (RA-71) The cover gets a bounded, jittered retry and `coverStatus`. The terminal state after the cap is ruled by compliance at G5.
    - (R2, compliance P3 MUST 6) Ruled at G1: playback pauses with a reason and a user Retry, and art is resolved again before play resumes. A placeholder on the strip while paused is compliant.
  - (R2, RA-98; fork P3-G A) One owner decides the pause: the Spotify adapter, through the pure `coverFailureCommand`. It pauses only when:
    - the failure is for the URI now playing;
    - that URI is in Kokonada's queue;
    - it is playing;
    - and no pause was sent for this failure.
    - It never pauses a foreign track, the next track after an auto-advance, or twice from the strip and P3. The resolver runs on every PlayerState (4bc06ef `playbackServices.ts:49-54`).
    - Pin: `shadow.coverFailure.test.ts`.
  - (r3, RA-118) `positionClock` stops on blur, under P4's modal, and with the app in the background (QA-018, QA-131). Pin: `shadow.positionClock`, with 0 clock callbacks in each of the three.
- **C-P3-4** (J3, J13; T8 additive client emitter). Files: `mobile/KokonadaHealth/src/net/playlistReady.ts`, its test, `src/net/socketClient.ts` (`emitPlaybackEvent`; never buffered, RA-86).
  - (R2, items 117 and 122; CA-B2-01; P3-B C) Revised: no `emitPlaybackEvent` and no T8 change. Files: `mobile/KokonadaHealth/src/net/playlistReady.ts` and its test (J3, J13).
  - The parser reads the committed backend fixture `backend/tests/fixtures/playlistReady.v2.json`. Compare only; it writes under a flag CI never sets (RA-75).
  - `playbackEvents.ts`: `complete` only within `END_EPSILON` of the end (RA-70); nothing for a foreign track. (R2) Struck, and deferred to the future provider's batch. Its TASKS row carries RA-70, item 110's skip point (the last observed position, `null` when unknown) and regulatory P3-M3 as acceptance criteria.
  - (H-B2-1) No emit from `spotifyPlaybackAdapter` until DEC-039 is ruled and BE-061 lands. A static test pins this. (R2, item 117) This becomes permanent for Spotify:
    - no client module in any v1 build emits `playback_event` or `track_skipped`;
    - the Spotify player never emits one;
    - `shadow.b2Closures` pins it.
    - BE-061's disconnect purge still lands (Terms V.8).
- **C-P3-5** (new; J6, J11, J2; compliance X4). Files: `mobile/KokonadaHealth/modules/spotify-remote/android/src/main/java/com/kokonada/spotifyremote/SpotifyRemoteModule.kt`, `spotifyRemoteAdapter.ts`, and tests. Forward `playbackRestrictions` as one additive event field. (r3, E-P3-4) Its first test asserts the SDK's real field names at the pinned SDK version.
- **Pinned:** `spotifyContentLink.ts`; `spotifyLinkBack.ts` (`foregroundSpotify :26`, `openSpotifyWebPage :51`, `openSpotifyStoreListing :73`, 4bc06ef); `upNextGate.ts` (v1 stays hidden until the cutover); `backend/app/agents/runtime/learning/playbackEvent.js`. (R2) `spotifyLinkBack.ts` takes only C-P3-1's additive export.

## 4. Where each displayed field comes from
| Field | Source |
|---|---|
| Cover | `nowPlaying().cover`, paired with its URI. CoverArt, `radius.art` 4/8, never cropped, covered or animated. ♪ only while `retrying`. Tapping it opens `itemWebUrl` (DEC-193). (R2, CA-B2-06) G11P checks that it lands in the Spotify app when Spotify is installed. If it opens a browser, the installed branch uses `spotify:track:<id>` for the title and the cover |
| Title, artist | provider metadata in full, bidi-isolated. The title links to `itemWebUrl` |
| Attribution | AttributionSlot: the full logo ≥ 70 dp, clear space, on a solid token plate. (r3, CA-B2-19) In Up Next it sits on the header or on the now-playing row; on the row, that row is pinned above the scrolling TrackRows. Spotify metadata is never in view without the attribution (Policy II.4.1). (R2, CA-B2-05) The visible mark is measured at ≥ 70 dp, with the exclusion zone at half the icon's own height, at G11e. The X5 SHA-256 goes in `manifest.ts` |
| Link-back | installed: OPEN SPOTIFY (G1 picks among DEC-053's), foregrounding the exact item. Not installed: GET SPOTIFY FREE, opening the store listing (DEC-193) through `PlaybackPort.openStoreListing()` (r3, build note). Rendered only after the probe, re-probed on foreground (MB-070) |
| Transport | `transportModel` with restrictions: a restricted control is not displayed. Glyphs are never mirrored. Hide and say why; never disabled. (R2, RA-104) Hidden means also out of the accessibility tree (`importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, `pointerEvents="none"`), with one `playing.restricted.*` line (N) |
| Progress | ProgressTrack (read-only, linear) plus "m:ss of m:ss" through ICU. Feeds nothing visual |
| Up Next | TrackRows for Spotify-track URIs only (RA-77), each with its own LinkBack. Jump only on a playable row |
| More like this | (r3, E-P3-3) `PlaybackPort.moreLikeThis`: offered only while `available` (the adapter's byte-equal intent check, single-flight, RA-78); otherwise it routes to P2. `request()` runs SessionPort's commit path, so the item-119 gate applies |
| Why this music | a Link to `P4.receipt {trackId}` |
| Availability | `provider.*` shared with P2, plus SourceTag `provider.beta`. (R2, RB2-P3-3) At G5 the wording must be true of policy v1, where only the owner's existing link plays (item 34). (r3, build note) `provider.beta` renders only from the Spotify adapter's view; the no-provider view carries `provider: 'none'` |
| (R2, RA-98) Cover failed | (r3, E-P3-5, RA-119) the reason line `playing.coverFailed.body` (N) plus Retry, `playing.coverFailed.retry`; on the strip, `strip.coverFailed`. A pause only per `coverFailureCommand` |
| Strip (StripBinding) | cover, title and artist (truncation allowed; the tap opens P3), attribution, its own LinkBack. Single-flight navigate (RA-92). (R2, CA-B2-04) Row 1 opening P3 is compliant, because row 2 carries the LinkBack |

## 5. States
- playing · paused · connecting · cover retrying · cover terminal · foreign (no transport, no metadata).
- disconnected with Reconnect · notInstalled · needsSignIn · noProvider (an action to `P6.integrations`). (R2, RA-101) notInstalled with no set uses the item-free store listing.
- nothing playing · end of set (More like this) · pushed Live set in the foreground (≤ 150 ms visual crossfade, a rate-limited announcement) · restricted controls.
- Up Next open or closed · notice slot (P1).
- The strip: absent · on tabs · on pushed and modal screens.
- Both faces, 2.0, LTR and RTL, 320 dp, ≥ 600 dp, still, low.
- (R2, RA-98) A cover failure on a foreign track: no pause.

## 6. Permissions, providers, ADRs
- OS permissions and consent: none.
- No AI line while P3 shows no state word and no receipt line (QA-126).
- **Providers:** Spotify, temporary (DEC-042 and CMP-033 are NEEDS OWNER), and the backend.
- **Outbound:** `spotify:track:<id>`, `https://open.spotify.com/track/<id>`, `market://details?id=com.spotify.music`, and the Play web listing. No token, no query (DAN-041, OQ-4). (R2, item 111) This is now ruled. The byte-equal URI test pins it.
- **No deep link in, exported activity or export.**
- **ADR-0005 and ADR-0013:** nothing displayed on P3.
- **G9:** security-auditor and compliance-auditor (X9: J11 does not cover `src/app/**`, `src/playback/**` or `src/pages/P3/**`, so `gates.json` names compliance at G5, G9 and G12). (R2, CA-B2-09) This also covers `src/net/playlistReady.ts` and the F10 media components. The J11 widening is a TASKS row for the owner, class (a).

## 7. Copy
- **N:** `playing.*` (no health, mood or effect words). Covers transport accessibility, position, Up Next, why, empty, end of set, more, foreign, disconnected, reconnect, cover retrying. (R2) Plus `playing.restricted.*` and (r3, E-P3-5) `playing.coverFailed.body|retry` and `strip.coverFailed`. `playing.restricted.body` stays as the key.
- **Compliance words:** `provider.beta`.
- **Locked English:** the link-back labels and "Spotify".
- **Back:** pops; the sheet closes first.
- **Analytics:** none.

## 8. Cannot be drawn
Seek, Up Next covers, captions, track features, the DEC-092 split, the media notification, auto-continue, offline playback, visuals synced to the music, YouTube, and the final provider. (R2, items 117 and 122) Also any listening-event learning.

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
- (R2) P3-18 GET SPOTIFY FREE with no set ★ (RA-101)
- (R2) P3-19 restricted controls under TalkBack (RA-104)
- (R2) The spec's capture IDs govern at G4.

The attribution bounds are measured at G11e (RA). G11P: the real cover and its retry; the exact-item link-back; a skip from the notification; the leak loop.

(R2) Updates to that list:
- G11P adds the App Link landing (CA-B2-06) and a cover cap reached on a foreign track with no pause (RA-98).
- "A skip from the notification" now checks that nothing is emitted.
- Cutover G11e: on an AVD without Spotify, GET SPOTIFY FREE from a set and from the no-set EmptyState opens exactly the Play listing, read from the ActivityManager START line.

## 10. Forks
All are the orchestrator's.

| Fork | Options | Recommendation |
|---|---|---|
| P3-A seam home | A. pages import the runtime; B. ports and adapters (§0.2); C. P3 owns the model | **B** |
| P3-B listening events | A. both events; B. `playback_event` only; C. `track_skipped` only | **B, built pure and not emitted until H-B2-1 clears.** OQ-3 decides the scope. (R2, items 117 and 122) Replaced by the table below |
| P3-C field on P3 | ground / still / live | **ground** |
| P3-D end of queue | auto / person-started | **person-started** |
| P3-E Up Next | re-enable with per-row LinkBack / hide | **re-enable** (RA-77 rule) |
| P3-F restrictions (new) | A. forward native `playbackRestrictions` (C-P3-5, J6); B. infer them from command failures (shows controls that fail); C. never hide | **A.** Blast radius: the native module, the adapter and NowPlayingView; additive; reversible |

(R2) **P3-B revised: listening events in v1.**

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| A. Build the pure model and the emitter now, with no caller | ready for a provider | `playbackEvents.ts`, `socketClient.ts` (J3, T8) | a dead wire contract | high | a future edit wires it to Spotify (III.13, III.14) |
| B. Build the pure model only | the contract is documented in tests | `src/playback/model/` | dead code for custodian | high | drift from the future provider's real events |
| **C. Neither; a TASKS row for the future provider's batch carries RA-70, item 110's skip point and P3-M3; the static guard bans any listening-event emit in v1** | nothing to keep in sync | none | none | high | none in v1 |

Recommend **C**.

(R2) **P3-G. Who pauses on a cover failure** (RA-98).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. One pure `coverFailureCommand` in the adapter** | at most one pause, own track only | `src/playback/model/coverFailure.ts`, adapter | none | high | none known |
| B. Each surface pauses | simple | strip, P3 | a duplicated rule | high | double pause; pausing the person's own Spotify music |
| C. Never pause; placeholder only | no control taken | resolver | conflicts with compliance's terminal state | high | art missing while playing |

Recommend **A**.

(R2) **P3-H. GET SPOTIFY FREE with no item** (RA-101).

| Option | Impact | Blast radius | Debt | Reversible | Failure mode |
|---|---|---|---|---|---|
| **A. An additive item-free export in `spotifyLinkBack.ts` (J11)** | the store action is always live | `spotifyLinkBack.ts` plus a test | none | high | none; the URL is fixed |
| B. Route a notInstalled with no item to `P6.integrations` | no v1 file edit | P2 and P3 notices | a detour | high | not the store, against the guideline |
| C. Change the item-bound function | one function | its null pin is retired | a retired pin | medium | an unlinkable item silently opens the store |

Recommend **A**.
