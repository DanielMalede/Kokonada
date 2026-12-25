// What a person reads on a glass tile, worked out from the pixels behind it: the oracle of the ceiling's tests.
import { compositeOver, contrastOn, srgbToHex, type Colour } from '../../../color/colour';
import type { PGEnv } from '../../../theme/PGProvider';
import type { Fill } from '../../glassModel';

export type Rgb = readonly [number, number, number];
export const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const luminance = (c: Rgb): number => 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);

/** The least contrast any text role has on `fill` (its base and both ends of its sheen) over `backdrop`. */
export function textOnGlass(t: PGEnv['t'], fill: Fill, backdrop: Rgb): number {
  let under: Colour = { hex: srgbToHex(backdrop) };
  if (fill.base) under = { hex: srgbToHex(compositeOver(fill.base, under)) };
  const ends = fill.gradient ? [fill.gradient.from, fill.gradient.to] : [];
  const tops = ends.length > 0 ? ends.map((end) => ({ hex: srgbToHex(compositeOver(end, under)) })) : [under];
  return Math.min(...tops.flatMap((top) => ([3, 2, 1] as const).map((k) => contrastOn(t.text[k], top))));
}
