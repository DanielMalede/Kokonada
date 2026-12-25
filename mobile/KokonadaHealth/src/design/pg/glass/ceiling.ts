// The light ceiling of the glass (T-10, text on glass). A tile is translucent, and at the field's brightest moments the faintest
// text on it would fall under 4.5:1. A flat dark layer sized for that moment darkens every tile all the time; the ceiling acts
// only where and when the light is really there: after the backdrop is blurred, a pixel brighter than the text can stand is
// brought down to that limit with its hue kept (by day a pixel darker than it is brought up). Everything else shows as it is.
// It reads the pixels themselves, so it holds over any palette, half way through a colour change, over a bloom and over the lit
// pebble, with nothing to compute on the JS thread.
import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import type { Theme } from '../color/mood';
import type { LookName } from './glassModel';

/**
 * It saturates first (`vivid` 1.3, 1 leaves the colour alone), because Skia's recorder drops a ColorMatrix inside a Blur: written
 * so, the saturation was never drawn. Then the ceiling: `edge` is a WCAG relative luminance; `day` is 1 by day (the edge is a floor), 0 at
 * night (a ceiling).
 */
export const CEILING_SKSL = `
uniform shader image;
uniform float edge;
uniform float day;
uniform float vivid;
float3 toLinear(float3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, float3(2.4)), step(float3(0.04045), c)); }
float3 toSrgb(float3 c) { return mix(c * 12.92, 1.055 * pow(max(c, float3(0.0)), float3(1.0 / 2.4)) - 0.055, step(float3(0.0031308), c)); }
half4 main(float2 xy) {
  half4 px = image.eval(xy);
  float3 c = float3(px.rgb);
  c = clamp(mix(float3(dot(c, float3(0.213, 0.715, 0.072))), c, vivid), 0.0, 1.0);
  float3 light = toLinear(c);
  float y = dot(light, float3(0.2126, 0.7152, 0.0722));
  if (day > 0.5) {
    if (y >= edge) return half4(half3(c), px.a);
    light += (1.0 - light) * ((edge - y) / (1.0 - y));
  } else {
    if (y <= edge) return half4(half3(c), px.a);
    light *= edge / y;
  }
  return half4(half3(toSrgb(light)), px.a);
}`;

/** The effect, compiled once per process; null when it cannot be, and the tiles then paint the flat scrim (glassModel.ts). */
let made: SkRuntimeEffect | null | undefined;
export function ceilingEffect(): SkRuntimeEffect | null {
  if (made === undefined) {
    try { made = Skia.RuntimeEffect.Make(CEILING_SKSL); } catch { made = null; }
  }
  return made;
}

/**
 * The luminance the backdrop of a look may not pass: the brightest at night, the darkest by day, at which every hue still holds
 * every text level at 4.5:1 on that look's fill. Found once over a colour cube and written down, because the search takes a
 * tenth of a second; ceiling.skia.test.tsx searches again and fails when a fill, a text colour or a number here moves.
 */
const EDGES: Readonly<Record<Theme, Readonly<Record<LookName, number>>>> = {
  night: { blur: 0.076, fallback: 0.132 },
  day: { blur: 0.553, fallback: 0.303 },
};
export const ceilingEdge = (theme: Theme, look: LookName): number => EDGES[theme][look];

export type CeilingUniforms = { edge: number; day: number; vivid: number };
/** The shader part way through an entrance: at 0 it changes no pixel, at 1 it is the whole of it. The night's limit comes down by equal ratios, as light is seen, so it does not arrive all at the end. */
export function ceilingAt(progress: number, full: CeilingUniforms): CeilingUniforms {
  'worklet';
  return { edge: full.day ? full.edge * progress : Math.pow(full.edge, progress), day: full.day, vivid: 1 + (full.vivid - 1) * progress };
}
