// The board does not scroll (designer round 2, N2, P1; prototype session :520-:533, which has no scroll at all): the surface
// draws the pebble fixed to its frame, so the plate that lies on it, the rim words round it and the words in it are placed in
// that same frame (useSurfaceFrame), never measured against the window, whose height on an edge-to-edge Android leaves out the
// navigation bar. The plate's holder is laid out left to right (its `left:` is physical).
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SessionScreen, plateSizeFor } from '../SessionScreen';

// The owner's phone: the surface's frame is 411 x 891 while the window reports less.
const FRAME: SurfaceFrame = { width: 411, height: 891, place: { cx: 205.5, cy: 422.3, r: 130.7, opacity: 1 } };

async function mountBoard() {
  const h = await harness();
  h.s().go('session');
  const r = await h.mount(<SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider>);
  return { h, r };
}
/** The plate's holder: the absolutely placed view around the plate. */
const holderOf = (r: any) => {
  for (let p = byTestId(r.root, 'plate')[0]?.parent; p; p = p.parent) {
    if (typeof p.type === 'string' && StyleSheet.flatten(p.props.style)?.position === 'absolute') return p;
  }
  throw new Error('the plate is not placed on the pebble');
};

describe('P2 the board does not scroll (N2)', () => {
  it('nothing on the board is in a ScrollView, before and after a tap', async () => {
    const { h, r } = await mountBoard();
    expect(r.root.findAllByType(ScrollView)).toHaveLength(0);
    await act(() => h.s().tapPlate({ x: 0.3, y: 0.2 }));
    expect(r.root.findAllByType(ScrollView)).toHaveLength(0);
  });

  it('the plate is centred on the surface\'s pebble, in the surface\'s frame', async () => {
    const { r } = await mountBoard();
    const size = plateSizeFor(FRAME.place.r);
    const s = StyleSheet.flatten(holderOf(r).props.style);
    expect(s.left).toBeCloseTo(FRAME.place.cx - size / 2, 6);
    expect(s.top).toBeCloseTo(FRAME.place.cy - size / 2, 6);
  });

  it('the plate\'s holder is laid out left to right inside the Hebrew layout', async () => {
    const { r } = await mountBoard();
    expect(StyleSheet.flatten(holderOf(r).props.style).direction).toBe('ltr');
  });
});
