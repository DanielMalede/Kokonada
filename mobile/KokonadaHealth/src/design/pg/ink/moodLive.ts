// The palette of a moment on the UI thread: the same arithmetic as color/moodField.ts (paletteOfState), written over plain
// numbers in worklets, so a mood change repaints the ink and the pebble every frame without a React render. moodLive.test.ts
// holds the two to the same bytes over the whole mood plane; when one changes, that test fails until the other follows.
// A palette here is nine channels, 0..255: p.r p.g p.b s.r s.g s.b a.r a.g a.b (the prototype's c.p, c.s, c.a).
import { oklabToOklch, oklabToSrgb, oklchToOklab, srgbToOklab } from '../../v2/color/oklab';
import { hexToRgb255 } from '../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, neutralPalette, type BodyWord, type Palette, type Theme } from '../color/mood';
import type { MoodState, MoodTarget } from '../color/moodField';
import { PEBBLE } from '../tokens/pebble.generated';

export type Rgb9 = number[];

const flat = (p: Palette): Rgb9 => [...hexToRgb255(p.p), ...hexToRgb255(p.s), ...hexToRgb255(p.a)];
/** The nine channels of a palette of hex strings. */
export const rgb9 = flat;

const BLEND = PEBBLE.color.mood.blend;
const DENOMINATOR = BLEND.sigmaDenominator;
const CHROMA_MAX = BLEND.chromaMax;
const DAY_L = [BLEND.dayLightness.p, BLEND.dayLightness.s, BLEND.dayLightness.a];
/** One row per anchor: valence, arousal, then L C h of p, s and a. */
const ANCHORS: number[][] = MOOD_ANCHORS.map((m) => [m.valence, m.arousal, ...m.oklch.p, ...m.oklch.s, ...m.oklch.a]);
const NEUTRAL: Record<Theme, Rgb9> = { night: flat(neutralPalette('night')), day: flat(neutralPalette('day')) };
const BODY: Record<Theme, Rgb9[]> = { night: BODY_WORDS.map((w) => flat(bodyPalette(w, 'night'))), day: BODY_WORDS.map((w) => flat(bodyPalette(w, 'day'))) };
const RED_FROM = BLEND.forbiddenHueDeg.from;
const RED_TO = BLEND.forbiddenHueDeg.to;
const RED_CAP = BLEND.chromaCapInForbiddenBand;
const RED_HELD = RED_CAP * 0.9; // color/moodField.ts BAND_CHROMA

export const bodyIndex = (word: BodyWord | null): number => (word === null ? -1 : BODY_WORDS.indexOf(word));

function to255(v: number): number {
  'worklet';
  return Math.round(255 * Math.min(1, Math.max(0, v)));
}

/** The mood palette at a point (prototype palAt :241-244). */
export function moodRgb9(v: number, a: number, rec: number, day: boolean): Rgb9 {
  'worklet';
  const mean = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  let total = 0;
  for (let i = 0; i < ANCHORS.length; i++) {
    const row = ANCHORS[i];
    const w = Math.exp(-((v - row[0]) * (v - row[0]) + (a - row[1]) * (a - row[1])) / DENOMINATOR);
    total += w;
    for (let k = 0; k < 9; k++) mean[k] += w * row[2 + k];
  }
  const cs = 0.6 + 0.4 * Math.min(1, Math.max(0, rec));
  const out: Rgb9 = [];
  for (let slot = 0; slot < 3; slot++) {
    const L = day ? DAY_L[slot] : mean[slot * 3] / total;
    const rgb = oklabToSrgb(oklchToOklab({ L, C: Math.min(CHROMA_MAX, (mean[slot * 3 + 1] / total) * cs), h: mean[slot * 3 + 2] / total }));
    out.push(to255(rgb[0]), to255(rgb[1]), to255(rgb[2]));
  }
  return out;
}

function outOfRed(r: number, g: number, b: number): number[] {
  'worklet';
  const { L, C, h } = oklabToOklch(srgbToOklab([r / 255, g / 255, b / 255]));
  const inBand = RED_FROM > RED_TO ? h >= RED_FROM || h <= RED_TO : h >= RED_FROM && h <= RED_TO;
  if (Number.isNaN(h) || !inBand || C <= RED_CAP) return [r, g, b];
  const rgb = oklabToSrgb(oklchToOklab({ L, C: RED_HELD, h }));
  return [to255(rgb[0]), to255(rgb[1]), to255(rgb[2])];
}

function mix(a: number, b: number, k: number): number {
  'worklet';
  return k <= 0 ? a : k >= 1 ? b : Math.round(a + (b - a) * k);
}

/** What the ink and the pebble wear at a mood state (prototype curPal :384). `body` is a bodyIndex, -1 for none. */
export function livePalette(s: MoodState, body: number, day: boolean): Rgb9 {
  'worklet';
  const neutral = day ? NEUTRAL.day : NEUTRAL.night;
  if (s.mk <= 0) return neutral;
  const mood = moodRgb9(s.v, s.a, s.rec, day);
  const bodies = day ? BODY.day : BODY.night;
  const bodyRgb = body < 0 ? mood : bodies[body];
  const mixing = (s.bk > 0 && s.bk < 1) || s.mk < 1;
  const out: Rgb9 = [];
  for (let i = 0; i < 9; i++) out.push(mix(neutral[i], mix(mood[i], bodyRgb[i], s.bk), s.mk));
  if (!mixing) return out;
  return [...outOfRed(out[0], out[1], out[2]), ...outOfRed(out[3], out[4], out[5]), ...outOfRed(out[6], out[7], out[8])];
}

/** The prototype's rates per second (step :392-393), which the contract carries beside its rounded time constants. */
const RATES = PEBBLE.color.mood.transitions;
const MOOD_RATE = RATES.moodToMood.ratePerSecond;
const BODY_RATE = RATES.bodyMix.ratePerSecond;
const COLOUR_IN_RATE = RATES.neutralToColour.ratePerSecond;
const COLOUR_OUT_RATE = RATES.colourToNeutralLegal.ratePerSecond;
const REST_EPS = 0.002; // color/moodField.ts REST_EPS

function ease(x: number, to: number, dt: number, rate: number): number {
  'worklet';
  const next = x + (to - x) * (1 - Math.exp(-dt * rate));
  return Math.abs(next - to) < REST_EPS ? to : next;
}

/** One step of `dt` seconds of the mood state (prototype step :392-393). */
export function stepMoodLive(s: MoodState, t: Omit<MoodTarget, 'body'> & { body: number }, dt: number): MoodState {
  'worklet';
  const bk = t.body >= 0 && t.bodySource ? 1 : 0;
  const mk = t.colour ? 1 : 0;
  return {
    v: ease(s.v, t.v, dt, MOOD_RATE),
    a: ease(s.a, t.a, dt, MOOD_RATE),
    rec: ease(s.rec, t.rec, dt, MOOD_RATE),
    bk: ease(s.bk, bk, dt, BODY_RATE),
    mk: ease(s.mk, mk, dt, mk === 1 ? COLOUR_IN_RATE : COLOUR_OUT_RATE),
  };
}

/** `rgba(r, g, b, alpha)` of the slot at `at` (0 p, 3 s, 6 a), scaled by `scale` and mixed `white` of the way to white: what the canvas reads. */
export function css(c: Rgb9, at: number, alpha: number, scale = 1, white = 0): string {
  'worklet';
  const ch = (i: number) => Math.round(Math.round(c[at + i] * scale) + (255 - Math.round(c[at + i] * scale)) * white);
  // eslint-disable-next-line kokonada/no-color-literals -- builds the string the canvas reads from live channels; it is not a colour of its own
  return `rgba(${ch(0)}, ${ch(1)}, ${ch(2)}, ${alpha})`;
}
