// The light ceiling behind the glass (T-10), in real Skia: the canvas's own glass layer over the real ink field and the real
// pebble, for every palette, half way through every colour change, night and day, blur on and off. The pixels it leaves are read
// back, the tile's own fill and sheen laid over them, and every text level measured on the result.
// Headless Skia has no runtime shader image filter (the phone's has), so here the layer blurs alone and the same shader is run
// over its picture as the second step it is; InkCanvas.test.tsx holds how the layer hands that shader to the filter.
import React from 'react';
import { Fill, FilterMode, Image, MipmapMode, Rect, Skia, TileMode, type SkImage, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { rgbaString, srgbToHex } from '../../color/colour';
import { BODY_WORDS, MOOD_ANCHORS, neutralPalette, type Theme } from '../../color/mood';
import { InkField } from '../../ink/InkField';
import { LivePebble } from '../../ink/LivePebble';
import { INK_SKSL } from '../../ink/inkShader';
import { NO_GENESIS, genesisAt, type Place } from '../../ink/liveMotion';
import { livePalette, type Rgb9 } from '../../ink/moodLive';
import type { InkLive } from '../../ink/useInkLive';
import { PEBBLE } from '../../tokens/pebble.generated';
import { SW } from '../../__tests__/__fixtures__/swatches';
import { CEILING_SKSL, ceilingEdge } from '../ceiling';
import { GlassLayer } from '../GlassLayer';
import { saturateMatrix, type Fill as GlassFill, type GlassRect, type LookName } from '../glassModel';
import { luminance, textOnGlass, toLinear } from './__fixtures__/textOnGlass';

jest.mock('../ceiling', () => ({ ...jest.requireActual('../ceiling'), ceilingEffect: () => null }));
jest.mock('react-native-reanimated', () => require('../../ink/__tests__/__fixtures__/reanimatedFake'));
const { makeShared } = require('../../ink/__tests__/__fixtures__/reanimatedFake') as { makeShared<T>(v: T): { value: T } };
const { SkiaSGRoot } = require('../../ink/__tests__/__fixtures__/skiaScene') as { SkiaSGRoot: new (skia: unknown) => { render(e: React.ReactNode): Promise<void>; drawOnCanvas(c: unknown): void; unmount(): void } };

const W = 390;
const H = 844;
const THEMES: Theme[] = ['night', 'day'];
const LOOKS: LookName[] = ['blur', 'fallback'];
/** WCAG's 4.5 less the rounding of 8 bit channels. */
const LEAST = 4.49;
const TILE: GlassRect = { x: 0, y: 260, width: W, height: 320, radius: 0, usage: 'tiles' };
const fillOf = (theme: Theme, look: LookName) => (look === 'blur' ? PEBBLE.themes[theme].glass.fill : PEBBLE.themes[theme].glass.fallbackFill) as GlassFill;

const ceiling = Skia.RuntimeEffect.Make(CEILING_SKSL) as SkRuntimeEffect;

/** A scene over the theme's ground, as a picture of the whole canvas. Whoever asks for it releases it. */
async function picture(theme: Theme, children: React.ReactNode): Promise<SkImage> {
  const root = new SkiaSGRoot(Skia);
  await root.render(<><Fill color={rgbaString(PEBBLE.themes[theme].ground)} />{children}</>);
  const surface = Skia.Surface.MakeOffscreen(W, H)!;
  root.drawOnCanvas(surface.getCanvas());
  surface.flush();
  const image = surface.makeImageSnapshot();
  root.unmount();
  surface.dispose();
  return image;
}

/** The pixels of the scene, and with a `look` what its ceiling makes of it. The ceiling is run inside the tile alone, as the canvas does: nothing is read outside it. */
async function draw(theme: Theme, children: React.ReactNode, look: LookName | null = null): Promise<(x: number, y: number) => [number, number, number]> {
  let image = await picture(theme, children);
  if (look) {
    const held = Skia.Surface.MakeOffscreen(W, H)!;
    const paint = Skia.Paint();
    paint.setShader(ceiling.makeShaderWithChildren([ceilingEdge(theme, look), theme === 'day' ? 1 : 0, look === 'blur' ? PEBBLE.elevation.glassBlur.saturate : 1], [image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Nearest, MipmapMode.None)]));
    held.getCanvas().drawRect(Skia.XYWHRect(TILE.x, TILE.y, TILE.width, TILE.height), paint);
    held.flush();
    const scene = image;
    image = held.makeImageSnapshot();
    scene.dispose();
    held.dispose();
  }
  const px = image.readPixels(0, 0, { width: W, height: H, colorType: 4, alphaType: 1 }) as Uint8Array;
  image.dispose();
  return (x, y) => [0, 1, 2].map((i) => px[4 * (y * W + x) + i] / 255) as [number, number, number];
}

/** The least contrast any text level has anywhere on the tile, sampled every 10 dp. */
function worstText(theme: Theme, look: LookName, at: (x: number, y: number) => [number, number, number]): number {
  let worst = Infinity;
  for (let y = TILE.y + 2; y < TILE.y + TILE.height; y += 10) for (let x = 2; x < W; x += 10) worst = Math.min(worst, textOnGlass(PEBBLE.themes[theme], fillOf(theme, look), at(x, y)));
  return worst;
}

const field = Skia.RuntimeEffect.Make(INK_SKSL) as SkRuntimeEffect;
const live = (rgb: Rgb9, place: Place, glow = 1): InkLive => ({
  t: makeShared(2.4), place: makeShared(place), look: makeShared({ rgb, mk: 1 }), opacity: makeShared(1),
  genesis: makeShared(glow === 1 ? NO_GENESIS : { ...genesisAt(3), glow }), blooms: makeShared([]), ink: makeShared(0), speed: makeShared(0),
}) as unknown as InkLive;
const NO_PEBBLE: Place = { x: 195, y: 420, r: 0, ink: 1 };

type Named = [string, (day: boolean) => Rgb9];
const mood = (v: number, a: number, mk = 1, bk = 0) => ({ v, a, rec: 1, bk, mk });
const PALETTES: Named[] = [
  ...MOOD_ANCHORS.map((m): Named => [`mood ${m.valence},${m.arousal}`, (day) => livePalette(mood(m.valence, m.arousal), -1, day)]),
  ...BODY_WORDS.map((w, i): Named => [`body ${w}`, (day) => livePalette(mood(0, 0, 1, 1), i, day)]),
  ['neutral', (day) => livePalette(mood(0, 0, 0), -1, day)],
  // Half way: from each mood to the one after it, from the neutral into colour, from a body word to a mood.
  ...MOOD_ANCHORS.map((m, i): Named => { const n = MOOD_ANCHORS[(i + 1) % MOOD_ANCHORS.length]; return [`half way ${m.valence},${m.arousal} to ${n.valence},${n.arousal}`, (day) => livePalette(mood((m.valence + n.valence) / 2, (m.arousal + n.arousal) / 2), -1, day)]; }),
  ...MOOD_ANCHORS.slice(0, 4).map((m): Named => [`half way into ${m.valence},${m.arousal}`, (day) => livePalette(mood(m.valence, m.arousal, 0.5), -1, day)]),
  ...BODY_WORDS.map((w, i): Named => [`half way from body ${w}`, (day) => livePalette(mood(0.35, -0.6, 1, 0.5), i, day)]),
];

const inkField = (theme: Theme, l: InkLive) => <InkField effect={field} width={W} height={H} theme={theme} palette={neutralPalette(theme)} pebble={null} opacity={1} speed={0} live={l} />;

it('the shader compiles, and reads its three numbers by the names GlassLayer gives them', () => {
  expect(ceiling).not.toBeNull();
  expect([0, 1, 2].map((i) => ceiling.getUniformName(i))).toEqual(['edge', 'day', 'vivid']);
});

/** The worst text over the ink of `l`, for each look and each of `scenes` drawn over it. The field is the slow part and the same under them all, so it is drawn once. */
async function worstOver(theme: Theme, l: InkLive, scenes: Record<string, React.ReactNode>): Promise<Record<string, number>> {
  const ink = await picture(theme, inkField(theme, l));
  const worst: Record<string, number> = {};
  for (const look of LOOKS) for (const [name, over] of Object.entries(scenes)) {
    worst[`${look} ${name}`] = worstText(theme, look, await draw(theme, <><Image image={ink} x={0} y={0} width={W} height={H} fit="fill" />{over}<GlassLayer tiles={[TILE]} theme={theme} blur={look === 'blur'} /></>, look));
  }
  ink.dispose();
  return worst;
}
const under = (worst: Record<string, number>) => Object.entries(worst).filter(([, c]) => !(c >= LEAST));

// One palette to a test: all of them together outlast a slow runner's minute.
describe.each(THEMES)('%s: text on a tile over the ink', (theme) => {
  it.each(PALETTES)('4.5:1 for every text level, with blur and without: %s', async (_name, rgb) => {
    expect(under(await worstOver(theme, live(rgb(theme === 'day'), NO_PEBBLE), { ink: null }))).toEqual([]);
  }, 60000);

  it.each(MOOD_ANCHORS.map((m) => [`${m.valence},${m.arousal}`, m] as const))('4.5:1 over the lit pebble too, with blur and without, at rest and at its genesis glow: mood %s', async (_name, m) => {
    const lit = (glow: number) => live(livePalette(mood(m.valence, m.arousal), -1, theme === 'day'), { x: 195, y: 420, r: 124, ink: 1 }, glow);
    const pebble = (glow: number) => <LivePebble live={lit(glow)} theme={theme} through={() => null} />;
    expect(under(await worstOver(theme, lit(1), { 'at rest': pebble(1), 'at its glow': pebble(1.8) }))).toEqual([]);
  }, 60000);

  it('the pebble really is a danger: without the ceiling its light side takes the text under 4.5:1 at night', async () => {
    if (theme === 'day') return;
    const l = live(livePalette(mood(0.35, -0.6), -1, false), { x: 195, y: 420, r: 124, ink: 1 });
    expect(worstText('night', 'blur', await draw('night', <LivePebble live={l} theme="night" through={() => null} />))).toBeLessThan(3);
  }, 60000);
});

it('saturates by 1.3 as CSS saturate() does, before the ceiling', async () => {
  const colour = [40, 60, 72]; // dark enough for the night ceiling to leave it alone
  const m = saturateMatrix(1.3);
  const got = (await draw('night', <Rect x={0} y={0} width={W} height={H} color={rgbaString({ hex: srgbToHex([colour[0] / 255, colour[1] / 255, colour[2] / 255]) })} />, 'blur'))(195, 400);
  [0, 5, 10].forEach((r, i) => expect(Math.abs(got[i] * 255 - (m[r] * colour[0] + m[r + 1] * colour[1] + m[r + 2] * colour[2]))).toBeLessThanOrEqual(1));
  expect(got[0] * 255).toBeLessThan(colour[0] - 3);
}, 60000);

describe.each(THEMES)('%s: the ceiling is only a ceiling', (theme) => {
  const edge = ceilingEdge(theme, 'fallback');
  const over = async (hex: string) => { const flat = <Rect x={0} y={0} width={W} height={H} color={rgbaString({ hex })} />; return { inside: (await draw(theme, flat, 'fallback'))(195, 400), outside: (await draw(theme, flat))(195, 400) }; };
  it('a backdrop the text can stand is left as it is, to the byte', async () => {
    const { inside, outside } = await over(theme === 'night' ? PEBBLE.themes.night.ground.hex : SW.WHITE);
    expect(inside).toEqual(outside);
  }, 60000);
  it('one it cannot is brought to the edge and no further, in its own hue', async () => {
    const { inside, outside } = await over(theme === 'night' ? PEBBLE.themes.day.ground.hex : PEBBLE.themes.night.ground.hex);
    expect(outside).not.toEqual(inside);
    expect(luminance(inside)).toBeCloseTo(edge, 1);
    expect(textOnGlass(PEBBLE.themes[theme], fillOf(theme, 'fallback'), inside)).toBeGreaterThanOrEqual(LEAST);
  }, 60000);
});

it('the written edges are the ones that hold, and no tighter than they need: every colour of a 17 step cube keeps the text, and a tenth past the edge some colour loses it', () => {
  const enc = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  for (const theme of THEMES) {
    for (const look of LOOKS) {
      const edge = ceilingEdge(theme, look);
      const held = (past: number) => {
        let worst = Infinity;
        for (let r = 0; r <= 16; r++) for (let g = 0; g <= 16; g++) for (let b = 0; b <= 16; b++) {
          const c = [r / 16, g / 16, b / 16] as [number, number, number];
          const y = luminance(c);
          const limit = edge * past;
          const l = c.map(toLinear);
          const out = theme === 'night' ? (y > limit ? l.map((v) => (v * limit) / y) : l) : (y < limit ? l.map((v) => v + ((1 - v) * (limit - y)) / (1 - y)) : l);
          worst = Math.min(worst, textOnGlass(PEBBLE.themes[theme], fillOf(theme, look), out.map(enc) as [number, number, number]));
        }
        return worst;
      };
      expect(held(1)).toBeGreaterThanOrEqual(LEAST);
      expect(held(theme === 'night' ? 1.1 : 0.9)).toBeLessThan(4.5);
    }
  }
});
