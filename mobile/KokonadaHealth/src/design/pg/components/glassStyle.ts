// How a glass surface looks as a plain React Native style: the part every glass component shares. The real glass (blur 18,
// saturate 1.3 over the ink) is drawn in the ink's Skia canvas (GlassLayer); this is the fill, border and highlight a
// View carries on top of it, and the whole look when blur is off (low power, or a device without it): the fallback fill (T-20).
import type { ViewStyle } from 'react-native';
import { rgbaString, type Colour } from '../color/colour';
import type { PGEnv } from '../theme/PGProvider';
import { BORDER_DP } from './metrics';

type Gradient = { gradient: { angleDeg: number; from: Colour; to: Colour }; base?: Colour };
type Fill = Colour | Gradient;

const isGradient = (fill: Fill): fill is Gradient => 'gradient' in fill;

/** The middle of a fill, as a colour: a gradient's two ends averaged over its base (a View cannot draw an angled gradient). */
export function flatten(fill: Fill): Colour {
  if (!isGradient(fill)) return fill;
  const { from, to } = fill.gradient;
  const alpha = ((from.alpha ?? 1) + (to.alpha ?? 1)) / 2;
  const base = fill.base;
  if (!base) return { hex: from.hex, alpha };
  // Base under the sheen: the sheen's own alpha over the base's, collapsed to one colour.
  return { hex: from.hex, alpha: 1 - (1 - alpha) * (1 - (base.alpha ?? 1)) };
}

/** The glass look of a panel or pill: the blurred look when the device blurs, the fallback fill when it does not. */
export function glassLook(env: Pick<PGEnv, 't' | 'blur'>, radius: number): ViewStyle {
  const { t } = env;
  const fill = env.blur ? t.glass.fill : t.glass.fallbackFill;
  return {
    backgroundColor: rgbaString(flatten(fill as Fill)),
    borderColor: rgbaString(t.controlBorder),
    borderWidth: BORDER_DP,
    borderRadius: radius,
  };
}
