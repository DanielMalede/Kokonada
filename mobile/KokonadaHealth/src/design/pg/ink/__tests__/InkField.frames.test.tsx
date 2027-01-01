// The ink field's frame budget (contract: maxFps 30), played on a stateful Reanimated stand-in: a display at 60 Hz may redraw
// the field at most 30 times a second, one offscreen surface serves every draw, and held still (speed 0) the field is
// drawn once and again only when its colours change. The global Reanimated mock draws no frames; this one plays them.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { moodPalette, neutralPalette } from '../../color/mood';
import { InkField } from '../InkField';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
jest.mock('react-native-reanimated', () => require('./__fixtures__/reanimatedFake'));
const reanimated = require('react-native-reanimated') as { __frame(dtMs: number): void; __reset(): void };

const thread = () => ((global as { __RUNTIME_KIND?: number }).__RUNTIME_KIND === 2 ? 'ui' : 'js');
type Native = { alive: boolean; dispose(): void };

function fakeSkia() {
  const counts = { shaders: 0, surfaces: 0, snapshots: 0, blend: [] as number[], gpu: [] as string[], raster: [] as string[] };
  // Every native object the field makes, and whether it was released. Using a released one throws, as Skia does.
  const born: Record<'paint' | 'shader' | 'image', Native[]> = { paint: [], shader: [], image: [] };
  const make = <T extends object>(kind: keyof typeof born, body: T): T & Native => {
    const native: T & Native = { ...body, alive: true, dispose() { if (!native.alive) throw new Error('released twice'); native.alive = false; } };
    born[kind].push(native);
    return native;
  };
  const surface = () => ({ getCanvas: () => ({ drawPaint: (p: Native) => { if (!p.alive) throw new Error('drew with a released paint'); } }), flush: () => undefined, dispose: () => undefined, makeImageSnapshot: () => { counts.snapshots += 1; return make('image', { from: thread() }); } });
  const skia = {
    RuntimeEffect: { Make: () => null },
    Surface: {
      Make: () => { counts.raster.push(thread()); return surface(); },
      MakeOffscreen: () => { counts.surfaces += 1; counts.gpu.push(thread()); return surface(); },
    },
    Paint: () => make('paint', { setDither: () => undefined, setShader: () => undefined, setBlendMode: (mode: number) => { counts.blend.push(mode); } }),
  };
  const effect = { makeShader: () => { counts.shaders += 1; return make('shader', {}); } };
  const living = () => ({ paint: born.paint.filter((n) => n.alive).length, shader: born.shader.filter((n) => n.alive).length, image: born.image.filter((n) => n.alive).length });
  return { skia, effect, counts, living };
}

const HZ60 = 1000 / 60;
const play = (frames: number, dt = HZ60) => act(() => { for (let i = 0; i < frames; i++) reanimated.__frame(dt); });

const element = (f: ReturnType<typeof fakeSkia>, over: Partial<React.ComponentProps<typeof InkField>> = {}) => (
  <InkField effect={f.effect as never} skia={f.skia as never} width={390} height={844} theme="night" palette={neutralPalette('night')} pebble={{ cx: 195, cy: 400, r: 124 }} opacity={0.8} speed={1.05} {...over} />
);
const mount = (over: Partial<React.ComponentProps<typeof InkField>> = {}) => {
  const f = fakeSkia();
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(element(f, over)); });
  return { ...f, tree, rerender: (next: Partial<React.ComponentProps<typeof InkField>>) => act(() => tree.update(element(f, { ...over, ...next }))) };
};

afterEach(() => reanimated.__reset());

describe('the ink field on a 60 Hz display', () => {
  it('draws the field 30 times over 60 frames, not 60: the frame the phase did not step on draws nothing', () => {
    const { counts } = mount();
    play(1); // the first frame of a callback has no previous time (Reanimated passes null): it only starts the clock
    const before = counts.shaders;
    play(60);
    expect(counts.shaders - before).toBe(30);
  });

  it('keeps one offscreen surface for every draw, and each draw replaces the pixels (a Src paint) so frames never pile up', () => {
    const { counts } = mount();
    play(60);
    expect(counts.surfaces).toBe(1);
    expect(counts.snapshots).toBeGreaterThanOrEqual(31);
    expect(counts.blend.length).toBe(counts.snapshots);
    expect(new Set(counts.blend)).toEqual(new Set([1])); // BlendMode.Src
  });
});

describe('held still: speed 0 (reduced motion), one static frame', () => {
  it('draws once at mount and not again over a minute of frames', () => {
    const { counts } = mount({ speed: 0 });
    const afterMount = counts.shaders;
    expect(afterMount).toBeGreaterThanOrEqual(1);
    play(3600);
    expect(counts.shaders).toBe(afterMount);
  });

  it('redraws when the palette changes, once, and not otherwise', () => {
    const f = mount({ speed: 0 });
    const before = f.counts.shaders;
    f.rerender({ palette: moodPalette(0.5, 0.5, 1, 'night') });
    expect(f.counts.shaders - before).toBe(1);
    play(120);
    expect(f.counts.shaders - before).toBe(1);
  });

  it('stops drawing when it is held still mid-run', () => {
    const f = mount({ speed: 1.05 });
    play(30);
    f.rerender({ speed: 0 });
    const frozenAt = f.counts.shaders;
    play(300);
    expect(f.counts.shaders).toBe(frozenAt);
  });
});

// UI-954 (MB-481): Skia's Android context is one per thread, and a surface belongs to the thread that made it. A GPU surface made
// while the component renders is the JS thread's, and the UI thread would then draw on it 30 times a second.
describe('the thread that draws makes the GPU surface', () => {
  it('none is made while the component renders; one is made by the first run on the UI thread, and it serves for good', () => {
    const f = fakeSkia();
    const duringRender: number[] = [];
    const After = () => { duringRender.push(f.counts.gpu.length); return null; };
    act(() => { renderer.create(<>{element(f)}<After /></>); });
    expect(duringRender).toEqual([0]);
    expect(f.counts.gpu).toEqual(['ui']);
    play(120);
    expect(f.counts.gpu).toEqual(['ui']);
  });

  it('the first picture is a still one from memory, so the field is never missing, and the next is the UI thread\'s own', () => {
    const f = fakeSkia();
    const spy = jest.spyOn(f.skia.Surface, 'Make');
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(element(f)); });
    expect(f.counts.raster).toEqual(['js']);
    expect(spy).toHaveBeenCalledTimes(1);
    const shown = tree.root.findAll((n) => n.type === ('Image' as never))[0].props.image.value as { from: string };
    expect(shown.from).toBe('ui');
    play(60);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

// UI-956: a paint, a shader and a picture are native objects, and each shader counts for 1 MiB with the collector.
describe('what a frame makes, it releases', () => {
  it('the living objects are as many after 600 frames as after 60, and the picture on screen is one of them', () => {
    const { living, tree } = mount();
    play(60);
    const early = living();
    expect(early).toMatchObject({ paint: 0, shader: 0 });
    expect(early.image).toBeLessThanOrEqual(4); // the still one, and the last three
    play(540);
    expect(living()).toEqual(early);
    expect((tree.root.findAll((n) => n.type === ('Image' as never))[0].props.image.value as Native).alive).toBe(true);
  });
});
