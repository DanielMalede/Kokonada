// The UI thread's palette is the palette: the worklets of moodLive.ts give the same bytes as color/moodField.ts everywhere,
// and the mood is stepped at the prototype's own rates.
import { BODY_WORDS, type BodyWord, type Theme } from '../../color/mood';
import { paletteOfState, type MoodState } from '../../color/moodField';
import { bodyIndex, css, livePalette, rgb9, stepMoodLive } from '../moodLive';

const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThanOrEqual(0));

describe('livePalette', () => {
  it('is paletteOfState byte for byte over the mood plane, every body word, half mixes and both themes', () => {
    let seen = 0;
    for (const theme of ['night', 'day'] as Theme[]) {
      for (const body of [null, ...BODY_WORDS] as (BodyWord | null)[]) {
        for (let v = -1; v <= 1; v += 0.25) for (let a = -1; a <= 1; a += 0.25) for (const [bk, mk] of [[0, 1], [1, 1], [0.4, 1], [0, 0.35], [0.7, 0.6], [0, 0]]) {
          const s: MoodState = { v, a, rec: 0.65, bk: body === null ? 0 : bk, mk };
          near(livePalette(s, bodyIndex(body), theme === 'day'), rgb9(paletteOfState(s, body, theme)));
          seen += 1;
        }
      }
    }
    expect(seen).toBeGreaterThan(5000);
  });
});

describe('stepMoodLive', () => {
  const rest: MoodState = { v: 0, a: 0, rec: 0.65, bk: 0, mk: 0 };
  const tap = { v: 0.5, a: -0.55, rec: 0.85, body: -1, bodySource: false, colour: true };
  const after = (from: MoodState, to: typeof tap, seconds: number) => {
    let s = from;
    for (let i = 0; i < Math.round(seconds * 60); i++) s = stepMoodLive(s, to, 1 / 60);
    return s;
  };
  // The colour amount under each frame of the filmstrip of a first tap (proto-ref/motion 06).
  it.each([[0.15, 0.126], [0.4, 0.302], [0.8, 0.513], [1.5, 0.741], [2.3, 0.874], [3, 0.933], [4, 0.973], [5, 0.989], [6, 0.995]])('%s s after a first tap the pebble wears %s of its colour', (t, mk) => {
    expect(after(rest, tap, t).mk).toBeCloseTo(mk, 3);
  });
  it('the point travels at 0.8 a second, the body colour at 1.2, and the colour leaves at 3 (prototype:392-393)', () => {
    const s = after({ ...rest, bk: 1, mk: 1 }, { ...tap, colour: false, body: 2 }, 1);
    expect(s.v).toBeCloseTo(0.5 * (1 - Math.exp(-0.8)), 9);
    expect(s.a).toBeCloseTo(-0.55 * (1 - Math.exp(-0.8)), 9);
    expect(s.bk).toBeCloseTo(Math.exp(-1.2), 9);
    expect(s.mk).toBeCloseTo(Math.exp(-3), 9);
  });
  it('comes to rest exactly on the target', () => {
    expect(after({ ...rest, bk: 1 }, tap, 12)).toEqual({ v: 0.5, a: -0.55, rec: 0.85, bk: 0, mk: 1 });
  });
});

describe('css', () => {
  it('scales as the pebble\'s body does (prototype:417) and mixes toward white as its halo does (:414)', () => {
    const c = [100, 200, 51, 0, 0, 0, 0, 0, 0];
    // eslint-disable-next-line kokonada/no-color-literals -- expected output of the converter under test
    expect(css(c, 0, 0.93, 0.82)).toBe('rgba(82, 164, 42, 0.93)');
    // eslint-disable-next-line kokonada/no-color-literals -- expected output of the converter under test
    expect(css(c, 0, 0.28, 1, 0.3)).toBe('rgba(147, 217, 112, 0.28)');
  });
});
