// The receipt's line and the bar of its tempo wear the colours the screen wears now (prototype L700: `data-accstroke` is the live accent,
// `data-accbg` the live p-to-a gradient), the ones the avatar and the pebble follow, and not those of the nearest named mood.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { moodPalette } from '../../../../design/pg/color/mood';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { EnergyCurve, ReceiptScreen } from '../ReceiptScreen';

const hosts = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const style = (n: any) => StyleSheet.flatten(n.props.style) as any;
const live = moodPalette(0.35, 0.2, 0.6, 'night');
const Live = ({ children }: { children: React.ReactNode }) => <PGProvider theme="night" direction="rtl" palette={live}>{children}</PGProvider>;

describe('the colours of the receipt', () => {
  it.each([[[]], [[{ d: 1 as const, t: 0.4 }]]])('every piece of the line is the live accent (changes along the way: %j)', async (shifts) => {
    const h = await harness({ granted: true });
    const r = await h.mount(<Live><EnergyCurve dir="up" soft={false} shifts={shifts} /></Live>);
    const pieces = hosts(r.root, 'energy-seg');
    expect(pieces.length).toBeGreaterThan(5);
    expect(new Set(pieces.map((p: any) => style(p).backgroundColor))).toEqual(new Set([live.a]));
  });

  it('the tempo\'s range is the live gradient', async () => {
    const h = await harness({ granted: true });
    h.srv.moments.push({
      momentId: 'mx', kind: 'set', createdAt: '2026-12-17T10:00:00.000Z', endedAt: null, taps: [{ x: 0.3, y: -0.4 }], contextKey: 'walking',
      plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
    } as never);
    const r = await h.mount(<Live><ReceiptScreen /></Live>);
    await act(() => h.s().openReceipt('mx', 'archive'));
    await flush();
    expect(style(hosts(r.root, 'val-tempo.fill')[0]).experimental_backgroundImage[0].colorStops).toEqual([{ color: live.p }, { color: live.a }]);
  });
});
