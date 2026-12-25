// UI-986: the withdrawal still owed to the server is sent once per press-while-out (the same grant went twice), and our
// notification question and the illustrated Android dialog ask once (a second answer could tell "denied" over the first).
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { GlassButton } from '../../../../app/ui/primitives';
import { GlassCta } from '../kit';
import { VaultScreen } from '../VaultScreen';
import { NtfAskSheet, NtfSysSheet } from '../NotifSheets';

const never = () => new Promise<never>(() => undefined);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };

describe('one ask at a time', () => {
  it('vault: "try again" on a withdrawal still on the phone sends once and stands disabled meanwhile', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ grantId: null, withdrawPending: 'gA', withdrawNeedsLogin: false } as never));
    const wd = jest.spyOn(h.s(), 'withdrawConsent').mockImplementation(never as never);
    const r = await h.mount(<VaultScreen />);
    const retry = () => r.root.findAllByType(GlassCta).filter((n: any) => n.props.testID === 'vault-wd-retry')[0];
    await act(async () => { retry().props.onPress(); });
    await act(async () => { retry().props.onPress(); });
    expect(wd).toHaveBeenCalledTimes(1);
    expect(retry().props.disabled).toBe(true);
  });
  it('our question: "continue" twice asks Android once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'ntfask', after: 'remind' } as never);
    const go = jest.spyOn(h.s(), 'ntfGo').mockImplementation(never as never);
    const r = await h.mount(<NtfAskSheet />);
    // LOOK-3 13: "continue" is one of an equal pair now; the pair says which one is out and stands off.
    const cont = () => r.root.findAll((n: any) => n.props.testID === 'ntfask-go' && typeof n.props.onPress === 'function')[0];
    await act(async () => { cont().props.onPress(); });
    await act(async () => { cont().props.onPress(); });
    expect(go).toHaveBeenCalledTimes(1);
    expect(cont().props.accessibilityState).toMatchObject({ busy: true });
  });
  it('the illustrated dialog: "allow" then "deny" while the first is out answers once', async () => {
    const h = await harness();
    h.s().openSheet({ kind: 'ntfsys', after: 'remind' } as never);
    const answer = jest.spyOn(h.s(), 'ntfAnswer').mockImplementation(never as never);
    const r = await h.mount(<NtfSysSheet />);
    const [deny, allow] = r.root.findAllByType(GlassButton);
    await act(async () => { allow.props.onPress(); });
    await act(async () => { deny.props.onPress(); });
    expect(answer).toHaveBeenCalledTimes(1);
    expect(answer).toHaveBeenCalledWith('allow');
  });
});
