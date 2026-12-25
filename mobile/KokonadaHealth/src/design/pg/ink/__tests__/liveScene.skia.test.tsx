// The living scene in real Skia (CanvasKit) against the prototype's own pixels: the pebble by night and day, its breath and its
// swollen glow, the tap blooms, the beads, and the lens that turns over what is behind it.
import React from 'react';
import { Fill, Rect, Skia, type SkImage } from '@shopify/react-native-skia';
import { rgbaString, srgbToHex } from '../../color/colour';
import type { Theme } from '../../color/mood';
import { PEBBLE } from '../../tokens/pebble.generated';
import { GenesisRing, TapBeads, TapBlooms } from '../LiveLayers';
import { LivePebble } from '../LivePebble';
import { NO_GENESIS, genesisAt, type Genesis, type Place } from '../liveMotion';
import { moodRgb9 } from '../moodLive';
import type { InkLive, LiveBloom } from '../useInkLive';
import { PROTOTYPE, PROTOTYPE_GROUND, type Px } from './__fixtures__/prototypePixels';

jest.mock('react-native-reanimated', () => require('./__fixtures__/reanimatedFake'));
const { makeShared } = require('./__fixtures__/reanimatedFake') as { makeShared<T>(v: T): { value: T } };
const { SkiaSGRoot } = require('./__fixtures__/skiaScene') as { SkiaSGRoot: new (skia: unknown) => { render(e: React.ReactNode): Promise<void>; drawOnCanvas(c: unknown): void; unmount(): void } };

const W = 390;
const H = 844;
const THEMES: Theme[] = ['night', 'day'];

function scene(theme: Theme, over: { t?: number; place?: Place; mk?: number; genesis?: Genesis; blooms?: LiveBloom[] } = {}): InkLive {
  return {
    t: makeShared(over.t ?? 0),
    place: makeShared(over.place ?? { x: 195, y: 400, r: 124, ink: 1 }),
    look: makeShared({ rgb: moodRgb9(0.35, -0.6, 0.65, theme === 'day'), mk: over.mk ?? 1 }),
    opacity: makeShared(1),
    genesis: makeShared(over.genesis ?? NO_GENESIS),
    blooms: makeShared(over.blooms ?? []),
    ink: makeShared(0),
    speed: makeShared(0),
  } as unknown as InkLive;
}

/** The shapes over the prototype's own canvas ground, so what differs is the shape and never the contract's ground. */
async function draw(theme: Theme, children: React.ReactNode, ground: string = PROTOTYPE_GROUND[theme]): Promise<(x: number, y: number) => number[]> {
  const root = new SkiaSGRoot(Skia);
  await root.render(<><Fill color={ground} />{children}</>);
  const surface = Skia.Surface.MakeOffscreen(W, H)!;
  root.drawOnCanvas(surface.getCanvas());
  surface.flush();
  const image: SkImage = surface.makeImageSnapshot();
  const px = image.readPixels(0, 0, { width: W, height: H, colorType: 4, alphaType: 1 }) as Uint8Array;
  root.unmount();
  return (x, y) => Array.from(px.slice(4 * (y * W + x), 4 * (y * W + x) + 3));
}

/** The most any channel of any sampled point is off by. */
function furthest(at: (x: number, y: number) => number[], want: readonly Px[]): number {
  return Math.max(...want.map(([x, y, ...rgb]) => Math.max(...at(x, y).map((v, i) => Math.abs(v - rgb[i])))));
}
/**
 * Chrome's canvas and CanvasKit round each 8-bit blend their own way: at most 1 a channel for one draw. The pictures below stack
 * up to three draws, so 3 is that rounding and nothing more.
 */
const TOL = 3;

describe.each(THEMES)('%s: the pebble', (theme) => {
  it.each([['pebbleT0', 0, 1], ['pebbleT24', 2.4, 1], ['pebbleGlow', 0, 1.8]] as const)('%s is the prototype\'s, pixel for pixel', async (name, t, glow) => {
    const at = await draw(theme, <LivePebble live={scene(theme, { t, genesis: { ...NO_GENESIS, glow } })} theme={theme} through={() => null} />);
    expect(furthest(at, PROTOTYPE[theme][name])).toBeLessThanOrEqual(TOL);
  });
  it('is not drawn at all when the screen has none', async () => {
    const at = await draw(theme, <LivePebble live={scene(theme, { place: { x: 195, y: 300, r: 0, ink: 1 } })} theme={theme} through={() => null} />);
    expect(at(195, 300)).toEqual(at(5, 5));
  });
});

// By night the app and the prototype are the same sum. By day the app lays the ground and then the picture over it, each at 0.9,
// where the prototype lays the two as one, so a little more of the ground shows: with a picture of strength 0.55, 0.027 of
// (the ground - the picture's colour), which is 6 at the darkest channel here (32).
const LENS_TOL = { night: TOL, day: TOL + 6 };

describe.each(THEMES)('%s: the clear lens', (theme) => {
  // `blurred` is the phone trial LENS_BLUR (phoneTrials.ts): the prototype's own sum in one layer, so the day has no allowance there.
  it.each([[false, LENS_TOL[theme]], [true, TOL]])('turns the backdrop over and enlarges it 1.35 times, with its rim, highlight, glint and contact shadow (blurred: %s)', async (blurred, tol) => {
    const blend = theme === 'night' ? 'plus' as const : 'srcOver' as const;
    const quadrants = (weight: number) => ([[0, 0, 300, [32, 64, 96]], [195, 0, 300, [96, 64, 32]], [0, 300, 544, [32, 96, 64]], [195, 300, 544, [96, 32, 96]]] as const).map(([x, y, height, rgb]) => (
      <Rect key={rgb.join()} x={x} y={y} width={195} height={height} blendMode={blend} color={rgbaString({ hex: srgbToHex([rgb[0] / 255, rgb[1] / 255, rgb[2] / 255]) }, 0.55 * weight)} />
    ));
    const live = scene(theme, { place: { x: 195, y: 300, r: 104, ink: 1 }, mk: 0 });
    const at = await draw(theme, <>{quadrants(1)}<LivePebble live={live} theme={theme} through={quadrants} blurred={blurred} /></>, rgbaString(PEBBLE.themes[theme].ground));
    // Up and to the left of the centre the lens shows what is down and to the right of it (the violet quadrant).
    const [r, g, b] = at(175, 280);
    expect(r).toBeGreaterThan(g + 15);
    expect(b).toBeGreaterThan(g + 15);
    expect(furthest(at, PROTOTYPE[theme].lens)).toBeLessThanOrEqual(tol);
  });
});

describe.each(THEMES)('%s: the tap bloom', (theme) => {
  const rgb = moodRgb9(0.35, -0.6, 0.65, theme === 'day');
  it('one bloom at 1.5 s', async () => {
    const at = await draw(theme, <TapBlooms live={scene(theme, { t: 1.5, blooms: [{ id: 1, x: 236, y: 471, rgb, t0: 0 }] })} theme={theme} scale={1} />);
    expect(furthest(at, PROTOTYPE[theme].bloom15)).toBeLessThanOrEqual(TOL);
  });
  it('two that overlap, at 4 s and 2 s', async () => {
    const at = await draw(theme, <TapBlooms live={scene(theme, { t: 4, blooms: [{ id: 1, x: 236, y: 471, rgb, t0: 0 }, { id: 2, x: 100, y: 380, rgb, t0: 2 }] })} theme={theme} scale={1} />);
    expect(furthest(at, PROTOTYPE[theme].bloom2)).toBeLessThanOrEqual(TOL);
  });
  it('nothing with no tap, and nothing 6 s after one', async () => {
    const live = scene(theme, { t: 6.1, blooms: [{ id: 1, x: 236, y: 471, rgb, t0: 0 }] });
    const at = await draw(theme, <TapBlooms live={live} theme={theme} scale={1} />);
    expect(at(236, 471)).toEqual(at(5, 5));
  });
});

describe.each(THEMES)('%s: the beads of the taps', (theme) => {
  const beads = [{ x: 0.35, y: -0.6 }, { x: -0.4, y: 0.5 }];
  it('are the prototype\'s: a lit ball, its ring and its glow', async () => {
    const at = await draw(theme, <TapBeads live={scene(theme)} theme={theme} beads={beads} plateR={118} restY={400} />);
    // A bead's centre is not on a whole pixel, so its edge pixels differ by a rounding of position; the ball is steep there.
    expect(furthest(at, PROTOTYPE[theme].beads)).toBeLessThanOrEqual(12);
  });
  it('wait until the pebble has arrived', async () => {
    const at = await draw(theme, <TapBeads live={scene(theme, { place: { x: 195, y: 390, r: 110, ink: 1 } })} theme={theme} beads={beads} plateR={118} restY={400} />);
    expect(at(236, 461)).toEqual(at(5, 5));
  });
});

describe('the genesis ring', () => {
  it('stands at the radius of its moment, in the light colour of the mood, and is gone at the end', async () => {
    const g = genesisAt(1);
    const live = scene('night', { genesis: g });
    const at = await draw('night', <GenesisRing live={live} theme="night" scale={1} />);
    const y = Math.floor(400 - (124 * g.grow + g.ringOut));
    const lit = [y - 1, y, y + 1].map((row) => at(195, row)[1]);
    expect(Math.max(...lit)).toBeGreaterThan(50); // the a colour's green, 234, at 0.4 (1 - 1/3.8), over a ground of 10
    expect(at(195, y - 6)).toEqual(at(5, 5));
    const end = await draw('night', <GenesisRing live={scene('night', { genesis: genesisAt(3.8) })} theme="night" scale={1} />);
    expect(end(195, Math.floor(400 - 124 * 1.1 - 206))).toEqual(end(5, 5));
  });
});

// The phone trial LENS_BLUR: over a hard line the lens is soft by 1.5 dp, and nothing but the lens changes.
it('the blurred lens softens a line behind it, and touches nothing outside itself', async () => {
  const line = (weight: number) => <Rect x={195} y={0} width={195} height={H} color={rgbaString({ hex: srgbToHex([1, 1, 1]) }, 0.5 * weight)} />;
  const live = scene('night', { place: { x: 195, y: 300, r: 104, ink: 1 }, mk: 0 });
  const [sharp, soft] = [await draw('night', <>{line(1)}<LivePebble live={live} theme="night" through={line} blurred={false} /></>), await draw('night', <>{line(1)}<LivePebble live={live} theme="night" through={line} blurred /></>)];
  const step = (at: typeof soft) => Math.max(...[191, 192, 193, 194, 195, 196, 197].map((x) => Math.abs(at(x, 330)[0] - at(x + 1, 330)[0])));
  expect(step(sharp)).toBeGreaterThan(90);
  expect(step(soft)).toBeLessThan(45); // a Gaussian of 1.5 px climbs at most 0.27 of the step in one pixel
  for (const [x, y] of [[60, 300], [330, 300], [195, 180], [20, 700]]) expect(soft(x, y)).toEqual(sharp(x, y));
});
