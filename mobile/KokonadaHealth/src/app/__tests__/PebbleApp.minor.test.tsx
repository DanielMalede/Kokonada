// MB-776: "16-17" goes from the store the person chose their birth date in to the one their sign-in builds, and to nobody else's.
import React from 'react';
import { act, render } from '../ui/__tests__/__fixtures__/rt';
import { accountHarness, FakeLocal } from '../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../AppContext';
import { PebbleApp } from '../PebbleApp';

async function mounted(start: string | null = null) {
  const local = new FakeLocal();
  const h = await accountHarness({ local, boot: false, ...(start ? { signedIn: start } : {}) });
  let key: string | null = start ? `0:${start}` : null;
  const subs = new Set<() => void>();
  const signedIn = { key: () => key, subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; } };
  const r = await render(<PebbleApp makeServices={() => h.svc} fallback={null} signedIn={signedIn} />);
  const store = () => r.root.findByType(AppProvider).props.store;
  const move = (id: string) => act(() => {
    h.account.current = { id, kind: 'google', email: 'g@example.com', newPhoneUntil: null };
    key = `1:${id}`;
    [...subs].forEach((f) => f());
  });
  // The gate's own year: the fake clock stands in 1970, and the gate never counts from before the build's date.
  const born = (yearsAgo: number) => act(() => { store().getState().checkAge(1, store().getState().ageBounds().max - yearsAgo, true); });
  return { h, local, store, move, born };
}

it('the old store already holds the new session when the next one is built: still 16-17', async () => {
  const m = await mounted();
  await m.born(17);
  await act(() => { m.store().setState({ session: { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null } }); });
  const first = m.store();
  await m.move('u1');
  expect([m.store() !== first, m.store().getState().minor]).toEqual([true, true]);
});

it('an adult is not', async () => {
  const m = await mounted();
  await m.born(30);
  await m.move('u1');
  expect(m.store().getState().minor).toBe(false);
});

it('another account that takes the place of a signed-in one gets nothing of it', async () => {
  const m = await mounted('u1');
  await act(() => { m.store().setState({ minor: true }); });
  await m.move('u2');
  expect([m.store().getState().session?.id, m.store().getState().minor]).toEqual(['u2', false]);
});

it('memory only: nothing about the age is written on the phone', async () => {
  const m = await mounted();
  await m.born(17);
  await m.move('u1');
  expect(m.store().getState().minor).toBe(true);
  expect([...m.local.disk.entries()].filter((kv) => /minor|birth/i.test(kv.join(' ')))).toEqual([]);
});
