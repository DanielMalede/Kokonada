// Nothing one person saw is drawn for the next (resilience review, C-10): the last picture of a closed sheet and a toast's words go
// with the account they were shown to. The real root over the real store and a stateful account.
import React from 'react';
import { act, render, texts } from '../../../app/ui/__tests__/__fixtures__/rt';
import { accountHarness } from '../../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../../../app/AppContext';
import type { AccountSession } from '../../../state/v3/accountPort';
import { PebbleRoot } from '../PebbleRoot';

const SECOND: AccountSession = { id: 'u2', kind: 'google', email: 'h@example.com', newPhoneUntil: null };
const FREED = '37 MB';

async function open() {
  const h = await accountHarness({ signedIn: 'u1' });
  const r = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
  await act(() => h.store.setState({ screen: 'you', sheet: null }));
  const falling = () => r.root.findAll((n) => (n.props.testID === 'sheet-leaving' || n.props.testID === 'dialog-leaving') && typeof n.type === 'string');
  const toasts = () => r.root.findAll((n) => n.props.testID === 'toast' && typeof n.type === 'string');
  return { ...h, r, falling, toasts };
}

describe('another account signs in', () => {
  afterEach(() => { jest.useRealTimers(); });
  beforeAll(async () => { await open(); }, 60_000);

  it('a sheet that was replaced before a remote end does not fall over the next person\'s screen', async () => {
    const h = await open();
    await act(() => h.store.setState({ sheet: { kind: 'lang' } }));
    await act(() => h.store.setState({ sheet: { kind: 'support' } }));
    await act(() => h.s().endedRemotely('signed_out_everywhere'));
    expect(h.s().screen).toBe('remote');
    expect(h.falling()).toHaveLength(0);
    await act(() => { h.signIn(SECOND); h.store.setState({ screen: 'you', remote: null }); });
    expect(h.falling()).toHaveLength(0);
  });

  it('a sheet closed in the same moment as the switch is simply gone; under the same account it falls', async () => {
    const h = await open();
    // The fall takes real time: on a slow machine it was over before it was looked at. Here the clock stands still.
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
    await act(() => h.store.setState({ sheet: { kind: 'support' } }));
    await act(() => h.store.setState({ sheet: null }));
    expect(h.falling()).toHaveLength(1);
    await act(() => h.store.setState({ sheet: { kind: 'support' } }));
    await act(() => h.store.setState({ sheet: null, session: SECOND }));
    expect(h.falling()).toHaveLength(0);
  });

  it('a toast on the screen goes with the account, from the store too; the next one is shown', async () => {
    const h = await open();
    await act(() => h.s().showToast('exp.noSpace', { size: FREED }));
    expect(texts(h.r.root)).toContain(FREED);
    await act(() => h.store.setState({ session: SECOND }));
    expect(h.toasts()).toHaveLength(0);
    expect(texts(h.r.root)).not.toContain(FREED);
    expect(h.s().toast).toBeNull();
    await act(() => h.s().showToast('gen.cancelled'));
    expect(h.toasts()).toHaveLength(1);
  });

  it('a toast on its way out does not finish it before the next person', async () => {
    const h = await open();
    await act(() => h.s().showToast('exp.noSpace', { size: FREED }));
    await act(() => h.s().clearToast(h.s().toast!.id));
    expect(texts(h.r.root)).toContain(FREED);
    await act(() => h.store.setState({ session: SECOND }));
    expect(texts(h.r.root)).not.toContain(FREED);
  });

  it('what the change itself says is shown: signed out and told so in one step', async () => {
    const h = await open();
    await act(() => h.s().showToast('exp.noSpace', { size: FREED }));
    await act(() => { h.store.setState({ session: null, screen: 'age' }); h.s().showToast('gen.cancelled'); });
    expect(h.toasts()).toHaveLength(1);
    expect(texts(h.r.root)).not.toContain(FREED);
  });

  it('a sign-out leaves neither the sheet nor the toast on the way to the age check', async () => {
    const h = await open();
    await act(() => h.store.setState({ sheet: { kind: 'logout' } }));
    await act(() => h.s().showToast('exp.noSpace', { size: FREED }));
    await act(() => h.s().signOut());
    expect(h.s().screen).toBe('age');
    expect(h.falling()).toHaveLength(0);
    expect(h.toasts()).toHaveLength(0);
    await act(() => { h.signIn(SECOND); h.store.setState({ screen: 'you' }); });
    expect(h.falling()).toHaveLength(0);
    expect(texts(h.r.root)).not.toContain(FREED);
  });
});
