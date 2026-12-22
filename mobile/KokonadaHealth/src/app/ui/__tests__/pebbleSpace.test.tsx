// The v3 screens no longer draw a pebble: the Pebble & Glass surface draws it where the contract places it per screen
// (layout.pebblePlacement), and a screen keeps that band clear with PebbleSpace. The moment's share card is not the
// surface: it draws track 1's pebble in its own small canvas, in the moment's own colour.
import React from 'react';
import { harness } from './__fixtures__/harness';
import { Pebble as InkPebble } from '../../../design/pg/ink/Pebble';
import { moodPalette, neutralPalette } from '../../../design/pg/color/mood';
import { meanOf } from '../../../state/v3/pebbleFace';
import { MomentPebble, PebbleSpace, SurfaceScreenContext, pebbleSpaceHeight } from '../Pebble';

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

describe('MomentPebble (the share card)', () => {
  it('a moment with taps: track 1 pebble in the colour of the taps\' mean', async () => {
    const h = await harness();
    const taps = [{ x: 0.4, y: 0.2 }, { x: 0.2, y: 0.4 }];
    const r = await h.mount(<MomentPebble taps={taps} size={96} />);
    const peb = r.root.findByType(InkPebble).props;
    const m = meanOf(taps);
    expect(peb.mk).toBe(1);
    expect(peb.palette).toEqual(moodPalette(m.x, m.y, 1, 'night'));
    expect(peb.breathing).toBe(false);
  });
  it('a moment without taps: the clear lens, neutral', async () => {
    const h = await harness();
    const r = await h.mount(<MomentPebble taps={[]} size={96} />);
    const peb = r.root.findByType(InkPebble).props;
    expect(peb.mk).toBe(0);
    expect(peb.palette).toEqual(neutralPalette('night'));
  });
});
