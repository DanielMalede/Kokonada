// The ink of the words on the pebble (prototype :552, :700), one rule for the board, the body reading and the letter on You.
import { hexToRgb255 } from '../color/colour';
import { INK, WHITE } from './paint';

/** A palette colour as 0..255 channels; a value that is not #RRGGBB reads as the ivory of the primary, never a throw. */
export function rgbOf(hex: string): [number, number, number] {
  try { return hexToRgb255(hex); } catch { return [225, 238, 242]; }
}

/** The pebble counts as coloured from this share of its colour on (prototype :700, `cur.mk<0.5`). */
export const WORN_FROM = 0.5;

/** The words inside the pebble take its colour's ink once it wears colour (prototype :700): dark on a light pebble, white on a
 *  deep one; on the clear lens the screen's own text colour. */
export function pebbleInk(palette: { p: string; a: string }, day: boolean, coloured: boolean): string | undefined {
  if (!coloured) return undefined;
  const mix = (hex: string, k: number, toWhite: number) => rgbOf(hex).map((v) => (toWhite ? v * (1 - toWhite) + 255 * toWhite : v * k));
  const pm = day ? mix(palette.a, 1, 0.55) : mix(palette.p, 0.82, 0);
  const lum = (0.2126 * pm[0] + 0.7152 * pm[1] + 0.0722 * pm[2]) / 255;
  return lum > 0.55 ? INK : WHITE;
}
