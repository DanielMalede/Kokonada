// UI-1108 on the board: Health Connect taken away shows its banner with "לאשר שוב" (BNR :929, BNRB :930), which asks again;
// no room on the phone still wins over it.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t } from '../../../../i18n/v3/t';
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
});
