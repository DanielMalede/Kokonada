// C-P3-3 (B2 P3 charter §3; RA-79, RA-71, RA-98): the now-playing store carries the position, the duration
// and a monotonic positionAt, clamped, paired with the track they were reported for, plus the cover's status.
// The real store; the timestamps are passed in, so no fake clock can make this green by itself (RA-79's trap).

import { createNowPlayingStore } from '../nowPlayingStore';

const A = 'spotify:track:a';

describe('C-P3-3 · position (RA-79)', () => {
  it('starts null', () => {
    expect(createNowPlayingStore().getState().position).toBeNull();
  });

  it('stores ms, durationMs and positionAt, paired with the track', () => {
    const s = createNowPlayingStore();
    s.getState().setPosition(A, 31_000, 200_000, 1_000);
    expect(s.getState().position).toEqual({ trackUri: A, ms: 31_000, durationMs: 200_000, positionAt: 1_000 });
  });

  it.each<[string, number, number]>([
    ['a position past the duration clamps to it', 250_000, 200_000],
    ['a negative position clamps to 0', -5, 200_000],
  ])('%s', (_l, ms, dur) => {
    const s = createNowPlayingStore();
    s.getState().setPosition(A, ms, dur, 1);
    expect(s.getState().position?.ms).toBe(Math.min(Math.max(ms, 0), dur));
  });

  it.each<[string, unknown, unknown]>([
    ['durationMs 0', 10, 0],
    ['durationMs NaN', 10, NaN],
    ['durationMs negative', 10, -1],
    ['position NaN', NaN, 1000],
    ['position missing', undefined, 1000],
    ['durationMs missing', 10, undefined],
  ])('%s: the position becomes unknown (null), never a number', (_l, ms, dur) => {
    const s = createNowPlayingStore();
    s.getState().setPosition(A, 10, 1000, 1);
    s.getState().setPosition(A, ms as number, dur as number, 2);
    expect(s.getState().position).toBeNull();
  });

  it('positionAt is monotonic: an older report never replaces a newer one', () => {
    const s = createNowPlayingStore();
    s.getState().setPosition(A, 60_000, 200_000, 5_000);
    s.getState().setPosition(A, 30_000, 200_000, 4_000);
    expect(s.getState().position).toEqual({ trackUri: A, ms: 60_000, durationMs: 200_000, positionAt: 5_000 });
  });

  it('the track-and-playing emit leaves the position alone (as it leaves the cover)', () => {
    const s = createNowPlayingStore();
    s.getState().setPosition(A, 1, 10, 1);
    s.getState().set({ track: null, isPlaying: false });
    expect(s.getState().position?.ms).toBe(1);
  });
});

describe('C-P3-3 · cover status (RA-71, RA-98)', () => {
  it('starts none, with no failure', () => {
    const st = createNowPlayingStore().getState();
    expect(st.coverStatus).toBe('none');
    expect(st.coverFailed).toBeNull();
  });

  it('failed carries {uri, reason}; any other status clears it', () => {
    const s = createNowPlayingStore();
    s.getState().setCoverStatus('failed', A, 'IMAGE_FETCH_FAILED');
    expect(s.getState().coverStatus).toBe('failed');
    expect(s.getState().coverFailed).toEqual({ uri: A, reason: 'IMAGE_FETCH_FAILED' });
    s.getState().setCoverStatus('retrying', A);
    expect(s.getState().coverFailed).toBeNull();
    expect(s.getState().coverStatus).toBe('retrying');
  });

  it('a failure with no track URI is never recorded as a failure of some track', () => {
    const s = createNowPlayingStore();
    s.getState().setCoverStatus('failed', null, 'x');
    expect(s.getState().coverFailed).toBeNull();
  });
});
