// The progress bar of the playing screen (prototype L535: the bar, "0:00" and the track's length) runs on Spotify's own position
// and length (state.playClock), by itself between two reports and only while the music plays.
import { formatClock, progressOf } from '../trackProgress';

describe('progressOf', () => {
  const clock = { positionMs: 30_000, durationMs: 214_000, at: 1_000 };
  it('the clock runs from the report while playing and stands still while paused', () => {
    expect(progressOf(clock, true, 1_000)).toEqual({ elapsedMs: 30_000, durationMs: 214_000, fraction: 30_000 / 214_000 });
    expect(progressOf(clock, true, 11_000)).toMatchObject({ elapsedMs: 40_000 });
    expect(progressOf(clock, false, 99_000)).toMatchObject({ elapsedMs: 30_000 });
  });
  it('never runs past the end and never goes below zero', () => {
    expect(progressOf(clock, true, 9_999_999)).toMatchObject({ elapsedMs: 214_000, fraction: 1 });
    expect(progressOf(clock, true, -50_000)).toMatchObject({ elapsedMs: 30_000 });
    expect(progressOf({ positionMs: 0, durationMs: 10_000, at: 0 }, true, -5)).toMatchObject({ elapsedMs: 0 });
  });
  it('Spotify did not say: no clock, never a guess', () => {
    expect(progressOf({ positionMs: null, durationMs: null, at: 0 }, true, 5)).toBeNull();
    expect(progressOf({ positionMs: 5, durationMs: null, at: 0 }, true, 5)).toBeNull();
    expect(progressOf({ positionMs: 5, durationMs: 0, at: 0 }, true, 5)).toBeNull();
  });
  it('the clock reads as m:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(214_000)).toBe('3:34');
    expect(formatClock(61_999)).toBe('1:01');
  });
});
