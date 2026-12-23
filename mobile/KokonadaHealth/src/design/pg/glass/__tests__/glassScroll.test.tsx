// Glass in a scrolling list stays on its tile (an earlier defect drew it detached). The model under test: a tile in a
// GlassScrollView is measured once, in the list's own content, and the canvas subtracts the live scroll offset on the UI
// thread. Nothing is measured again while the list moves, so there is no late measurement for the glass to lag behind.
import React from 'react';
import { ScrollView, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { DEFAULT_ENV } from '../../__tests__/__fixtures__/render';
import { PGProvider } from '../../theme/PGProvider';
import { GlassPanel, GlassSinkContext, type GlassSink } from '../GlassPanel';
import { GlassScrollView } from '../GlassScrollView';
import { GlassRegistry, placeTile, type GlassRect } from '../glassModel';

jest.mock('react-native-reanimated', () => {
  const R = jest.requireActual('react');
  const RN = jest.requireActual('react-native');
  // React Native's jest ScrollView drops innerViewRef; the real one puts it on the view around the content (ScrollView.js:1738).
  const ScrollViewWithContent = R.forwardRef(({ innerViewRef, children, ...props }: any, ref: any) => R.createElement(RN.ScrollView, { ...props, ref }, R.createElement(RN.View, { ref: innerViewRef }, children)));
  return { ...require('../../ink/__tests__/__fixtures__/reanimatedFake'), ScrollView: ScrollViewWithContent, useAnimatedScrollHandler: (fn: (e: unknown) => void) => (e: { nativeEvent: unknown }) => fn(e.nativeEvent) };
});

const tile = { x: 20, y: 300, width: 350, height: 68, radius: 20, clipTop: 100, clipBottom: 700 };

describe('placeTile: where a tile is when its list has scrolled by an offset', () => {
  it('moves by exactly the offset at any speed: a slow drag, a fling, a jump', () => {
    for (const offset of [0, 1, 16, 60, 140, 199]) expect(placeTile(tile, offset)).toMatchObject({ x: 20, y: 300 - offset, width: 350, height: 68 });
  });
  it('is cut at the edges of the list, with square corners where it is cut, and never wider than the tile', () => {
    const top = placeTile(tile, 230)!; // y 70: 30 dp are above the list
    expect(top).toMatchObject({ y: 100, height: 38, top: 0, bottom: 20 });
    const bottom = placeTile({ ...tile, y: 660 }, 0)!;
    expect(bottom).toMatchObject({ y: 660, height: 40, top: 20, bottom: 0 });
  });
  it('is gone once it left the list', () => {
    expect(placeTile(tile, 268)).toBeNull();
    expect(placeTile({ ...tile, y: 700 }, 0)).toBeNull();
  });
  it('a pill radius is held to half the height', () => {
    expect(placeTile({ ...tile, radius: 9999 }, 0)).toMatchObject({ top: 34, bottom: 34 });
  });
  it('a tile outside any list is not cut', () => {
    expect(placeTile({ x: 0, y: -10, width: 10, height: 40, radius: 4 }, 0)).toMatchObject({ y: -10, height: 40 });
  });
});

type Host = { props: any; instance: any };
/** Real layout semantics: content coordinates do not change with the scroll (Fabric's measureLayout), the window's do. */
function scene(count: number, props: Partial<React.ComponentProps<typeof GlassScrollView>> = {}) {
  const registry = new GlassRegistry({ width: 390, height: 844 });
  const sets = jest.fn();
  const surface = { name: 'surface' };
  const sink: GlassSink = { set: (id, r) => { sets(id, r); return registry.set(id, r); }, remove: (id) => registry.remove(id), origin: () => ({ x: 0, y: 0 }), backdrop: () => surface as never };
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <PGProvider {...DEFAULT_ENV} blur>
        <GlassSinkContext.Provider value={sink}>
          <GlassScrollView testID="list" {...props}>
            {Array.from({ length: count }, (_, i) => <GlassPanel key={i} usage="tiles" radius={20} testID={`t${i}`}><View /></GlassPanel>)}
          </GlassScrollView>
        </GlassSinkContext.Provider>
      </PGProvider>,
    );
  });
  const measured = jest.fn();
  const host = (id: string): Host => ({
    props: tree.root.findAll((n) => n.props?.testID === id && typeof n.type === 'string')[0].props,
    instance: tree.root.findAll((n) => n.props?.testID === id && n.instance && typeof n.instance.measureLayout === 'function')[0].instance,
  });
  const list = host('list');
  list.instance.measureLayout = (rel: unknown, cb: (...a: number[]) => void) => { expect(rel).toBe(surface); cb(0, 100, 390, 600); };
  act(() => tree.root.findByType(ScrollView).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } }));
  for (let i = 0; i < count; i++) {
    const h = host(`t${i}`);
    h.instance.measureLayout = (rel: unknown, cb: (...a: number[]) => void) => { expect(rel).not.toBe(surface); measured(); cb(20, 16 + i * 76, 350, 68); };
    act(() => h.props.onLayout({ nativeEvent: { layout: { width: 350, height: 68 } } }));
  }
  const scroll = (y: number) => act(() => tree.root.findByType(ScrollView).props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } }));
  const drawn = () => registry.rects().map((r: GlassRect) => placeTile(r, r.link ? r.link.offset.value : 0));
  return { tree, registry, sets, measured, scroll, drawn };
}

describe('GlassScrollView', () => {
  it('draws every tile where the list has it, on every scroll event, without measuring again', () => {
    const s = scene(4);
    expect(s.drawn().map((r) => r!.y)).toEqual([116, 192, 268, 344]);
    const before = s.measured.mock.calls.length;
    const sets = s.sets.mock.calls.length;
    for (const y of [3, 11, 90, 12]) {
      s.scroll(y);
      expect(s.drawn()[3]!.y).toBe(344 - y);
    }
    expect(s.measured).toHaveBeenCalledTimes(before);
    expect(s.sets).toHaveBeenCalledTimes(sets);
    act(() => s.tree.unmount());
    expect(s.registry.rects()).toEqual([]);
  });

  it('a tile that scrolled out of the list draws no glass over what is above it', () => {
    const s = scene(4);
    s.scroll(90);
    expect(s.drawn()[0]).toBeNull();
    expect(s.drawn()[1]!.y).toBe(102);
    act(() => s.tree.unmount());
  });

  it('a registered tile is comparable as JSON (the surface compares tiles that way), its live offset is not in it', () => {
    const s = scene(1);
    const a = JSON.stringify(s.registry.rects());
    s.scroll(40);
    expect(JSON.stringify(s.registry.rects())).toBe(a);
    act(() => s.tree.unmount());
  });

  it('fades its content out at the bottom always and at the top only once scrolled (prototype:99-103)', () => {
    const s = scene(1, { fadeTop: 50, fadeBottom: 86 });
    const fade = () => s.tree.root.findByType(ScrollView).props.fadingEdgeLength;
    expect(fade()).toEqual({ start: 0, end: 86 });
    s.scroll(9);
    expect(fade()).toEqual({ start: 50, end: 86 });
    s.scroll(0);
    expect(fade()).toEqual({ start: 0, end: 86 });
    act(() => s.tree.unmount());
  });

  it('a list that asks for no fade sets none, and the caller still hears the scroll', () => {
    const onScroll = jest.fn();
    const s = scene(1, { onScroll });
    expect(s.tree.root.findByType(ScrollView).props.fadingEdgeLength).toBeUndefined();
    s.scroll(33);
    expect(onScroll).toHaveBeenCalledWith(expect.objectContaining({ nativeEvent: expect.objectContaining({ contentOffset: { x: 0, y: 33 } }) }));
    act(() => s.tree.unmount());
  });
});
