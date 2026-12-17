// Colour helpers over the contract's { hex, alpha? } shape. Everything a component paints comes through here, so a
// token is read as data and never retyped as a literal.
import { contrastRatio } from '../../v2/color/contrast';
import type { Srgb } from '../../v2/color/oklab';

/** A contract colour: #RRGGBB and an alpha in 0..1 (absent means 1). */
export type Colour = { readonly hex: string; readonly alpha?: number };

const HEX = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;

export function hexToRgb255(hex: string): [number, number, number] {
  const m = HEX.exec(hex);
  if (!m) throw new Error(`not a #RRGGBB colour: ${hex}`);
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

/** Gamma-encoded sRGB in 0..1 (alpha ignored). */
export function srgb01(c: Colour): Srgb {
  const [r, g, b] = hexToRgb255(c.hex);
  return [r / 255, g / 255, b / 255];
}

/** The rgba() string React Native and Skia read. `alpha` overrides the token's own. */
export function rgbaString(c: Colour, alpha?: number): string {
  const [r, g, b] = hexToRgb255(c.hex);
  // eslint-disable-next-line kokonada/no-color-literals -- the one converter between a token's hex and the rgba()/hex string React Native reads; it builds the value, it is not a colour of its own
  return `rgba(${r}, ${g}, ${b}, ${alpha ?? c.alpha ?? 1})`;
}

/** `top` laid over an opaque `under`, in gamma space (what a screen shows: the painter's composite). */
export function compositeOver(top: Colour, under: Colour): Srgb {
  const a = top.alpha ?? 1;
  const t = srgb01(top);
  const u = srgb01(under);
  return [t[0] * a + u[0] * (1 - a), t[1] * a + u[1] * (1 - a), t[2] * a + u[2] * (1 - a)];
}

/** WCAG contrast of `fg` (with its alpha) over an opaque `bg`. */
export function contrastOn(fg: Colour, bg: Colour): number {
  return contrastRatio(compositeOver(fg, bg), srgb01(bg));
}

/** Lowercase #rrggbb of an sRGB triple in 0..1, clamped. */
export function srgbToHex(rgb: Srgb): string {
  // eslint-disable-next-line kokonada/no-color-literals -- the one converter between a token's hex and the rgba()/hex string React Native reads; it builds the value, it is not a colour of its own
  return `#${rgb.map((v) => Math.round(255 * Math.min(1, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}
