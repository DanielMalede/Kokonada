// B11 the palette of a screen over time, as the prototype stacks it (prototype:384, 392-393): the mood POINT eases at 0.8/s
// (valence, arousal and recency), the body weight at 1.2/s toward the body and 0.8 s back, the colour weight 1.1 s toward
// colour and 0.3 s toward neutral, and the three are mixed in sRGB, never as a hue number.
import { oklabToOklch, srgbToOklab } from '../../../v2/color/oklab';
import { PEBBLE } from '../../tokens/pebble.generated';
import { srgb01 } from '../colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette } from '../mood';
import { initialMoodState, keepOutOfRed, mixSrgbHex, moodTauMs, paletteOfState, settled, stepMood, type MoodState, type MoodTarget } from '../moodField';
import { SW } from '../../__tests__/__fixtures__/swatches';

const TR = PEBBLE.color.mood.transitions;
const THEMES = ['night', 'day'] as const;
const joy = MOOD_ANCHORS.find((a) => a.id === 'joy')!;
const calm = MOOD_ANCHORS.find((a) => a.id === 'calm') ?? MOOD_ANCHORS[0];
const target = (over: Partial<MoodTarget> = {}): MoodTarget => ({ v: joy.valence, a: joy.arousal, rec: 0.85, body: null, bodySource: false, colour: true, ...over });
const run = (state: MoodState, t: MoodTarget, ms: number, frameMs = 16) => { let s = state; for (let x = 0; x < ms; x += frameMs) s = stepMood(s, t, frameMs); return s; };
const near = (x: number, want: number, tol = 0.04) => Math.abs(x - want) <= tol;

describe('the time constants are the contract\'s', () => {
  it('v, a and recency ease at 0.8 per second (tau 1250 ms)', () => {
    expect(TR.moodToMood.ratePerSecond).toBe(0.8);
    expect(moodTauMs).toBeCloseTo(1250, 6);
    const from: MoodState = { v: -1, a: -1, rec: 0, bk: 0, mk: 1 };
    const s = run(from, target({ v: 1, a: 1, rec: 1 }), 1250);
    for (const x of [s.v, s.a]) expect(near((x + 1) / 2, 1 - Math.exp(-1))).toBe(true);
    expect(near(s.rec, 1 - Math.exp(-1))).toBe(true);
  });

  it('neutral to colour: 1.1 s to 63%', () => {
    const s = run({ v: joy.valence, a: joy.arousal, rec: 0.85, bk: 0, mk: 0 }, target(), TR.neutralToColour.timeConstantMs);
    expect(near(s.mk, 1 - Math.exp(-1))).toBe(true);
  });

  it('colour to neutral on a legal screen: 0.3 s to 63%, faster than the way in', () => {
    const s = run({ v: joy.valence, a: joy.arousal, rec: 0.85, bk: 0, mk: 1 }, target({ colour: false }), TR.colourToNeutralLegal.timeConstantMs);
    expect(near(s.mk, Math.exp(-1))).toBe(true);
    expect(TR.colourToNeutralLegal.timeConstantMs).toBeLessThan(TR.neutralToColour.timeConstantMs);
  });

  it('body to mood: 0.8 s to 63% of the way off the body', () => {
    const s = run({ v: joy.valence, a: joy.arousal, rec: 0.85, bk: 1, mk: 1 }, target({ body: 'quiet', bodySource: false }), TR.bodyToMood.timeConstantMs);
    expect(near(s.bk, Math.exp(-1))).toBe(true);
  });

  it('mood to body: 1.2 per second', () => {
    const s = run({ v: joy.valence, a: joy.arousal, rec: 0.85, bk: 0, mk: 1 }, target({ body: 'quiet', bodySource: true }), 1000 / TR.bodyMix.ratePerSecond);
    expect(near(s.bk, 1 - Math.exp(-1))).toBe(true);
  });

  it('a frame length does not change where it ends up (the step is exact, not an Euler tick)', () => {
    const t = target({ v: -0.5, a: 0.5 });
    const from: MoodState = { v: 0.5, a: -0.5, rec: 0.2, bk: 0, mk: 0.3 };
    const a = run(from, t, 2000, 8);
    const b = run(from, t, 2000, 40);
    for (const k of ['v', 'a', 'rec', 'mk'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(1e-6);
  });
});

describe('the palette is the mood point\'s, then the body\'s, then the neutral\'s, mixed in sRGB', () => {
  it.each(THEMES)('fully colour, no body: it is the mood palette at the point (%s)', (theme) => {
    const s: MoodState = { v: joy.valence, a: joy.arousal, rec: 1, bk: 0, mk: 1 };
    expect(paletteOfState(s, null, theme)).toEqual(moodPalette(joy.valence, joy.arousal, 1, theme));
  });
  it.each(THEMES)('mk 0 is the neutral palette exactly, whatever the rest (%s)', (theme) => {
    for (const w of BODY_WORDS) expect(paletteOfState({ v: 0.3, a: -0.2, rec: 0.7, bk: 0.6, mk: 0 }, w, theme)).toEqual(neutralPalette(theme));
  });
  it.each(THEMES)('bk 1 is the body palette (%s)', (theme) => {
    for (const w of BODY_WORDS) expect(paletteOfState({ v: 0.3, a: -0.2, rec: 0.7, bk: 1, mk: 1 }, w, theme)).toEqual(bodyPalette(w, theme));
  });
  it('the halfway colour is the sRGB mean of the two ends, per channel, rounded as the prototype does', () => {
    expect(mixSrgbHex(SW.BLACK, SW.WHITE, 0.5)).toBe(SW.GREY);
    expect(mixSrgbHex(SW.NAVY, SW.SLATE, 0)).toBe(SW.NAVY);
    expect(mixSrgbHex(SW.NAVY, SW.SLATE, 1)).toBe(SW.SLATE);
    expect(mixSrgbHex(SW.RED, SW.BLUE, 0.5)).toBe(SW.PURPLE);
  });
  it('a mix that lands in the red band keeps its lightness and gives up chroma down to the cap; nothing else is touched', () => {
    const hc = (hex: string) => oklabToOklch(srgbToOklab(srgb01({ hex })));
    const fixed = keepOutOfRed(SW.MUD);
    expect(hc(SW.MUD).C).toBeGreaterThan(PEBBLE.color.mood.blend.chromaCapInForbiddenBand);
    expect(hc(fixed).C).toBeLessThanOrEqual(PEBBLE.color.mood.blend.chromaCapInForbiddenBand);
    expect(Math.abs(hc(fixed).L - hc(SW.MUD).L)).toBeLessThan(0.02);
    for (const clear of [SW.CLEAR_BLUE, SW.CLEAR_TEAL, SW.CLEAR_SKY, SW.GROUND]) expect(keepOutOfRed(clear)).toBe(clear);
  });
  it('the point is interpolated, not the palettes: halfway between two moods is the palette AT the halfway point', () => {
    const mid = { v: (joy.valence + calm.valence) / 2, a: (joy.arousal + calm.arousal) / 2 };
    const s: MoodState = { ...mid, rec: 1, bk: 0, mk: 1 };
    expect(paletteOfState(s, null, 'night')).toEqual(moodPalette(mid.v, mid.a, 1, 'night'));
    expect(paletteOfState(s, null, 'night')).not.toEqual(paletteOfState({ ...s, v: joy.valence, a: joy.arousal }, null, 'night'));
  });
});

describe('rest and start', () => {
  it('a state starts where its target is: colour and body weights already there', () => {
    const t = target({ body: 'quiet', bodySource: true });
    expect(initialMoodState(t)).toEqual({ v: t.v, a: t.a, rec: t.rec, bk: 1, mk: 1 });
    expect(initialMoodState(target({ colour: false }))).toMatchObject({ mk: 0 });
  });
  it('a state at rest says so, and a step of a rested state changes nothing', () => {
    const t = target();
    const s = initialMoodState(t);
    expect(settled(s, t)).toBe(true);
    expect(stepMood(s, t, 16)).toEqual(s);
  });
  it('a moving state settles, and snaps onto its target so the palette is exact (no creeping rounding)', () => {
    const t = target({ colour: false });
    const s = run({ v: 0.2, a: 0.2, rec: 0.5, bk: 0.4, mk: 1 }, t, 8000);
    expect(settled(s, t)).toBe(true);
    expect(s.mk).toBe(0);
  });
});

describe('T-09 never red, over every mix the surface can show (the numeric-hue mix is gone)', () => {
  const { forbiddenHueDeg, chromaCapInForbiddenBand } = PEBBLE.color.mood.blend;
  const inBand = (h: number) => (forbiddenHueDeg.from > forbiddenHueDeg.to ? h >= forbiddenHueDeg.from || h <= forbiddenHueDeg.to : h >= forbiddenHueDeg.from && h <= forbiddenHueDeg.to);
  const red = (hex: string) => { const { h, C } = oklabToOklch(srgbToOklab(srgb01({ hex }))); return !Number.isNaN(h) && inBand(h) && C > chromaCapInForbiddenBand; };
  const reds = (p: Palette) => [p.p, p.s, p.a].filter(red);

  it('body to mood in eleven steps, every body word and every anchor, both themes, at recency 0.65 and 1', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) for (const w of BODY_WORDS) for (const anchor of MOOD_ANCHORS) for (const rec of [0.65, 1]) for (let k = 0; k <= 10; k++) {
      const p = paletteOfState({ v: anchor.valence, a: anchor.arousal, rec, bk: k / 10, mk: 1 }, w, theme);
      for (const hex of reds(p)) offenders.push(`${theme} ${w}->${anchor.id} rec${rec} bk${k / 10} ${hex}`);
    }
    expect(offenders.slice(0, 5)).toEqual([]);
  });

  it('neutral to colour in eleven steps, every anchor and every body word, both themes', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) for (let k = 0; k <= 10; k++) {
      for (const anchor of MOOD_ANCHORS) for (const hex of reds(paletteOfState({ v: anchor.valence, a: anchor.arousal, rec: 1, bk: 0, mk: k / 10 }, null, theme))) offenders.push(`${theme} neutral->${anchor.id} mk${k / 10} ${hex}`);
      for (const w of BODY_WORDS) for (const hex of reds(paletteOfState({ v: 0, a: 0, rec: 1, bk: 1, mk: k / 10 }, w, theme))) offenders.push(`${theme} neutral->${w} mk${k / 10} ${hex}`);
    }
    expect(offenders.slice(0, 5)).toEqual([]);
  });

  it('the whole chain at once: body, mood and neutral weights on a grid, both themes', () => {
    const offenders: string[] = [];
    for (const theme of THEMES) for (const w of BODY_WORDS) for (const anchor of MOOD_ANCHORS) for (const bk of [0.25, 0.5, 0.75]) for (const mk of [0.25, 0.5, 0.75]) {
      for (const hex of reds(paletteOfState({ v: anchor.valence, a: anchor.arousal, rec: 0.85, bk, mk }, w, theme))) offenders.push(`${theme} ${w} ${anchor.id} bk${bk} mk${mk} ${hex}`);
    }
    expect(offenders.slice(0, 5)).toEqual([]);
  });

  it('without the clamp the sweep fails: a plain sRGB crossfade from the quiet body to joy passes through a red-band peach', () => {
    const raw = mixSrgbHex(bodyPalette('quiet', 'night').s, moodPalette(joy.valence, joy.arousal, 1, 'night').s, 0.4);
    expect(red(raw)).toBe(true);
    expect(red(keepOutOfRed(raw))).toBe(false);
  });

  it('the sweep can fail: a red palette is caught by the same check', () => {
    expect(red(SW.DEEP_RED)).toBe(true);
    expect(reds({ p: SW.DEEP_RED, s: SW.CLEAR_BLUE, a: SW.CLEAR_TEAL })).toEqual([SW.DEEP_RED]);
  });
});

// keepOutOfRed is a rail (the designer accepted it, OPEN-9): it gives chroma up inside the red band, so where it starts to act
// a palette can change by more in one frame than the mix alone would move it. The largest one-frame step over every transition
// the surface can play is recorded here as a number, in OKLab distance across the three slots at 16 ms frames, so a change to
// the clamp or the time constants that makes a step visibly jumpier is a red test.
describe('the largest one-frame step of a palette transition (the clamp as a rail)', () => {
  const dist = (a: string, b: string) => {
    const x = srgbToOklab(srgb01({ hex: a }));
    const y = srgbToOklab(srgb01({ hex: b }));
    return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
  };
  const stepOf = (a: Palette, b: Palette) => Math.max(dist(a.p, b.p), dist(a.s, b.s), dist(a.a, b.a));

  // The same transition without the clamp: the plain sRGB mix, so the clamp's own contribution to a step can be read off.
  const rawPalette = (st: MoodState, body: Parameters<typeof paletteOfState>[1], theme: 'night' | 'day'): Palette => {
    const neutral = neutralPalette(theme);
    if (st.mk <= 0) return neutral;
    const mood = moodPalette(st.v, st.a, st.rec, theme);
    const bp = body === null ? mood : bodyPalette(body, theme);
    return { p: mixSrgbHex(neutral.p, mixSrgbHex(mood.p, bp.p, st.bk), st.mk), s: mixSrgbHex(neutral.s, mixSrgbHex(mood.s, bp.s, st.bk), st.mk), a: mixSrgbHex(neutral.a, mixSrgbHex(mood.a, bp.a, st.bk), st.mk) };
  };

  function largestStep(paletteOf: (st: MoodState, body: Parameters<typeof paletteOfState>[1], theme: 'night' | 'day') => Palette): { step: number; where: string } {
    let step = 0;
    let where = '';
    const consider = (theme: 'night' | 'day', from: MoodState, to: MoodTarget, body: Parameters<typeof paletteOfState>[1], label: string) => {
      let st = from;
      let prev = paletteOf(st, body, theme);
      for (let t = 0; t < 6000; t += 16) {
        st = stepMood(st, to, 16);
        const next = paletteOf(st, body, theme);
        const d = stepOf(prev, next);
        if (d > step) { step = d; where = `${theme} ${label} at ${t} ms`; }
        prev = next;
      }
    };
    for (const theme of THEMES) {
      for (const anchor of MOOD_ANCHORS) {
        const goal = target({ v: anchor.valence, a: anchor.arousal, rec: 0.85 });
        consider(theme, { v: 0, a: 0, rec: 0.85, bk: 0, mk: 0 }, goal, null, `neutral to ${anchor.id}`);
        for (const w of BODY_WORDS) consider(theme, { v: anchor.valence, a: anchor.arousal, rec: 0.85, bk: 1, mk: 1 }, { ...goal, body: w, bodySource: false }, w, `${w} to ${anchor.id}`);
      }
    }
    return { step, where };
  }

  // MEASURED 2026-12-18 at 16 ms frames over every anchor and body word, both themes: the largest step is 0.0828 OKLab
  // (night, body "slowed" to joy, 1168 ms in), against 0.0180 for the plain sRGB mix of the same transitions. The clamp is what
  // makes the difference: where a mix first enters the red band it gives up chroma at once, a one-frame change of about four
  // just-noticeable differences. The designer accepted the rail (OPEN-9 stays on the contract's list); the numbers are recorded
  // so a change to the clamp or to the time constants cannot make a step jumpier unseen.
  const MEASURED_LARGEST_STEP = 0.0828;
  const MEASURED_PLAIN_STEP = 0.018;
  let measured!: { clamped: { step: number; where: string }; plain: { step: number; where: string } };
  beforeAll(() => { measured = { clamped: largestStep(paletteOfState), plain: largestStep(rawPalette) }; }, 120_000);
  const to4 = (x: number) => Math.round(x * 1e4) / 1e4;

  it('the largest one-frame step over the sweep is 0.0828 OKLab, and no larger', () => {
    expect({ where: measured.clamped.where, step: to4(measured.clamped.step) }).toEqual({ where: 'night slowed to joy at 1168 ms', step: MEASURED_LARGEST_STEP });
  });

  it('the plain sRGB mix of the same transitions steps by 0.018 at most: the rail adds the rest', () => {
    expect(to4(measured.plain.step)).toBe(MEASURED_PLAIN_STEP);
    expect(measured.plain.step).toBeLessThan(measured.clamped.step);
  });
});
