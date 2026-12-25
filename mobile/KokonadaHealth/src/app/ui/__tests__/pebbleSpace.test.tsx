// The v3 screens no longer draw a pebble: the Pebble & Glass surface draws it where the contract places it per screen
// (layout.pebblePlacement), and a screen keeps that band clear with PebbleSpace.
import React from 'react';
import { harness } from './__fixtures__/harness';
import { SurfaceFrameContext } from '../../../design/pg/surface/ScreenSurface';
import { placementFor } from '../../../design/pg/surface/screens';
import { layout } from '../../theme/pebble';
import { act } from './__fixtures__/rt';
import { PebbleSpace, SurfaceScreenContext, pebbleSpaceHeight, spacePlacement } from '../Pebble';

describe('pebbleSpaceHeight: the room a screen keeps for the surface pebble', () => {
  const p = { cx: 195, cy: 400, r: 124, opacity: 1 };
  it('from where the space starts to under the pebble, plus a gap', () => {
    expect(pebbleSpaceHeight(200, p, 12)).toBe(400 + 124 + 12 - 200);
  });
  it('nothing when the content above already reaches past the pebble', () => {
    expect(pebbleSpaceHeight(600, p, 12)).toBe(0);
  });
  it('nothing on a screen whose pebble has no radius (playing, consent, connect)', () => {
    expect(pebbleSpaceHeight(0, { ...p, r: 0 }, 12)).toBe(0);
  });
});

describe('PebbleSpace', () => {
  it('draws nothing itself: an empty, hidden spacer, 0 high before it is measured', async () => {
    const h = await harness();
    const r = await h.mount(<SurfaceScreenContext.Provider value="session"><PebbleSpace /></SurfaceScreenContext.Provider>);
    const space = r.root.findAll((n) => n.props.testID === 'pebble-space' && typeof n.type === 'string')[0];
    expect(space.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(space.props.style).toEqual(expect.objectContaining({ height: 0 }));
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
  });
  it('ends under the pebble the surface draws, by the surface\'s own frame and not the window (three buttons: 48 taller)', async () => {
    const h = await harness();
    const frame = { width: 390, height: 892, place: placementFor('genesis', 390, 892) };
    const r = await h.mount(<SurfaceFrameContext.Provider value={frame}><SurfaceScreenContext.Provider value="genesis"><PebbleSpace /></SurfaceScreenContext.Provider></SurfaceFrameContext.Provider>);
    const view = r.root.findAll((n) => n.props.testID === 'pebble-space' && n.instance && typeof n.instance.measureInWindow === 'function')[0];
    view.instance.measureInWindow = (cb: (x: number, y: number) => void) => cb(22, 112);
    const space = () => r.root.findAll((n) => n.props.testID === 'pebble-space' && typeof n.type === 'string')[0];
    await act(() => space().props.onLayout());
    expect(space().props.style.height).toBe(pebbleSpaceHeight(112, frame.place, layout.gap));
  });
});

describe('where the space reads the pebble from', () => {
  // On Android the window leaves out the navigation bar; the surface measures its own frame. On a three-button phone (48 dp) the
  // window's numbers put the pebble about 23 dp higher than the surface draws it, and text ran into it.
  const win = { width: 390, height: 844 };
  it('the surface\'s own frame and settled place, when there is one', () => {
    const place = placementFor('session', 390, 892);
    expect(spacePlacement({ width: 390, height: 892, place }, 'session', win)).toBe(place);
  });
  it('the window only outside a surface', () => {
    expect(spacePlacement(null, 'session', win)).toEqual(placementFor('session', 390, 844));
    expect(spacePlacement(null, null, win)).toBeNull();
  });
});
