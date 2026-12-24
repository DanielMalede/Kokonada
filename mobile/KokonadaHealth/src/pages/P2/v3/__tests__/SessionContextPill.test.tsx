// The board's context pill (prototype :530, :524): it names the chosen context, and with three-button navigation and a mini
// player (body.nav3 .ctxrow.hasmini, :192) the row is gone and the pill rides in the top row.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { SessionScreen } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const FRAME: SurfaceFrame = { width: 390, height: 844, place: { cx: 195, cy: 400, r: 124, opacity: 1 } };
const insets = (bottom: number) => ({ top: 35, bottom, start: 0, end: 0, keyboard: 0 });

async function board(bottom: number) {
  const h = await harness();
  const r = await h.mount(<SystemInsetsContext.Provider value={insets(bottom)}><SurfaceFrameContext.Provider value={FRAME}><SessionScreen /></SurfaceFrameContext.Provider></SystemInsetsContext.Provider>);
  return { h, r };
}

describe('the context pill', () => {
  it('"הקשר · לא חובה" until a context is chosen, then its name', async () => {
    const { h, r } = await board(0);
    expect(host(r.root, 'session-context')[0].props.accessibilityLabel).toBe('הקשר');
    expect(texts(r.root)).toContain('הקשר · לא חובה');
    await act(() => h.store.setState({ contextKey: 'walking' }));
    expect(texts(r.root)).toContain('הקשר · הליכה');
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
});
