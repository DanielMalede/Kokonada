// The v3 screens no longer draw a pebble: the Pebble & Glass surface draws it where the contract places it per screen
// (layout.pebblePlacement), and a screen keeps that band clear with PebbleSpace.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { liesIn, surfaceWith } from '../../../design/pg/glass/__tests__/__fixtures__/fabric';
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

// T-2: the page came in 10 dp low (the entrance) and the space was measured in the window while it did, then never again: everything under it
// jumped down a frame late, the letter on the profile pebble sat 10 dp high and the room stayed 10 dp short. The place is now asked against the
// surface's own view (which leaves the entrance out) in the first commit, before the frame is drawn.
describe('PebbleSpace in a surface, while the page is still coming in', () => {
  const frame = { width: 390, height: 844, place: placementFor('you', 390, 844) };
  const RESTS_AT = 112;
  const ENTERING = 10;
  let fallbacks = 0;
  const Fallback = () => { useEffect(() => { fallbacks += 1; }, []); return <View testID="fallback" />; };
  const space = (r: { root: import('./__fixtures__/rt').Node }) => r.root.findAll((n) => n.props.testID === 'pebble-space' && typeof n.type === 'string')[0];
  const tree = (
      <SurfaceFrameContext.Provider value={frame}>
        <SurfaceScreenContext.Provider value="you">
          <PebbleSpace fallback={<Fallback />}>{({ cy }) => <View testID="on-pebble" style={{ top: cy }} />}</PebbleSpace>
        </SurfaceScreenContext.Provider>
      </SurfaceFrameContext.Provider>
  );
  /** The screen comes onto a surface that stands already, as every screen but the first does. */
  const onto = async (el: React.ReactElement) => {
    const { Surface } = surfaceWith();
    let arrives!: (there: boolean) => void;
    const Stands = () => { const [there, set] = useState(false); arrives = set; return <Surface>{there ? el : null}</Surface>; };
    const r = await (await harness()).mount(<Stands />);
    await act(() => arrives(true));
    return r;
  };
  const answers = () => {
    // As the phone answers: in the same commit. Against the surface's view the entrance's offset is left out; in the window it is in.
    jest.spyOn(View.prototype as unknown as { measureLayout: (...a: unknown[]) => void }, 'measureLayout')
      .mockImplementation((function answer(this: unknown, rel: unknown, ok: (x: number, y: number) => void, fail: () => void) { if (liesIn(rel, this)) ok(22, RESTS_AT); else fail(); }) as never);
    jest.spyOn(View.prototype as unknown as { measureInWindow: (...a: unknown[]) => void }, 'measureInWindow')
      .mockImplementation(((ok: (x: number, y: number) => void) => ok(22, RESTS_AT + ENTERING)) as never);
  };

  beforeEach(() => { fallbacks = 0; });
  // The native methods of the mocked View are jest.fn()s already, so spyOn hands back the shared one: reset it, or one test answers the next.
  afterEach(() => { for (const m of ['measureLayout', 'measureInWindow'] as const) (View.prototype as unknown as Record<string, jest.Mock>)[m].mockReset(); });

  it('has its room and puts its content on the pebble in the first drawn frame, at the place it rests, with no onLayout and no fallback', async () => {
    answers();
    const r = await onto(tree);
    expect(space(r).props.style.height).toBe(pebbleSpaceHeight(RESTS_AT, frame.place, layout.gap));
    const on = r.root.findAll((n) => n.props.testID === 'on-pebble' && typeof n.type === 'string')[0];
    expect(StyleSheet.flatten(on.props.style).top).toBe(frame.place.cy - RESTS_AT);
    expect(fallbacks).toBe(0);
  });

  it('with the surface\'s view not attached yet (mounted in the same commit) it asks again after the commit, with no fallback', async () => {
    answers();
    const h = await harness();
    const { Surface } = surfaceWith();
    const r = await h.mount(<Surface>{tree}</Surface>);
    expect(space(r).props.style.height).toBe(pebbleSpaceHeight(RESTS_AT, frame.place, layout.gap));
    expect(fallbacks).toBe(0);
  });

  it('a phone that does not answer keeps the fallback, as before', async () => {
    await onto(tree);
    expect(fallbacks).toBe(1);
  });

  it('under the pebble it keeps the room the screen asks for', async () => {
    answers();
    const r = await onto(<SurfaceFrameContext.Provider value={frame}><SurfaceScreenContext.Provider value="you"><PebbleSpace tail={-2} /></SurfaceScreenContext.Provider></SurfaceFrameContext.Provider>);
    expect(space(r).props.style.height).toBe(pebbleSpaceHeight(RESTS_AT, frame.place, -2));
  });
});
