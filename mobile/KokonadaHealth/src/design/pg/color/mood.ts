// The mood colour engine: the 16 grid anchors plus the balance centre blend into one palette (p, s, a) for a
// valence-arousal point; five body words colour the pebble before any tap; a neutral palette serves the legal and
// entry screens (R-07). Everything is read from the contract (design-tokens/pebble.tokens.json through the generated
// module); only the arithmetic lives here.
//
// The blend is the prototype's, which OPEN-9 asks us to reproduce: each anchor weighs exp(-(distance squared) / 0.035)
// ("denominator 0.035", not a Gaussian with sigma 0.035: the dev-spec wording is the one that is wrong), the weighted
// mean is taken over L, C and h as numbers, chroma is scaled by cs = 0.6 + 0.4 * recency and capped at 0.24. A mean of
// hue NUMBERS stays between the anchors' own hues (62 and 340), so a blend cannot enter the red band 345..55; the sweep
// in mood.test.ts (T-09) keeps it so.
import { oklabToOklch, oklabToSrgb, oklchToOklab, srgbToOklab } from '../../v2/color/oklab';
import { PEBBLE } from '../tokens/pebble.generated';
import { srgb01, srgbToHex } from './colour';

export type Theme = 'night' | 'day';
export type Slot = 'p' | 's' | 'a';
/** The pebble's three colours: body, shade, highlight, as #RRGGBB. */
export type Palette = { readonly p: string; readonly s: string; readonly a: string };
export type BodyWord = keyof typeof PEBBLE.color.mood.body;

type AnchorData = (typeof PEBBLE.color.mood.anchors)[keyof typeof PEBBLE.color.mood.anchors];
export type MoodAnchor = AnchorData & { readonly id: string };

export const MOOD_ANCHORS: readonly MoodAnchor[] = Object.entries(PEBBLE.color.mood.anchors).map(([id, a]) => ({ id, ...a }));
export const BODY_WORDS = Object.keys(PEBBLE.color.mood.body) as BodyWord[];

const { sigmaDenominator, chromaMax, dayLightness } = PEBBLE.color.mood.blend;
const SLOTS: readonly Slot[] = ['p', 's', 'a'];
const RECENCY_FLOOR = 0.6; // cs = 0.6 + 0.4 * rec (blend.recencyChromaScale.formula)
const RECENCY_GAIN = 0.4;

/** An OKLCH colour as #RRGGBB, the channels clamped as the prototype does. */
export function oklchToHex(L: number, C: number, h: number): string {
  return srgbToHex(oklabToSrgb(oklchToOklab({ L, C, h })));
}

export type MoodPoint = { readonly valence: number; readonly arousal: number };

const weightOf = (anchor: MoodAnchor, v: number, a: number): number =>
  Math.exp(-((v - anchor.valence) ** 2 + (a - anchor.arousal) ** 2) / sigmaDenominator);

/** The blended palette at a valence-arousal point. `recency` is 0..1 (how fresh the tap is); day uses the day lightness. */
export function moodPalette(valence: number, arousal: number, recency: number, theme: Theme): Palette {
  const weights = MOOD_ANCHORS.map((anchor) => weightOf(anchor, valence, arousal));
  const total = weights.reduce((x, y) => x + y, 0);
  const cs = RECENCY_FLOOR + RECENCY_GAIN * Math.min(1, Math.max(0, recency));
  const out = {} as Record<Slot, string>;
  for (const slot of SLOTS) {
    const mean = [0, 0, 0];
    MOOD_ANCHORS.forEach((anchor, i) => {
      for (let k = 0; k < 3; k++) mean[k] += (weights[i] * anchor.oklch[slot][k]) / total;
    });
    out[slot] = oklchToHex(theme === 'day' ? dayLightness[slot] : mean[0], Math.min(chromaMax, mean[1] * cs), mean[2]);
  }
  return out;
}

/** The anchor whose weight is greatest at the point: the mood word the pebble names after a tap. */
export function nearestAnchor(valence: number, arousal: number): MoodAnchor {
  let best = MOOD_ANCHORS[0];
  let bestWeight = -1;
  for (const anchor of MOOD_ANCHORS) {
    const w = weightOf(anchor, valence, arousal);
    if (w > bestWeight) { best = anchor; bestWeight = w; }
  }
  return best;
}

export function bodyPalette(word: BodyWord, theme: Theme): Palette {
  const c = PEBBLE.color.mood.body[word][theme];
  return { p: c.p, s: c.s, a: c.a };
}

/** The neutral palette: the colour of every legal and entry surface, whatever the mood (R-07). */
export function neutralPalette(theme: Theme): Palette {
  const n = PEBBLE.themes[theme].neutralPalette;
  return { p: n.p.hex, s: n.s.hex, a: n.a.hex };
}

/**
 * The mix of two palettes, slot by slot, in OKLCH with the hue as a plain number (never the short way round the
 * circle). The short arc between an orange (hue 68) and a blue (hue 255) runs through the red band (T-09 caught a
 * straight OKLab line doing exactly that); the numeric hue stays between the two ends, and every end is outside the
 * band, so a mix is too. A colour with no hue (grey) takes the other end's. t = 0 is `from`, t = 1 is `to`, exactly.
 */
export function mixPalettes(from: Palette, to: Palette, t: number): Palette {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const lch = (hex: string) => oklabToOklch(srgbToOklab(srgb01({ hex })));
  const mix = (x: string, y: string) => {
    const a = lch(x);
    const b = lch(y);
    const h0 = Number.isNaN(a.h) ? b.h : a.h;
    const h1 = Number.isNaN(b.h) ? a.h : b.h;
    return oklchToHex(a.L + (b.L - a.L) * t, a.C + (b.C - a.C) * t, h0 + (h1 - h0) * t);
  };
  return { p: mix(from.p, to.p), s: mix(from.s, to.s), a: mix(from.a, to.a) };
}

export type MoodReading =
  | { readonly kind: 'neutral'; readonly palette: Palette; readonly word: null }
  | { readonly kind: 'body'; readonly palette: Palette; readonly word: string }
  | { readonly kind: 'mood'; readonly palette: Palette; readonly word: string };

/**
 * What the pebble shows (DEC-207, T-21). Before a tap the colour comes from the body palette only and the word is one
 * of the five body words; with no body either, neutral and no word. A mood word and the mood palette appear only after
 * the user's tap, at the mean of the taps.
 */
export function readMood(input: { taps: readonly MoodPoint[]; body: BodyWord | null; theme: Theme }): MoodReading {
  const { taps, body, theme } = input;
  if (taps.length === 0) {
    return body === null
      ? { kind: 'neutral', palette: neutralPalette(theme), word: null }
      : { kind: 'body', palette: bodyPalette(body, theme), word: PEBBLE.color.mood.body[body].he };
  }
  const clamp = (x: number) => Math.max(-1, Math.min(1, x));
  const v = clamp(taps.reduce((s, t) => s + t.valence, 0) / taps.length);
  const a = clamp(taps.reduce((s, t) => s + t.arousal, 0) / taps.length);
  return { kind: 'mood', palette: moodPalette(v, a, 1, theme), word: nearestAnchor(v, a).he };
}
