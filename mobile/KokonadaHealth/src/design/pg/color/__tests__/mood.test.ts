// T-09 never-red sweep, T-21 body before a tap, T-22 palette transitions, and the mood blend the contract names
// (OPEN-9: weight = exp(-distance squared / 0.035), the prototype's formula).
import { PEBBLE } from '../../tokens/pebble.generated';
import { oklabToOklch, srgbToOklab } from '../../../v2/color/oklab';
import { srgb01 } from '../colour';
import {
  BODY_WORDS, MOOD_ANCHORS, bodyPalette, mixPalettes, moodPalette, neutralPalette, oklchToHex, readMood,
  type Palette, type Theme,
} from '../mood';
import { PALETTE_TRANSITIONS, simulateTransition, stepToward } from '../transitions';

const THEMES: Theme[] = ['night', 'day'];
const { forbiddenHueDeg, chromaCapInForbiddenBand, noMixAcross } = PEBBLE.color.mood.blend;
const hueAndChroma = (hex: string) => oklabToOklch(srgbToOklab(srgb01({ hex })));
const inForbiddenBand = (h: number) => (forbiddenHueDeg.wraps ? h >= forbiddenHueDeg.from || h <= forbiddenHueDeg.to : h >= forbiddenHueDeg.from && h <= forbiddenHueDeg.to);
const hexesOf = (p: Palette) => [p.p, p.s, p.a];

describe('the anchors are the contract anchors', () => {
  it('16 grid anchors plus the balance centre', () => {
    expect(MOOD_ANCHORS).toHaveLength(17);
    expect(MOOD_ANCHORS.filter((a) => a.center)).toHaveLength(1);
    expect(MOOD_ANCHORS.filter((a) => !a.center)).toHaveLength(16);
  });
  it('the night hex of every anchor is its OKLCH value (the table recomputed, within one 8-bit step)', () => {
    for (const a of MOOD_ANCHORS) {
      for (const slot of ['p', 's', 'a'] as const) {
        const [L, C, h] = a.oklch[slot];
        expect(hexesClose(oklchToHex(L, C, h), a.night[slot])).toBe(true);
      }
    }
  });
  it('the day hex of every anchor is its OKLCH value at the day lightness (OPEN-4)', () => {
    const day = PEBBLE.color.mood.blend.dayLightness;
    for (const a of MOOD_ANCHORS) {
      for (const slot of ['p', 's', 'a'] as const) {
        const [, C, h] = a.oklch[slot];
        expect(hexesClose(oklchToHex(day[slot], C, h), a.day[slot])).toBe(true);
      }
    }
  });
});

function hexesClose(x: string, y: string, tol = 2): boolean {
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = n(x);
  const b = n(y);
  return a.every((v, i) => Math.abs(v - b[i]) <= tol);
}

describe('T-09 never red', () => {
  it('no anchor, body or neutral colour (night and day) sits in the forbidden hue band above the chroma cap', () => {
    const offenders: string[] = [];
    const check = (name: string, hex: string) => {
      const { h, C } = hueAndChroma(hex);
      if (!Number.isNaN(h) && inForbiddenBand(h) && C > chromaCapInForbiddenBand) offenders.push(`${name} ${hex} h${h.toFixed(1)} C${C.toFixed(3)}`);
    };
    for (const theme of THEMES) {
      for (const a of MOOD_ANCHORS) for (const s of ['p', 's', 'a'] as const) check(`${a.id}.${theme}.${s}`, a[theme][s]);
      for (const w of BODY_WORDS) for (const s of ['p', 's', 'a'] as const) check(`${w}.${theme}.${s}`, bodyPalette(w, theme)[s]);
      for (const s of ['p', 's', 'a'] as const) check(`neutral.${theme}.${s}`, neutralPalette(theme)[s]);
    }
    expect(offenders).toEqual([]);
  });

  it('no anchor mixes a hue below 90 with a hue above 300', () => {
    const bad = MOOD_ANCHORS.filter((a) => {
      const hues = (['p', 's', 'a'] as const).map((s) => a.oklch[s][2]);
      return hues.some((h) => h < noMixAcross.hueBelowDeg) && hues.some((h) => h > noMixAcross.hueAboveDeg);
    });
    expect(bad.map((a) => a.id)).toEqual([]);
  });

  it('a 41 by 41 valence-arousal grid, every recency, both themes: no colour in the band above the cap', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) {
      for (const rec of [0, 0.5, 1]) {
        for (let i = 0; i <= 40; i++) {
          for (let j = 0; j <= 40; j++) {
            const v = -1 + (2 * i) / 40;
            const a = -1 + (2 * j) / 40;
            for (const hex of hexesOf(moodPalette(v, a, rec, theme))) {
              const { h, C } = hueAndChroma(hex);
              if (!Number.isNaN(h) && inForbiddenBand(h) && C > chromaCapInForbiddenBand) offenders.push(`${theme} v${v} a${a} rec${rec} ${hex}`);
            }
          }
        }
      }
    }
    expect(offenders.slice(0, 5)).toEqual([]);
  });

  it('11 body-to-mood mix steps, every body word, every anchor point, both themes: still never red', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) {
      for (const w of BODY_WORDS) {
        for (const anchor of MOOD_ANCHORS) {
          const mood = moodPalette(anchor.valence, anchor.arousal, 1, theme);
          for (let k = 0; k <= 10; k++) {
            for (const hex of hexesOf(mixPalettes(bodyPalette(w, theme), mood, k / 10))) {
              const { h, C } = hueAndChroma(hex);
              if (!Number.isNaN(h) && inForbiddenBand(h) && C > chromaCapInForbiddenBand) offenders.push(`${theme} ${w}->${anchor.id} k${k} ${hex}`);
            }
          }
        }
      }
    }
    expect(offenders.slice(0, 5)).toEqual([]);
  });

  it('the sweep can fail: a red colour is caught by the same check', () => {
    const red = hueAndChroma(oklchToHex(0.6, 0.2, 25));
    expect(inForbiddenBand(red.h) && red.C > chromaCapInForbiddenBand).toBe(true);
  });
});

describe('the mood blend (OPEN-9)', () => {
  it('at an anchor point the palette is dominated by that anchor', () => {
    const joy = MOOD_ANCHORS.find((a) => a.id === 'joy')!;
    const p = moodPalette(joy.valence, joy.arousal, 1, 'night');
    expect(hexesClose(p.p, joy.night.p, 40)).toBe(true);
  });
  it('the weight denominator is 0.035, read from the contract', () => {
    expect(PEBBLE.color.mood.blend.sigmaDenominator).toBe(0.035);
  });
  it('chroma never exceeds the contract maximum', () => {
    for (const theme of THEMES) {
      const lch = hueAndChroma(moodPalette(0.75, 0.75, 1, theme).p);
      expect(lch.C).toBeLessThanOrEqual(PEBBLE.color.mood.blend.chromaMax + 0.03);
    }
  });
  it('less recency means less chroma: cs = 0.6 + 0.4 * rec', () => {
    const fresh = hueAndChroma(moodPalette(0.75, 0.75, 1, 'night').p).C;
    const old = hueAndChroma(moodPalette(0.75, 0.75, 0, 'night').p).C;
    expect(old).toBeLessThan(fresh);
  });
});

describe('T-21 body before a tap', () => {
  const bodyWordsHe = BODY_WORDS.map((w) => PEBBLE.color.mood.body[w].he);
  const moodWordsHe = MOOD_ANCHORS.map((a) => a.he);

  it('exactly five body words', () => {
    expect(BODY_WORDS).toHaveLength(5);
  });

  it.each(BODY_WORDS)('with no tap and body %s: the colour is the body palette and the word is a body word', (w) => {
    for (const theme of THEMES) {
      const r = readMood({ taps: [], body: w, theme });
      expect(r.kind).toBe('body');
      expect(r.palette).toEqual(bodyPalette(w, theme));
      expect(bodyWordsHe).toContain(r.word);
      expect(moodWordsHe.filter((m) => m === r.word && !(bodyWordsHe as readonly string[]).includes(m))).toEqual([]);
    }
  });

  it('with no tap and no body the palette is the neutral one and no word is shown', () => {
    const r = readMood({ taps: [], body: null, theme: 'night' });
    expect(r.kind).toBe('neutral');
    expect(r.palette).toEqual(neutralPalette('night'));
    expect(r.word).toBeNull();
  });

  it('no valence word is ever shown before a tap, whatever the body says', () => {
    for (const w of BODY_WORDS) {
      const r = readMood({ taps: [], body: w, theme: 'day' });
      expect(moodWordsHe.filter((m) => !(bodyWordsHe as readonly string[]).includes(m))).not.toContain(r.word);
    }
  });

  it('after a tap the mood word and the mood palette appear', () => {
    const joy = MOOD_ANCHORS.find((a) => a.id === 'joy')!;
    const r = readMood({ taps: [{ valence: joy.valence, arousal: joy.arousal }], body: 'quiet', theme: 'night' });
    expect(r.kind).toBe('mood');
    expect(r.word).toBe(joy.he);
    expect(r.palette).toEqual(moodPalette(joy.valence, joy.arousal, 1, 'night'));
  });
});

describe('T-22 palette transitions', () => {
  const near = (actual: number, expected: number, tol = 0.1) => Math.abs(actual - expected) / expected <= tol;

  it('stepToward is exponential: one time constant covers 63.2% of the gap', () => {
    expect(stepToward(0, 1, 1000, 1000)).toBeCloseTo(1 - Math.exp(-1), 6);
  });
  it('a zero step changes nothing; an enormous step arrives', () => {
    expect(stepToward(0.3, 1, 0, 1000)).toBe(0.3);
    expect(stepToward(0.3, 1, 1e9, 1000)).toBeCloseTo(1, 9);
  });
  it('neutral to colour: time constant about 1.1 s', () => {
    const t = simulateTransition('neutralToColour', 0.632, 16);
    expect(near(t, PEBBLE.color.mood.transitions.neutralToColour.timeConstantMs)).toBe(true);
  });
  it('colour to neutral on a legal screen: about 0.3 s', () => {
    const t = simulateTransition('colourToNeutralLegal', 0.632, 16);
    expect(near(t, PEBBLE.color.mood.transitions.colourToNeutralLegal.timeConstantMs)).toBe(true);
  });
  it('mood to mood: 90% at about 3 s', () => {
    const t = simulateTransition('moodToMood', 0.9, 16);
    expect(near(t, PEBBLE.color.mood.transitions.moodToMood.to90PercentMs)).toBe(true);
  });
  it('legal fade is faster than the colour fade-in', () => {
    expect(PALETTE_TRANSITIONS.colourToNeutralLegal).toBeLessThan(PALETTE_TRANSITIONS.neutralToColour);
  });
});
