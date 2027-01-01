// UI-1001 (LOOK-1 finding 3): the pebble and the ink keep the last mood's colour after the points are undone, cleared or saved
// (prototype moodNow :376: taps, else a live body, else S.lastMood; undo/clear/savem :766, :789-790 keep it). A live body word
// still wins over it.
import { surfaceMoodOf } from '../surface';

const base = { screen: 'session' as const, taps: [], bodyState: null, afterMode: false, pulseWord: null };

describe('the last mood', () => {
  it('no points and no body: the last mood is the point', () => {
    expect(surfaceMoodOf({ ...base, lastMood: { x: 0.4, y: -0.2 } }).point).toEqual({ valence: 0.4, arousal: -0.2 });
  });
  it('points win over it', () => {
    expect(surfaceMoodOf({ ...base, taps: [{ x: -0.5, y: 0.5 }], lastMood: { x: 0.4, y: -0.2 } }).point).toEqual({ valence: -0.5, arousal: 0.5 });
  });
  it('a body word wins over it', () => {
    expect(surfaceMoodOf({ ...base, bodyState: 'calm' as never, lastMood: { x: 0.4, y: -0.2 } }).point).toBeNull();
  });
  it('none kept: clear, as before', () => {
    expect(surfaceMoodOf({ ...base, lastMood: null }).point).toBeNull();
  });
});
