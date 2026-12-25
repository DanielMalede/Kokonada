// How the bars are filled (prototype L75-76, L546, L700): the fill is the mood's p-to-a gradient at 270deg, not one flat colour; the energy
// ceiling past its marker is a 5 on / 5 off stripe in the text-3 ink at .7 (L546), not one solid block.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../P3/v3/PlayingScreen';
import { ReceiptScreen } from '../P4/v3/ReceiptScreen';
import { accentFill, ACCENT_ANGLE } from '../accentFill';
import { moodColors } from '../../app/theme/pebble';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');
const grad = (n: any) => (StyleSheet.flatten(n.props.style) as any)?.experimental_backgroundImage;

/** L546: 5 dp of ink, 5 of nothing. */
const STRIPE_DP = 5;

describe('accentFill', () => {
  it('is the p-to-a gradient at 270deg and keeps the accent as its plain colour', () => {
    const c = moodColors.night.balance;
    const s = accentFill(c) as any;
    expect(s.backgroundColor).toBe(c.a);
    expect(s.experimental_backgroundImage).toEqual([{ type: 'linear-gradient', direction: ACCENT_ANGLE, colorStops: [{ color: c.p }, { color: c.a }] }]);
    expect(ACCENT_ANGLE).toBe('270deg');
  });
});

describe('the playing progress bar', () => {
  it('its fill is the gradient', async () => {
    const h = await harness({ granted: true });
    await h.toPlaying();
    const r = await h.mount(<PlayingScreen />);
    await act(async () => undefined);
    const g = grad(host(r.root, 'progress-fill')[0]);
    expect(g?.[0]?.type).toBe('linear-gradient');
    expect(g[0].colorStops).toHaveLength(2);
  });
});

describe('the bars of the receipt (what we asked)', () => {
  async function receipt() {
    const h = await harness({ granted: true });
    h.srv.moments.push({
      momentId: 'mx', kind: 'set', createdAt: '2026-12-17T10:00:00.000Z', endedAt: null, taps: [{ x: 0.3, y: -0.4 }], contextKey: 'walking',
      plan: null, answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: null, tracksExpired: false, learnRows: 0,
    } as never);
    const r = await h.mount(<ReceiptScreen />);
    await act(() => h.s().openReceipt('mx', 'archive'));
    await flush();
    return r;
  }

  it('the tempo range is isolated left to right so a Hebrew line does not turn it round (L1249, bdi dir=ltr)', async () => {
    const r = await receipt();
    expect(texts(r.root)).toMatch(/\u2066\d+–\d+ BPM\u2069/);
  });

  it('the filled range is the gradient', async () => {
    const r = await receipt();
    const g = grad(host(r.root, 'val-tempo.fill')[0]);
    expect(g?.[0]?.type).toBe('linear-gradient');
  });

  it('the rest of the ceiling is a stripe: 5 dp of ink, 5 of nothing, at .7 (L546)', async () => {
    const r = await receipt();
    const stripes = host(r.root, 'val-energy.stripes')[0];
    expect(StyleSheet.flatten(stripes.props.style)).toMatchObject({ opacity: 0.7, overflow: 'hidden' });
    const bars = host(r.root, 'val-energy.stripe');
    expect(bars.length).toBeGreaterThan(10);
    expect(StyleSheet.flatten(bars[0].props.style)).toMatchObject({ width: STRIPE_DP, marginEnd: STRIPE_DP });
  });
});
