// The build failed because the music provider is down for everyone (the server's PROVIDER_DOWN): the prototype has no own
// sentence for it on genesis, so the general failure words stay; "לנסות שוב" waits while the store says the provider is down
// (device.providerDown, cleared when the server's wait passes), so it does not send build after build into a known outage.
import React from 'react';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { GenesisScreen } from '../GenesisScreen';

async function down(providerDown: boolean) {
  const h = await harness();
  await act(() => h.store.setState((s: any) => ({ screen: 'genesis', set: { ...s.set, phase: 'failed', failure: 'provider_down' }, device: { ...s.device, providerDown } }) as never));
  return h;
}

describe('genesis: music out for everyone', () => {
  it('the general failure words, and "try again" waits while the provider is down', async () => {
    const h = await down(true);
    const retry = jest.spyOn(h.s(), 'retryBuild').mockResolvedValue(undefined as never);
    const r = await h.mount(<GenesisScreen />);
    expect(texts(r.root)).toContain(t('gen.fail.title', 'he'));
    const b = r.root.findAllByType(PrimaryButton)[0];
    expect(b.props.label).toBe(t('common.tryAgain', 'he'));
    expect(b.props.disabled).toBe(true);
    expect(retry).not.toHaveBeenCalled();
  });
  it('once the wait passes, "try again" builds', async () => {
    const h = await down(false);
    const retry = jest.spyOn(h.s(), 'retryBuild').mockResolvedValue(undefined as never);
    const r = await h.mount(<GenesisScreen />);
    const b = r.root.findAllByType(PrimaryButton)[0];
    expect(b.props.disabled).toBeFalsy();
    await act(async () => { b.props.onPress(); });
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
