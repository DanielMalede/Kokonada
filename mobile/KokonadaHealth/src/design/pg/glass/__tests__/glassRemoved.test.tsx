// T-5: a tile that goes takes its plate off the canvas in the very commit that removed its view, whether or not another tile comes,
// and whether or not the window draws a frame in between. On the phone the old page's plates stood on the next page for up to 400 ms
// (the playing page to the receipt, the end of a set on the playing page): the removal waited for a frame of the display, and a busy
// JavaScript thread holds that frame back. The page has Fabric's layout semantics (__fixtures__/layout.ts).
import React from 'react';
import { View } from 'react-native';
import { mount, rerender } from '../../__tests__/__fixtures__/render';
import { EnterView } from '../../motion/Enter';
import { ScreenSurface } from '../../surface/ScreenSurface';
import { GlassPanel } from '../GlassPanel';
import { GlassScrollView } from '../GlassScrollView';
import { box, display, layoutOf, nextTask, plates } from './__fixtures__/layout';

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
const Tile = ({ id }: { id: string }) => <GlassPanel usage="tiles" radius={20} testID={id}><View /></GlassPanel>;

/** The playing page: three plates, one of them in its list. */
const Playing = ({ ended = false }: { ended?: boolean }) => (
  <EnterView>
    <GlassScrollView testID="list">{ended ? <View testID="panel" /> : <Tile id="play" />}</GlassScrollView>
    <Tile id="spotify" />
    <Tile id="steer" />
  </EnterView>
);
const PLAYING = {
  list: [null, box(0, 34, 384, 500)] as [string | null, ReturnType<typeof box>],
  content: ['list', box(0, 0, 384, 400)] as [string | null, ReturnType<typeof box>],
  play: ['content', box(156, 300, 72, 72)] as [string | null, ReturnType<typeof box>],
  spotify: [null, box(20, 220, 120, 36)] as [string | null, ReturnType<typeof box>],
  steer: [null, box(20, 600, 344, 56)] as [string | null, ReturnType<typeof box>],
};
/** The receipt while it waits for its words: no plate at all yet. */
const Empty = () => <EnterView><View testID="loading" /></EnterView>;

describe('T-5 a plate leaves the canvas with its tile', () => {
  const open = () => {
    const d = display();
    const on = (page: React.ReactElement) => <ScreenSurface screen="playing" frame={d.frame}>{page}</ScreenSurface>;
    const m = mount(on(<Playing />), env);
    const lay = layoutOf(m);
    lay(PLAYING);
    d.run();
    return { m, d, lay, to: (page: React.ReactElement) => rerender(m, on(page), env) };
  };

  it('every tile gone and none come: the canvas has no plate in that same commit, with no frame drawn', async () => {
    const s = open();
    expect(plates(s.m)).toHaveLength(3);
    await nextTask();
    s.d.stop(); // a busy JavaScript thread: no frame of the display comes
    s.lay.commit({ loading: [null, box(0, 0, 384, 800)] });
    s.to(<Empty />);
    expect(plates(s.m)).toEqual([]);
  });

  it('every tile gone and none come, frames running: the next picture has none, it does not wait for a new tile', async () => {
    const s = open();
    await nextTask();
    s.lay.commit({ loading: [null, box(0, 0, 384, 800)] });
    s.to(<Empty />);
    s.d.run();
    expect(plates(s.m)).toEqual([]);
  });

  it('one tile of a page gone (the play button turned into the end panel): its plate goes at once, the others stay', async () => {
    const s = open();
    await nextTask();
    s.d.stop();
    s.lay.commit({ list: PLAYING.list, content: PLAYING.content, panel: ['content', box(20, 300, 344, 120)], spotify: PLAYING.spotify, steer: PLAYING.steer });
    s.to(<Playing ended />);
    expect(plates(s.m)).toEqual([{ x: 20, y: 220, width: 120, height: 36 }, { x: 20, y: 600, width: 344, height: 56 }]);
  });

  it('a new page: its plates are on the canvas in its first commit, with no frame drawn and before any onLayout', async () => {
    const s = open();
    await nextTask();
    s.lay.commit({ loading: [null, box(0, 0, 384, 800)] });
    s.to(<Empty />);
    s.d.run();
    await nextTask();
    s.d.stop();
    s.lay.commit(PLAYING, { mounting: true }); // Fabric has laid the new page out before its layout effects run
    s.to(<Playing />);
    expect(plates(s.m)).toEqual([{ x: 20, y: 220, width: 120, height: 36 }, { x: 156, y: 334, width: 72, height: 72 }, { x: 20, y: 600, width: 344, height: 56 }]);
  });

  // T-3: a tile moved by a layout the screen did not draw (the pebble's space under the You page's head took its height) is told by an
  // onLayout, in a task of its own. Its plate follows at the end of that task: a frame of the display, held back by a busy JavaScript
  // thread during a glide, left the old plate standing where no tile was, and it cut the pebble with a straight edge.
  it('a tile moved by an onLayout: its plate follows at the end of that task, without a frame of the display', async () => {
    const s = open();
    await nextTask();
    s.d.stop();
    s.lay({ ...PLAYING, list: [null, box(0, 121, 384, 500)] });
    await nextTask();
    expect(plates(s.m)).toContainEqual({ x: 156, y: 421, width: 72, height: 72 });
  });
});
