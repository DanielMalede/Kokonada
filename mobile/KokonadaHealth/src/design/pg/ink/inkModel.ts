// The ink (דיו): the Skia colour field behind every screen. Three soft colour blobs, one per palette colour (body, shade,
// highlight), drift slowly over the ground; the top and bottom bands are dimmed where text sits. This is the pure model
// the canvas draws from: where each blob is at a time, how bright it may be, and nothing about drawing, so reduced
// motion (one frozen frame) and the text contrast cap are plain tests.
//
// The prototype's ink is an 82 by 178 cell field of fractal noise; inkShader.ts draws it as a Skia runtime shader. The three
// blurred radial blobs below are what is drawn when the shader cannot be compiled (inkEffect.ts says so), and the model
// of the field's other rules is here too: its layer opacity, and the strength of the quiet zones that keep text readable.
import { compositeOver, contrastOn, hexToRgb255, rgbaString, srgbToHex, type Colour } from '../color/colour';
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

/** Where the text the bands protect ends, in the 390 by 844 frame: the title box ends 200 dp below the top edge, the footer box starts 224 dp above the bottom edge (y 620 of 844). */
export const TEXT_TOP_END_DP = 200;
export const TEXT_BOTTOM_START_DP = 224;

/**
 * How far past the text a band fades out. The prototype's own bands are weaker and fade over all their 250 dp (:404), so they
 * have no edge; ours hold their strength under the text, and faded over 53 dp they showed as a line across the ink.
 */
export const QUIET_FADE_DP = 105;
/** The fade's shape: it leaves the hold and reaches nothing without a corner. */
const FADE_STEPS = 6;
const FADE = Array.from({ length: FADE_STEPS + 1 }, (_, i) => { const k = i / FADE_STEPS; return { k, a: 1 - k * k * (3 - 2 * k) }; });

/** Where the screen's own text stands, when it is asked (quietFollows): the top text's end and the footer's start, in dp from the top edge. */
export type QuietText = { topEnd?: number; bottomStart?: number };

/**
 * Whether the bands follow the text a screen measured (UI-714). The two holds above are the text's at 100% on a phone of the usual
 * height, and there they stay as they are; at large text, or on a phone so short that the contract's zones cut a hold, the text
 * reaches past them.
 */
export function quietFollows(height: number, fontScale: number): boolean {
  const [top, bottom] = quietBands(height);
  return fontScale > 1 || top.to < TEXT_TOP_END_DP || bottom.from > height - TEXT_BOTTOM_START_DP;
}

export type QuietBand = { from: number; to: number; positions: number[]; alphas: number[] };

/**
 * The bands as they are drawn: each holds the full strength `qa` across its text box, from the screen edge to y 200 at the
 * top and from y (height - 224) to the edge at the bottom, and fades to nothing over the next 105 dp towards the middle. On a
 * short screen the hold stops at the contract's zones (30% and 66%) and the fades stop at the middle. `text` moves a hold out to
 * the text that stands there, never in, and the fade after it keeps its 105 dp. Positions run 0..1 from `from` to `to`.
 */
export function quietBandStops(height: number, qa: number, text: QuietText = {}): QuietBand[] {
  const [top, bottom] = quietBands(height);
  const usualTop = Math.min(TEXT_TOP_END_DP, top.to);
  const usualBottom = Math.max(height - TEXT_BOTTOM_START_DP, bottom.from);
  const topHold = Math.min(height, Math.max(usualTop, text.topEnd ?? 0));
  const bottomHold = Math.max(0, Math.min(usualBottom, text.bottomStart ?? height));
  const topEnd = Math.min(topHold + QUIET_FADE_DP, topHold > usualTop ? height : height / 2);
  const bottomStart = Math.max(bottomHold - QUIET_FADE_DP, bottomHold < usualBottom ? 0 : height / 2);
  return [
    { from: top.from, to: topEnd, positions: [0, ...FADE.map(({ k }) => (topHold + k * (topEnd - topHold)) / topEnd)], alphas: [qa, ...FADE.map(({ a }) => qa * a)] },
    { from: bottomStart, to: height, positions: [...FADE.map(({ k }) => (bottomHold - k * (bottomHold - bottomStart) - bottomStart) / (height - bottomStart)).reverse(), 1], alphas: [...FADE.map(({ a }) => qa * a).reverse(), qa] },
  ];
}

/** The strength the bands draw at y (the oracle for every contrast test, read from the same stops the canvas draws). */
export function qaAt(y: number, height: number, qa: number, text?: QuietText): number {
  let drawn = 0;
  for (const band of quietBandStops(height, qa, text)) {
    if (y < band.from || y > band.to) continue;
    const k = (y - band.from) / (band.to - band.from);
    for (let i = 1; i < band.positions.length; i++) {
      if (k <= band.positions[i]) {
        const span = band.positions[i] - band.positions[i - 1];
        const here = span === 0 ? band.alphas[i] : band.alphas[i - 1] + ((band.alphas[i] - band.alphas[i - 1]) * (k - band.positions[i - 1])) / span;
        // Two bands that meet lie one over the other.
        drawn = drawn === 0 ? here : 1 - (1 - drawn) * (1 - here);
        break;
      }
    }
  }
  return drawn;
}

/** The brightest the field is drawn before the layer's opacity (prototype:297: 0.62 at night, 0.5 by day). */
export const FIELD_PEAK_ALPHA: Readonly<Record<Theme, number>> = { night: 0.62, day: 0.5 };

/** The layer's opacity (prototype:399): the field's own scale per screen, how much colour the screen wears, brighter by day. */
export function inkOpacity({ theme, mk, fieldOn, ink }: { theme: Theme; mk: number; fieldOn: boolean; ink: number }): number {
  'worklet';
  return (fieldOn ? 1 : 0.55) * ink * (0.55 + 0.45 * mk) * (theme === 'day' ? 1.1 : 1);
}

/** The prototype's quiet-zone strengths (prototype:404): the least the bands dim the ink by. */
export const QUIET_FLOOR: Readonly<Record<Theme, number>> = { night: 0.42, day: 0.38 };

const unit = (hex: string): [number, number, number] => hexToRgb255(hex).map((v) => v / 255) as [number, number, number];

/** What the screen shows where the field has colour `col` (0..1 per channel) at `alpha`, with a quiet band dimming it by `qa`: added to the ground at night ('plus'), laid over it by day. */
export function inkPixel(theme: Theme, col: readonly number[], alpha: number, qa: number, opacity = inkOpacity({ theme, mk: 1, fieldOn: true, ink: 1 })): string {
  const g = unit(PEBBLE.themes[theme].ground.hex);
  const a = Math.min(1, alpha * opacity);
  const px = col.map((v, k) => (theme === 'night' ? Math.min(1, g[k] + v * a) : v * a + g[k] * (1 - a))).map((v, k) => v * (1 - qa) + g[k] * qa);
  return srgbToHex(px as [number, number, number]);
}

/** Which palettes a band has to hold text over: every colour the ink can wear, or only the neutral palette (the entry screens and the legal ones). */
export type QuietScope = 'mood' | 'entry';

export const paletteHexes = (theme: Theme, scope: QuietScope): string[] => (scope === 'entry' ? [neutralPalette(theme)] : everyPalette(theme)).flatMap((p) => [p.p, p.s, p.a]);

/** The colour of the scope's palettes that leaves the faintest text the least contrast at the field's peak. */
export function brightestInk(theme: Theme, scope: QuietScope = 'mood'): string {
  const t = PEBBLE.themes[theme];
  let worst = Infinity;
  let pick = '';
  for (const hex of paletteHexes(theme, scope)) {
    const c = contrastOn(t.text[3], { hex: inkPixel(theme, unit(hex), FIELD_PEAK_ALPHA[theme], 0) });
    if (c < worst) { worst = c; pick = hex; }
  }
  return pick;
}

/** The y values the title and footer boxes span in the base frame, sampled every 8 dp. */
const TEXT_SAMPLES: number[] = [...Array.from({ length: 26 }, (_, i) => i * 8), ...Array.from({ length: 29 }, (_, i) => 620 + i * 8)].filter((y) => y <= 844);

const quietCache: Partial<Record<string, number>> = {};

/**
 * How strongly the top and bottom bands dim the ink (T-10, T-25): the prototype's strength, raised only as far as the
 * faintest text (text.3) needs 4.5:1 on the brightest ink the field can show under it. Found by bisection. The field itself
 * is not capped: the bands carry the text, and the middle of the screen carries glass tiles. The entry screens, which the
 * prototype leaves undimmed, wear the neutral palette alone and get the least dimming that holds the same line (often none).
 */
export function quietAlpha(theme: Theme, scope: QuietScope = 'mood'): number {
  const key = `${theme}.${scope}`;
  const cached = quietCache[key];
  if (cached !== undefined) return cached;
  const t = PEBBLE.themes[theme];
  const ink = unit(brightestInk(theme, scope));
  // The least the drawn profile gives anywhere under the text: its hold, so the bisection follows the profile if it changes.
  const underText = (qa: number) => Math.min(...TEXT_SAMPLES.map((y) => qaAt(y, PEBBLE.layout.baseScreen.heightDp, qa)));
  const holds = (qa: number) => contrastOn(t.text[3], { hex: inkPixel(theme, ink, FIELD_PEAK_ALPHA[theme], underText(qa)) }) >= MIN_TEXT_CONTRAST;
  let result = scope === 'entry' ? 0 : QUIET_FLOOR[theme];
  if (!holds(result)) {
    let lo = result;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (holds(mid)) hi = mid; else lo = mid;
    }
    result = hi;
  }
  quietCache[key] = result;
  return result;
}
