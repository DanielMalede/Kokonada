// The v3 screens no longer draw a pebble: the Pebble & Glass surface draws it where the contract places it per screen
// (layout.pebblePlacement), and a screen keeps that band clear with PebbleSpace.
import React from 'react';
import { harness } from './__fixtures__/harness';
import { PebbleSpace, SurfaceScreenContext, pebbleSpaceHeight } from '../Pebble';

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
});
