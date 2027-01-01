// UI-990: the failure's ways out start one request per frame: two taps on "לנסות שוב" build once, two on "end the other" end once.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton, PrimaryButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { GenesisScreen } from '../GenesisScreen';

const never = () => new Promise<never>(() => undefined);

async function failedWith() {
  const h = await harness();
  await act(() => h.store.setState({ screen: 'genesis', set: { ...h.s().set, phase: 'failed', failure: 'timeout' } } as never));
  return h;
}

describe('genesis failure: one request per frame', () => {
  it('"try again" twice in one frame builds once', async () => {
    const h = await failedWith();
    const retry = jest.spyOn(h.s(), 'retryBuild').mockImplementation(never as never);
    const r = await h.mount(<GenesisScreen />);
    const b = r.root.findAllByType(PrimaryButton)[0];
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it('"end the other" twice while the first is out: one end', async () => {
    const h = await harness();
    await act(() => h.store.setState({ screen: 'genesis', set: { ...h.s().set, phase: 'failed', failure: 'already_playing' }, orphanSet: 'set-old' } as never));
    const end = jest.spyOn(h.s(), 'endOrphan').mockImplementation(never as never);
    const r = await h.mount(<GenesisScreen />);
    const other = () => r.root.findAllByType(GlassButton).filter((n: any) => n.props.label === t('play.endOther', 'he'))[0];
    await act(async () => { other().props.onPress(); });
    await act(async () => { other().props.onPress(); });
    expect(end).toHaveBeenCalledTimes(1);
  });
});
