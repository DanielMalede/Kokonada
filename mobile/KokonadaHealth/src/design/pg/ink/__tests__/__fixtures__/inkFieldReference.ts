// The ink field in plain TypeScript: the prototype's inkF (prototype:289-297) with a hash that is stable in float32, line
// for line what ink/inkShader.ts computes in SkSL. The Skia test holds the two to a few LSB on every sampled cell; the
// contrast tests read the field from here, so no test depends on a GPU. Test-only: the app draws the shader.
const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const smooth = (a: number, b: number, x: number) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };

const fr = Math.fround;
const fract32 = (x: number) => fr(x - Math.floor(x));

/**
 * Hoskins' hash12: a value in [0, 1) for a lattice point, stable at float32 (the prototype's sin hash is not). Every step is
 * rounded to float32 as the shader's is, because this hash multiplies its own rounding error by a hundred: a double here
 * would call a lattice value 0.99 where the shader says 0.01, once in a few hundred cells.
 */
function hash(x: number, y: number): number {
  let a = fract32(fr(x * fr(0.1031)));
  let b = fract32(fr(y * fr(0.1031)));
  let c = a;
  const d = fr(fr(a * fr(b + fr(33.33))) + fr(fr(b * fr(c + fr(33.33))) + fr(c * fr(a + fr(33.33)))));
  a = fr(a + d); b = fr(b + d); c = fr(c + d);
  return fract32(fr(fr(a + b) * c));
}

function vn(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const fbm = (x: number, y: number): number => 0.55 * vn(x, y) + 0.3 * vn(x * 2.03 + 7.1, y * 2.03 + 3.3) + 0.15 * vn(x * 4.1 + 1.7, y * 4.1 + 9.2);

export type Rgb = readonly [number, number, number];
export type FieldParams = {
  cx: number; cy: number;
  /** The accumulated phase (seconds at speed 1). */
  tt: number;
  /** The radius of the clear ring around the pebble (the pebble's radius plus 18, or -40 with no pebble). */
  ro: number;
  floor: number;
  /** 1 at night, 0 by day. */
  dark: boolean;
  p: Rgb; s: Rgb; a: Rgb;
  /** Leave the warp out (a clean spiral, for the full-cycle test). */
  warp?: boolean;
  /** The noise of the strength at its top, wherever it is: the brightest the field can be there. */
  fullNoise?: boolean;
};

export const ramp = (c: Pick<FieldParams, 'p' | 's' | 'a'>, f: number): Rgb => {
  const stops = [c.p, c.s, c.a, c.p];
  const i = Math.min(2, Math.floor(f * 3));
  const q = f * 3 - i;
  const e = q * q * (3 - 2 * q);
  const A = stops[i];
  const B = stops[i + 1];
  return [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, A[2] + (B[2] - A[2]) * e];
};

/** One cell of the field at frame position (X, Y): the spiral phase, the colour and the alpha (before the layer's own opacity). */
export function inkCell(X: number, Y: number, c: FieldParams): { phase: number; rgb: Rgb; alpha: number } {
  const dx = X - c.cx;
  const dy = Y - c.cy;
  const r = Math.hypot(dx, dy) || 1;
  const warp = c.warp !== false;
  const wx = warp ? fbm(X / 150 + c.tt * 0.05, Y / 150) - 0.5 : 0;
  const wy = warp ? fbm(X / 150 + 5.2, Y / 150 - c.tt * 0.05) - 0.5 : 0;
  const ang = Math.atan2(dy + 150 * wy, dx + 150 * wx);
  let ph = Math.hypot(dx + 150 * wx, dy + 150 * wy) / 300 + ang / TAU - c.tt * 0.055;
  const int = 0.55 + 0.6 * (c.fullNoise ? 1 : fbm(X / 110 - c.tt * 0.03, Y / 110 + c.tt * 0.02));
  ph = fract(ph);
  const rgb = ramp(c, ph);
  const e = smooth(c.ro - 30, c.ro + 40, r);
  const rad = e * (c.floor + (1 - c.floor) * Math.exp(-(((r - c.ro) / 560) ** 2))) + 0.18 * (1 - e);
  const alpha = Math.min(1, int * rad) * (c.dark ? 0.62 : 0.5);
  return { phase: ph, rgb, alpha };
}
