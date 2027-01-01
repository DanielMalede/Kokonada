// UI-1165 (C-18): on a 384 dp phone the top row holds the status pill, the pills raised from the context row and the avatar. The
// avatar never gives way; the status pill does, and its words wrap; the raised pills wrap to a line of their own under it; and
// the head goes down by as much as the row grew, so nothing stands on the title.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, phone } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { flush, harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SurfaceFrameContext, type SurfaceFrame } from '../../../../design/pg/surface/ScreenSurface';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { STRAP_LOST_MS } from '../../../../state/v3/healthCards';
import { SessionScreen } from '../SessionScreen';
import { boardLayout } from '../boardLayout';
import { CTX_ROW_GAP } from '../boardMetrics';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const flat = (root: any, id: string) => StyleSheet.flatten(host(root, id)[0].props.style);
const inside = (root: any, outer: string, id: string) => host(root, outer).some((o: any) => o.findAll((n: any) => n.props.testID === id).length > 0);
const S22: SurfaceFrame = { width: 384, height: 832, place: { cx: 192, cy: 394.3, r: 122.1, opacity: 1 } };
const NAV3 = { top: 24, bottom: 48, start: 0, end: 0, keyboard: 0 };
const ROW = 48;
const layoutEvent = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: S22.width, height } } });

async function board(fontScale: number, playing: boolean) {
  phone({ fontScale });
  const h = await harness({ granted: true });
  await flush(); // the start's own read of the phone lands before the state this suite sets, or it would write over it
  await act(() => h.store.setState((s: any) => ({
    grantId: s.grantId ?? 'g1', firstRun: false,
    set: playing ? { ...s.set, phase: 'playing' } : s.set,
    device: { ...s.device, loaded: true, spotify: 'not_connected', strap: { name: 'Polar H10', state: 'idle' }, strapBlocked: false, strapSeenAt: Date.now() - STRAP_LOST_MS - 2 * 60_000 },
    nextPlan: s.nextPlan ?? { persistent: { setLenMin: 30 } },
  }) as never));
  const r = await h.mount(
    <SystemInsetsContext.Provider value={NAV3}>
      <SurfaceFrameContext.Provider value={S22}><SessionScreen /></SurfaceFrameContext.Provider>
    </SystemInsetsContext.Provider>,
  );
  return { h, r };
}

function expectGives(r: any) {
  expect(flat(r.root, 'board-avatar-place').flexShrink).toBe(0);
  expect(flat(r.root, 'board-pill-place')).toMatchObject({ flexShrink: 1, minWidth: 0 });
  expect(flat(r.root, 'board-top-lead')).toMatchObject({ flexWrap: 'wrap', minWidth: 0 });
}

describe('the top row on a 384 dp phone', () => {
  it('(a) strap lost, a set playing, three buttons, 100%: the lost pill and the raised context pill, the avatar kept', async () => {
    const { r } = await board(1, true);
    expect(host(r.root, "status-pill").length).toBe(1);
    expect(inside(r.root, 'board-top-lead', 'session-context')).toBe(true);
    // :192 stands the three with even spaces: the avatar's stand-in at the lead's end takes no room, and gives back the space before it.
    expect(flat(r.root, 'board-top-lead')).toMatchObject({ justifyContent: 'space-between', gap: CTX_ROW_GAP });
    expect(flat(r.root, 'board-top-even')).toEqual({ width: 0, marginStart: -CTX_ROW_GAP });
    expectGives(r);
  });

  it('nothing raised: the lead has no stand-in', async () => {
    phone();
    const h = await harness({ granted: true });
    await flush();
    const r = await h.mount(
      <SystemInsetsContext.Provider value={{ ...NAV3, bottom: 0 }}>
        <SurfaceFrameContext.Provider value={S22}><SessionScreen /></SurfaceFrameContext.Provider>
      </SystemInsetsContext.Provider>,
    );
    expect(inside(r.root, 'board-top-lead', 'session-context')).toBe(false);
    expect(host(r.root, 'board-top-even')).toHaveLength(0);
  });

  it('(b) strap lost at 130%: the same, and a row grown to two lines pushes the head down by its second line', async () => {
    const { r } = await board(1.3, true);
    expectGives(r);
    const headBefore = flat(r.root, 'board-head').top;
    await act(async () => { host(r.root, 'board-top')[0].props.onLayout(layoutEvent(2 * ROW + 8)); });
    expect(flat(r.root, 'board-head').top).toBe(headBefore + ROW + 8);
  });

  it('(c) both pills raised at 200%: they stand together in the wrapping lead, beside or under the status pill', async () => {
    const { r } = await board(2, false);
    await act(async () => { host(r.root, 'ctx-row')[0].props.onLayout(layoutEvent(170)); });
    await act(async () => { host(r.root, 'ctx-row')[0].props.onLayout(layoutEvent(126)); });
    expect(inside(r.root, 'board-top-lead', 'board-top-pills')).toBe(true);
    expect(flat(r.root, 'board-top-pills').flexWrap).toBe('wrap');
    expectGives(r);
  });

  it('one line: the head stands where it stood (44 under the row)', () => {
    const base = { width: 384, height: 832, insetTop: 24, pebble: S22.place, mini: false, ctxHeight: ROW, ctaHeight: 50 };
    expect(boardLayout(base).headTop).toBe(boardLayout(base).topRow + 44);
    expect(boardLayout({ ...base, topHeight: ROW }).headTop).toBe(boardLayout(base).topRow + 44);
    expect(boardLayout({ ...base, topHeight: 2 * ROW + 8 }).headTop).toBe(boardLayout(base).topRow + 44 + ROW + 8);
  });
});

