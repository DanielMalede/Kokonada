// UI-981: an erasure dialog whose request fails is never left busy for good (a layer nobody can close: its cancel and Android's
// back only say "saving"), and the failure is told where the prototype has words for it.
import React from 'react';
import { act } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ErasureDialog } from '../../../../app/ui/primitives';
import { DelDialog, LogoutSheet, WdHeldDelDialog } from '../DeleteSheets';

const dialog = (root: any) => root.findAllByType(ErasureDialog)[0];

describe('erasure dialogs whose request fails', () => {
  it('sign out that throws: the dialog is not busy any more, so it can be closed', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'logout' } as never);
    const out = jest.spyOn(h.s(), 'signOut').mockRejectedValue(new Error('keychain'));
    const r = await h.mount(<LogoutSheet />);
    await act(async () => { dialog(r.root).props.onConfirm(); });
    await flush();
    expect(out).toHaveBeenCalledTimes(1); // it was asked for, and it threw
    expect(dialog(r.root).props.busy).toBe(false);
  });
  it('the held withdrawal\'s deletion that throws: not busy, and its failure line shows', async () => {
    const h = await harness();
    h.store.setState({ wdHeld: { deleteAt: '2027-01-01T00:00:00Z' } } as never);
    h.s().openSheet({ kind: 'wdheldel' } as never);
    jest.spyOn(h.s(), 'deleteHeldNow').mockRejectedValue(new Error('net'));
    const r = await h.mount(<WdHeldDelDialog />);
    await act(async () => { dialog(r.root).props.onConfirm(); });
    await flush();
    expect(dialog(r.root).props.busy).toBe(false);
    expect(dialog(r.root).props.failed).toBeTruthy();
  });
  it('the account deletion that throws: its failure line shows', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'del' } as never);
    jest.spyOn(h.s(), 'deleteAccount').mockRejectedValue(new Error('net'));
    const r = await h.mount(<DelDialog />);
    await act(async () => { dialog(r.root).props.onConfirm(); });
    await flush();
    expect(dialog(r.root).props.failed).toBeTruthy();
  });
});
