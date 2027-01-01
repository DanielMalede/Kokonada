// Genesis's room under the pebble is measured in the surface's own frame (SurfaceFrameContext), never the window: on Android the
// window leaves out the navigation bar, so on a three-button phone (48 dp) the window's numbers put the line about 23 dp up into
// the pebble the surface draws.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { layout } from '../../../../app/theme/pebble';
import { SurfaceFrameContext } from '../../../../design/pg/surface/ScreenSurface';
import { placementFor } from '../../../../design/pg/surface/screens';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import { GenesisScreen } from '../GenesisScreen';

/** The building line's y in the 844 stage (GenesisScreen LINE_Y, prototype :979). */
const LINE = 600;

describe('genesis in the surface\'s frame', () => {
  it('the room under the pebble follows the surface\'s height and place, not the window', async () => {
    const h = await harness();
    await act(() => h.store.setState({ screen: 'genesis', set: { ...h.s().set, phase: 'building' } } as never));
    const frame = { width: 390, height: 892, place: placementFor('genesis', 390, 892) };
    const r = await h.mount(<SurfaceFrameContext.Provider value={frame}><GenesisScreen /></SurfaceFrameContext.Provider>);
    const room = r.root.findAll((n: any) => n.props.testID === 'genesis-room' && typeof n.type === 'string')[0];
    const under = frame.place.cy + frame.place.r + layout.gap;
    expect(room.props.style.height).toBe(Math.max(0, Math.round((LINE / PEBBLE.layout.baseScreen.heightDp) * frame.height - under - 2 * layout.gap)));
  });
});
