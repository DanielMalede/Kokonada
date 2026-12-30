// A part that comes in by itself (a legal screen's late fade :102, a note :176) carries the glass behind its cards with it: the
// canvas follows the same shared value as the View, so the blur is never there before the card, and is ordinary glass afterwards.
import React from 'react';
import { View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { DEFAULT_ENV } from '../../__tests__/__fixtures__/render';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../../glass/GlassPanel';
import { GlassRegistry } from '../../glass/glassModel';
import { EnterView } from '../../motion/Enter';
import { PGProvider } from '../../theme/PGProvider';
import { Note } from '../Bars';
import { LateFade } from '../Moments';

type Run = { duration: number; delay: number; finish: (done: boolean) => void };
const mockRuns: Run[] = [];
const mockStyles: (() => { opacity: number; transform: { translateY: number }[] })[] = [];
jest.mock('../../glass/ceiling', () => ({ ...jest.requireActual('../../glass/ceiling'), ceilingEffect: () => ({ name: 'ceiling' }) }));
jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
// Real shared values; a run starts at 0 and the test moves it, then ends it as Reanimated does.
jest.mock('react-native-reanimated', () => {
  const RN = jest.requireActual('react-native');
  return {
    ...require('../../ink/__tests__/__fixtures__/reanimatedFake'),
    __esModule: true,
    default: { View: RN.View, ScrollView: RN.ScrollView },
    Easing: { bezier: () => (t: number) => t },
    useAnimatedScrollHandler: () => () => undefined,
    withTiming: (_to: number, how: { duration: number }, finish: (done: boolean) => void) => { mockRuns.push({ duration: how.duration, delay: 0, finish }); return 0; },
    withDelay: (ms: number, value: number) => { mockRuns[mockRuns.length - 1].delay = ms; return value; },
    useAnimatedStyle: (fn: () => never) => { mockStyles.push(fn); return fn(); },
  };
});

function draw(el: React.ReactElement, env: Partial<React.ComponentProps<typeof PGProvider>> = {}) {
  mockRuns.length = 0;
  mockStyles.length = 0;
  const registry = new GlassRegistry({ width: 390, height: 844 });
  const surface = { name: 'surface' };
  const sink: GlassSink = { set: (id, r) => registry.set(id, r), remove: (id) => registry.remove(id), origin: () => ({ x: 0, y: 0 }), backdrop: () => surface as never };
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<PGProvider {...DEFAULT_ENV} blur {...env}><GlassSinkContext.Provider value={sink}>{el}</GlassSinkContext.Provider></PGProvider>); });
  const host = tree.root.findAll((n) => n.props?.testID === 'card' && n.instance && typeof n.instance.measureLayout === 'function')[0];
  host.instance.measureLayout = (_: unknown, cb: (...a: number[]) => void) => cb(20, 100, 350, 68);
  act(() => tree.root.findAll((n) => n.props?.testID === 'card' && typeof n.type === 'string')[0].props.onLayout({ nativeEvent: { layout: { x: 20, y: 100, width: 350, height: 68 } } }));
  return { rect: () => registry.rects()[0] };
}
const card = <GlassPanel usage="tiles" radius={20} testID="card"><View /></GlassPanel>;

describe('LateFade', () => {
  it('fades in over .35 s after .45 s, the glass as strong as the card in every frame, and lets go of it at the end', () => {
    const s = draw(<LateFade>{card}</LateFade>);
    expect(mockRuns).toEqual([expect.objectContaining({ duration: 350, delay: 450 })]);
    const link = s.rect().enter!;
    expect(link.fromTranslateYDp).toBe(0);
    for (const p of [0, 0.4, 1]) {
      link.progress.value = p;
      expect(mockStyles[0]().opacity).toBe(p);
    }
    act(() => mockRuns[0].finish(true));
    expect(s.rect().enter).toBeUndefined();
  });
  it('is there at once under reduced motion, its glass ordinary from the first frame', () => {
    const s = draw(<LateFade>{card}</LateFade>, { reducedMotion: true });
    expect(mockRuns).toHaveLength(0);
    expect(mockStyles[0]().opacity).toBe(1);
    expect(s.rect().enter).toBeUndefined();
  });
});

describe('Note', () => {
  it('rises 10 dp in .45 s with its glass', () => {
    const s = draw(<Note testID="card">x</Note>);
    // T-6: its clock is held for the one frame that draws it first.
    expect(mockRuns).toEqual([expect.objectContaining({ duration: 450, delay: 16 })]);
    expect(s.rect().enter!.fromTranslateYDp).toBe(10);
    expect(mockStyles[0]()).toMatchObject({ opacity: 0, transform: [{ translateY: 10 }] });
  });
  it('that is there when its screen comes in comes with it, once', () => {
    const s = draw(<EnterView><Note testID="card">x</Note></EnterView>);
    expect(mockRuns).toHaveLength(1);
    expect(s.rect().enter).toBeDefined();
  });
});
