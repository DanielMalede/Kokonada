// At rest the whole canvas redraws 30 times a second, whenever the last glide happened to start.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { neutralPalette } from '../../color/mood';
import { InkField } from '../InkField';
import { useInkLive, type InkLive, type InkLiveArgs } from '../useInkLive';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
jest.mock('react-native-reanimated', () => require('./__fixtures__/reanimatedFake'));
const reanimated = require('react-native-reanimated') as { __frame(dtMs: number): void; __reset(): void };

const HZ120 = 1000 / 120;
const palette = neutralPalette('night');
const START = { x: 195, y: 400, r: 124, ink: 1 };
const base: InkLiveArgs = {
  theme: 'night', place: START, palette, mk: 0, opacity: 0.5, fieldOn: true, animate: true, blooms: true, plateR: 118,
  mood: { v: 0, a: 0, rec: 0.65, body: null, bodySource: false, colour: false },
};
function fakeSkia() {
  let draws = 0;
  const surface = () => ({ getCanvas: () => ({ drawPaint: () => undefined }), flush: () => undefined, dispose: () => undefined, makeImageSnapshot: () => ({ dispose: () => undefined }) });
  const skia = {
    RuntimeEffect: { Make: () => null },
    Surface: { Make: surface, MakeOffscreen: surface },
    Paint: () => ({ setDither: () => undefined, setShader: () => undefined, setBlendMode: () => undefined, dispose: () => undefined }),
  };
  const effect = { makeShader: () => { draws += 1; return { dispose: () => undefined }; } };
  return { skia, effect, draws: () => draws };
}

afterEach(() => reanimated.__reset());

it.each([0, 1, 2, 3])('a glide begun %i frames after an ink step leaves one beat behind it', (offset) => {
  const f = fakeSkia();
  let live!: InkLive;
  const Scene = (args: InkLiveArgs) => {
    live = useInkLive(args);
    return <InkField effect={f.effect as never} skia={f.skia as never} width={390} height={844} theme="night" palette={palette} pebble={{ cx: 195, cy: 400, r: 124 }} opacity={0.5} speed={1.05} live={live} />;
  };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<Scene {...base} />); });
  const play = (n: number) => act(() => { for (let i = 0; i < n; i++) reanimated.__frame(HZ120); });
  play(1 + 40 + offset); // the first frame only starts the clocks
  const to = { x: 195, y: 212, r: 64, ink: 0.85 };
  act(() => tree.update(<Scene {...base} place={to} />));
  play(600);
  expect(live.place.value).toEqual(to); // at rest

  let sceneWrites = 0;
  (live.t as unknown as { __listeners: Set<() => void> }).__listeners.add(() => { sceneWrites += 1; });
  let woken = 0;
  for (let i = 0; i < 120; i++) {
    const before = f.draws() + sceneWrites;
    act(() => reanimated.__frame(HZ120));
    if (f.draws() + sceneWrites > before) woken += 1;
  }
  expect(woken).toBeGreaterThan(0);
  expect(woken).toBeLessThanOrEqual(31);
});
