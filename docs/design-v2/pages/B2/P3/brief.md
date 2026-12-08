## compliance-auditor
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
## regulatory-researcher
# P3 · Playing, Up Next and the strip · G1 brief-regulatory, round 2 · BRIEFED @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91

B2 common part: the P2 brief §0, by reference.

## 1. Facts
- **No playback reaches testers in policy v1.** Spotify is dormant for testers (item 34). Only the owner's link plays.
- **No listening-event model or emitter exists in v1.**
  - `playbackEvents.ts` is struck (spec EDIT 1).
  - A static guard bans `playback_event` and `track_skipped` (CA-B2-17).
  - Item 117 bars it for Spotify for good. Item 122 keeps it out of policy v1.
- **More like this runs SessionPort's commit path,** so the owed-withdrawal gate covers it (E-P3-3). End-of-queue calls are gated off in v2 (`autoContinue` false).
- **Outbound links carry no parameter** (item 111).

## 2. MUST
- **P3-M1. No health, mood or effect words in `playing.*`** (A1; Consumer Protection Law s.2).
- **P3-M2. Nothing plays on its own, and no inferred state drives playback** (CMP-034, REG-017).
- **P3-M3. No listening event is emitted in v1** (items 117 and 122). If a future provider is switched on, three things must come first: a record-of-processing entry (REG-059), a new policy version, and a consent check on `rewardDispatch` (RB2-R2-P3-2).
- **P3-M4. No AI line while P3 shows no state word and no receipt line** (QA-126).
- **P3-M5. Restriction copy never speaks for Spotify** (A7). "Some controls aren't available right now." (CA-B2-18).
- **P3-M6. `provider.beta` renders only from the Spotify adapter's view** (A7: true under item 34).

## 3. MUST NOT
- No visual synced to the music or to the heart rate (REG-016).
- No persistence of Spotify content.
- No item-bound link from a page.

## 4. Open questions
- **P3-O1.** Is a heart-shaped set played through Spotify a disclosure of health-derived data (OD-10(3); DAN-135)?
- **P3-O2.** REG-012 (Art. 50(1)): P2's line is the notice at the first interaction.

## 5. Strings
- **No R strings.**
- **N:** `playing.*` (P3-M1), `playing.coverFailed.body|retry`, `strip.coverFailed`.
- **Compliance words:** `provider.beta` (EN and HE).
- **Locked:** OPEN SPOTIFY, GET SPOTIFY FREE, "Spotify".

## 6. Device storage
None.

## 7. NOT VERIFIED
- The SDK's pause/play restriction field (E-P3-4). That case is lab-only.

## 8. By market
- **Israel:** Consumer Protection Law s.2.
- **EU grade:** Art. 6(1)(b), which is moot in v1 (U10).

## 9. HALTs (for `gates.json`)
CMP-008, CMP-022, CMP-138, H-B2-1, CMP-018.

## 10. What I am not saying
- That a heart-shaped play command is, or is not, a disclosure.
- That Art. 6(1)(b) would carry listening-event learning.
## resilience-auditor
# P3 · Playing, Up Next and the strip: G1 resilience brief, round 2 (B2) @ 291aaa917a8f4187deb8b0cc4c1c66dff503cb91
B2 §0 (P2 brief) applies.

## 1. State matrix
| State | Expected | QA | Proof tier |
|---|---|---|---|
| playing / paused | glyph from the command's result | QA-125, RA-89 | jest |
| connecting | placeholder; ProgressText after 400 ms | QA-001, QA-009 | jest + G11e |
| cover retrying / cover failed | bounded backoff with jitter; `playing.coverFailed.body`/`.retry`, `strip.coverFailed` (CH:95); pause only per `coverFailureCommand` | QA-129, CMP-010, RA-98 | `shadow.coverFailure` + P3-26 |
| foreign | no transport, no metadata, never paused | QA-104 | jest + G11P |
| disconnected / notInstalled / needsSignIn / noProvider | Reconnect is non-interactive; `PlaybackPort.openStoreListing()` with no item (CH:37-39); no-provider view `provider:'none'` | QA-122, CMP-035, CMP-008, RA-53, RA-72, RA-101 | `shadow.p3NoImplicitAuthorize`, `shadow.p3Availability`, `shadow.storeListingNoItem` |
| nothing playing | controls hidden with the reason | QA-133, QA-002 | jest |
| end of set → More | offered only while `moreLikeThis.available`; `request()` runs SessionPort's commit, so the item-119 gate applies (CH:37, :92); in flight / served / failed (offline, generic, owed send failed, timeout) each drawn on P3 (RA-158) | CMP-034, RA-78 | `shadow.p3MoreOutcome` + P3-09 |
| end of set, offline | `playing.more.offline`, no button | | P3-17 |
| end-of-queue in v2 | `requestMore` gated on `autoContinue` false: 0 `request_playlist` (CH:54) | CMP-034 | C-P2-3 table rows {More, end-of-queue} |
| pushed set refused | queue, cursor and setAims unchanged | QA-175p, RA-54 | `shadow.pushedSetHeld` |
| Live arrival in the foreground | atomic art; text within 150 ms | QA-128, RA-92 | jest + G11e |
| restricted controls | out of the a11y tree; `toggle` lab-only until C-P3-5 pins the SDK field (CH:31-32) | QA-021, RA-104 | render test + TalkBack |
| Up Next | the now-playing row pinned above the scrolling rows when it carries the attribution (CA-B2-19) | DEC-099, RA-77 | upNextModel + G8 |
| position | clamped; monotonic; stops on blur, under P4's modal and in the background (CH, RA-118) | QA-131, QA-018 | `shadow.positionClock` |
| strip on P3 | `showsNowPlaying: true` hides it (R-P3-1) | | composition-root strip test |
| listening events | none built; 0 `playback_event` and 0 `track_skipped` | H-B2-1, CA-B2-17 | `shadow.b2Closures` |
| account switch; reduced motion; battery saver; fonts; RTL; widths | as G1·B2 | QA-019, QA-010..016 | sweep + G11e |

## 2. Stress and boundary cases
- **Carried:** G1·B2 P3 §2.
- **More:**
  - a double press → 1 commit;
  - More while P2 is generating → one latch, with the outcome shown on P3;
  - the owed send times out at T_timeout → `failed` on P3, with the action offered again.

## 3. Findings
**RA-158 · S2 · INTRODUCED · CH:37, :92 (E-P3-3) against SP:75, :145 · More like this has no outcome state on P3.**
- What happens:
  - `request(): void` runs SessionPort's commit path, whose failures (offline, generic, an owed send that failed or timed out) render in P2's voice box.
  - The person is on P3 and sees a dead press.
  - SP:75 still describes the page reading the cold lane's intent, not `PlaybackPort.moreLikeThis`. DS3 made no P3 edit for E-P3-3.
- Fix:
  - `request()` resolves an outcome (`started | failed{kind}`);
  - P3's end-of-set row shows busy while in flight, the failure line plus the action again on `failed`, and the new set on served;
  - SP:75 names `PlaybackPort.moreLikeThis`;
  - P3-09 captures in flight and failed.
- Pin: `shadow.p3MoreOutcome.test.ts` (below).
- TASKS: UI P2 · RA-158 · P3 More: outcome states and the port shape.

**Carried:**
- RA-53, RA-54, RA-71, RA-72, RA-75, RA-77, RA-78, RA-79, RA-88, RA-89, RA-92, RA-98, RA-101, RA-104: charter-closed.
- RA-118 and RA-119: CLOSED.
- RA-70 and RA-86: moot under item 117.

## 4. Required captures
- **jest:** as G1·B2 P3 §4, plus `shadow.p3MoreOutcome` and the CA-B2-19 pinned-row test.
- **G11e:** P3-01..26, with P3-09 in flight and failed.
- **Cutover:** GET SPOTIFY FREE with no set (the ActivityManager START line).
- **G11P:** as G1·B2, plus a cover cap reached on a foreign track (no pause).

## 5. Proposed tests
The round-1 sources stand. New:

```ts
// mobile/KokonadaHealth/src/__tests__/shadow.p3MoreOutcome.test.ts
// RA-158 (S2, INTRODUCED) · E-P3-3, CMP-034, item 119: P3's More like this always reaches a terminal outcome P3 can draw.
// request() delegates to SessionPort's commit; a failed commit (offline, an owed withdrawal that failed or timed out) must
// come back to P3, never only to P2's voice box. Only `createPlaybackAdapter`, its `session` injection and the outcome
// names may adapt. RED until C-P3-1/E-P3-3 land.
export {};
import { createPlaybackAdapter } from '../app/adapters/playbackAdapter';

const sessionThat = (result: unknown) => ({ commit: jest.fn(async () => result), taps: () => [], live: () => false } as any);
const view = { endOfSet: true, intentMatches: true };

describe('shadow · RA-158 · More like this never dead-ends on P3', () => {
  it.each([
    [{ kind: 'failed', reason: 'offline' }, 'failed'],
    [{ kind: 'failed', reason: 'withdrawalOwed' }, 'failed'],
    [{ kind: 'failed', reason: 'timeout' }, 'failed'],
    [{ kind: 'started', reqId: 7 }, 'started'],
  ])('a commit answering %j resolves %s, and the action is offered again after a failure', async (commit, want) => {
    const session = sessionThat(commit);
    const port = createPlaybackAdapter({ session, view } as any);
    await expect(port.moreLikeThis.request()).resolves.toMatchObject({ kind: want });
    expect(session.commit).toHaveBeenCalledTimes(1);
    if (want === 'failed') expect(port.moreLikeThis.available).toBe(true);
  });

  it('single-flight: a second press while the first runs sends nothing', async () => {
    let release!: (v: unknown) => void;
    const session = { commit: jest.fn(() => new Promise((r) => { release = r; })), taps: () => [], live: () => false } as any;
    const port = createPlaybackAdapter({ session, view } as any);
    const first = port.moreLikeThis.request();
    await port.moreLikeThis.request();
    release({ kind: 'started', reqId: 1 });
    await first;
    expect(session.commit).toHaveBeenCalledTimes(1);
  });
});
```

## 6. False-green traps
- **Carried:** G1·B2 P3 §6.
- A More test that checks only that `request_playlist` was emitted, never what P3 shows after a failure.

## 7. NOT VERIFIED
- RA-53, RA-70 and RA-79 on a device: G11P.
- CMP-010's terminal state: compliance.
- The PlayerRestrictions field names at the pinned SDK (C-P3-5).

QA P3: CHANGES (RA-158)
