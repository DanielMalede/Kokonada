import React from 'react';
import { act, render } from '../ui/__tests__/__fixtures__/rt';
import { accountHarness, FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../AppContext';
import { PebbleApp } from '../PebbleApp';

it('a person of 17 is still 16-17 in the store the sign-in builds', async () => {
  const h = await accountHarness({ local: new FakeLocal(), boot: false });
  let key: string | null = null;
  const subs = new Set<() => void>();
  const signedIn = { key: () => key, subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; } };
  const r = await render(<PebbleApp makeServices={() => h.svc} fallback={null} signedIn={signedIn} />);
  const store = () => r.root.findByType(AppProvider).props.store;
  const first = store();
  await act(() => { first.getState().checkAge(1, new Date(h.account.clock).getFullYear() - 17, true); });
  expect(first.getState().minor).toBe(true);
  h.account.current = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
  await act(() => { key = '1:u1'; [...subs].forEach((f) => f()); });
  expect(store()).not.toBe(first);
  expect(store().getState().minor).toBe(true);
});
