// The palette a screen shows over time, as the prototype stacks it (prototype:384, 392-393). Three things move, each as an
// exponential approach with its own time constant from the contract (T-22):
//   the mood POINT (valence, arousal, recency) eases toward the user's own taps at 0.8 per second;
//   the body weight bk moves toward the body palette at 1.2 per second and back off it with a 0.8 s time constant;
//   the colour weight mk moves from neutral toward colour with a 1.1 s time constant and back to neutral with 0.3 s.
// The palette at any moment is the mood palette AT the eased point, mixed with the body palette by bk, mixed with the
// neutral palette by mk, each mix in sRGB, per channel and rounded, the way the prototype's mixC does. A hue is never
// averaged as a number and two palettes are never mixed in OKLCH: the point moves, the palette follows (T-09 sweeps every
// mix in moodField.test.ts).
import { PEBBLE } from '../tokens/pebble.generated';
import { oklabToOklch, srgbToOklab } from '../../v2/color/oklab';
import { hexToRgb255, srgb01, srgbToHex } from './colour';
import { bodyPalette, moodPalette, neutralPalette, oklchToHex, type BodyWord, type Palette, type Theme } from './mood';
import { PALETTE_TRANSITIONS, stepToward } from './transitions';

const TR = PEBBLE.color.mood.transitions;

/** Time constants (ms). The mood point's is the contract's 0.8 per second. */
export const moodTauMs = 1000 / TR.moodToMood.ratePerSecond;
const BODY_IN_TAU_MS = 1000 / TR.bodyMix.ratePerSecond;
const REST_EPS = 0.002;

export type MoodState = { v: number; a: number; rec: number; bk: number; mk: number };

export type MoodTarget = {
  /** The mood point the taps mean to (the last one, or the mean of the taps). */
  v: number;
  a: number;
  /** How fresh the mood is: 0..1 (the prototype uses 0.85 with a live reading and 0.65 without). */
  rec: number;
  /** The body word colouring the pebble, or null. */
  body: BodyWord | null;
  /** The body is the source of colour now: the body screen with a live reading, or no tap yet. */
  bodySource: boolean;
  /** The surface wears colour: false on a legal, entry, lock or neutral-layer screen, and before there is anything to show. */
  colour: boolean;
};

export function initialMoodState(t: MoodTarget): MoodState {
  return { v: t.v, a: t.a, rec: t.rec, bk: t.body !== null && t.bodySource ? 1 : 0, mk: t.colour ? 1 : 0 };
}

const snap = (x: number, to: number) => (Math.abs(x - to) < REST_EPS ? to : x);

/** One step of `dtMs`, exact for any frame length (each variable is a closed-form exponential approach). */
export function stepMood(s: MoodState, t: MoodTarget, dtMs: number): MoodState {
  const bodyTarget = t.body !== null && t.bodySource ? 1 : 0;
  const colourTarget = t.colour ? 1 : 0;
  return {
    v: snap(stepToward(s.v, t.v, dtMs, moodTauMs), t.v),
    a: snap(stepToward(s.a, t.a, dtMs, moodTauMs), t.a),
    rec: snap(stepToward(s.rec, t.rec, dtMs, moodTauMs), t.rec),
    bk: snap(stepToward(s.bk, bodyTarget, dtMs, bodyTarget === 1 ? BODY_IN_TAU_MS : PALETTE_TRANSITIONS.bodyToMood), bodyTarget),
    mk: snap(stepToward(s.mk, colourTarget, dtMs, colourTarget === 1 ? PALETTE_TRANSITIONS.neutralToColour : PALETTE_TRANSITIONS.colourToNeutralLegal), colourTarget),
  };
}

export function settled(s: MoodState, t: MoodTarget): boolean {
  const bodyTarget = t.body !== null && t.bodySource ? 1 : 0;
  return s.v === t.v && s.a === t.a && s.rec === t.rec && s.bk === bodyTarget && s.mk === (t.colour ? 1 : 0);
}

/** `a` toward `b` by `k` in sRGB, per channel, rounded. */
export function mixSrgbHex(a: string, b: string, k: number): string {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const x = hexToRgb255(a);
  const y = hexToRgb255(b);
  return srgbToHex([0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k) / 255) as [number, number, number]);
}

const { forbiddenHueDeg, chromaCapInForbiddenBand } = PEBBLE.color.mood.blend;
/** The chroma a colour inside the forbidden band is held to: a little under the contract's cap, so 8-bit rounding cannot tip it over. */
const BAND_CHROMA = chromaCapInForbiddenBand * 0.9;
const inBand = (h: number) => (forbiddenHueDeg.from > forbiddenHueDeg.to ? h >= forbiddenHueDeg.from || h <= forbiddenHueDeg.to : h >= forbiddenHueDeg.from && h <= forbiddenHueDeg.to);

/**
 * Never red (T-09), by construction. A straight sRGB crossfade between a warm palette and a cold one passes through a muted
 * peach or salmon, whose hue is inside the forbidden band 345..55 at a chroma above the cap; the sweep in moodField.test.ts
 * finds it. A colour that lands there keeps its lightness and gives up chroma down to the cap, so the middle of such a
 * crossfade goes through a soft grey, never through red. Everything outside the band, and every end of a mix, is untouched.
 */
export function keepOutOfRed(hex: string): string {
  const { L, C, h } = oklabToOklch(srgbToOklab(srgb01({ hex })));
  if (Number.isNaN(h) || !inBand(h) || C <= chromaCapInForbiddenBand) return hex;
  return oklchToHex(L, BAND_CHROMA, h);
}

const SLOTS = ['p', 's', 'a'] as const;

export function paletteOfState(s: MoodState, body: BodyWord | null, theme: Theme): Palette {
  const neutral = neutralPalette(theme);
  if (s.mk <= 0) return neutral;
  const mood = moodPalette(s.v, s.a, s.rec, theme);
  const bodyPal = body === null ? mood : bodyPalette(body, theme);
  const out = {} as Record<(typeof SLOTS)[number], string>;
  const mixing = s.bk > 0 && s.bk < 1 || s.mk < 1;
  for (const slot of SLOTS) {
    const mixed = mixSrgbHex(neutral[slot], mixSrgbHex(mood[slot], bodyPal[slot], s.bk), s.mk);
    out[slot] = mixing ? keepOutOfRed(mixed) : mixed;
  }
  return out;
}
