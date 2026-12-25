// MB-777: what the password and the address change answered after the mailed code is on their sheets (they stay mounted under it).
import React from 'react';
import { accountMount, act, byTestId, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';

/** The code sheet's confirm button: its words are the act's now, and a sheet under it may use the same ones, so it is found by its own id. */
const confirmCode = (root: any) => act(async () => { byTestId(root, 'stepup-ok')[0].props.onPress(); });

const he = (k: StrKey) => t(k, 'he');
const Blank = () => null;

async function onNewPhone(kind: 'pwchg' | 'emchg') {
  const h = await accountMount({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
  h.s().openSheet({ kind });
  return { h, r: await h.mount(<Blank />) };
}

it('the address: after the code the sheet asks for the code sent to the new address, and does not start over', async () => {
  const { h, r } = await onNewPhone('emchg');
  await typeInto(r.root, he('emchg.curPw'), h.account.password);
  await typeInto(r.root, he('emchg.new'), 'new@example.com');
  await press(r.root, he('emchg.send'));
  await flushAll();
  await typeInto(r.root, he('su.code'), h.account.lastStepUpCode('email'));
  await confirmCode(r.root);
  await flushAll();
  expect(h.s().sheet).toEqual({ kind: 'emchg' });
  expect(texts(r.root)).toContain(he('emchg.sent2'));
});

it('the password: a wrong current one is said after the code', async () => {
  const { h, r } = await onNewPhone('pwchg');
  await typeInto(r.root, he('pwchg.current'), 'not the password');
  await typeInto(r.root, he('pwchg.new'), 'a brand new sentence');
  await press(r.root, he('pwchg.go'));
  await flushAll();
  await typeInto(r.root, he('su.code'), h.account.lastStepUpCode('password'));
  await confirmCode(r.root);
  await flushAll();
  expect(h.s().sheet).toEqual({ kind: 'pwchg' });
  expect(texts(r.root)).toContain(he('pwchg.err.wrong'));
});
