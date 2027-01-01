// The account harness (a real store over the stateful fake account, phone side doors, outbox and app lock) with a mount that
// draws a screen and the account sheets over it, as the root does. Not a test file.
import React from 'react';
import { accountHarness } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../../../AppContext';
import { AccountSheets } from '../../../../navigation/v3/AccountSheets';
import { entryDraft } from '../../../../pages/P12/v3/entryDraft';
import { render, act, byTestId, type Node } from './rt';

export { act, byTestId };
export const flushAll = async (n = 4) => { for (let i = 0; i < n; i++) await act(() => new Promise((r) => setTimeout(r, 0))); };

export async function accountMount(opts: Parameters<typeof accountHarness>[0] = {}) {
  entryDraft.clear(); // it lives above the screens (D-9): a new phone starts with nothing ticked
  const h = await accountHarness(opts);
  const mount = async (el: React.ReactElement) => render(<AppProvider store={h.store}>{el}<AccountSheets /></AppProvider>);
  return { ...h, mount };
}

/** Types into the field with this accessibility label. */
export async function typeInto(root: Node, label: string, value: string) {
  const f = root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  if (f.length < 1) throw new Error(`no field "${label}"`);
  await act(() => f[0].props.onChangeText(value));
}
