// Body while it loads for the first time (prototype L919-920: the screen is its title and four glass tiles 110, 64, 64 and 150 high, radius 20,
// shimmering, with the label "טוענים את הנתונים" for a screen reader), not one line of text. With a reading already shown a refresh keeps it.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { BodyScreen } from '../BodyScreen';
import { fontStyleFor } from '../../../../design/pg/type/typeScale';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('body while loading', () => {
  it('four skeleton tiles 110, 64, 64 and 150 high, labelled for a screen reader, and no line of text', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<BodyScreen />);
    await flush();
    await act(async () => { h.store.setState({ pulse: { ...h.s().pulse, state: 'loading', data: null } } as never); });
    const tiles = host(r.root, 'body-skeleton');
    expect(tiles).toHaveLength(4);
    const heights = tiles.map((n: any) => StyleSheet.flatten(n.props.style)?.height);
    expect(heights).toEqual([110, 64, 64, 150]);
    expect(host(r.root, 'body-loading')[0].props.accessibilityLabel).toBe(he('bodyScr.loading'));
    expect(texts(r.root)).not.toContain(he('bodyScr.noReading'));
    expect(texts(r.root)).toContain(he('bodyScr.title'));
  });

  it('a refresh with a reading on the screen keeps the reading, no skeleton', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: new Date().toISOString() }, restingHr: null };
    const r = await h.mount(<BodyScreen />);
    await flush();
    await act(() => h.s().refreshPulse());
    expect(h.s().pulse.data).not.toBeNull();
    await act(async () => { h.store.setState({ pulse: { ...h.s().pulse, state: 'loading' } } as never); });
    expect(host(r.root, 'body-skeleton')).toHaveLength(0);
    expect(texts(r.root)).toContain(he('body.steady'));
  });
});

describe('body: the resting number', () => {
  it('is the UI face at 24 / 400 on a 28.8 line, not the voice (L57: .k b)', async () => {
    const h = await harness({ granted: true });
    h.srv.pulse = { body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: { bpm: 58, source: 'health_connect', at: new Date(Date.now() - 3_600_000).toISOString() } };
    const r = await h.mount(<BodyScreen />);
    await flush();
    await act(() => h.s().refreshPulse());
    const n = host(r.root, 'resting-number')[0] ?? r.root.findAll((x: any) => x.props.testID === 'resting-number')[0];
    const flat = StyleSheet.flatten(n.props.style);
    expect(flat.fontSize).toBe(24);
    expect(flat.lineHeight).toBeCloseTo(28.8, 5);
    expect(flat.fontFamily).toBe(fontStyleFor('title', 400).style.fontFamily);
    expect(flat.fontFamily).not.toBe(fontStyleFor('voice.s').style.fontFamily);
  });
});
