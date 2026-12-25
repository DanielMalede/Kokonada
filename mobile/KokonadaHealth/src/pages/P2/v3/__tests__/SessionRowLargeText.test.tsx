// UI-1139 (C-14): at 200% text on a three-button phone the row without the context pill still has no room between the plate and
// the button: the plan pill goes to the top row too, and the strip, alone in the row, is placed by its own height. Past 130% text
// the strip's button stands under its words; at 100% and 130% the strip is as before.
import React from 'react';
import * as RN from 'react-native';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { SessionScreen } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const inside = (root: any, outer: string, id: string) => host(root, outer).some((o: any) => o.findAll((n: any) => n.props.testID === id).length > 0);
const S22: SurfaceFrame = { width: 384, height: 832, place: { cx: 192, cy: 394.3, r: 122.1, opacity: 1 } };
const NAV3 = { top: 0, bottom: 48, start: 0, end: 0, keyboard: 0 };
const layoutEvent = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: S22.width, height } } });

async function board(fontScale: number) {
  const real = RN.Dimensions.get.bind(RN.Dimensions);
  jest.spyOn(RN.Dimensions, 'get').mockImplementation(((k: 'window' | 'screen') => (k === 'window' ? { width: S22.width, height: S22.height, scale: 2, fontScale } : real(k))) as never);
  const h = await harness();
  await act(() => h.store.setState((s: any) => ({ firstRun: false, device: { ...s.device, loaded: true, spotify: 'not_connected' }, nextPlan: s.nextPlan ?? { persistent: { setLenMin: 30 } } }) as never));
  const r = await h.mount(
    <SystemInsetsContext.Provider value={NAV3}>
      <SurfaceFrameContext.Provider value={S22}><SessionScreen /></SurfaceFrameContext.Provider>
    </SystemInsetsContext.Provider>,
  );
  return { h, r };
}

describe('the row at large text', () => {
  afterEach(() => { jest.restoreAllMocks(); });

  it('200%: the row with the pill does not fit, then the row without it does not either: both pills ride in the top row', async () => {
    const { r } = await board(2);
    await act(async () => { host(r.root, 'ctx-row')[0].props.onLayout(layoutEvent(170)); });
    expect(inside(r.root, 'board-top', 'session-context')).toBe(true);
    expect(inside(r.root, 'ctx-row', 'session-plan')).toBe(true);
    await act(async () => { host(r.root, 'ctx-row')[0].props.onLayout(layoutEvent(126)); });
    expect(inside(r.root, 'board-top', 'session-plan')).toBe(true);
    expect(inside(r.root, 'ctx-row', 'session-plan')).toBe(false);
    expect(inside(r.root, 'ctx-row', 'spotify-well')).toBe(true);
  });

  it('200%: the strip\'s button stands under its words', async () => {
    const { r } = await board(2);
    expect(StyleSheet.flatten(host(r.root, 'spotify-well')[0].props.style).flexDirection).toBe('column');
  });

  it.each([1, 1.3])('%s: the strip keeps its button beside its words, and the plan pill stays in the row', async (scale) => {
    const { r } = await board(scale);
    expect(StyleSheet.flatten(host(r.root, 'spotify-well')[0].props.style).flexDirection).toBe('row');
    expect(inside(r.root, 'ctx-row', 'session-plan')).toBe(true);
  });
});
