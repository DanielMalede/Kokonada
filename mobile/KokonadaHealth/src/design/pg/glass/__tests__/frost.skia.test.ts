// The picture behind a sheet, in real Skia (CanvasKit): the captured screen under the theme's scrim, blurred at 18 dp and
// saturated at 1.3, small enough to hold in memory, and the least ground scrim that keeps every text role at 4.5:1 on it.
import { Skia, type SkImage } from '@shopify/react-native-skia';
import { compositeOver, contrastOn, hexToRgb255, srgbToHex, type Colour } from '../../color/colour';
import { SW } from '../../__tests__/__fixtures__/swatches';
import { moodPalette, neutralPalette } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { saturateMatrix } from '../glassModel';
import { FROST_CELL_DP, extremeUnder, frostScrim, makeFrost, type FrostSkia } from '../frost';

const skia = Skia as unknown as FrostSkia;
const PR = 2;
const W = 120;
const H = 200;
type Box = { x: number; y: number; w: number; h: number; color: string };
function screen(ground: string, boxes: Box[]): SkImage {
  const s = Skia.Surface.MakeOffscreen(W * PR, H * PR)!;
  const c = s.getCanvas();
  c.drawColor(Skia.Color(ground));
  for (const b of boxes) {
    const p = Skia.Paint();
    p.setColor(Skia.Color(b.color));
    c.drawRect(Skia.XYWHRect(b.x * PR, b.y * PR, b.w * PR, b.h * PR), p);
  }
  return s.makeImageSnapshot();
}
const at = (f: NonNullable<ReturnType<typeof makeFrost>>, x: number, y: number) => {
  const k = 4 * (Math.floor(y / FROST_CELL_DP) * f.cols + Math.floor(x / FROST_CELL_DP));
  return [f.pixels[k], f.pixels[k + 1], f.pixels[k + 2]];
};

describe('makeFrost', () => {
  const night = PEBBLE.themes.night;
  it('is the whole screen in small cells, as a PNG', () => {
    const f = makeFrost(skia, screen('white', []), { pixelRatio: PR, ground: night.ground, scrim: null })!;
    expect(f).toMatchObject({ width: W, height: H, cols: W / FROST_CELL_DP, rows: H / FROST_CELL_DP });
    expect(f.uri.startsWith('data:image/png;base64,iVBOR')).toBe(true);
  });
  it('blurs with a standard deviation of 18 dp, as CSS blur(18px) does: an edge is 84% there one deviation in', () => {
    const f = makeFrost(skia, screen('black', [{ x: 0, y: 100, w: W, h: 100, color: 'white' }]), { pixelRatio: PR, ground: night.ground, scrim: null })!;
    expect(at(f, 60, 100)[0] / 255).toBeCloseTo(0.5, 0);
    expect(at(f, 60, 118)[0] / 255).toBeGreaterThan(0.8);
    expect(at(f, 60, 118)[0] / 255).toBeLessThan(0.89);
    expect(at(f, 60, 82)[0] / 255).toBeLessThan(0.2);
  });
  it('does not darken or lighten toward the edges of the screen', () => {
    const f = makeFrost(skia, screen('white', []), { pixelRatio: PR, ground: night.ground, scrim: null })!;
    for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1], [60, 100]]) expect(at(f, x, y)[0]).toBeGreaterThanOrEqual(253);
  });
  it('lays the scrim over the screen before the blur, as the prototype does', () => {
    const f = makeFrost(skia, screen('white', []), { pixelRatio: PR, ground: night.ground, scrim: night.scrim })!;
    const want = compositeOver(night.scrim, { hex: SW.WHITE });
    at(f, 60, 100).forEach((v, i) => expect(Math.abs(v / 255 - want[i])).toBeLessThan(0.02));
  });
  it('saturates by 1.3, channel by channel, held to what a screen can show', () => {
    const m = saturateMatrix(1.3);
    const mood = moodPalette(0.7, 0.5, 1, 'night'); // its channels pass 0 and 255 when saturated; the neutral ones do not
    const calm = neutralPalette('night');
    let unclipped = 0;
    for (const hex of [mood.p, mood.s, mood.a, calm.p, calm.s]) {
      const c = hexToRgb255(hex);
      const want = [0, 5, 10].map((r) => m[r] * c[0] + m[r + 1] * c[1] + m[r + 2] * c[2]);
      if (want.every((v) => v >= 0 && v <= 255)) unclipped++;
      const f = makeFrost(skia, screen(hex, []), { pixelRatio: PR, ground: night.ground, scrim: null })!;
      at(f, 60, 100).forEach((v, i) => expect(Math.abs(v - Math.min(255, Math.max(0, want[i])))).toBeLessThanOrEqual(2));
      expect(Math.max(...want.map((v, i) => Math.abs(v - c[i])))).toBeGreaterThan(5); // the colour is not a grey, which no saturation changes
    }
    expect(unclipped).toBeGreaterThan(0);
  });
  it('answers null when no target can be made', () => {
    expect(makeFrost({ ...skia, Surface: { MakeOffscreen: () => null } } as unknown as FrostSkia, screen('white', []), { pixelRatio: PR, ground: night.ground, scrim: null })).toBeNull();
  });
});

describe('frostScrim keeps text readable over whatever the sheet covers', () => {
  const cases: Array<[string, string, Box[]]> = [
    ['night', 'black', [{ x: 10, y: 120, w: 100, h: 50, color: 'white' }]],
    ['night', 'white', []],
    ['day', 'white', [{ x: 10, y: 120, w: 100, h: 50, color: 'black' }]],
    ['day', 'black', []],
  ];
  it.each(cases)('%s over a %s screen: text.1, .2 and .3 at 4.5:1 on every cell, both ends of the sheen', (theme, ground, boxes) => {
    const t = PEBBLE.themes[theme as 'night' | 'day'];
    const f = makeFrost(skia, screen(ground, boxes), { pixelRatio: PR, ground: t.ground, scrim: t.scrim })!;
    const scrim = frostScrim(t, extremeUnder(f, { y: 60, height: 140 }, theme as 'night' | 'day'));
    const fill = t.glass.fill as { base?: Colour; gradient: { from: Colour; to: Colour } };
    for (let y = 60; y < 200; y += 4) for (let x = 0; x < W; x += 8) {
      const px = at(f, x, y).map((v) => v / 255) as [number, number, number];
      let under: Colour = { hex: srgbToHex(compositeOver(scrim, { hex: srgbToHex(px) })) };
      if (fill.base) under = { hex: srgbToHex(compositeOver(fill.base, under)) };
      for (const end of [fill.gradient.from, fill.gradient.to]) {
        const top = { hex: srgbToHex(compositeOver(end, under)) };
        for (const k of [1, 2, 3] as const) expect(contrastOn(t.text[k], top)).toBeGreaterThanOrEqual(4.48);
      }
    }
  });
  it('a dark screen needs none, so the sheet stays as clear as the prototype', () => {
    const t = PEBBLE.themes.night;
    const f = makeFrost(skia, screen(t.ground.hex, []), { pixelRatio: PR, ground: t.ground, scrim: t.scrim })!;
    expect(frostScrim(t, extremeUnder(f, { y: 60, height: 140 }, 'night')).alpha).toBe(0);
  });
  it('only what the sheet covers counts', () => {
    const t = PEBBLE.themes.night;
    const f = makeFrost(skia, screen('black', [{ x: 0, y: 0, w: W, h: 40, color: 'white' }]), { pixelRatio: PR, ground: t.ground, scrim: null })!;
    expect(extremeUnder(f, { y: 140, height: 60 }, 'night')[0]).toBeLessThan(0.05);
    expect(extremeUnder(f, { y: 0, height: 60 }, 'night')[0]).toBeGreaterThan(0.8);
  });
});

// MB-886: Android's window copy arrives already as the frost's grid (PixelCopy scales it on the GPU), as RGBA bytes. Given the
// size it covers, the frost made from it is the frost made from the full picture: same grid, same blur, same scrim.
describe('makeFrost from a window copy at the grid', () => {
  const night = PEBBLE.themes.night;
  const boxes: Box[] = [{ x: 0, y: 100, w: W, h: 100, color: 'white' }, { x: 20, y: 20, w: 40, h: 40, color: SW.CLEAR_BLUE }];
  function copyAtGrid(): SkImage {
    const full = screen('black', boxes);
    const cols = W / FROST_CELL_DP;
    const rows = H / FROST_CELL_DP;
    const s = Skia.Surface.MakeOffscreen(cols, rows)!;
    s.getCanvas().drawImageRect(full, Skia.XYWHRect(0, 0, W * PR, H * PR), Skia.XYWHRect(0, 0, cols, rows), Skia.Paint());
    const bytes = s.makeImageSnapshot().readPixels() as Uint8Array;
    const image = Skia.Image.MakeImage({ width: cols, height: rows, colorType: 4, alphaType: 3 }, Skia.Data.fromBytes(bytes), cols * 4)!;
    expect(image).toBeTruthy();
    return image;
  }
  it('has the same grid and, cell by cell, the same light', () => {
    const want = makeFrost(skia, screen('black', boxes), { pixelRatio: PR, ground: night.ground, scrim: night.scrim })!;
    const got = makeFrost(skia, copyAtGrid(), { pixelRatio: PR, ground: night.ground, scrim: night.scrim, size: { width: W, height: H } })!;
    expect(got).toMatchObject({ width: W, height: H, cols: want.cols, rows: want.rows });
    let worst = 0;
    for (let k = 0; k < want.pixels.length; k += 1) worst = Math.max(worst, Math.abs(want.pixels[k] - got.pixels[k]));
    expect(worst).toBeLessThanOrEqual(6);
  });
  it('without its size, the copy would be read as a picture a cell wide per dp: the size is what makes it right', () => {
    const wrong = makeFrost(skia, copyAtGrid(), { pixelRatio: PR, ground: night.ground, scrim: null })!;
    expect(wrong.width).not.toBe(W);
  });
});
