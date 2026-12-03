// shadow.coverFailure (B2 P3 charter §3 C-P3-3, RA-98 (S1, INTRODUCED); fork P3-G A; CMP-010, CMP-034, P3's
// ONE JOB, "Kokonada never plays on its own"): the spec pauses playback when the cover fails after the cap.
// The resolver runs on EVERY App Remote PlayerState, the person's own Spotify music included
// (playbackServices.ts:49-54 at 4bc06ef). The decision is one pure function, which the Spotify adapter alone
// calls. The resilience brief's proposed test (G1 B2 P3, round 1, §5); only the import binding adapts
// (src/playback/model/ is the page build's; the function lives beside the resolver whose failure it reads).
export {};

import { coverFailureCommand } from '../coverArtResolver';

const OWN = 'spotify:track:own0000000000000000000';
const NEXT = 'spotify:track:next000000000000000000';
const FOREIGN = 'spotify:track:frgn000000000000000000';
const queue = new Set([OWN, NEXT]);
const base = {
  failedFor: OWN as string | null,
  nowPlayingUri: OWN as string | null,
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
    ['nothing on the remote', { nowPlayingUri: null }],
  ])('%s: no command', (_l, over) => {
    expect(coverFailureCommand({ ...base, ...over })).toBeNull();
  });

  it('a pause sent for an earlier failure does not block the pause for a new one', () => {
    expect(coverFailureCommand({ ...base, failedFor: NEXT, nowPlayingUri: NEXT, alreadyPausedFor: OWN })).toEqual({ kind: 'pause', uri: NEXT });
  });
});
