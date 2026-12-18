// The ink field as a Skia runtime shader (prototype inkF, :289-297): spiral value noise over the three palette colours,
// evaluated on an 82 by 178 grid (layout.field.cells) and drawn upscaled with a linear filter, which is the prototype's
// blur(6px) over its upscaled canvas. Pure data and strings here; the drawing is InkField.tsx.
//
// The hash is Hoskins' hash12, not the prototype's sin() hash: sin of a large argument is not the same on every GPU,
// and this field must look the same on every phone. The reference in __tests__/__fixtures__/inkFieldReference.ts is the
// same arithmetic in TypeScript; inkShader.skia.test.ts holds the shader to it.
import { hexToRgb255 } from '../color/colour';
import type { Palette } from '../color/mood';
import { PEBBLE } from '../tokens/pebble.generated';

export const INK_CELLS = { width: PEBBLE.layout.field.cells.columns, height: PEBBLE.layout.field.cells.rows } as const;

/** Floats the shader declares: cell(2) centre(2) ro floorA tt dark(4) cp cs ca(9). */
export const INK_UNIFORM_FLOATS = 17;

export const INK_SKSL = `
uniform float2 cell;
uniform float2 centre;
uniform float ro;
uniform float floorA;
uniform float tt;
uniform float dark;
uniform float3 cp;
uniform float3 cs;
uniform float3 ca;

float hash12(float2 p) {
  float3 p3 = fract(float3(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vn(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  float2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + float2(1.0, 0.0));
  float c = hash12(i + float2(0.0, 1.0));
  float d = hash12(i + float2(1.0, 1.0));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}

float fbm(float2 p) {
  return 0.55 * vn(p) + 0.3 * vn(p * 2.03 + float2(7.1, 3.3)) + 0.15 * vn(p * 4.1 + float2(1.7, 9.2));
}

float3 ramp(float f) {
  float g = f * 3.0;
  float q = fract(g);
  float e = q * q * (3.0 - 2.0 * q);
  if (g < 1.0) return mix(cp, cs, e);
  if (g < 2.0) return mix(cs, ca, e);
  return mix(ca, cp, e);
}

half4 main(float2 xy) {
  float X = xy.x * cell.x;
  float Y = xy.y * cell.y;
  float dx = X - centre.x;
  float dy = Y - centre.y;
  float r = length(float2(dx, dy));
  if (r == 0.0) r = 1.0;
  float wx = fbm(float2(X / 150.0 + tt * 0.05, Y / 150.0)) - 0.5;
  float wy = fbm(float2(X / 150.0 + 5.2, Y / 150.0 - tt * 0.05)) - 0.5;
  float2 w = float2(dx + 150.0 * wx, dy + 150.0 * wy);
  float ang = atan(w.y, w.x);
  float ph = fract(length(w) / 300.0 + ang / 6.283185307 - tt * 0.055);
  float inten = 0.55 + 0.6 * fbm(float2(X / 110.0 - tt * 0.03, Y / 110.0 + tt * 0.02));
  float3 col = ramp(ph);
  float e = smoothstep(ro - 30.0, ro + 40.0, r);
  float k = (r - ro) / 560.0;
  float rad = e * (floorA + (1.0 - floorA) * exp(-(k * k))) + 0.18 * (1.0 - e);
  float al = min(1.0, inten * rad) * (dark > 0.5 ? 0.62 : 0.5);
  return half4(half3(col * al), half(al));
}
`;

export type InkUniformArgs = {
  width: number;
  height: number;
  /** The pebble's centre and radius in dp (radius 0: no pebble). */
  cx: number;
  cy: number;
  r: number;
  /** The accumulated phase, in seconds at speed 1. */
  tt: number;
  dark: boolean;
  palette: Palette;
};

const unit = (hex: string): [number, number, number] => {
  const [r, g, b] = hexToRgb255(hex);
  return [r / 255, g / 255, b / 255];
};

/** The pebble's clear ring: its radius plus 18 dp; with no pebble the ring is out of the frame (prototype:399). */
export const NO_PEBBLE_RING = -40;
const RING_MARGIN = 18;

export function inkUniforms({ width, height, cx, cy, r, tt, dark, palette }: InkUniformArgs): number[] {
  const hasPebble = r > 3;
  return [
    width / INK_CELLS.width, height / INK_CELLS.height,
    cx, cy,
    hasPebble ? r + RING_MARGIN : NO_PEBBLE_RING,
    hasPebble ? 0.62 : 0.8,
    tt,
    dark ? 1 : 0,
    ...unit(palette.p), ...unit(palette.s), ...unit(palette.a),
  ];
}

const BASE_SPEED = 0.8;
const ENERGY_SPEED = 0.5;

/**
 * How fast the field turns (prototype:398): 0.8 plus half the energy of the user's own tap. Nothing when the field is frozen
 * (reduced motion) and nothing in battery saver, where the contract's lowPowerFallback is a static image of the same colour,
 * redrawn only when the mood changes. The only inputs are the tap and the two switches: a heart rate never speeds the ink.
 */
export function inkSpeed({ energy, saver, frozen }: { energy: number; saver: boolean; frozen: boolean }): number {
  if (frozen || saver) return 0;
  const e = Math.min(1, Math.max(0, energy));
  return BASE_SPEED + ENERGY_SPEED * e;
}

/** The energy a tap at arousal `a` (-1..1) means: 0..1 (prototype:245). */
export const tapEnergy = (arousal: number): number => (Math.min(1, Math.max(-1, arousal)) + 1) / 2;
