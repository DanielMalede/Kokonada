// The board's context pill (prototype :530, :524): it names the chosen context, and with three-button navigation and a mini
// player (body.nav3 .ctxrow.hasmini, :192) the row is gone and the pill rides in the top row.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { SessionScreen } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const insets = (bottom: number) => ({ top: 35, bottom, start: 0, end: 0, keyboard: 0 });

async function board(bottom: number, frame: SurfaceFrame = FRAME) {
  const h = await harness();
  const r = await h.mount(<SystemInsetsContext.Provider value={insets(bottom)}><SurfaceFrameContext.Provider value={frame}><SessionScreen /></SurfaceFrameContext.Provider></SystemInsetsContext.Provider>);
  return { h, r };
}

describe('the context pill', () => {
  it('"הקשר · לא חובה" until a context is chosen, then its name', async () => {
    const { h, r } = await board(0);
    expect(host(r.root, 'session-context')[0].props.accessibilityLabel).toBe('הקשר');
    expect(texts(r.root)).toContain('הקשר · לא חובה');
    await act(() => h.store.setState({ contextKey: 'walking' }));
    // UI-1002 (LOOK-1 finding 9): the chosen context is its own run in the first tone (:530), so it is read as two texts now.
    expect(texts(r.root)).toContain('הקשר | · הליכה');
    expect(texts(r.root)).not.toContain('הקשר · לא חובה');
  });
  it('three-button navigation with a mini player: no row under the pebble, the pill in the top row', async () => {
    const { h, r } = await board(48);
    expect(host(r.root, 'ctx-row')).toHaveLength(1);
    await act(() => h.store.setState({ set: { ...h.s().set, phase: 'playing' } }));
    expect(host(r.root, 'ctx-row')).toHaveLength(0);
    const top = host(r.root, 'board-top')[0];
    expect(top.findAll((n: any) => n.props.testID === 'session-context')).not.toHaveLength(0);
  });
  it('a gesture bar keeps the row under the pebble even while a set plays', async () => {
    const { h, r } = await board(24);
    await act(() => h.store.setState({ set: { ...h.s().set, phase: 'playing' } }));
    expect(host(r.root, 'ctx-row')).toHaveLength(1);
  });
  it('three-button navigation: the primary button rises 48 over the lifted tab bar (:192), 210 with a set on', async () => {
    const { h, r } = await board(48);
    await act(() => h.s().tapPlate({ x: 0.2, y: 0.2 }));
    const bottomOf = () => StyleSheet.flatten(host(r.root, 'screen-footer')[0].props.style).bottom;
    expect(bottomOf()).toBe(148);
    await act(() => h.store.setState({ set: { ...h.s().set, phase: 'playing' } }));
    expect(bottomOf()).toBe(210);
  });
  it('a short phone (360 x 640) with a set on: no room under the plate, so the pill rides in the top row', async () => {
    const short: SurfaceFrame = { width: 360, height: 640, place: { cx: 180, cy: 400 * 640 / 844, r: 124 * 640 / 844, opacity: 1 } };
    const { h, r } = await board(24, short);
    await act(() => h.store.setState({ set: { ...h.s().set, phase: 'playing' } }));
    // UI-994 (C-13): this pinned the whole row away. Only three buttons with a set remove it (:192); here only the pill goes up,
    // and the row keeps what else it holds (the plan pill, the Spotify strip).
    expect(host(r.root, 'ctx-row')[0].findAll((n: any) => n.props.testID === 'session-context')).toHaveLength(0);
    expect(host(r.root, 'board-top')[0].findAll((n: any) => n.props.testID === 'session-context')).not.toHaveLength(0);
  });
  it('no room for the Spotify strip: the strip stays, and the row returns once Spotify is connected (C-13)', async () => {
    const f: SurfaceFrame = { width: 384, height: 832, place: { cx: 192, cy: 394.3, r: 122.1, opacity: 1 } };
    const { h, r } = await board(48, f);
    const spotify = (v: 'connected' | 'not_connected') => act(() => h.store.setState((s: any) => ({ device: { ...s.device, loaded: true, spotifyInstalled: true, spotify: v }, nextPlan: s.nextPlan ?? { persistent: { setLenMin: 30 } } })));
    await spotify('not_connected');
    await act(() => host(r.root, 'ctx-row')[0].props.onLayout({ nativeEvent: { layout: { x: 22, y: 0, width: 340, height: 106 } } }));
    expect(host(r.root, 'spotify-well-btn')).not.toHaveLength(0);
    expect(host(r.root, 'session-plan')).not.toHaveLength(0);
    await spotify('connected');
    expect(host(r.root, 'ctx-row')).toHaveLength(1);
    expect(host(r.root, 'session-plan')).not.toHaveLength(0);
    expect(host(r.root, 'ctx-row')[0].findAll((n: any) => n.props.testID === 'session-context')).not.toHaveLength(0);
  });
});
