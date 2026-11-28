## compliance-auditor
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
## regulatory-researcher
# P3 · Playing, Up Next and the strip · G1 brief-regulatory · BRIEFED @ 4bc06ef61f4541815983d8ce86d555785bf6bfb3

B2 common part: the P2 brief §0, incorporated by reference.

## 1. Facts
- **No playback reaches testers in policy v1.** Spotify is dormant (item 34), so testers get `noProvider`. Only the owner's existing link plays.
- **No listening event is emitted by any build in policy v1.** `playback_event` is built pure and not emitted while H-B2-1 stands (charter §0.6, C-P3-4), and the Spotify adapter may not emit until DEC-039 (item 110).
- **The reward lane can learn from heart-rate data** ("the reward can come from the heart-rate slope", `backend/app/services/learning/rewardDispatch.js:30-34`, at 306b746). It has no consent check of its own (my 11-24 row 8, still open).
- **Outbound links:**
  - `spotify:track:<id>`;
  - `https://open.spotify.com/track/<id>`;
  - `market://details?id=com.spotify.music` and the Play web listing.

  No token and no query string (charter §6; item 111).

## 2. MUST
- **P3-M1. No health, mood or effect words in `playing.*`** (A1; Consumer Protection Law s.2).
- **P3-M2. Listening events are a processing activity on the contract basis** (item 110; item 36 for the library). Before any build emits one:
  - a record-of-processing entry (REG-059);
  - the policy describes skip, skip point and natural end;
  - learning from heart-rate data stays on the health row (DEC-190 round 7);
  - learning without a grant is keyed by time and activity only (item 46).
- **P3-M3. What an event may carry:**
  - no event for a foreign track (QA-104);
  - `positionMs` only on a skip (Art. 5(1)(c) at EU grade);
  - `complete` only within `END_EPSILON` of the end (RA-70).
- **P3-M4. No AI line while P3 shows no state word and no receipt line** (QA-126). If either appears, the line comes with it.
- **P3-M5. Nothing plays on its own, and no inferred state drives playback** (CMP-034, REG-017; `autoContinue` false, C-P3-2).
- **P3-M6. Links carry no tracking parameter** (item 111). DEC-193 supersedes DEC-112.

## 3. MUST NOT
- No visual synced to the music or to the heart rate (REG-016).
- No persistence of Spotify content (charter §0.4).

## 4. Findings
- **RB2-P3-1 · Medium · policy text (owner (c) at M4).** Item 110 rules what learning may use, but no v1 build performs it (§1). Policy v1 follows the code (DEC-190 round 6; item 25).
  - Fix: the policy author treats listening-event learning as owner question ש4. Any later switch-on is then a policy-version event.
- **RB2-P3-2 · Medium · backend row (carried, not new).** `rewardDispatch.js:78-130` (306b746) has no consent check of its own.
  - Under item 108, health-derived reward and estimate-keyed buckets must stop for a person without a grant before any non-owner build.
  - Check whether BE-264, BE-028 or BE-094 covers it. If none does, file a row.
- **RB2-P3-3 · Low · A7, for compliance at G5.** `provider.beta` ("Spotify playback is a beta for invited testers.") is not true of policy v1: under item 34 no tester gets Spotify playback.

## 5. OPEN
- **P3-O1. OD-10(3):** is a heart-shaped set played through Spotify a disclosure of health-derived data? Deferred to the Spotify DEC (DAN-135). Item 35 discloses the play command.
- **P3-O2. REG-012 (Art. 50(1)):** P2's line is the notice at the first interaction.

## 6. Strings
- **No R strings.**
- **N:** `playing.*`, under P3-M1.
- **Locked:** OPEN SPOTIFY, GET SPOTIFY FREE, "Spotify".
- **Compliance words:** `provider.beta`.

## 7. Device storage
- None.

## 8. By market
- **Israel:** Consumer Protection Law s.2; the s.11 notice covers listening-event learning when it starts.
- **EU grade:** Art. 6(1)(b) (U10 would settle whether it can carry this).

## 9. HALTs on this page (the compliance-auditor's; for gates.json)
- CMP-008
- CMP-022
- CMP-138
- H-B2-1

## 10. What I am not saying
- I do not say Art. 6(1)(b) carries completion and skip-point learning at EU grade.
- I do not say playing a heart-shaped set through Spotify is, or is not, a disclosure.
## resilience-auditor
# P3 · Playing, Up Next and the strip: G1 resilience brief (B2, wave 1)

Input SHA: `4bc06ef61f4541815983d8ce86d555785bf6bfb3`. CH and SP as in the P2 brief. B2 §0's findings and tests (P2 brief) apply.

## 1. State matrix (QA ids)

| State | Expected | QA | Proof tier |
|---|---|---|---|
| playing / paused | glyph from the command's **result** (RA-89); nothing else moves | QA-125 | jest |
| connecting (loading) | placeholder; ProgressText after 400 ms | QA-001, QA-009 | jest + G11e |
| cover retrying | ♪ only while retrying; bounded, jittered backoff; a track change cancels | QA-129, CMP-010 | jest + G11P throttled |
| cover failed (cap) | the compliance terminal state; at most one pause, own track only (RA-98) | CMP-010 | jest (shadow.coverFailure) |
| foreign | no transport, no metadata; no pause from a cover failure | QA-104 | jest + G11P |
| disconnected | Reconnect is a non-interactive connect; 0 authorize | CMP-035, QA-176 (proposed) | shadow.p3NoImplicitAuthorize |
| notInstalled, with and without a set | from the install probe; GET SPOTIFY FREE opens the Play listing even with no item (RA-101) | QA-122, CMP-008 | shadow.p3Availability + shadow.storeListingNoItem |
| needsSignIn | the only interactive authorize | CMP-035 | jest |
| noProvider (testers, item 34) | EmptyState; action inert in the lab | QA-122 | jest |
| nothing playing | controls hidden with the reason; 0 requests | QA-133, QA-002 | jest |
| end of set; end of set offline | More like this only on a byte-equal intent, single-flight | CMP-034, RA-78 | transportModel table |
| pushed set the conductor may not play | never loaded; queue, cursor and setAims unchanged; nothing plays on later ticks | QA-175 (proposed), RA-54 | shadow.pushedSetHeld |
| Live arrival in the foreground | atomic art; text ≤ 150 ms; rate-limited announcement | QA-128, RA-92 | jest + G11e |
| restricted controls | not focusable, not pressable, **not in the a11y tree**, reason said (RA-104) | QA-021 | jest + TalkBack log |
| Up Next | track URIs only, each with its own LinkBack | DEC-099, RA-77 | upNextModel |
| position | clamped [0, duration]; unknown → no bar; monotonic clock; **stops on blur, under P4's modal and in the background** | QA-131, QA-018 | shadow.positionClock |
| account switch | queue, cover pair and now-playing reset | QA-019 | RA-95 sweep |
| reduced motion / battery saver | 1 Hz steps hold; no art animation | QA-010, QA-011 | jest |
| 200% font; RTL; 320 dp; ≥ 600 dp | metadata in full and isolated; transport LTR | QA-013..016 | G11e |

## 2. Stress and boundary cases
- 20 Next taps coalesced → one skip, none for tracks never heard.
- An auto-skip of a dead track → no event.
- A skip from the notification or the lock screen → an adopt, never `complete`, unless the last position is within END_EPSILON (RA-70).
- Ruling 110: the skip point is the last observed position. An unknown position → `null`, never 0.
- `durationMs` 0, NaN or negative; a position past the duration; `jest.setSystemTime(±1 h)` with timers not advanced → nothing moves (RA-79).
- A cover fetch that fails twice and then loads; a track change mid-retry; the cap reached on a foreign track (RA-98).
- A 500-row playlistReady payload is capped. A planted renamed field fails on both sides (RA-75).
- A double tap on the strip → one navigation (RA-92).

## 3. Findings
- RA-53, RA-54, RA-55, RA-70, RA-71, RA-72, RA-75, RA-77, RA-78, RA-79, RA-86, RA-88, RA-89, RA-92: charter-closed (CH:405-421, 433-437). RA-70 gains ruling 110's skip point.

RA-98 S1 INTRODUCED — SP:238,358; `mobile/KokonadaHealth/src/experience/playback/playbackServices.ts:49-54` — the cover-failure pause can stop the person's own Spotify music.
- What happens:
  - The spec pauses playback when the cover fails after the cap.
  - The resolver runs on every App Remote PlayerState, so foreign tracks are included.
  - So a track Kokonada never started is paused by Kokonada.
  - A failure that lands after an auto-advance pauses the next track.
  - Two surfaces (the strip and P3) could each issue the pause.
- fix:
  - One owner in the adapter decides, through a pure `coverFailureCommand`: pause only when the failure is for the URI now playing, that URI is in Kokonada's queue, it is playing, and no pause was sent for this failure.
  - The retry action re-runs the resolver and never resumes on its own.
  - Compliance still rules whether a pause is the terminal state at all.
- pin: `shadow.coverFailure.test.ts` (below).

RA-101 S2 INTRODUCED — SP:125,363; `mobile/KokonadaHealth/src/experience/player/spotifyLinkBack.ts:73-74`; CH:422 — GET SPOTIFY FREE with no item on screen does nothing.
- What happens:
  - `openSpotifyStoreListing` returns early without a linkable item.
  - The file is pinned unchanged (CH:422).
  - `spotifyLinkBack.test.ts:24-30` pins `null` as "opens nothing".
  - P2's notInstalled notice and P3's no-set EmptyState therefore get a dead action.
- fix: an item-independent export that opens exactly the Play listing (C-P3-1). Unpin that line in CH:422. Compliance confirms that CMP-008 allows it with no item.
- pin: `shadow.storeListingNoItem.test.ts` (below). Its ruling-111 case is GREEN at 4bc06ef (`spotifyContentLink.ts:33` builds the web URL with no parameter).

RA-104 S2 INTRODUCED — SP:336 against CH:431 — a restricted control "keeps its slot at opacity 0, unfocusable and unpressable".
- An invisible node left in the tree is QA-021's defect unless it is also hidden from accessibility.
- The charter says "hide and say why", and the spec says no why.
- fix: `importantForAccessibility="no-hide-descendants"`, `accessibilityElementsHidden`, `pointerEvents="none"`, plus one `playing.restricted.*` line.
- pin: a transportModel and render test: a restricted control is absent from `getAllByRole('button')` and from the TalkBack log.

## 4. Required captures
- **jest:** §5 and the P2 brief's §0 tests, plus:
  - transportModel, upNextModel and positionClock;
  - the playlistReady parser over the committed fixture (toStrictEqual, compare-only);
  - the link-back exact URIs (ruling 111);
  - the static H-B2-1 guard;
  - QA-019 per RA-95;
  - the P3 ROUTE_FIXTURE push and pop ×50 (RA-84).
- **G11e, lab, fake PlaybackPort, synthetic art (CMP-037):**
  - P3-01..P3-24, including P3-21's attribution bounds (layout, so an AVD proves it);
  - TalkBack, including restricted controls (RA-104);
  - 2.0, RTL, 320 dp, ≥ 600 dp.
- **G11e at the cutover:**
  - on an AVD without Spotify, GET SPOTIFY FREE from a set and from the no-set EmptyState opens exactly `market://details?id=com.spotify.music`, then the Play web page, read from the ActivityManager START line (RA-101, RA-72);
  - P3-23's port command log: 0 `playback_event` (H-B2-1).
- **G11P:**
  - the real cover and its retry on a throttled network (CMP-010, QA-129);
  - the cover cap reached on a foreign track, with no pause (RA-98);
  - the link-back landing on the exact track; the title and cover on the item page;
  - the Spotify temporary path;
  - a skip from the notification (RA-70), with no `complete` in the backend reward log;
  - a foreground after a background track change (RA-79);
  - no Spotify login across a pushed set and a Reconnect on a phone never authorised (RA-53);
  - P3 push and pop in the leak loop.

## 5. Proposed tests

```ts
// shadow.coverFailure.test.ts
// RA-98 (S1, INTRODUCED) · CMP-010, CMP-034, P3's ONE JOB ("Kokonada never plays on its own"): the spec pauses playback
// when the cover fails after the cap (SP P3 §3; strip states). The resolver runs on EVERY App Remote PlayerState,
// the person's own Spotify music included (playbackServices.ts:49-54). The decision is a pure function C-P3-3 adds;
// only the import binding may adapt. RED at 4bc06ef (no module).
export {};

import { coverFailureCommand } from '../playback/model/coverFailure';

const OWN = 'spotify:track:own0000000000000000000';
const NEXT = 'spotify:track:next000000000000000000';
const FOREIGN = 'spotify:track:frgn000000000000000000';
const queue = new Set([OWN, NEXT]);
const base = {
  failedFor: OWN as string | null,
  nowPlayingUri: OWN,
  isPlaying: true,
  inQueue: (u: string) => queue.has(u),
  alreadyPausedFor: null as string | null,
};

describe("shadow · RA-98 · a failed cover pauses at most once, only Kokonada's own track, only while it plays", () => {
  it('own track, failed at the cap, playing: exactly one pause for that URI', () => {
    expect(coverFailureCommand(base)).toEqual({ kind: 'pause', uri: OWN });
  });

  it.each<[string, Partial<typeof base>]>([
    ['already paused for this failure', { alreadyPausedFor: OWN }],
    ['a track Kokonada did not start', { failedFor: FOREIGN, nowPlayingUri: FOREIGN }],
    ['the failure is for a track no longer playing', { nowPlayingUri: NEXT }],
    ['nothing is playing', { isPlaying: false }],
    ['no failure', { failedFor: null }],
  ])('%s: no command', (_l, over) => {
    expect(coverFailureCommand({ ...base, ...over })).toBeNull();
  });
});
```

```ts
// shadow.storeListingNoItem.test.ts
// RA-101 (S2, INTRODUCED) · CMP-008, DEC-193, ruling 111: P2's notInstalled notice and P3's no-set EmptyState offer
// GET SPOTIFY FREE with no item on screen. openSpotifyStoreListing opens nothing without a linkable item
// (spotifyLinkBack.ts:73-74; pinned by spotifyLinkBack.test.ts:24-30). Only the binding
// `openSpotifyStoreListingAlone` may adapt to the export C-P3-1 lands. Case 1 RED at 4bc06ef; case 2 GREEN.
export {};

import { Linking, Platform } from 'react-native';

jest.mock('../experience/playback/playbackServices', () => ({ player: { connect: jest.fn().mockResolvedValue(true) } }));

import * as linkBack from '../experience/player/spotifyLinkBack';

const PLAY_APP = 'market://details?id=com.spotify.music';
const PLAY_WEB = 'https://play.google.com/store/apps/details?id=com.spotify.music';
const ORIGINAL_OS = Platform.OS;
let openURL: jest.SpyInstance;
beforeEach(() => { (Platform as any).OS = 'android'; openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never); });
afterEach(() => { (Platform as any).OS = ORIGINAL_OS; openURL.mockRestore(); });

describe('shadow · RA-101 · GET SPOTIFY FREE works with no item, and no link carries a parameter of ours', () => {
  it('with no item on screen: exactly the Play listing, once', async () => {
    const alone = (linkBack as unknown as { openSpotifyStoreListingAlone?: () => Promise<void> }).openSpotifyStoreListingAlone;
    expect(typeof alone).toBe('function');
    await alone!();
    expect(openURL.mock.calls).toEqual([[PLAY_APP]]);
  });

  it('ruling 111: every URL a link-back action opens is one of the exact allowed strings', async () => {
    const id = '11dFghVXANMlKmJXsNCbNl';
    const uri = `spotify:track:${id}`;
    await linkBack.openSpotifyWebPage(uri);
    await linkBack.openSpotifyStoreListing(uri);
    await linkBack.foregroundSpotify(uri);
    const allowed = new Set([`https://open.spotify.com/track/${id}`, PLAY_APP, PLAY_WEB, uri]);
    expect(openURL.mock.calls.length).toBeGreaterThan(0);
    for (const [url] of openURL.mock.calls) expect(allowed.has(String(url))).toBe(true);
  });
});
```

```ts
// shadow.p3NoImplicitAuthorize.test.ts
// RA-53 (S1, INTRODUCED) · CMP-035, QA-101, QA-176 (proposed): Spotify's login opens only from the sign-in action.
// Every implicit connect (run() → ensureConnected() → connect(); the link-back's player.connect(), spotifyLinkBack.ts:41-45;
// a late or pushed playlist's play) must reach no authorize under the v2 policy. Only the V2_POLICY binding may adapt
// to the name C-P3-1 lands. RED at 4bc06ef.
export {};

import { installSpotifyFake, type SpotifyFake } from '../testing/spotify';
import { SpotifyPlayerController } from '../experience/player/spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../experience/player/spotifyRemoteAdapter';
import { PlaybackOrchestrator } from '../experience/playback/playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../experience/playback/playbackQueue';

const V2_POLICY = { allowInteractiveAuth: () => false };
const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const v2Player = () => new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness, ...V2_POLICY } as any);

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: true, account: 'not_authorized' }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe("shadow · RA-53 · nothing but the sign-in action opens Spotify's login", () => {
  it.each<[string, (p: SpotifyPlayerController) => Promise<unknown>]>([
    ['a play (a late or server-pushed playlist)', (p) => p.play('spotify:track:aaa')],
    ['a resume from the transport', (p) => p.resume()],
    ['a connect with no flag (boot, link-back, Reconnect)', (p) => p.connect()],
  ])('%s: 0 authorize calls and no command reaches Spotify', async (_label, act) => {
    const p = v2Player();
    await act(p);
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
  });

  it('a playlist for an account whose Spotify grant is gone plays nothing and opens nothing', async () => {
    const o = new PlaybackOrchestrator({
      player: v2Player(),
      socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
      queue: new PlaybackQueue(),
      scheduler: { schedule: () => 1, cancel: () => {} },
    });
    await o.handlePlaylist({ tracks: [T('a'), T('b')] });
    expect(fake.calls('authorize')).toBe(0);
    expect(fake.commands()).toEqual([]);
  });

  it('control: the sign-in action authorizes exactly once and connects', async () => {
    const p = v2Player();
    await (p.connect as (o?: { interactive: boolean }) => Promise<boolean>)({ interactive: true });
    expect(fake.calls('authorize')).toBe(1);
    expect(fake.connected()).toBe(true);
  });
});
```

```ts
// shadow.pushedSetHeld.test.ts
// RA-54 (S1, INTRODUCED) · CMP-034, QA-104 (S11-1), QA-175 (proposed): a pushed set the conductor may not play touches
// nothing. "Load but do not play" replaces the queue under the audible track; the next PlayerState reads it as foreign
// and the no-context reclaim plays the pushed set's next track. Real orchestrator and controller over a counting
// remote. RED at 4bc06ef, and RED against "load but do not play".
export {};

import { PlaybackOrchestrator } from '../experience/playback/playbackOrchestrator';
import { PlaybackQueue, type QueueTrack } from '../experience/playback/playbackQueue';
import { SpotifyPlayerController, type SpotifyRemoteLike } from '../experience/player/spotifyController';

const T = (id: string): QueueTrack => ({ id, uri: `spotify:track:${id}`, title: id, artist: 'x', receipt: null, recordingKey: null });
const settle = async () => { for (let i = 0; i < 10; i += 1) await new Promise((r) => setImmediate(r)); };

function build() {
  const played: string[] = [];
  const remote: SpotifyRemoteLike = {
    connect: async () => {}, disconnect: async () => {}, isConnectedAsync: async () => true,
    playUri: async (uri: string) => { played.push(uri); },
    pause: async () => {}, resume: async () => {},
    addListener: () => {}, removeAllListeners: () => {},
  };
  const orchestrator = new PlaybackOrchestrator({
    player: new SpotifyPlayerController({ remote, getToken: async () => 'ready' }),
    socket: { requestPlaylist: () => 1, requestHeartPlaylist: () => 1, ensureConnected: () => {} },
    queue: new PlaybackQueue(),
    scheduler: { schedule: () => 1, cancel: () => {} },
    acceptPushed: () => false,
    autoContinue: () => false,
  } as any);
  return { orchestrator, played };
}

describe('shadow · RA-54 · a refused push leaves the set that is playing exactly as it was', () => {
  it('no play, same queue, same track, still playing; later ticks of the audible track change nothing', async () => {
    const w = build();
    await w.orchestrator.handlePlaylist({ trigger: 'emotion', reqId: 3, tracks: [T('m1'), T('m2')] } as any);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 1_000, 200_000);
    expect(w.played).toEqual(['spotify:track:m1']); // control

    await w.orchestrator.handlePlaylist({ trigger: 'biometric', reqId: 3, tracks: [T('b1'), T('b2'), T('b3')] } as any);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 31_000, 200_000);
    w.orchestrator.syncToRemote('spotify:track:m1', false, 61_000, 200_000);
    await settle();

    expect(w.played).toEqual(['spotify:track:m1']);
    expect(w.orchestrator.getQueueTracks().map((t) => t.id)).toEqual(['m1', 'm2']);
    expect(w.orchestrator.getNowPlaying().track?.id).toBe('m1');
    expect(w.orchestrator.getNowPlaying().isPlaying).toBe(true);
  });
});
```

```ts
// shadow.p3Availability.test.ts
// RA-72 (S1, INTRODUCED) · QA-122: with Spotify absent the native connect never runs, so no SPOTIFY_NOT_INSTALLED
// reaches JS. Case 1 is GREEN at 4bc06ef and pins that fact (a map keyed on the native code is dead). Case 2 is RED
// until C-P3-1 gives the controller a reason channel (only the binding `availabilityReason` may adapt).
export {};

import { installSpotifyFake, type SpotifyFake } from '../testing/spotify';
import { SpotifyPlayerController } from '../experience/player/spotifyController';
import { spotifyRemoteAdapter, getSpotifyReadiness } from '../experience/player/spotifyRemoteAdapter';

let fake: SpotifyFake;
beforeEach(() => { fake = installSpotifyFake({ installed: false }); });
afterEach(() => { spotifyRemoteAdapter.removeAllListeners?.(); fake.restore(); });

describe('shadow · RA-72 · "not installed" comes from the install probe, not a native error', () => {
  it('fact: with Spotify absent, connect() never reaches the native connect or authorize', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await expect(p.connect()).resolves.toBe(false);
    expect(fake.calls('isSpotifyInstalled')).toBeGreaterThan(0);
    expect(fake.calls('connect')).toBe(0);
    expect(fake.calls('authorize')).toBe(0);
  });

  it('the controller reports why: notInstalled, distinct from a disconnect', async () => {
    const p = new SpotifyPlayerController({ remote: spotifyRemoteAdapter, getToken: getSpotifyReadiness });
    await p.connect();
    expect((p as unknown as { availabilityReason?: () => string }).availabilityReason?.()).toBe('notInstalled');
  });
});
```

## 6. False-green traps
- `spotifyRemoteAdapter.test.ts` pins authorize on NOT_LOGGED_IN and says nothing about implicit paths (RA-53).
- A fake that throws SPOTIFY_NOT_INSTALLED (RA-72).
- "Load but do not play" tested without a following PlayerState tick (RA-54).
- A positionClock test that injects its own clock. Modern fake timers also fake Date (RA-79).
- A cover test that calls `setCover` directly never meets the resolver's latch (RA-71).
- A cover-failure test only on Kokonada's own tracks (RA-98).
- `spotifyLinkBack.test.ts:24-30` pins null as "opens nothing" (RA-101).
- A fixture written by the backend test instead of compared (RA-75).
- `jest.setup.js` mocks Spotify in one state only. Use installSpotifyFake (QA-048).

## 7. NOT VERIFIED
- RA-53 S1: the login Activity on a pushed or late play. Needs G11P on a phone never authorised.
- RA-70 S1: a skip from the notification. Needs G11P plus the backend reward log.
- RA-71 and RA-98 S1: CMP-010's terminal state. Needs compliance at G5, then G11P on a throttled network, including a foreign track.
- RA-79 S2: the PlayerState cadence after a background track change. Needs G11P logcat across a background and foreground cycle.
- CMP-010 while P4's modal covers P3. The spec keeps the strip on the modal (SP:475); needs compliance.

QA P3: CHANGES
