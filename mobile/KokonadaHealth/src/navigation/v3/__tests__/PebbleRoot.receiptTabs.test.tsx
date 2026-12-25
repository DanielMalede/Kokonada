// L2 F5 (prototype :549 ends with ${TAB()}, :437 tabOf.receipt = 'session'): the receipt "למה המוזיקה הזו" keeps the tab bar, with "עכשיו"
// chosen, and its list ends over the bar as the other tab screens do: masked at the bottom, the last row above the bar, also with three buttons.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../app/ui/__tests__/__fixtures__/harness';
import { PGProvider } from '../../../design/pg/theme/PGProvider';
import { GlassScrollView } from '../../../design/pg/glass/GlassScrollView';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { navLift } from '../../../design/pg/components/metrics';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';
import { tabBarClearance } from '../../../app/theme/pebble';
import type { MomentDetail } from '../../../net/wire';
import { PebbleRoot } from '../PebbleRoot';

const MASK_CLEAR = 84; // .scr.scroll :103-107: clear from 84 above the bottom edge
const MASK_FADE = 86;

const moment: MomentDetail & { learnRows: number } = {
  momentId: 'mx', kind: 'set', createdAt: '2026-12-17T10:00:00.000Z', endedAt: null, taps: [{ x: 0.3, y: -0.4 }], contextKey: 'walking',
  plan: { v: 1, setLenMin: 40, dir: 'auto', line: { start: 0, end: 0, shape: 'auto' }, styles: [], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he' },
  answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: [{ id: 't1' }], tracksExpired: false, learnRows: 0,
};

async function receipt(navBottom: number, back: 'playing' | 'archive') {
  const h = await harness({ granted: true });
  h.srv.moments.push(moment);
  const insets = { top: 24, bottom: navBottom, start: 0, end: 0, keyboard: 0 };
  // The harness's own PGProvider sits above this context, so the phone's insets are given to a PGProvider inside it (the app has them from SystemInsetsRoot).
  const r = await h.mount(<SystemInsetsContext.Provider value={insets}><PGProvider theme="night" direction="rtl"><PebbleRoot /></PGProvider></SystemInsetsContext.Provider>);
  await act(() => h.s().openReceipt(moment.momentId, back));
  await flush();
  return { h, r };
}
const named = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id);

describe.each([['gesture bar', 24], ['three buttons', 48]] as const)('the receipt with %s', (_n, navBottom) => {
  it.each(['archive', 'playing'] as const)('opened from %s: the tab bar stands, with "עכשיו" chosen', async (back) => {
    const { h, r } = await receipt(navBottom, back);
    expect(h.s().screen).toBe('receipt');
    expect(named(r.root, 'tabs').length).toBeGreaterThan(0);
    const current = named(r.root, 'tab-current');
    expect(current.length).toBeGreaterThan(0);
    expect(texts(current[0])).toContain('עכשיו');
    for (const other of ['גוף', 'ארכיון']) expect(current.some((n: any) => texts(n).includes(other))).toBe(false);
  });
  it('its list is masked over the bar and the last row stands above the bar', async () => {
    const { r } = await receipt(navBottom, 'archive');
    const { style, fadeBottom } = r.root.findByType(GlassScrollView).props;
    const lift = navLift(navBottom);
    expect(fadeBottom).toBe(MASK_FADE);
    expect(StyleSheet.flatten(style).marginBottom).toBe(MASK_CLEAR + lift);
    const barTop = PEBBLE.layout.tabBar.bottomDp + PEBBLE.layout.tabBar.heightDp + lift;
    expect(tabBarClearance + lift).toBeGreaterThan(barTop);
  });
});
