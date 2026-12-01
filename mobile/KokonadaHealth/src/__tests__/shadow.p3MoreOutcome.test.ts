// shadow.p3MoreOutcome (UI-354; RA-158 (S2, INTRODUCED) · E-P3-3, CMP-034, item 119): P3's More like this
// always reaches a terminal outcome P3 can draw. request() delegates to SessionPort's commit; a failed commit
// (offline, an owed withdrawal that failed or timed out) comes back to P3, never only to P2's voice box.
// The resilience brief's proposed test (G4 B2 P3, round 3, §5). Adapted as it allows ("only
// `createPlaybackAdapter`, its `session` injection and the outcome names may adapt"): the adapter itself is
// not built yet (src/app/adapters/ is the page build's), so the pin drives the pure E-P3-3 core the Spotify
// adapter will wrap, `createMoreLikeThis`, with SessionPort's real `SessionStart` shapes.
export {};

import { createMoreLikeThis, type MoreLikeThisDeps } from '../experience/playback/playbackOrchestrator';
import type { SessionPort, SessionStart } from '../app/ports/session';

// Compile-time pin: SessionPort's real commit fits the core's structural `commit` (tsc fails on drift).
type Assignable<T extends U, U> = T;
export type CommitFits = Assignable<SessionPort['commit'], MoreLikeThisDeps['commit']>;

const sessionThat = (result: SessionStart) => ({ commit: jest.fn(async () => result) });
const view = { endOfSet: () => true, intentMatches: () => true };

describe('shadow · RA-158 · More like this never dead-ends on P3', () => {
  it.each<[SessionStart, string, string | undefined]>([
    [{ kind: 'failed', failure: { source: 'client', kind: 'offline' } }, 'failed', 'offline'],
    [{ kind: 'failed', failure: { source: 'client', kind: 'withdrawalOwed' } }, 'failed', 'withdrawalOwed'],
    [{ kind: 'failed', failure: { source: 'client', kind: 'timeout' } }, 'failed', 'timeout'],
    [{ kind: 'failed', failure: { source: 'client', kind: 'abandoned' } }, 'failed', 'timeout'],
    [{ kind: 'failed', failure: { source: 'server', reason: 'GENERIC' } }, 'failed', 'generic'],
    [{ kind: 'failed', failure: { source: 'server', reason: 'TIMEOUT' } }, 'failed', 'generic'],
    [{ kind: 'started', reqId: 7 }, 'started', undefined],
    [{ kind: 'latched' }, 'started', undefined],
  ])('a commit answering %j resolves %s, and the action is offered again after a failure', async (commit, want, reason) => {
    const session = sessionThat(commit);
    const more = createMoreLikeThis({ commit: session.commit, ...view });
    const outcome = await more.request();
    expect(outcome).toEqual(reason ? { kind: want, reason } : { kind: want });
    expect(session.commit).toHaveBeenCalledTimes(1);
    if (want === 'failed') expect(more.available).toBe(true);
  });

  it('a commit that throws resolves failed generic, never a rejection, and More is offered again', async () => {
    const commit = jest.fn(async (): Promise<SessionStart> => { throw new Error('boom'); });
    const more = createMoreLikeThis({ commit, ...view });
    await expect(more.request()).resolves.toEqual({ kind: 'failed', reason: 'generic' });
    expect(more.available).toBe(true);
  });

  it('single-flight: a second press while the first runs sends nothing, and More is not offered meanwhile', async () => {
    let release!: (v: SessionStart) => void;
    const commit = jest.fn(() => new Promise<SessionStart>((r) => { release = r; }));
    const more = createMoreLikeThis({ commit, ...view });
    const first = more.request();
    expect(more.available).toBe(false);
    await more.request();
    release({ kind: 'started', reqId: 1 });
    await expect(first).resolves.toEqual({ kind: 'started' });
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['not at the end of the set', { endOfSet: () => false, intentMatches: () => true }],
    ['the cold lane no longer holds the producing intent (RA-78)', { endOfSet: () => true, intentMatches: () => false }],
  ])('%s: not available, and a press commits nothing', async (_l, v) => {
    const session = sessionThat({ kind: 'started', reqId: 1 });
    const more = createMoreLikeThis({ commit: session.commit, ...v });
    expect(more.available).toBe(false);
    await expect(more.request()).resolves.toEqual({ kind: 'failed', reason: 'generic' });
    expect(session.commit).not.toHaveBeenCalled();
  });
});
