// UI-985: while "delete now" or "cancel" is out, a second press of either does nothing (two deletion requests, or a cancel
// racing the deletion it cancels, before).
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { LinkButton } from '../kit';
import { DelPendScreen } from '../DelPendScreen';

const never = () => new Promise<never>(() => undefined);
const QUEUED = { deletion: { phase: 'queued', receipt: null, since: '2026-12-01T10:00:00Z', tries: 0, check: 'idle' }, screen: 'delpend' };

describe('deletion pending: one request at a time', () => {
  it('"delete now" twice sends once and says busy; cancel meanwhile does nothing', async () => {
    const h = await harness();
    await act(() => h.store.setState(QUEUED as never));
    const retry = jest.spyOn(h.s(), 'retryDeletion').mockImplementation(never as never);
    const cancel = jest.spyOn(h.s(), 'cancelDeletion').mockImplementation(never as never);
    const r = await h.mount(<DelPendScreen />);
    const now = () => r.root.findAllByType(PrimaryButton)[0];
    await act(async () => { now().props.onPress(); });
    await act(async () => { now().props.onPress(); });
    await act(async () => { r.root.findAllByType(LinkButton)[0].props.onPress(); });
    expect(retry).toHaveBeenCalledTimes(1);
    expect(cancel).not.toHaveBeenCalled();
    expect(now().props.busy).toBe(true);
  });
  it('cancel twice asks once', async () => {
    const h = await harness();
    await act(() => h.store.setState(QUEUED as never));
    const cancel = jest.spyOn(h.s(), 'cancelDeletion').mockImplementation(never as never);
    const r = await h.mount(<DelPendScreen />);
    const link = () => r.root.findAllByType(LinkButton)[0];
    await act(async () => { link().props.onPress(); });
    await act(async () => { link().props.onPress(); });
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
