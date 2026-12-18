// How a glass surface looks as a plain React Native style: the part every glass component shares. The real glass (blur 18,
// saturate 1.3 over the ink) is drawn in the ink's Skia canvas (GlassLayer); this is the fill, border and highlight a
// View carries on top of it, and the whole look when blur is off (low power, or a device without it): the fallback fill (T-20).
import type { ViewStyle } from 'react-native';
import { hexToRgb255, rgbaString, srgbToHex, type Colour } from '../color/colour';
import { glassScrim } from '../glass/glassModel';
import type { PGEnv } from '../theme/PGProvider';
import { BORDER_DP } from './metrics';

type Gradient = { gradient: { angleDeg: number; from: Colour; to: Colour }; base?: Colour };
type Fill = Colour | Gradient;

const isGradient = (fill: Fill): fill is Gradient => 'gradient' in fill;

/**
 * The middle of a fill as one colour: the sheen (a gradient's two ends averaged) composited over its base, the way the
 * prototype stacks them (a gradient over a colour; a View cannot draw an angled gradient). a = as + ab(1 - as), and
 * rgb = (as*cs + ab(1 - as)*cb) / a, so a dark base under a faint white sheen stays dark and is not a white wash.
 */
export function flatten(fill: Fill): Colour {
  if (!isGradient(fill)) return fill;
  const { from, to } = fill.gradient;
  const as = ((from.alpha ?? 1) + (to.alpha ?? 1)) / 2;
  const base = fill.base;
  if (!base) return { hex: from.hex, alpha: as };
  const ab = base.alpha ?? 1;
  const a = as + ab * (1 - as);
  const cs = hexToRgb255(from.hex);
  const cb = hexToRgb255(base.hex);
  const rgb = cs.map((c, i) => (as * c + ab * (1 - as) * cb[i]) / a / 255);
  return { hex: srgbToHex([rgb[0], rgb[1], rgb[2]]), alpha: a };
}

/** A fill with the ground scrim laid under it: the scrim becomes (or sits under) the base, so a flat View shows the same stack the canvas draws. */
export function withScrim(fill: Fill, scrim: Colour): Fill {
  if (!(scrim.alpha ?? 0)) return fill;
  const base = isGradient(fill) ? fill.base : fill;
  const sa = scrim.alpha ?? 0;
  let under: Colour = scrim;
  if (base) {
    const ba = base.alpha ?? 1;
    const a = ba + sa * (1 - ba);
    const cb = hexToRgb255(base.hex);
    const cs = hexToRgb255(scrim.hex);
    const rgb = cb.map((c, i) => (ba * c + sa * (1 - ba) * cs[i]) / a / 255);
    under = { hex: srgbToHex([rgb[0], rgb[1], rgb[2]]), alpha: a };
  }
  return isGradient(fill) ? { gradient: fill.gradient, base: under } : under;
}

export type GlassKind = 'panel' | 'button';

/**
 * The glass look of a panel or pill: the blurred look when the device blurs, the fallback fill when it does not. A panel
 * carries the glass border (white 13% at night, white 85% by day); a button or pill carries the control border (white 13%
 * at night, ink 55% by day, the 3:1 non-text contrast of a control edge).
 */
export function glassLook(env: Pick<PGEnv, 't' | 'blur'>, radius: number, kind: GlassKind = 'panel'): ViewStyle {
  const { t } = env;
  const look = env.blur ? 'blur' : 'fallback';
  const fill = env.blur ? t.glass.fill : t.glass.fallbackFill;
  return {
    backgroundColor: rgbaString(flatten(withScrim(fill as Fill, glassScrim(t, look)))),
    borderColor: rgbaString(kind === 'button' ? t.controlBorder : t.glass.border),
    borderWidth: BORDER_DP,
    borderRadius: radius,
  };
}

/**
 * The look of a layer that sits over scrolling content or other panels: a sheet, a dialog, the tab bar. It paints its own
 * fallback sheet fill (0.94 at night, 0.97 by day) whatever blur says, so its legibility never depends on a blurred
 * backdrop that was measured somewhere else (a sheet that rises from off screen has no measure to blur behind).
 */
export function overlayLook(env: Pick<PGEnv, 't' | 'blur'>, radius: number): ViewStyle {
  const { t } = env;
  return { backgroundColor: rgbaString(t.glass.fallbackSheetFill), borderColor: rgbaString(t.glass.border), borderWidth: BORDER_DP, borderRadius: radius };
}
