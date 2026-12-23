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

function fakeSkia() {
  const counts = { shaders: 0, surfaces: 0, snapshots: 0, blend: [] as number[] };
  const skia = {
    RuntimeEffect: { Make: () => null },
    Surface: {
      MakeOffscreen: () => {
        counts.surfaces += 1;
        return { getCanvas: () => ({ drawPaint: () => undefined }), flush: () => undefined, makeImageSnapshot: () => { counts.snapshots += 1; return 'IMAGE'; } };
      },
    },
    Paint: () => ({ setDither: () => undefined, setShader: () => undefined, setBlendMode: (mode: number) => { counts.blend.push(mode); } }),
  };
  const effect = { makeShader: () => { counts.shaders += 1; return 'SHADER'; } };
  return { skia, effect, counts };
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
