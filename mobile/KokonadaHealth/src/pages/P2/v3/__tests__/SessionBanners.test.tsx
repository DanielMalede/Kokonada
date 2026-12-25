// UI-1108 on the board: Health Connect taken away shows its banner with "לאשר שוב" (BNR :929, BNRB :930), which asks again;
// no room on the phone still wins over it.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
import { StyleSheet } from 'react-native';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { SessionScreen } from '../SessionScreen';

const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

describe('the board\'s banners', () => {
  it('Health Connect gone: its words and "לאשר שוב", which asks Health Connect again', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState((s: any) => ({ grantId: s.grantId ?? 'g1', device: { ...s.device, hcLost: true } }) as never));
    const ask = jest.spyOn(h.s(), 'hcLink').mockResolvedValue(undefined as never);
    const r = await h.mount(<SessionScreen />);
    expect(texts(host(r.root, 'board-banner')[0])).toContain(t('banner.hcGone', 'he'));
    const again = r.root.findAll((n: any) => n.props.testID === 'board-hc-again' && typeof n.props.onPress === 'function')[0];
    await act(async () => { again.props.onPress(); });
    expect(ask).toHaveBeenCalledTimes(1);
  });
  it('UI-1130: music out for everyone (the store\'s providerDown) shows its words, over Health Connect gone, with no button', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState((s: any) => ({ grantId: s.grantId ?? 'g1', device: { ...s.device, hcLost: true, providerDown: true } }) as never));
    const r = await h.mount(<SessionScreen />);
    expect(texts(host(r.root, 'board-banner')[0])).toContain(t('banner.musicOut', 'he'));
    expect(host(r.root, 'board-hc-again')).toHaveLength(0);
    await act(() => h.store.setState((s: any) => ({ device: { ...s.device, providerDown: false } }) as never));
    expect(texts(host(r.root, 'board-banner')[0])).toContain(t('banner.hcGone', 'he'));
  });
  it('no room on the phone wins over it', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState((s: any) => ({ grantId: s.grantId ?? 'g1', saveBlocked: true, device: { ...s.device, hcLost: true } }) as never));
    const r = await h.mount(<SessionScreen />);
    expect(texts(host(r.root, 'board-banner')[0])).toContain(t('save.noSpace', 'he'));
    expect(host(r.root, 'board-hc-again')).toHaveLength(0);
  });

  // UI-1169 (RA-B29): a bar with a button is about 68 high, not the 56 the room was measured on: the top row starts under it.
  it('a bar with a button: the top row starts under the bar as it is drawn', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState((s: any) => ({ grantId: s.grantId ?? 'g1', device: { ...s.device, hcLost: true } }) as never));
    const insets = { top: 24, bottom: 0, start: 0, end: 0, keyboard: 0 };
    const r = await h.mount(<SystemInsetsContext.Provider value={insets}><SessionScreen /></SystemInsetsContext.Provider>);
    const bar = host(r.root, 'board-banner')[0];
    await act(async () => { bar.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 0, height: 68 } } }); });
    const barTop = StyleSheet.flatten(host(r.root, 'board-banner')[0].props.style).top;
    const rowTop = StyleSheet.flatten(host(r.root, 'board-top')[0].props.style).top;
    expect(rowTop).toBeGreaterThanOrEqual(114);
    expect(rowTop).toBeGreaterThanOrEqual(barTop + 68);
  });
  it('a short bar moves nothing: the room stays the 56 of the prototype', async () => {
    const h = await harness({ granted: true });
    await act(() => h.store.setState((s: any) => ({ grantId: s.grantId ?? 'g1', device: { ...s.device, hcLost: true } }) as never));
    const insets = { top: 24, bottom: 0, start: 0, end: 0, keyboard: 0 };
    const r = await h.mount(<SystemInsetsContext.Provider value={insets}><SessionScreen /></SystemInsetsContext.Provider>);
    const before = StyleSheet.flatten(host(r.root, 'board-top')[0].props.style).top;
    await act(async () => { host(r.root, 'board-banner')[0].props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 0, height: 40 } } }); });
    expect(StyleSheet.flatten(host(r.root, 'board-top')[0].props.style).top).toBe(before);
    expect(before).toBe(24 + 56 + 8);
  });
});

