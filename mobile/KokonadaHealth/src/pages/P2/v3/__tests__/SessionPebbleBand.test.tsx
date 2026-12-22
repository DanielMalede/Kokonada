// The board's pebble band does not scroll (designer round 2, N2, P1): the surface draws the pebble fixed to the window, so
// the plate that lies on it must be fixed too. The band from the top through the pebble (the notice, the title, the rim
// row and the plate's room) sits outside any ScrollView; only what is under the pebble scrolls, in a bounded ScrollView
// between the pebble and the pinned footer. The plate's holder is laid out left to right (its `left:` is physical).
import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { act, byTestId, render } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { AppProvider } from '../../../../app/AppContext';
import { SurfaceScreenContext } from '../../../../app/ui/Pebble';
import { placementFor } from '../../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../../../../navigation/v3/surface';
import { SessionScreen, plateSizeFor } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const insideScroll = (n: any) => { for (let p = n.parent; p; p = p.parent) if (p.type === ScrollView) return true; return false; };

/** The phone's window: a view inside a ScrollView moves up by the scroll offset; a view outside it stays where it is. */
const SPACE_TOP = 300;
let offset = 0;
let spaceScrolls = () => false;
const spaceWindowY = () => SPACE_TOP - (spaceScrolls() ? offset : 0);

let win = { width: 0, height: 0 };
function Probe() { win = useWindowDimensions(); return null; }

beforeEach(() => {
  offset = 0;
  jest.spyOn(View.prototype as never as { measureInWindow(cb: unknown): void }, 'measureInWindow')
    .mockImplementation((cb: unknown) => (cb as (x: number, y: number) => void)(0, spaceWindowY()));
});
afterEach(() => jest.restoreAllMocks());

async function mountBoard() {
  const h = await harness();
  h.s().go('session');
  const r = await render(
    <AppProvider store={h.store}>
      <SurfaceScreenContext.Provider value={surfaceScreenOf('session')}><Probe /><SessionScreen /></SurfaceScreenContext.Provider>
    </AppProvider>,
  );
  const space = () => host(r.root, 'pebble-space')[0];
  spaceScrolls = () => insideScroll(space());
  await act(() => space().props.onLayout?.({ nativeEvent: { layout: { x: 0, y: SPACE_TOP, width: 0, height: 0 } } }));
  return { h, r, space };
}

/** The plate's holder: the absolutely placed view around the plate. */
const holderOf = (r: any) => {
  for (let p = byTestId(r.root, 'plate')[0]?.parent; p; p = p.parent) {
    if (typeof p.type === 'string' && StyleSheet.flatten(p.props.style)?.position === 'absolute') return p;
  }
  throw new Error('the plate is not placed on the pebble');
};

describe('P2 the pebble band does not scroll (N2)', () => {
  it('the pebble\'s room and the plate are outside every ScrollView; what is under the pebble scrolls', async () => {
    const { r, space } = await mountBoard();
    expect(insideScroll(space())).toBe(false);
    expect(insideScroll(holderOf(r))).toBe(false);
    expect(insideScroll(host(r.root, 'rim-row')[0])).toBe(false);
    const scrolls = r.root.findAllByType(ScrollView);
    expect(scrolls).toHaveLength(1);
    expect(scrolls[0].findAll((n: any) => n.props.accessibilityLabel === 'בחירה מרשימה').length).toBeGreaterThanOrEqual(1);
    // Bounded: the ScrollView fills what is left between the band and the footer, inside a frame that fills the screen.
    expect(StyleSheet.flatten(scrolls[0].props.style)?.flex).toBe(1);
    let frame: any = scrolls[0].parent;
    while (frame && typeof frame.type !== 'string') frame = frame.parent;
    expect(frame).toBeTruthy();
    expect(StyleSheet.flatten(frame.props.style)?.flex).toBe(1);
  });

  it('scrolling the part under the pebble leaves the plate on the pebble', async () => {
    const { r } = await mountBoard();
    const p = placementFor(surfaceScreenOf('session'), win.width, win.height);
    const size = plateSizeFor(p.r);
    const plateY = () => spaceWindowY() + StyleSheet.flatten(holderOf(r).props.style).top;
    expect(plateY()).toBeCloseTo(p.cy - size / 2);
    const scroll = r.root.findAllByType(ScrollView)[0];
    offset = 200;
    await act(() => scroll.props.onScroll?.({ nativeEvent: { contentOffset: { x: 0, y: offset } } }));
    expect(plateY()).toBeCloseTo(p.cy - size / 2);
  });

  it('the plate\'s holder is laid out left to right inside the Hebrew layout', async () => {
    const { r } = await mountBoard();
    expect(StyleSheet.flatten(holderOf(r).props.style).direction).toBe('ltr');
  });
});
