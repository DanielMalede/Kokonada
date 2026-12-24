// A new screen's glass comes in with its text (prototype:89). The View rises and fades on the UI thread; what the canvas draws
// behind it must stand at the same place in the same frame and be as strong as the text is, and be ordinary glass afterwards.
import React from 'react';
import { View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { DEFAULT_ENV } from '../../__tests__/__fixtures__/render';
import { neutralPalette } from '../../color/mood';
import { InkCanvas } from '../../ink/InkCanvas';
import { EnterView } from '../../motion/Enter';
import { PGProvider } from '../../theme/PGProvider';
import { ceilingEdge } from '../ceiling';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../GlassPanel';
import { GlassScrollView } from '../GlassScrollView';
import { GlassRegistry, glassClip, type ClipSkia, type GlassRect } from '../glassModel';

const mockEntrances: { finish: (done: boolean) => void }[] = [];
const mockStyles: (() => { opacity: number; transform: { translateY: number }[] })[] = [];
jest.mock('../ceiling', () => ({ ...jest.requireActual('../ceiling'), ceilingEffect: () => ({ name: 'ceiling' }) }));
jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
// Real shared values; an entrance starts at 0 and the test moves it, then ends it as Reanimated does.
jest.mock('react-native-reanimated', () => {
  const RN = jest.requireActual('react-native');
  const R = jest.requireActual('react');
  const List = R.forwardRef(({ innerViewRef, children, ...props }: any, ref: any) => R.createElement(RN.ScrollView, { ...props, ref }, R.createElement(RN.View, { ref: innerViewRef }, children)));
  return {
    ...require('../../ink/__tests__/__fixtures__/reanimatedFake'),
    __esModule: true,
    default: { View: RN.View, ScrollView: List },
    View: RN.View,
    ScrollView: List,
    Easing: { bezier: () => (t: number) => t },
    useAnimatedScrollHandler: () => () => undefined,
    withTiming: (_to: number, _how: unknown, finish: (done: boolean) => void) => { mockEntrances.push({ finish }); return 0; },
    useAnimatedStyle: (fn: () => never) => { mockStyles.push(fn); return fn(); },
  };
});

const FULL = { width: 390, height: 844 };
const skia = { PathBuilder: { Make: () => { const rrects: { rect: { x: number; y: number; height: number } }[] = []; return { addRRect(r: never) { rrects.push(r); }, build: () => ({ rrects }) }; } } } as unknown as ClipSkia;
const topOf = (r: GlassRect) => (glassClip(skia, [{ ...r, offset: r.link ? r.link.offset : null, enter: r.enter ?? null }]) as unknown as { rrects: { rect: { y: number; height: number } }[] }).rrects.map((q) => q.rect);

function enter(inList: boolean, env: Partial<React.ComponentProps<typeof PGProvider>> = {}) {
  mockEntrances.length = 0;
  mockStyles.length = 0;
  const registry = new GlassRegistry(FULL);
  const surface = { name: 'surface' };
  const sink: GlassSink = { set: (id, r) => registry.set(id, r), remove: (id) => registry.remove(id), origin: () => ({ x: 0, y: 0 }), backdrop: () => surface as never };
  const tile = <GlassPanel usage="tiles" radius={20} testID="tile"><View /></GlassPanel>;
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <PGProvider {...DEFAULT_ENV} blur {...env}>
        <GlassSinkContext.Provider value={sink}><EnterView testID="enter">{inList ? <GlassScrollView testID="list">{tile}</GlassScrollView> : tile}</EnterView></GlassSinkContext.Provider>
      </PGProvider>,
    );
  });
  const place = (id: string, at: number[]) => {
    const host = tree.root.findAll((n) => n.props?.testID === id && n.instance && typeof n.instance.measureLayout === 'function')[0];
    host.instance.measureLayout = (_: unknown, cb: (...a: number[]) => void) => cb(...at);
    act(() => tree.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string')[0].props.onLayout({ nativeEvent: { layout: { x: at[0], y: at[1], width: at[2], height: at[3] } } }));
  };
  if (inList) place('list', [0, 100, 390, 600]);
  place('tile', inList ? [20, 0, 350, 68] : [20, 100, 350, 68]);
  return { tree, rect: () => registry.rects()[0], finish: () => act(() => mockEntrances[0].finish(true)) };
}

describe.each([['on the screen itself', false], ['in a list', true]] as const)('a tile %s', (_name, inList) => {
  it('stands where its View stands, in every frame of the entrance, the edge of its list included', () => {
    const s = enter(inList);
    expect(topOf(s.rect())).toEqual([expect.objectContaining({ y: 110, height: 68 })]);
    for (const p of [0, 0.2, 0.7, 0.99, 1]) {
      s.rect().enter!.progress.value = p;
      const view = mockStyles[0]();
      expect(view.opacity).toBe(p);
      expect(topOf(s.rect())[0].y).toBeCloseTo(100 + view.transform[0].translateY, 9);
      expect(topOf(s.rect())[0].height).toBeCloseTo(68, 9);
    }
    act(() => s.tree.unmount());
  });

  it('is ordinary glass once the entrance is over, at the same place', () => {
    const s = enter(inList);
    s.rect().enter!.progress.value = 1;
    const last = topOf(s.rect());
    s.finish();
    expect(s.rect()).not.toHaveProperty('enter');
    expect(topOf(s.rect())).toEqual(last);
    act(() => s.tree.unmount());
  });
});

it('the surface compares tiles as JSON: an entrance is in it by its id, never by its running value', () => {
  const s = enter(false);
  const before = JSON.stringify(s.rect());
  s.rect().enter!.progress.value = 0.4;
  expect(JSON.stringify(s.rect())).toBe(before);
  s.finish();
  expect(JSON.stringify(s.rect())).not.toBe(before);
  act(() => s.tree.unmount());
});

it('with reduced motion it fades and does not move', () => {
  const s = enter(false, { reducedMotion: true });
  expect(topOf(s.rect())[0].y).toBe(100);
  act(() => s.tree.unmount());
});

describe('what the canvas draws', () => {
  const { makeShared } = require('../../ink/__tests__/__fixtures__/reanimatedFake') as { makeShared<T>(v: T): { value: T } };
  const link = (id: string) => ({ id, progress: makeShared(0), fromTranslateYDp: 10, toJSON: () => id });
  const rect = (id: string, y: number, over: object = {}) => ({ id, x: 20, y, width: 200, height: 40, radius: 20, usage: 'tiles' as const, ...over });
  const draw = (theme: 'night' | 'day', glass: React.ComponentProps<typeof InkCanvas>['glass'], blur = true) => {
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<InkCanvas width={390} height={844} theme={theme} palette={neutralPalette(theme)} tMs={0} frozen pebble={null} glass={glass} blur={blur} field={null} entry={false} mk={1} breathing />); });
    return tree.root.findAll((n) => n.type === ('BackdropFilter' as never)).map((n) => n.props.filter.props);
  };

  it.each(['night', 'day'] as const)('%s: the backdrop goes from untouched to the full glass with the text', (theme) => {
    const enterNow = link('e');
    const [f] = draw(theme, [rect('a', 100, { enter: enterNow })]);
    const now = () => ({ blur: f.children.props.blur.value, ...f.uniforms.value });
    const day = theme === 'day' ? 1 : 0;
    expect(now()).toMatchObject({ edge: day ? 0 : 1, day, vivid: 1 });
    expect(now().blur).toBeLessThan(0.2);
    expect(now().blur).toBeGreaterThan(0); // a blur of 0 is no filter at all to Skia
    let before = now();
    for (const p of [0.25, 0.5, 0.75, 1]) {
      enterNow.progress.value = p;
      const next = now();
      expect(next.blur).toBeGreaterThan(before.blur);
      expect(next.vivid).toBeGreaterThan(before.vivid);
      expect(day ? next.edge - before.edge : before.edge - next.edge).toBeGreaterThan(0);
      before = next;
    }
    expect(before.blur).toBe(18);
    expect(before.vivid).toBeCloseTo(1.3, 9);
    expect(before.edge).toBeCloseTo(ceilingEdge(theme, 'blur'), 9);
  });

  it('glass that already stands there keeps its full blur while a screen comes in; all the tiles of one screen share one more', () => {
    const e = link('e');
    const filters = draw('night', [rect('bar', 700), rect('a', 100, { enter: e }), rect('b', 200, { enter: e })]);
    expect(filters).toHaveLength(2);
    expect(filters[0].children.props.blur).toBe(18);
    expect(filters[1].children.props.blur.value).toBeLessThan(1);
    expect(draw('night', [rect('bar', 700), rect('a', 100), rect('b', 200)])).toHaveLength(1);
  });

  it('with blur off only the light limit comes in', () => {
    const [f] = draw('night', [rect('a', 100, { enter: link('e') })], false);
    expect(f.children).toBeNull();
    expect(f.uniforms.value).toMatchObject({ edge: 1, vivid: 1 });
  });
});
