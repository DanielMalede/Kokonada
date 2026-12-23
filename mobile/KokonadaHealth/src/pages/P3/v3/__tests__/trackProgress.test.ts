// The progress bar of the playing screen (prototype L535: the bar, "0:00" and the track's length). The player reports only the
// time to the end of the track and only when something changes, so the screen keeps the longest time it was told for this
// track as its length and runs the clock itself between two reports, and only while the music plays.
import { createTrackProgress, formatClock } from '../trackProgress';

describe('trackProgress', () => {
  it('the first report of a track is its length; the clock runs only while playing', () => {
    const p = createTrackProgress();
    p.update({ index: 0, playing: true, msToTrackEnd: 214_000 }, 0);
    expect(p.read(0)).toEqual({ elapsedMs: 0, durationMs: 214_000, fraction: 0 });
    expect(p.read(30_000)).toMatchObject({ elapsedMs: 30_000 });
    p.update({ index: 0, playing: false, msToTrackEnd: 184_000 }, 30_000);
    expect(p.read(90_000)).toMatchObject({ elapsedMs: 30_000 });
    p.update({ index: 0, playing: true, msToTrackEnd: 184_000 }, 90_000);
    expect(p.read(100_000)).toMatchObject({ elapsedMs: 40_000 });
  });

  it('a new track starts again at zero with its own length', () => {
    const p = createTrackProgress();
    p.update({ index: 0, playing: true, msToTrackEnd: 200_000 }, 0);
    p.update({ index: 1, playing: true, msToTrackEnd: 180_000 }, 50_000);
    expect(p.read(50_000)).toEqual({ elapsedMs: 0, durationMs: 180_000, fraction: 0 });
  });

  it('never runs past the end and never goes below zero', () => {
    const p = createTrackProgress();
    p.update({ index: 0, playing: true, msToTrackEnd: 10_000 }, 0);
    expect(p.read(60_000)).toMatchObject({ elapsedMs: 10_000, fraction: 1 });
    expect(p.read(-5)).toMatchObject({ elapsedMs: 0 });
  });

  it('no track: nothing to show', () => {
    const p = createTrackProgress();
    p.update({ index: -1, playing: false, msToTrackEnd: 0 }, 0);
    expect(p.read(0)).toEqual({ elapsedMs: 0, durationMs: 0, fraction: 0 });
  });

  it('the clock reads as m:ss', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(214_000)).toBe('3:34');
    expect(formatClock(61_999)).toBe('1:01');
  });
});
