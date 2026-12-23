// The pebble's look (prototype pebble() :412-418 and clearGlass() :303-309) as plain data: the 6 second breath, the halo
// around it, the shaded body, the rim line, the slight ellipse. Pebble.tsx draws it; nothing here touches Skia.
import { hexToRgb255, rgbaString, srgbToHex } from '../color/colour';
import type { Palette, Theme } from '../color/mood';
import { mixSrgbHex } from '../color/moodField';
import { PEBBLE } from '../tokens/pebble.generated';
import { css, type Rgb9 } from './moodLive';
import { LENS_RIM_DAY, LENS_SHADOW_DAY, LENS_SHADOW_NIGHT, PEBBLE_WHITE } from './pebbleColours';

const BREATH = PEBBLE.motion.pebbleBreath; // 6000 ms, 0.02, inhale 0.4 of the cycle, never tied to the heart rate
export const BREATH_PERIOD_S = BREATH.periodMs / 1000;
const BREATH_DEPTH = BREATH.scaleAmplitude;
const BREATH_RISE = BREATH.inhaleFraction;

/** The pebble's scale at `tSeconds` of its breath: up a quarter sine to 1.02 at 40% of the 6 s, down a quarter cosine to 1. */
export function breathScale(tSeconds: number): number {
  'worklet';
  const bp = (tSeconds % BREATH_PERIOD_S) / BREATH_PERIOD_S;
  const lift = bp < BREATH_RISE ? Math.sin((bp / BREATH_RISE) * (Math.PI / 2)) : Math.cos(((bp - BREATH_RISE) / (1 - BREATH_RISE)) * (Math.PI / 2));
  return 1 + BREATH_DEPTH * lift;
}

/** The clear lens's radius at `tSeconds`: a 1.5% swell on a sine of period 4 pi seconds (prototype:303). */
export function lensRadius(r: number, tSeconds: number): number {
  'worklet';
  return r * (1 + 0.015 * Math.sin(tSeconds * 0.5));
}

/** The body is a slight ellipse (a hair flatter than wide, turned 0.2 rad), never a circle (prototype:416). */
export const ELLIPSE = { ratio: 0.97, rotation: 0.2 } as const;

/** The halo round the body: full to 0.6 radii, gone at 1.8 (prototype:414). */
export const HALO = { innerRatio: 0.6 / 1.8, outerRadii: 1.8 } as const;
/** How strongly the halo is drawn before the genesis swell (prototype:414). */
const HALO_ALPHA = { night: 0.22, day: 0.28 } as const;

const WHITE = PEBBLE_WHITE;
/** A colour with every channel scaled (prototype:417, `c.p.map(q => Math.round(q * 0.82))`). */
const scaleHex = (hex: string, f: number): string => srgbToHex(hexToRgb255(hex).map((v) => Math.round(v * f) / 255) as [number, number, number]);

export type PebbleStop = { at: number; color: string };
export type PebbleLook = {
  /** Around the body, from 0.6 to 1.8 radii; the blend adds at night and lies over by day. */
  halo: { colors: [string, string]; innerRatio: number; outerRadii: number; blend: 'plus' | 'srcOver' };
  /** The shaded body: a radial gradient from a lit focus (in radii from the centre) out to the rim. */
  body: { stops: [PebbleStop, PebbleStop, PebbleStop]; focus: { x: number; y: number; r: number } };
  rim: { color: string; widthDp: number };
};

export function pebbleLook(theme: Theme, palette: Palette): PebbleLook {
  const night = theme === 'night';
  const halo = night ? rgbaString({ hex: palette.p, alpha: HALO_ALPHA.night }) : rgbaString({ hex: mixSrgbHex(palette.p, WHITE, 0.3), alpha: HALO_ALPHA.day });
  return {
    halo: { colors: [halo, rgbaString({ hex: palette.p, alpha: 0 })], innerRatio: HALO.innerRatio, outerRadii: HALO.outerRadii, blend: night ? 'plus' : 'srcOver' },
    body: {
      focus: { x: -0.3, y: -0.35, r: 0.1 },
      stops: night
        ? [
            { at: 0, color: rgbaString({ hex: mixSrgbHex(palette.a, WHITE, 0.15), alpha: 0.95 }) },
            { at: 0.5, color: rgbaString({ hex: scaleHex(palette.p, 0.82), alpha: 0.93 }) },
            { at: 1, color: rgbaString({ hex: scaleHex(palette.s, 0.45), alpha: 0.96 }) },
          ]
        : [
            { at: 0, color: rgbaString({ hex: WHITE, alpha: 0.97 }) },
            { at: 0.55, color: rgbaString({ hex: mixSrgbHex(palette.a, WHITE, 0.55), alpha: 0.95 }) },
            { at: 1, color: rgbaString({ hex: mixSrgbHex(palette.p, WHITE, 0.35), alpha: 0.95 }) },
          ],
    },
    rim: { color: pebbleRim(theme), widthDp: 1 },
  };
}

/** The body's rim line (prototype:418). */
export const pebbleRim = (theme: Theme): string => rgbaString({ hex: WHITE, alpha: theme === 'night' ? 0.18 : 0.9 });
/** Where the body's three stops sit (prototype:416-417). */
export const BODY_AT: Readonly<Record<Theme, number[]>> = { night: [0, 0.5, 1], day: [0, 0.55, 1] };

/** The same colours from live channels, on the UI thread; `glow` swells the halo (the genesis). pebbleModel.test.ts holds the two equal. */
export function livePebbleColours(c: Rgb9, day: boolean, glow: number): { halo: string[]; body: string[] } {
  'worklet';
  if (day) return { halo: [css(c, 0, HALO_ALPHA.day * glow, 1, 0.3), css(c, 0, 0)], body: [css(c, 0, 0.97, 1, 1), css(c, 6, 0.95, 1, 0.55), css(c, 0, 0.95, 1, 0.35)] };
  return { halo: [css(c, 0, HALO_ALPHA.night * glow), css(c, 0, 0)], body: [css(c, 6, 0.95, 1, 0.15), css(c, 0, 0.93, 0.82), css(c, 3, 0.96, 0.45)] };
}

/** The clear lens of a pebble with no colour (clearGlass): its rim, its inner shade stops, its highlight and glint. */
export function lensLook(theme: Theme) {
  const night = theme === 'night';
  return {
    contactShadow: rgbaString({ hex: night ? LENS_SHADOW_NIGHT : LENS_SHADOW_DAY, alpha: 0.14 }),
    contactShadowFade: rgbaString({ hex: LENS_SHADOW_NIGHT, alpha: 0 }),
    /** Clear to half the radius, a faint white four fifths of the way from there to the edge (0.9), then the lens's edge (prototype:306: the gradient starts at 0.5 R). */
    shade: { colors: [rgbaString({ hex: WHITE, alpha: 0 }), rgbaString({ hex: WHITE, alpha: night ? 0.05 : 0.25 }), rgbaString({ hex: WHITE, alpha: night ? 0.2 : 0.7 })], at: [0.5, 0.9, 1] },
    rim: { color: night ? rgbaString({ hex: WHITE, alpha: 0.42 }) : rgbaString({ hex: LENS_RIM_DAY, alpha: 0.16 }), widthDp: 1 },
    highlight: { colors: [rgbaString({ hex: WHITE, alpha: 0.75 }), rgbaString({ hex: WHITE, alpha: 0 })], dx: -0.36, dy: -0.46, rotation: -0.6, squash: 0.55, radius: 0.3 },
    glint: { color: rgbaString({ hex: WHITE, alpha: 0.3 }), widthDp: 2, radius: 0.86, from: Math.PI * 0.12, to: Math.PI * 0.42 },
    backdropBlurDp: 1.5,
    /** The lens turns what is behind it over and enlarges it (prototype:305): a point d from the centre shows at -1.35 d. */
    magnify: 1.35,
    /** How strongly the turned picture covers the straight one (prototype:305). */
    throughAlpha: night ? 0.95 : 0.9,
  } as const;
}
