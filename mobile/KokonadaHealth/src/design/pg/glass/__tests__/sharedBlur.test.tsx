// How many blurs lie behind glass that moves (cost audit, RA-3 and RA-4): one for all the cards that pulse, one for all the parts of a
// legal screen that fade in together.
import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { mount, rerender, type Mounted } from '../../__tests__/__fixtures__/render';
import { neutralPalette } from '../../color/mood';
import { LateFade, Skeleton } from '../../components/Moments';
import { InkCanvas } from '../../ink/InkCanvas';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../GlassPanel';
import { GlassRegistry, type GlassRect } from '../glassModel';

const mockRepeat = jest.fn((v: unknown) => v);
jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
// A phone that shows the first frame: every animation is under way and none has ended.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View },
    View,
    runOnJS: (fn: unknown) => fn,
    useSharedValue: (v: unknown) => jest.requireActual('react').useRef({ value: v }).current,
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
    useFrameCallback: () => ({ isActive: false, callbackId: -1, setActive: () => undefined }),
    useAnimatedScrollHandler: () => () => undefined,
    withTiming: () => 0,
    withDelay: (_ms: number, v: unknown) => v,
    withSequence: (...steps: unknown[]) => steps[steps.length - 1],
    withRepeat: (v: unknown) => mockRepeat(v),
    cancelAnimation: () => undefined,
    Easing: { bezier: () => (t: number) => t },
  };
});

const filtersOf = (glass: React.ComponentProps<typeof InkCanvas>['glass']) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<InkCanvas width={390} height={844} theme="night" palette={neutralPalette('night')} tMs={0} frozen pebble={null} glass={glass} blur field={null} entry={false} mk={1} breathing />); });
  const filters = tree.root.findAll((n) => n.type === ('BackdropFilter' as never)).map((n) => n.props.filter.props.blur);
  act(() => tree.unmount());
  return filters;
};

function onSurface() {
  const registry = new GlassRegistry({ width: 390, height: 844 });
  const sink: GlassSink = { set: (id, r) => registry.set(id, r), remove: (id) => registry.remove(id), origin: () => ({ x: 0, y: 0 }) };
  const on = (el: React.ReactNode) => <GlassSinkContext.Provider value={sink}>{el}</GlassSinkContext.Provider>;
  const lay = (m: Mounted) => m.root.findAllByType(GlassPanel).forEach((panel, i) => {
    const view = panel.findAll((n) => n.instance && typeof n.instance.measureInWindow === 'function' && n.props.onLayout)[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(20, 40 + i * 80);
    act(() => view.props.onLayout({ nativeEvent: { layout: { width: 350, height: 64 } } }));
  });
  return { on, lay, rects: () => registry.rects() };
}

describe('the cards of a list that is loading', () => {
  const cards = (n: number) => Array.from({ length: n }, (_, i) => <Skeleton key={i} heightDp={64} pulse={i + 1} />);

  it('five of them, or six, have one blur behind them all, beside the one of the glass that stands', () => {
    for (const count of [5, 6]) {
      const s = onSurface();
      const m = mount(s.on(<><GlassPanel usage="tiles" radius={20} />{cards(count)}</>), { blur: true });
      s.lay(m);
      expect(s.rects()).toHaveLength(count + 1);
      expect(filtersOf(s.rects())).toHaveLength(2);
    }
  });

  it('pulse, and stand still while the phone saves battery and under reduced motion', () => {
    mockRepeat.mockClear();
    mount(<>{cards(5)}</>);
    expect(mockRepeat).toHaveBeenCalledTimes(5);
    mockRepeat.mockClear();
    mount(<>{cards(5)}</>, { lowPower: true });
    mount(<>{cards(5)}</>, { reducedMotion: true });
    expect(mockRepeat).not.toHaveBeenCalled();
  });

  it('the one blur is as strong as the middle card', () => {
    const rect = (i: number, value: number): GlassRect & { id: string } => ({ id: `c${i}`, x: 20, y: 40 + i * 80, width: 350, height: 64, radius: 18, usage: 'tiles', enter: { id: 'pulse', progress: { value }, fromTranslateYDp: 0, toJSON: () => 'pulse' } });
    const [blur] = filtersOf([rect(0, 0.2), rect(1, 0.5), rect(2, 0.9)]);
    expect(blur.value).toBeCloseTo(9, 9);
  });
});

describe('the parts of a legal screen that fade in late', () => {
  const part = (id: string) => <LateFade key={id}><GlassPanel usage="tiles" radius={20} /></LateFade>;

  it('that appear together share one blur; one that appears later has its own time and its own blur', async () => {
    const s = onSurface();
    const m = mount(s.on([part('a'), part('b'), part('c')]), { blur: true });
    s.lay(m);
    expect(s.rects()).toHaveLength(3);
    expect(filtersOf(s.rects())).toHaveLength(1);
    await act(async () => undefined);
    rerender(m, s.on([part('a'), part('b'), part('c'), part('d')]), { blur: true });
    s.lay(m);
    expect(s.rects()).toHaveLength(4);
    expect(filtersOf(s.rects())).toHaveLength(2);
  });
});
