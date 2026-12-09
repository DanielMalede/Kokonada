import { createCoverPauseLatch } from '../coverFailure';

// (RA-98; fork P3-G A) One owner decides the pause after a cover failure: at most one pause, own track only.

describe('createCoverPauseLatch', () => {
  const base = { failedFor: 'spotify:track:a', nowPlayingUri: 'spotify:track:a', isPlaying: true, inQueue: (u: string) => u === 'spotify:track:a' };

  it('pauses once for Kokonada\'s own playing track, and never twice for the same failure', () => {
    const latch = createCoverPauseLatch();
    expect(latch.decide(base)).toEqual({ kind: 'pause', uri: 'spotify:track:a' });
    expect(latch.decide(base)).toBeNull();
  });

  it('never pauses a foreign track, a paused one, or a failure that lands after an advance', () => {
    const latch = createCoverPauseLatch();
    expect(latch.decide({ ...base, inQueue: () => false })).toBeNull();
    expect(latch.decide({ ...base, isPlaying: false })).toBeNull();
    expect(latch.decide({ ...base, nowPlayingUri: 'spotify:track:b' })).toBeNull();
    expect(latch.decide({ ...base, failedFor: null })).toBeNull();
  });

  it('a cleared failure re-arms the latch for the next one', () => {
    const latch = createCoverPauseLatch();
    expect(latch.decide(base)).not.toBeNull();
    latch.decide({ ...base, failedFor: null });
    expect(latch.decide(base)).toEqual({ kind: 'pause', uri: 'spotify:track:a' });
  });
});
