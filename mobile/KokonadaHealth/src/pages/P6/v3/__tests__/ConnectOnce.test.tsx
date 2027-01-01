// UI-991: the Spotify and Health Connect disconnects, and "connect Health Connect", start one request per frame; a disconnect that
// throws gives the dialog back with its failure line.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { accountMount } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { GlassButton } from '../../../../app/ui/primitives';
import { HcDiscDialog, SpotOffDialog } from '../ConnectSheets';
import { ConnectScreen } from '../ConnectScreen';

const never = () => new Promise<never>(() => undefined);
const confirmOf = (root: any) => root.findAll((n: any) => typeof n.props.onConfirm === 'function')[0];

describe('connect: one request per frame', () => {
  it('Spotify disconnect: two taps in one frame disconnect once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'spotoff' } as never);
    const off = jest.spyOn(h.s(), 'spotifyDisconnect').mockImplementation(never as never);
    const r = await h.mount(<SpotOffDialog />);
    const c = confirmOf(r.root);
    await act(async () => { c.props.onConfirm(); c.props.onConfirm(); });
    expect(off).toHaveBeenCalledTimes(1);
  });
  it('Spotify disconnect that throws: the failure line, not busy', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'spotoff' } as never);
    jest.spyOn(h.s(), 'spotifyDisconnect').mockRejectedValue(new Error('x'));
    const r = await h.mount(<SpotOffDialog />);
    await act(async () => { confirmOf(r.root).props.onConfirm(); });
    expect(confirmOf(r.root).props.failed).toBeTruthy();
    expect(confirmOf(r.root).props.busy).toBe(false);
  });
  it('Health Connect disconnect: two taps in one frame disconnect once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'hcdisc' } as never);
    const off = jest.spyOn(h.s(), 'hcDisconnect').mockImplementation(never as never);
    const r = await h.mount(<HcDiscDialog />);
    const yes = r.root.findAll((n: any) => n.props.testID === 'dialog-action' && typeof n.props.onPress === 'function' && typeof n.type !== 'string');
    const go = yes[yes.length - 1];
    await act(async () => { go.props.onPress(); go.props.onPress(); });
    expect(off).toHaveBeenCalledTimes(1);
  });
  it('"connect Health Connect": two taps in one frame ask once', async () => {
    const h = await accountMount();
    await act(() => h.store.setState({ device: { ...h.s().device, hcAvailability: 'available', hcGrant: 'none' } } as never));
    const link = jest.spyOn(h.s(), 'hcLink').mockImplementation(never as never);
    const r = await h.mount(<ConnectScreen />);
    const b = r.root.findAllByType(GlassButton).filter((n: any) => n.props.testID === 'connect-hc')[0];
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(link).toHaveBeenCalledTimes(1);
  });
});
