// UI-1120 (A11Y-07): at 200% the head (notice, title, sentence, the list actions) grows down onto the plate. Its buttons stay
// pressable: the head stands over the plate (zIndex, the reading order unchanged), and when its bottom passes the plate's top the
// sentence goes first, so the actions climb back. Nothing of the head lies under the plate's touch area.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SessionScreen } from '../SessionScreen';
import { layout } from '../../../../app/theme/pebble';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const z = (root: any, id: string) => StyleSheet.flatten(host(root, id)[0].props.style).zIndex ?? 0;
/** Where the head starts, and how far a 200% head reaches into the plate. */
const HEAD_Y = 70;
const INTO_PLATE = 40;
const PLATE_MIN = layout.plateMin;
const SHORT: SurfaceFrame = { width: 360, height: 640, place: { cx: 180, cy: 400 * 640 / 844, r: 124 * 640 / 844, opacity: 1 } };

async function board() {
  const h = await harness();
  await act(() => h.store.setState({ screen: 'session', coachDone: true } as never));
  const r = await h.mount(<SurfaceFrameContext.Provider value={SHORT}><SessionScreen /></SurfaceFrameContext.Provider>);
  return { h, r };
}

describe('the head over the plate', () => {
  it('the head stands over the plate', async () => {
    const { r } = await board();
    expect(z(r.root, 'board-head')).toBeGreaterThan(z(r.root, 'plate-place'));
  });
  it('a head that reaches the plate drops its sentence; a short one keeps it', async () => {
    const { r } = await board();
    const sentence = () => host(r.root, 'board-sentence');
    expect(sentence()).toHaveLength(1);
    const plateTop = SHORT.place.cy - PLATE_MIN / 2; // the plate is layout.plateMin on this pebble
    const reach = { x: 0, y: HEAD_Y, width: SHORT.width, height: plateTop - HEAD_Y + INTO_PLATE };
    await act(() => host(r.root, 'board-head')[0].props.onLayout({ nativeEvent: { layout: reach } }));
    expect(sentence()).toHaveLength(0);
  });

  // UI-1173 (C-22): what pushed the head down for a while gives the sentence back when it goes.
  const plateTopOf = () => SHORT.place.cy - PLATE_MIN / 2;
  const headTo = (root: any, bottom: number) => act(() => host(root, 'board-head')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: HEAD_Y, width: SHORT.width, height: bottom - HEAD_Y } } }));
  const rowIs = (root: any, height: number) => act(() => host(root, 'board-top')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: SHORT.width, height } } }));
  it('a top row of two lines takes the sentence; one line again gives it back', async () => {
    const { r } = await board();
    const sentence = () => host(r.root, 'board-sentence');
    await rowIs(r.root, 2 * layout.touchTargetMin + 8);
    await headTo(r.root, plateTopOf() + INTO_PLATE);
    expect(sentence()).toHaveLength(0);
    await rowIs(r.root, layout.touchTargetMin);
    expect(sentence()).toHaveLength(1);
    await headTo(r.root, plateTopOf() - 1);
    expect(sentence()).toHaveLength(1);
  });
  it('a head measured under a bar, where no sentence is drawn, takes none away: it is there when the bar goes', async () => {
    const { h, r } = await board();
    const sentence = () => host(r.root, 'board-sentence');
    await act(() => h.store.setState({ serverDown: true } as never));
    expect(sentence()).toHaveLength(0);
    await headTo(r.root, plateTopOf() + INTO_PLATE);
    await act(() => h.store.setState({ serverDown: false } as never));
    expect(sentence()).toHaveLength(1);
  });
});
