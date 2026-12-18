// The ink shader in real Skia (CanvasKit): it compiles, it declares the uniforms the packer writes, and what it draws is the
// reference arithmetic (inkFieldReference.ts) on every cell sampled, to a few levels of 8 bit. Names the AVD nothing: this is
// the compile-and-parity half; the device half is the lab capture.
import { Skia } from '@shopify/react-native-skia';
import { bodyPalette } from '../../color/mood';
import { createInkEffect, renderInkPixels, type InkSkia } from '../inkEffect';
import { INK_CELLS, INK_UNIFORM_FLOATS, inkUniforms } from '../inkShader';
import { inkCell } from './__fixtures__/inkFieldReference';

const skia = Skia as unknown as InkSkia;
const palette = bodyPalette('quiet', 'night');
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
  ];
  it.each(cases)('draws the reference field: $name', ({ dark, tt, cx, cy, r }) => {
    const effect = createInkEffect(skia)();
    if (effect.status !== 'ready') throw new Error(effect.reason);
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

