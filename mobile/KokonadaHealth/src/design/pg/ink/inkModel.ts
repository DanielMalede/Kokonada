// The ink (דיו): the Skia colour field behind every screen. Three soft colour blobs, one per palette colour (body, shade,
// highlight), drift slowly over the ground; the top and bottom bands are dimmed where text sits. This is the pure model
// the canvas draws from: where each blob is at a time, how bright it may be, and nothing about drawing, so reduced
// motion (one frozen frame) and the text contrast cap are plain tests.
//
// The prototype draws the ink as an 82 by 178 cell field of fractal noise; here it is three blurred radial blobs, which
// the Skia canvas draws on the GPU (the field shader of the old Abyss layer is not ported: OPEN-27).
import { compositeOver, contrastOn, rgbaString, srgbToHex, type Colour } from '../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, bodyPalette, moodPalette, neutralPalette, type Palette, type Slot, type Theme } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';

export const INK_FRAME_MS = 1000 / PEBBLE.layout.field.maxFps;

const MIN_TEXT_CONTRAST = 4.5;
const TAU = Math.PI * 2;

export type InkBlob = { slot: Slot; hex: string; color: string; alpha: number; cx: number; cy: number; r: number };

type Orbit = { slot: Slot; periodMs: number; phase: number; x: number; y: number; rx: number; ry: number; r: number };
// Slow, unequal orbits so the three never line up; the radii are fractions of the screen's longer side.
const ORBITS: readonly Orbit[] = [
  { slot: 'p', periodMs: 47000, phase: 0.0, x: 0.35, y: 0.38, rx: 0.16, ry: 0.1, r: 0.62 },
  { slot: 's', periodMs: 61000, phase: 2.1, x: 0.68, y: 0.64, rx: 0.14, ry: 0.12, r: 0.58 },
  { slot: 'a', periodMs: 37000, phase: 4.2, x: 0.5, y: 0.5, rx: 0.2, ry: 0.08, r: 0.4 },
];
/** How strongly each slot is drawn, before the cap: the highlight is the faintest, so text over it stays readable. */
const SLOT_WEIGHT: Readonly<Record<Slot, number>> = { p: 1, s: 0.85, a: 0.6 };

const capCache: Partial<Record<Theme, number>> = {};

/** Every palette the ink can wear: 16 moods plus the balance centre, 5 body words, the neutral. */
function everyPalette(theme: Theme): Palette[] {
  return [
    ...MOOD_ANCHORS.map((a) => moodPalette(a.valence, a.arousal, 1, theme)),
    ...BODY_WORDS.map((w) => bodyPalette(w, theme)),
    neutralPalette(theme),
  ];
}

/**
 * The most opaque the ink may be drawn: the largest alpha at which text.3 (the faintest text) still has 4.5:1 on the
 * brightest ink under it, for every colour of every palette (T-10, the "brightest ink point" check). Found by bisection.
 */
export function inkAlphaCap(theme: Theme): number {
  const cached = capCache[theme];
  if (cached !== undefined) return cached;
  const t = PEBBLE.themes[theme];
  const holds = (alpha: number) => everyPalette(theme).every((palette) => [palette.p, palette.s, palette.a].every((hex) => {
    const ink = srgbToHex(compositeOver({ hex, alpha }, t.ground));
    return contrastOn(t.text[3], { hex: ink }) >= MIN_TEXT_CONTRAST;
  }));
  let lo = 0;
  let hi = 1;
  if (holds(hi)) { capCache[theme] = hi; return hi; }
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (holds(mid)) lo = mid; else hi = mid;
  }
  capCache[theme] = lo;
  return lo;
}

export type InkArgs = { palette: Palette; theme: Theme; width: number; height: number; tMs: number; frozen: boolean };

export function inkBlobs({ palette, theme, width, height, tMs, frozen }: InkArgs): InkBlob[] {
  const t = frozen ? 0 : tMs;
  const cap = inkAlphaCap(theme);
  const long = Math.max(width, height);
  return ORBITS.map((o) => {
    const angle = (t / o.periodMs) * TAU + o.phase;
    const hex = palette[o.slot];
    const alpha = cap * SLOT_WEIGHT[o.slot];
    const colour: Colour = { hex, alpha };
    return {
      slot: o.slot,
      hex,
      color: rgbaString(colour),
      alpha,
      cx: width * (o.x + o.rx * Math.sin(angle)),
      cy: height * (o.y + o.ry * Math.cos(angle * 0.8)),
      r: long * o.r,
    };
  });
}

/** The dimmed bands: the top 30% and everything from two thirds down (layout.quietZones). */
export function quietBands(height: number): Array<{ from: number; to: number }> {
  const { topFraction, bottomFractionFrom } = PEBBLE.layout.quietZones;
  return [{ from: height * topFraction[0], to: height * topFraction[1] }, { from: height * bottomFractionFrom, to: height }];
}
