// Round 10 on "אישי": the failed "try now" of the pending deletion says so (D-6), the reminder switch with a blocked channel explains the
// block before it saves anything (D-7), and the vault and the music settings draw the loading tiles while there is truly nothing held (MG-078).
import React from 'react';
import { act, byTestId, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { DelPendScreen } from '../DelPendScreen';
import { VaultScreen } from '../VaultScreen';
import { MusicScreen } from '../MusicScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');

describe('D-6: "try now" on the pending deletion', () => {
  it('a try that fails says so in a toast, and the screen keeps waiting', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: { phase: 'queued', receipt: null, since: null, tries: 0, check: 'idle' } as never, screen: 'delpend' }));
    h.s().setOnline(false); // no connection and no phone lock to ask: the try cannot go anywhere
    const r = await h.mount(<DelPendScreen />);
    await press(r.root, he('delpend.now'));
    await flushAll();
    expect(h.s().toast?.key).toBe('delpend.tryFailed');
    expect(h.s().deletion.phase).toBe('queued');
  });
  it.each(['locked', 'reauth_needed', 'wrong_password'] as const)('a try answered "%s" says so too (MB-853)', async (answer) => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: { phase: 'queued', receipt: null, since: null, tries: 0, check: 'idle' } as never, screen: 'delpend', retryDeletion: (async () => answer) as never }));
    const r = await h.mount(<DelPendScreen />);
    await press(r.root, he('delpend.now'));
    await flushAll();
    expect(h.s().toast?.key).toBe('delpend.tryFailed');
  });
});

describe('D-7: the reminder with a blocked channel', () => {
  it('the first press explains the block and saves nothing', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    h.device.ntf.channelBlocked = true;
    await act(() => h.s().setPrefs({ reminder: true }));
    h.s().go('notif');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    expect(byTestId(r.root, 'notif-remind')[0].props.accessibilityState.checked).toBe(false);
    await act(() => byTestId(r.root, 'notif-remind')[0].props.onPress());
    await flush();
    expect(h.s().toast?.key).toBe('notif.channelOff');
    expect(h.s().device.prefs.reminder).toBe(true);
    expect(h.device.stored.reminder).toBe(true);
  });
});

describe('MG-078: the vault and the music settings while their data loads', () => {
  const unbooted = async () => {
    const h = await accountMount({ signedIn: true, boot: false });
    h.signIn(GOOGLE);
    return h;
  };
  it.each([['vault', <VaultScreen key="v" />, 'vault.title'], ['music', <MusicScreen key="m" />, 'music.title']] as const)('%s: the title and four tiles, then the page', async (id, el, title) => {
    const h = await unbooted();
    expect(h.s().ready).toBe(false);
    const r = await h.mount(el);
    expect(hosts(r.root, `${id}-loading`)).toHaveLength(1);
    expect(hosts(r.root, 'page-skeleton')).toHaveLength(4);
    expect(texts(r.root)).toContain(he(title));
    await act(() => h.s().boot());
    await flushAll();
    expect(hosts(r.root, `${id}-loading`)).toHaveLength(0);
  });

  it('offline there is nothing to wait for, and a consent already held is shown at once', async () => {
    const h = await unbooted();
    h.s().setOnline(false);
    const off = await h.mount(<VaultScreen />);
    expect(hosts(off.root, 'vault-loading')).toHaveLength(0);
    h.s().setOnline(true);
    await act(() => h.store.setState({ grantId: 'g0' }));
    const held = await h.mount(<VaultScreen />);
    expect(hosts(held.root, 'vault-loading')).toHaveLength(0);
  });
});
