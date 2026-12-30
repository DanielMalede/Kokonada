// UI-1175: the plate the ink canvas draws behind a tile (its blur and light ceiling) stands where the tile stands, after any layout change.
// React Native tells a view of a layout (onLayout) only when the view itself was laid out in its parent. A tile moved by what stands around it (a
// note in place of a progress bar) is told nothing, so the surface tells the tiles that something was laid out, and they measure again.
// The page has those semantics (__fixtures__/layout.ts).
import React from 'react';
import { View } from 'react-native';
import { act } from 'react-test-renderer';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { InkCanvas } from '../../ink/InkCanvas';
import { EnterView } from '../../motion/Enter';
import { ScreenSurface, type SurfaceMood } from '../../surface/ScreenSurface';
import { usePG } from '../../theme/PGProvider';
import { FrostLayer } from '../FrostLayer';
import { GlassPanel } from '../GlassPanel';
import { GlassScrollView } from '../GlassScrollView';
import { box, display, layoutOf, nextTask, plates, type Layout } from './__fixtures__/layout';

jest.mock('@shopify/react-native-skia', () => require('../../__tests__/__fixtures__/skiaMock').skiaMock());
jest.mock('react-native-reanimated', () => {
  const R = jest.requireActual('react');
  const RN = jest.requireActual('react-native');
  // React Native's jest ScrollView drops innerViewRef and onContentSizeChange's view; the real one has both on the view around the content.
  const ScrollViewWithContent = R.forwardRef(({ innerViewRef, children, ...props }: any, ref: any) => R.createElement(RN.ScrollView, { ...props, ref }, R.createElement(RN.View, { ref: innerViewRef, testID: 'content' }, children)));
  return {
    ...require('../../ink/__tests__/__fixtures__/reanimatedFake'),
    __esModule: true,
    default: { View: RN.View, ScrollView: ScrollViewWithContent },
    View: RN.View,
    ScrollView: ScrollViewWithContent,
    Easing: { bezier: () => (t: number) => t },
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useAnimatedScrollHandler: (fn: (e: unknown) => void) => (e: { nativeEvent: unknown }) => fn(e.nativeEvent),
    // An entrance is over at once.
    withTiming: (to: number, _how: unknown, finish?: (done: boolean) => void) => { finish?.(true); return to; },
  };
});

const env = { blur: true };
const Tile = ({ id, r = 20 }: { id: string; r?: number }) => <GlassPanel usage="tiles" radius={r} testID={id}><View /></GlassPanel>;

/** The playing screen's list: a pill in the title row, a progress line or a note, the play button in its row; a tile in the footer. */
function Playing({ note }: { note: boolean }) {
  return (
    <EnterView>
      <GlassScrollView testID="list">
        <View testID="title"><Tile id="pill" /></View>
        {note ? <View testID="words" /> : <View testID="progress" />}
        <View testID="transport"><Tile id="play" r={36} /></View>
      </GlassScrollView>
      <View testID="footer"><Tile id="steer" /></View>
    </EnterView>
  );
}
const playingAt = (title: number, middle: [string, number], transport: number, contentHeight: number): Layout => ({
  list: [null, box(0, 34, 384, 560)],
  content: ['list', box(0, 0, 384, contentHeight)],
  title: ['content', box(20, title, 344, 50)],
  pill: ['title', box(0, 7, 100, 36)],
  [middle[0]]: ['content', box(20, title + 62, 344, middle[1])],
  transport: ['content', box(20, transport, 344, 72)],
  play: ['transport', box(136, 0, 72, 72)],
  footer: [null, box(0, 594, 384, 238)],
  steer: ['footer', box(20, 0, 344, 56)],
});
const PROGRESS = playingAt(380, ['progress', 33], 487, 571);
const NOTE = playingAt(298, ['words', 62], 434, 518);
const STEER = { x: 20, y: 594, width: 344, height: 56 };

describe('UI-1175 the plate behind a tile follows it when what stands around it changes', () => {
  const open = (el: (note: boolean) => React.ReactElement, first: Layout) => {
    const d = display();
    const on = (note: boolean) => <ScreenSurface screen="playing" frame={d.frame}>{el(note)}</ScreenSurface>;
    const m = mount(on(false), env);
    const lay = layoutOf(m);
    lay(first);
    d.run();
    return { m, d, lay, to: (note: boolean) => rerender(m, on(note), env) };
  };

  it('a note in place of the progress bar moves the pill and the play button, though neither has a layout of its own', () => {
    const s = open((note) => <Playing note={note} />, PROGRESS);
    expect(plates(s.m)).toEqual([{ x: 20, y: 421, width: 100, height: 36 }, { x: 156, y: 521, width: 72, height: 72 }, STEER]);
    s.to(true);
    s.lay(NOTE);
    s.d.run();
    expect(plates(s.m)).toEqual([{ x: 20, y: 339, width: 100, height: 36 }, { x: 156, y: 468, width: 72, height: 72 }, STEER]);
  });

  it('the plates are right in the very commit that moved the tiles: no frame is waited for', async () => {
    const s = open((note) => <Playing note={note} />, PROGRESS);
    await nextTask();
    s.d.stop();
    s.lay.commit(NOTE); // Fabric lays out before the layout effects of the commit run
    s.to(true);
    expect(plates(s.m)).toEqual([{ x: 20, y: 339, width: 100, height: 36 }, { x: 156, y: 468, width: 72, height: 72 }, STEER]);
  });

  it('two entrances drawn again in one commit: one pass at once, and one more at most, on the next frame', async () => {
    const s = open((note) => <EnterView><Tile id="a" /><EnterView joins>{note ? <View /> : null}</EnterView></EnterView>, { a: [null, box(20, 100, 344, 60)] });
    await nextTask();
    const before = s.lay.measured();
    s.to(true);
    expect(s.lay.measured() - before).toBe(1);
    expect(s.d.run()).toBeLessThanOrEqual(1);
    expect(s.lay.measured() - before).toBeLessThanOrEqual(2);
  });

  it('the same with the window stopped: the plates are right on the first frame after it is back', () => {
    const s = open((note) => <Playing note={note} />, PROGRESS);
    s.d.stop();
    s.to(true);
    s.lay(NOTE);
    s.d.run();
    expect(plates(s.m)[0]!.y).toBe(421); // no frame has run: the canvas still has the old places
    expect(s.d.start()).toBe(1);
    expect(plates(s.m)).toEqual([{ x: 20, y: 339, width: 100, height: 36 }, { x: 156, y: 468, width: 72, height: 72 }, STEER]);
  });

  it('a part that grows by itself, with no render of the screen: the length of the list tells', () => {
    const s = open(() => <Playing note={false} />, PROGRESS);
    s.lay({ ...PROGRESS, progress: ['content', box(20, 442, 344, 53)], transport: ['content', box(20, 507, 344, 72)], content: ['list', box(0, 0, 384, 591)] });
    s.d.run();
    expect(plates(s.m)[1]).toMatchObject({ x: 156, y: 541 });
  });

  it('a tile that grows moves the tiles after it, outside any list as well', () => {
    const s = open(() => <><Tile id="a" /><View testID="row"><Tile id="b" /></View></>, { a: [null, box(20, 100, 344, 60)], row: [null, box(20, 172, 344, 48)], b: ['row', box(0, 0, 344, 48)] });
    s.lay({ a: [null, box(20, 100, 344, 90)], row: [null, box(20, 202, 344, 48)], b: ['row', box(0, 0, 344, 48)] });
    s.d.run();
    expect(plates(s.m)).toEqual([{ x: 20, y: 100, width: 344, height: 90 }, { x: 20, y: 202, width: 344, height: 48 }]);
  });

  it('a list that is moved whole takes its tiles with it', () => {
    const moved = (y: number): Layout => ({ over: [null, box(0, 0, 384, y)], room: [null, box(0, y, 384, 500)], list: ['room', box(0, 0, 384, 500)], content: ['list', box(0, 0, 384, 400)], t: ['content', box(20, 10, 344, 60)] });
    const s = open((note) => <EnterView><View testID="over">{note ? <View /> : null}</View><View testID="room"><GlassScrollView testID="list"><Tile id="t" /></GlassScrollView></View></EnterView>, moved(100));
    expect(plates(s.m)[0]).toMatchObject({ y: 110 });
    s.to(true);
    s.lay(moved(160));
    s.d.run();
    expect(plates(s.m)[0]).toMatchObject({ y: 170 });
  });

  it('a tile that leaves takes its plate with it, and the ones after it move up', () => {
    const two: Layout = { a: [null, box(20, 100, 344, 60)], row: [null, box(20, 172, 344, 48)], b: ['row', box(0, 0, 344, 48)] };
    const s = open((gone) => <>{gone ? null : <Tile id="a" />}<View testID="row"><Tile id="b" /></View></>, two);
    s.to(true);
    s.lay({ row: [null, box(20, 100, 344, 48)], b: ['row', box(0, 0, 344, 48)] });
    s.d.run();
    expect(plates(s.m)).toEqual([{ x: 20, y: 100, width: 344, height: 48 }]);
  });

  it('a layout that moved nothing hands the canvas nothing new, and the glass comes to rest', () => {
    const s = open((note) => <Playing note={note} />, PROGRESS);
    const before = s.m.root.findByType(InkCanvas).props.glass;
    s.to(false);
    expect(s.d.run()).toBeLessThanOrEqual(1);
    expect(s.m.root.findByType(InkCanvas).props.glass).toBe(before);
  });

  it('a frosted panel over the screen keeps its window on the picture where it stands', () => {
    const d = display();
    const at = (y: number): Layout => ({ holder: [null, box(0, y, 384, 60)], toast: ['holder', box(20, 0, 344, 60)] });
    const el = (up: boolean) => <ScreenSurface screen="playing" frame={d.frame} overlays={<EnterView><View testID="holder">{up ? <View /> : null}<GlassPanel usage="dialogs" radius={20} testID="toast"><View /></GlassPanel></View></EnterView>}><View /></ScreenSurface>;
    const m = mount(el(false), env);
    rerender(m, el(false), env);
    const lay = layoutOf(m);
    lay(at(600));
    d.run();
    // The surface names its picture once it is there, so the panel draws its frost from its next render.
    const panel = () => m.root.findByType(FrostLayer).props.panel;
    expect(panel()).toMatchObject({ y: 600 });
    const same = panel();
    rerender(m, el(true), env);
    d.run();
    expect(panel()).toBe(same);
    lay(at(400));
    rerender(m, el(false), env);
    d.run();
    expect(panel()).toMatchObject({ y: 400 });
  });
});

// The mood colour is told to React up to ten times a second while it changes, and each time the screens that read it are drawn again.
describe('UI-1175 a change of colour alone does not measure the tiles', () => {
  const AT: Layout = { over: [null, box(20, 40, 344, 20)], row: [null, box(20, 100, 344, 60)], a: ['row', box(0, 0, 344, 60)] };
  const COLOUR: SurfaceMood = { point: { valence: 0.75, arousal: 0.25 }, recency: 1 };
  /** The surface's palette clock, stepped by hand. */
  const clock = () => {
    let now = 0;
    const timers = new Set<() => void>();
    return {
      ticker: { setInterval: (fn: () => void) => { timers.add(fn); return fn; }, clearInterval: (h: unknown) => { timers.delete(h as () => void); }, now: () => now },
      step: () => { now += 100; act(() => [...timers].forEach((fn) => fn())); },
      done: () => timers.size === 0,
    };
  };
  const later = async (ms: number) => { await act(async () => { await new Promise<void>((ok) => { setTimeout(() => ok(), ms); }); }); };

  const open = (reads = true) => {
    const d = display();
    const c = clock();
    const seen = { renders: 0, tall: false };
    let grow = () => undefined as void;
    function Page() {
      usePG(); // as the pages do, so a colour step draws the page again, with new children for its entrance
      const [tall, setTall] = React.useState(false);
      grow = () => setTall(true);
      seen.renders += 1;
      return <EnterView><View testID="over">{tall ? <View /> : null}</View><View testID="row"><Tile id="a" /></View></EnterView>;
    }
    const page = reads ? <Page /> : <EnterView><View testID="over" /><View testID="row"><Tile id="a" /></View></EnterView>;
    const on = (mood?: SurfaceMood) => <ScreenSurface screen="session" mood={mood} frame={d.frame} ticker={c.ticker}>{page}</ScreenSurface>;
    const m = mount(on(), env);
    const lay = layoutOf(m);
    lay(AT);
    d.run();
    return { m, d, c, lay, seen, colour: (mood: SurfaceMood | undefined = COLOUR) => rerender(m, on(mood), env), grow: () => act(() => grow()) };
  };

  it('no tile is measured while the colour goes, and once when it has come to rest', async () => {
    const s = open();
    const [measured, renders] = [s.lay.measured(), s.seen.renders];
    s.colour();
    for (let i = 0; i < 12; i++) { s.c.step(); s.d.run(); }
    expect(s.seen.renders - renders).toBeGreaterThan(5);
    expect(s.lay.measured()).toBe(measured);
    await later(400);
    s.d.run();
    expect(s.lay.measured()).toBe(measured + 1);
  });

  it('a change that came in the same commit as a colour step is not lost', async () => {
    const s = open();
    s.colour();
    s.lay.commit({ ...AT, over: [null, box(20, 40, 344, 80)], row: [null, box(20, 160, 344, 60)] });
    act(() => { s.c.step(); s.grow(); });
    await later(400);
    s.d.run();
    expect(plates(s.m)[0]).toMatchObject({ y: 160 });
  });

  // UI-1177: the pass that was held back waits for the colour to rest, but no longer than a second.
  describe('a colour that goes on and on', () => {
    beforeEach(() => { jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] }); });
    afterEach(() => { jest.useRealTimers(); });
    const OTHER: SurfaceMood = { point: { valence: -0.75, arousal: -0.6 }, recency: 1 };
    type Opened = ReturnType<typeof open>;
    /** One step of the colour each 100 ms; the mood turns every half second, so it never rests. */
    const run = (s: Opened, from: number, steps: number) => {
      for (let i = from; i < from + steps; i++) {
        if (i % 5 === 0) s.colour(i % 10 === 0 ? COLOUR : OTHER);
        s.c.step();
        act(() => { jest.advanceTimersByTime(100); });
        s.d.run();
      }
    };

    it('a change that came with a colour step is measured within a second, and then once a second at most', () => {
      const s = open();
      const measured = s.lay.measured();
      s.colour();
      s.lay.commit({ ...AT, over: [null, box(20, 40, 344, 80)], row: [null, box(20, 160, 344, 60)] });
      act(() => { s.c.step(); s.grow(); });
      run(s, 0, 8);
      expect(s.lay.measured()).toBe(measured);
      run(s, 8, 3);
      expect(plates(s.m)[0]).toMatchObject({ y: 160 });
      expect(s.lay.measured()).toBe(measured + 1);
      run(s, 11, 20);
      expect(s.lay.measured() - measured).toBeGreaterThanOrEqual(2);
      expect(s.lay.measured() - measured).toBeLessThanOrEqual(3);
    });

    it('12 steps of colour alone, with nothing drawn anew in the entrance, measure nothing at any time', () => {
      const s = open(false);
      const measured = s.lay.measured();
      run(s, 0, 12);
      act(() => { jest.advanceTimersByTime(2000); });
      s.d.run();
      expect(s.lay.measured()).toBe(measured);
    });
  });

  it('a page that changes for itself in the middle of it is measured at once', async () => {
    const s = open();
    await nextTask();
    s.colour();
    s.c.step();
    s.lay.commit({ ...AT, over: [null, box(20, 40, 344, 80)], row: [null, box(20, 160, 344, 60)] });
    s.grow();
    expect(plates(s.m)[0]).toMatchObject({ y: 160 });
  });
});
