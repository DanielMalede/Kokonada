// The Pebble & Glass type scale (typography.* of the contract). Seven steps, each with its size at 100%, 130% and 200%
// font scale. A component draws a step at its 100% size with allowFontScaling on, and the OS scales it (on Android by its
// own non-linear curve, which is what the 130% and 200% columns record); `sizeSp` reproduces the table for layout
// decisions and tests, interpolating between its points.
import { fontFace, type FontFaceStyle } from '../../v2/typeface/faces';
import { PEBBLE, PEBBLE_EXTRAS } from '../tokens/pebble.generated';

export type Step = keyof typeof PEBBLE.typography.scale;
export const STEPS = Object.keys(PEBBLE.typography.scale) as Step[];

const POINTS = [
  { scale: 1, key: '100%' },
  { scale: 1.3, key: '130%' },
  { scale: 2, key: '200%' },
] as const;
export const FONT_SCALE_LARGE = POINTS[1].scale;
export const FONT_SCALE_MAX = POINTS[2].scale;

/** The size of `step` in sp at a font scale: the table at 1, 1.3 and 2, a straight line between and beyond them. */
export function sizeSp(step: Step, fontScale: number): number {
  const sizes = PEBBLE.typography.scale[step].sizeSp;
  const at = (i: number) => sizes[POINTS[i].key];
  if (fontScale <= POINTS[0].scale) return at(0) * fontScale;
  for (let i = 0; i < POINTS.length - 1; i++) {
    const lo = POINTS[i];
    const hi = POINTS[i + 1];
    if (fontScale <= hi.scale) return at(i) + ((at(i + 1) - at(i)) * (fontScale - lo.scale)) / (hi.scale - lo.scale);
  }
  const last = POINTS.length - 1;
  const slope = (at(last) - at(last - 1)) / (POINTS[last].scale - POINTS[last - 1].scale);
  return at(last) + slope * (fontScale - POINTS[last].scale);
}

const extras = (path: string) => PEBBLE_EXTRAS[path] as { lineHeightRatio?: number; maxFontSizeMultiplier?: number } | undefined;
/** The default ratio for a step the sources are silent on (OPEN-18): body's. */
const DEFAULT_LINE_HEIGHT_RATIO = extras('typography.scale.body')?.lineHeightRatio ?? 1;

export function lineHeightRatioFor(step: Step): number {
  return extras(`typography.scale.${step}`)?.lineHeightRatio ?? DEFAULT_LINE_HEIGHT_RATIO;
}

/** The line height in sp: the step's size at `fontScale` times its ratio (ratios, not dp, so large text scales cleanly). */
export function lineHeightFor(step: Step, fontScale = 1): number {
  return sizeSp(step, fontScale) * lineHeightRatioFor(step);
}

/** The cap for a voice.m or voice.l step (derived: its 200% size over its 100% size); undefined for every other step. */
export function maxFontSizeMultiplierFor(step: Step): number | undefined {
  return (PEBBLE.typography.rules.maxFontSizeMultiplierOnlyOn as readonly string[]).includes(step)
    ? extras(`typography.scale.${step}`)?.maxFontSizeMultiplier
    : undefined;
}

/** What every Text needs besides its style: font scaling on, and the cap where the contract sets one. */
export function textProps(step: Step): { allowFontScaling: true; maxFontSizeMultiplier?: number } {
  const cap = maxFontSizeMultiplierFor(step);
  return cap === undefined ? { allowFontScaling: true } : { allowFontScaling: true, maxFontSizeMultiplier: cap };
}

/** The weights the prototype draws in the UI face, whatever the size. */
const UI_WEIGHTS: readonly number[] = [400, 500, PEBBLE.typography.extra.weight600];

export type FontStyleFor = { family: string; weight: number; style: FontFaceStyle };

/**
 * The face of a step at a weight (its first listed weight by default). The Heebo steps take 400, 500 and 600, which the
 * prototype draws at every UI size: 500 on a 16 row title and a glass button (:49, :51), 600 on the 12 chosen tab (:59). The
 * voice has one weight. Anything else throws.
 */
export function fontStyleFor(step: Step, weight?: number): FontStyleFor {
  const def = PEBBLE.typography.scale[step];
  const w = weight ?? def.weights[0];
  const listed = (def.weights as readonly number[]).includes(w);
  const allowedUi = def.family === PEBBLE.typography.families.ui && UI_WEIGHTS.includes(w);
  if (!listed && !allowedUi) throw new Error(`${step} is not drawn at weight ${w}`);
  return { family: def.family, weight: w, style: fontFace(def.family, w) };
}

const NAMED_WEIGHT: Readonly<Record<string, number>> = { normal: 400, bold: 700 };
/** The weight a caller's style asks for (`fontWeight: '500'`), as a number; undefined when it asks for none. */
export function weightAsked(fontWeight: string | number | undefined): number | undefined {
  if (fontWeight === undefined) return undefined;
  const w = NAMED_WEIGHT[fontWeight] ?? Number(fontWeight);
  return Number.isFinite(w) ? w : undefined;
}

/**
 * The weight a step draws for one a style asks for: that weight where the app holds a file of it, else the nearest it holds (700 is
 * the 600 file, and the voice has one weight). A style's weight comes from anywhere, so it never throws; a `weight` prop does.
 */
export function nearestWeight(step: Step, asked: number): number {
  const def = PEBBLE.typography.scale[step];
  const held = def.family === PEBBLE.typography.families.ui ? UI_WEIGHTS : (def.weights as readonly number[]);
  return held.reduce((best, w) => (Math.abs(w - asked) < Math.abs(best - asked) ? w : best));
}

/** Pairs of items stack below 375dp width or above 150% font scale. */
export function shouldStack(widthDp: number, fontScale: number): boolean {
  const { stackPairsBelowWidthDp, stackPairsAboveFontScale } = PEBBLE.typography.rules.reflow;
  return widthDp < stackPairsBelowWidthDp || fontScale > stackPairsAboveFontScale;
}

/** Heart rate, HRV, times and percentages: figures of one width, so a live number does not jitter. */
export const tabularNumbers: { fontVariant: Array<'tabular-nums'> } = { fontVariant: ['tabular-nums'] };

const LRI = '\u2066'; // left-to-right isolate
const PDI = '\u2069'; // pop directional isolate
/** An English or numeric range in a Hebrew line, isolated so it reads left to right. */
export function bidiIsolate(text: string): string {
  return `${LRI}${text}${PDI}`;
}
