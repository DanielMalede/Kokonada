// The ink shader in real Skia (CanvasKit): it compiles, it declares the uniforms the packer writes, and what it draws is the
// reference arithmetic (inkFieldReference.ts) on every cell sampled, to a few levels of 8 bit. Names the AVD nothing: this is
// the compile-and-parity half; the device half is the lab capture.
import { BlendMode, Skia, TileMode, type SkSurface } from '@shopify/react-native-skia';
import { bodyPalette, moodPalette } from '../../color/mood';
import { cellBlur, createInkEffect, renderInkPixels, type InkSkia } from '../inkEffect';
import { INK_CELLS, INK_UNIFORM_FLOATS, inkUniforms } from '../inkShader';
import { inkCell } from './__fixtures__/inkFieldReference';

const skia = Skia as unknown as InkSkia;
const unit = (hex: string) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255] as const;

describe('the ink effect in real Skia', () => {
  it('compiles once and declares the floats the packer writes', () => {
    const made = createInkEffect(skia);
    const a = made();
    expect(a.status).toBe('ready');
    if (a.status !== 'ready') return;
    expect(a.effect.getUniformFloatCount()).toBe(INK_UNIFORM_FLOATS);
    expect(made()).toBe(a);
  });

  const cases = [
    { name: 'night, a pebble, phase 0', dark: true, tt: 0, cx: 195, cy: 400, r: 124 },
    { name: 'night, a pebble, a later phase', dark: true, tt: 93.7, cx: 195, cy: 300, r: 104 },
    { name: 'day, no pebble', dark: false, tt: 41.2, cx: 195, cy: 330, r: 0 },
    // Eight hours of running: the phase is a float32 uniform, so a long session must still match the reference (the hash and the
    // warp drift with tt), and the day palette is a different ramp from the night one.
    { name: 'night, a pebble, eight hours in (tt 28800)', dark: true, tt: 28800, cx: 195, cy: 400, r: 124 },
    { name: 'day, a pebble, eight hours in (tt 28800), a warm mood palette', dark: false, tt: 28800, cx: 195, cy: 300, r: 104, mood: true },
  ];
  it.each(cases)('draws the reference field: $name', ({ dark, tt, cx, cy, r, mood }) => {
    const effect = createInkEffect(skia)();
    if (effect.status !== 'ready') throw new Error(effect.reason);
    const palette = mood ? moodPalette(0.7, 0.5, 1, dark ? 'night' : 'day') : bodyPalette('quiet', dark ? 'night' : 'day');
    const args = { width: 390, height: 844, cx, cy, r, tt, dark, palette };
    const pixels = renderInkPixels(skia, effect.effect, inkUniforms(args), INK_CELLS.width, INK_CELLS.height);
    expect(pixels).not.toBeNull();
    const px = pixels as Uint8Array;
    const ref = { cx, cy, tt, ro: r > 3 ? r + 18 : -40, floor: r > 3 ? 0.62 : 0.8, dark, p: unit(palette.p), s: unit(palette.s), a: unit(palette.a) };
    const sx = 390 / INK_CELLS.width;
    const sy = 844 / INK_CELLS.height;
    let worst = 0;
    let lit = 0;
    for (let j = 0; j < INK_CELLS.height; j += 3) {
      for (let i = 0; i < INK_CELLS.width; i += 3) {
        const c = inkCell((i + 0.5) * sx, (j + 0.5) * sy, ref);
        const k = 4 * (j * INK_CELLS.width + i);
        const want = [c.rgb[0] * c.alpha, c.rgb[1] * c.alpha, c.rgb[2] * c.alpha, c.alpha].map((v) => v * 255);
        for (let ch = 0; ch < 4; ch++) worst = Math.max(worst, Math.abs(px[k + ch] - want[ch]));
        if (px[k + 3] > 20) lit += 1;
      }
    }
    expect(lit).toBeGreaterThan(300); // the field is really drawn, not a transparent frame the reference could also be near
    expect(worst).toBeLessThanOrEqual(3);
  });
});


// One persistent offscreen surface serves every frame (a surface per draw leaked one GPU target per frame). A draw must replace
// what the last one left, never blend over it: the pixels of a frame drawn after others equal the same frame drawn on a fresh surface.
describe('one persistent surface', () => {
  const effect = () => { const e = createInkEffect(skia)(); if (e.status !== 'ready') throw new Error(e.reason); return e.effect; };
  const uniforms = (tt: number) => inkUniforms({ width: 390, height: 844, cx: 195, cy: 400, r: 124, tt, dark: true, palette: bodyPalette('quiet', 'night') });

  it('draws a frame after other frames exactly as a fresh surface draws it', () => {
    const held: { value: SkSurface | null } = { value: null };
    const e = effect();
    renderInkPixels(skia, e, uniforms(0), INK_CELLS.width, INK_CELLS.height, held);
    renderInkPixels(skia, e, uniforms(50), INK_CELLS.width, INK_CELLS.height, held);
    const reused = renderInkPixels(skia, e, uniforms(9), INK_CELLS.width, INK_CELLS.height, held) as Uint8Array;
    const fresh = renderInkPixels(skia, e, uniforms(9), INK_CELLS.width, INK_CELLS.height) as Uint8Array;
    expect(Array.from(reused)).toEqual(Array.from(fresh));
    expect(held.value).not.toBeNull();
  });

  it('keeps the surface it made: the holder holds the same one after every draw', () => {
    const held: { value: SkSurface | null } = { value: null };
    const e = effect();
    renderInkPixels(skia, e, uniforms(0), INK_CELLS.width, INK_CELLS.height, held);
    const first = held.value;
    expect(first).not.toBeNull();
    renderInkPixels(skia, e, uniforms(1), INK_CELLS.width, INK_CELLS.height, held);
    expect(held.value).toBe(first);
  });

  it('draws with the Src blend that replaces the pixels (the literal in inkEffect.ts is the enum\'s value)', () => {
    expect(BlendMode.Src).toBe(1);
  });
});

// The phone trial FIELD_BLUR, where it matters most: a screen with no pebble, whose field turns about a point in plain sight.
it('the softened frame is a 6 dp Gaussian of the plain one, on every cell that is not at the frame\'s edge', () => {
  const e = createInkEffect(skia)();
  if (e.status !== 'ready') throw new Error(e.reason);
  expect(TileMode.Clamp).toBe(0); // the literal in inkEffect.ts
  const { width: w, height: h } = INK_CELLS;
  const u = inkUniforms({ width: 390, height: 844, cx: 195, cy: 330, r: 0, tt: 0, dark: true, palette: moodPalette(0.7, 0.5, 1, 'night') });
  const plain = renderInkPixels(skia, e.effect, u, w, h) as Uint8Array;
  const soft = renderInkPixels(skia, e.effect, u, w, h, undefined, cellBlur(skia, 390, 844)) as Uint8Array;
  const kernel = (sigma: number) => { const k = Array.from({ length: 11 }, (_, i) => Math.exp(-((i - 5) ** 2) / (2 * sigma * sigma))); const sum = k.reduce((a, b) => a + b); return k.map((v) => v / sum); };
  const [kx, ky] = [kernel((6 * w) / 390), kernel((6 * h) / 844)];
  let worst = 0;
  let moved = 0;
  for (let y = 5; y < h - 5; y++) for (let x = 5; x < w - 5; x++) for (let c = 0; c < 4; c++) {
    let want = 0;
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) want += kx[i + 5] * ky[j + 5] * plain[4 * ((y + j) * w + x + i) + c];
    const got = soft[4 * (y * w + x) + c];
    worst = Math.max(worst, Math.abs(got - want));
    moved = Math.max(moved, Math.abs(got - plain[4 * (y * w + x) + c]));
  }
  expect(moved).toBeGreaterThan(10); // the turn's centre is really there, so a blur that did nothing would fail
  expect(worst).toBeLessThanOrEqual(2);
});
