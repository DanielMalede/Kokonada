// The root draws each account screen by its route and the account sheets over any screen.
import React from 'react';
import { accountHarness } from '../../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../../../app/AppContext';
import { act, render, texts } from '../../../app/ui/__tests__/__fixtures__/rt';
import { PebbleRoot } from '../PebbleRoot';
import { t } from '../../../i18n/v3/t';
import type { Screen } from '../../../state/v3/appStore';

const ROUTES: Array<[Screen, string]> = [
  ['signin', 'signin'], ['email', 'email'], ['age', 'age'], ['blocked', 'blocked'], ['vault', 'vault'], ['lock', 'lock'],
  ['applock', 'applock'], ['doc', 'doc'], ['delpend', 'delpend'], ['remote', 'remote'], ['termsno', 'termsno'], ['about', 'about'],
];

describe('the root and the account screens', () => {
  it.each(ROUTES)('route %s draws its screen', async (screen, id) => {
    const h = await accountHarness();
    await act(() => h.store.setState({ screen, ...(screen === 'remote' ? { remote: { kind: 'signed_out' as const } } : {}) }));
    const r = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
    expect(r.root.findAll((n) => n.props.testID === id && typeof n.type === 'string')).not.toHaveLength(0);
  });

  it('a sheet opened on any screen is drawn by the root, over it', async () => {
    const h = await accountHarness();
    await act(() => h.store.setState({ screen: 'vault' }));
    const r = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
    await act(() => h.s().openSheet({ kind: 'logout' }));
    expect(texts(r.root)).toContain(t('logout.title', 'he'));
  });
});
