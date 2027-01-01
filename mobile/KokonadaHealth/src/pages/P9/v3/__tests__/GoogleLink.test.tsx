// UI-1112 (prototype L584, L892, L893, L910, L911): the "sign in with Google" row of an email account, the sheet that links it and the
// dialog that takes it off, over the real store and the stateful fake server.
import React from 'react';
import { BackHandler } from 'react-native';
import { accountMount, act, byTestId, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts, type Node, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { YouScreen } from '../YouScreen';

/** The code sheet's confirm button: its words are the act's now, and a sheet under it may use the same ones, so it is found by its own id. */
const confirmCode = (root: any) => act(async () => { byTestId(root, 'stepup-ok')[0].props.onPress(); });

const he = (k: StrKey, v?: Record<string, string>) => t(k, 'he', v);
const ME = 'me@example.com';
const row = (root: Node) => byTestId(root, 'row').find((n) => String(n.props.accessibilityLabel).startsWith(`${he('you.google')}, `));
const go = async (root: Node, id: string) => { await act(() => byTestId(root, id)[0].props.onPress()); };

async function you(o: { linked?: boolean; fresh?: boolean; flag?: boolean; kind?: 'email' | 'google' } = {}) {
  const h = await accountMount({ emailAccounts: o.flag ?? true });
  h.signIn({ id: 'u1', kind: o.kind ?? 'email', email: ME, newPhoneUntil: o.fresh ? new Date(h.account.clock + 3600_000).toISOString() : null, ...(o.kind === 'google' ? {} : { googleLinked: !!o.linked }) });
  if (o.linked) h.account.googleOwners.set('g-1', 'u1');
  h.store.setState({ screen: 'you' });
  return { h, r: await h.mount(<YouScreen />) };
}

it('the row says whether Google is linked and opens the sheet, or the dialog', async () => {
  const off = await you();
  expect(row(off.r.root)!.props.accessibilityLabel).toContain(he('you.google.off'));
  await act(() => row(off.r.root)!.props.onPress());
  expect(off.h.s().sheet).toEqual({ kind: 'glinkacct' });
  const on = await you({ linked: true });
  expect(row(on.r.root)!.props.accessibilityLabel).toContain(he('you.google.on'));
  await act(() => row(on.r.root)!.props.onPress());
  expect(on.h.s().sheet).toEqual({ kind: 'gunlink' });
});

it('nobody else sees it: not a Google account, and not while email accounts are off', async () => {
  expect(row((await you({ kind: 'google' })).r.root)).toBeUndefined();
  expect(row((await you({ flag: false })).r.root)).toBeUndefined();
});

it('the sheet names the address, links, closes, and the row says so', async () => {
  const { h, r } = await you();
  await act(() => h.s().openSheet({ kind: 'glinkacct' }));
  const all = texts(r.root);
  for (const s of [he('glink.title'), he('glink.body', { email: `\u2066${ME}\u2069` }), he('glink.small')]) expect(all).toContain(s);
  expect(all).not.toContain(he('glink.busy'));
  await go(r.root, 'glink-go');
  await flushAll();
  expect([h.s().sheet, h.s().toast?.key]).toEqual([null, 'glink.done']);
  expect(row(r.root)!.props.accessibilityLabel).toContain(he('you.google.on'));
});

it('a refusal is a note at the top, and the button is there for another try', async () => {
  const { h, r } = await you();
  h.account.googlePicked = { sub: 'g-1', email: 'else@example.com', verified: true };
  await act(() => h.s().openSheet({ kind: 'glinkacct' }));
  await go(r.root, 'glink-go');
  await flushAll();
  expect(texts(r.root)).toContain(he('glink.err.other'));
  expect(byTestId(r.root, 'glink-go')[0].props.accessibilityState).toEqual({ busy: false });
});

it('while it runs the sheet says so and Android\'s back waits', async () => {
  const heard: Array<() => boolean | null | undefined> = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, f: () => boolean) => { heard.push(f); return { remove: () => { heard.splice(heard.indexOf(f), 1); } }; }) as never);
  const { h, r } = await you();
  h.account.linkGoogle = () => new Promise(() => undefined);
  await act(() => h.s().openSheet({ kind: 'glinkacct' }));
  await go(r.root, 'glink-go');
  expect(texts(r.root)).toContain(he('glink.busy'));
  expect(byTestId(r.root, 'glink-go')[0].props.accessibilityState).toEqual({ busy: true });
  await act(() => { heard[heard.length - 1](); });
  expect([h.s().sheet, h.s().toast?.key]).toEqual([{ kind: 'glinkacct' }, 'saving.wait']);
  spy.mockRestore();
});

it('on a new phone the code comes over the sheet; a refusal after it is on the sheet', async () => {
  const { h, r } = await you({ fresh: true });
  h.account.googleOwners.set('g-1', 'u2');
  await act(() => h.s().openSheet({ kind: 'glinkacct' }));
  await go(r.root, 'glink-go');
  await flushAll();
  expect(texts(r.root)).toContain(he('su.a.google_link'));
  await typeInto(r.root, he('su.code'), h.account.lastStepUpCode('google_link'));
  await confirmCode(r.root);
  await flushAll();
  expect(h.s().sheet).toEqual({ kind: 'glinkacct' });
  expect(texts(r.root)).toContain(he('glink.err.taken'));
});

// SEC-BP-18: a new address takes Google off (http.md H-40), so the sheet says it before and the row says it after.
it('an address change: the sheet says Google comes off, only to who has it, and then the row says it is not linked', async () => {
  const none = await you();
  await act(() => none.h.s().openSheet({ kind: 'emchg' }));
  expect(texts(none.r.root)).not.toContain(he('emchg.google'));

  const { h, r } = await you({ linked: true });
  await act(() => h.s().openSheet({ kind: 'emchg' }));
  expect(texts(r.root)).toContain(he('emchg.google'));
  await act(async () => { await h.s().requestEmailChange(h.account.password, 'new@example.com'); });
  await act(async () => { await h.s().confirmEmailChange(h.account.pendingEmail!.code); });
  await flushAll();
  expect([h.s().session?.email, h.s().session?.googleLinked, h.account.googleOwners.size]).toEqual(['new@example.com', false, 0]);
  expect(row(r.root)!.props.accessibilityLabel).toContain(he('you.google.off'));
});

it('the dialog: cancel changes nothing, the other one unlinks', async () => {
  const { h, r } = await you({ linked: true });
  await act(() => h.s().openSheet({ kind: 'gunlink' }));
  for (const k of ['gunlink.title', 'gunlink.body', 'gunlink.others', 'gunlink.go'] as const) expect(texts(r.root)).toContain(he(k));
  await go(r.root, 'gunlink-cancel');
  await fallen();
  expect([h.s().sheet, h.s().session?.googleLinked]).toEqual([null, true]);
  await act(() => h.s().openSheet({ kind: 'gunlink' }));
  await go(r.root, 'gunlink-go');
  await flushAll();
  expect([h.s().sheet, h.s().session?.googleLinked, h.s().toast?.key]).toEqual([null, false, 'gunlink.done']);
  expect(row(r.root)!.props.accessibilityLabel).toContain(he('you.google.off'));
});
