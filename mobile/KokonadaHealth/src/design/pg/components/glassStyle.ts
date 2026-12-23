// How a glass surface looks as a plain React Native style: the prototype's .gs (prototype:40-42) without its backdrop blur,
// which the ink's Skia canvas draws behind it (GlassLayer). The View paints everything else itself, so the glass moves with
// its tile in the same frame and looks the same before and after the canvas knows where the tile is.
import type { BoxShadowValue, ViewStyle } from 'react-native';
import { hexToRgb255, rgbaString, srgbToHex, type Colour } from '../color/colour';
import { glassScrim } from '../glass/glassModel';
import type { PGEnv } from '../theme/PGProvider';
import { BORDER_DP } from './metrics';

type Gradient = { gradient: { angleDeg: number; from: Colour; to: Colour }; base?: Colour };
type Fill = Colour | Gradient;

const isGradient = (fill: Fill): fill is Gradient => 'gradient' in fill;

/**
 * The middle of a fill as one colour: the sheen (a gradient's two ends averaged) composited over its base, the way the
 * prototype stacks them (a gradient over a colour), for a check or a surface that can only take one colour. a = as + ab(1 - as), and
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

/** A fill as a View paints it: the base colour, and the angled sheen over it (CSS background: linear-gradient(...), colour). */
export function fillStyle(fill: Fill): ViewStyle {
  if (!isGradient(fill)) return { backgroundColor: rgbaString(fill) };
  const { angleDeg, from, to } = fill.gradient;
  return {
    backgroundColor: fill.base ? rgbaString(fill.base) : 'transparent',
    experimental_backgroundImage: [{ type: 'linear-gradient', direction: `${angleDeg}deg`, colorStops: [{ color: rgbaString(from) }, { color: rgbaString(to) }] }],
  };
}

/** The light on the glass's top edge: inset 0 1px 0 (prototype:40 and :42). */
const highlight = (t: PGEnv['t']): BoxShadowValue => ({ inset: true, offsetX: 0, offsetY: 1, blurRadius: 0, color: rgbaString(t.glass.topHighlight) });

/**
 * The highlight and the soft shadow of a glass surface. `boxShadow`, not elevation or the shadow* props: those draw nothing
 * or a hard grey rim on Android, and this one is cut out under the glass, so a translucent tile is not darkened by its own
 * shadow. Android draws it from API 28 (the inset one from 29); below that the glass has no shadow.
 */
export function glassShadow(t: PGEnv['t']): BoxShadowValue[] {
  const s = t.glass.shadow;
  return [highlight(t), { offsetX: s.offsetX, offsetY: s.offsetY, blurRadius: s.blur, color: rgbaString(s.color) }];
}

/**
 * The glass look of a panel or pill, painted whole by its own View: the ground scrim and base, the 160 degree sheen, the
 * border, the top highlight and the shadow. The ink canvas adds only the blur behind it. A panel carries the glass border
 * (white 13% at night, white 85% by day); a button or pill the control border (white 13% at night, ink 55% by day, the 3:1
 * non-text contrast of a control edge). With blur off the fill is the fallback one, the rest is the same (prototype:102).
 */
export function glassLook(env: Pick<PGEnv, 't' | 'blur'>, radius: number, kind: GlassKind = 'panel'): ViewStyle {
  const { t } = env;
  const fill = env.blur ? t.glass.fill : t.glass.fallbackFill;
  return {
    ...fillStyle(withScrim(fill as Fill, glassScrim(t, env.blur ? 'blur' : 'fallback'))),
    borderColor: rgbaString(kind === 'button' ? t.controlBorder : t.glass.border),
    borderWidth: BORDER_DP,
    borderRadius: radius,
    boxShadow: glassShadow(t),
  };
}

/**
 * The look of a layer that sits over scrolling content or other panels: a sheet, a dialog, a toast. Its own fill is the
 * fallback sheet fill (0.94 at night, 0.97 by day), whatever blur says: that is what battery saver shows, and what shows for
 * the moment before the frosted picture of the screen behind it (FrostLayer) fades in over it.
 */
export function overlayLook(env: Pick<PGEnv, 't' | 'blur'>, radius: number): ViewStyle {
  const { t } = env;
  return { backgroundColor: rgbaString(t.glass.fallbackSheetFill), borderColor: rgbaString(t.glass.border), borderWidth: BORDER_DP, borderRadius: radius, boxShadow: glassShadow(t) };
}

/** What lies over the frosted picture: the glass fill on the scrim that picture needs, and the top highlight. */
export function frostLook(t: PGEnv['t'], scrim: Colour): ViewStyle {
  return { ...fillStyle(withScrim(t.glass.fill as Fill, scrim)), boxShadow: [highlight(t)] };
}

/** Where a sticky action bar's fade ends: 26% in a sheet (prototype:144-145), the token's stop in a dialog (:143, :146). */
const SHEET_BAR_STOP = 0.26;
const PERCENT = 100;

/**
 * The background of a sticky action bar inside a sheet or a dialog: content scrolls under it and fades out into the panel
 * colour (prototype:143-146). Lay the bar OVER the end of the scroll (position absolute), not after it, or nothing fades.
 */
export function actionBarLook(t: PGEnv['t'], where: 'sheet' | 'dialog'): ViewStyle {
  const { from, to, stopAt } = t.dialogActionBar.gradient;
  const stop = where === 'sheet' ? SHEET_BAR_STOP : stopAt;
  return { experimental_backgroundImage: [{ type: 'linear-gradient', direction: 'to bottom', colorStops: [{ color: rgbaString(from) }, { color: rgbaString(to), positions: [`${stop * PERCENT}%`] }] }] };
}
