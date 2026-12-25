// SP-10 (MB-594) on the real sheets: ten minutes after the file was made, on a phone with no screen lock, "share" opens the
// password dialog, and only the right password opens Android's share, with the file that waited.
import React from 'react';
import { accountMount, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';

const he = (k: StrKey) => t(k, 'he');
const Blank = () => null;

it('share, the password, then the share', async () => {
  const h = await accountMount({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
  h.lock.can = 'ok';
  h.s().openSheet({ kind: 'exp' });
  const r = await h.mount(<Blank />);
  await press(r.root, he('exp.go'));
  await flushAll();
  expect(texts(r.root)).toContain(he('exp.ready'));
  h.lock.can = 'none_enrolled'; // the phone's lock was taken off since
  h.account.clock += 10 * 60_000;
  await press(r.root, he('exp.share'));
  await flushAll();
  expect(texts(r.root)).toContain(he('expauth.title'));
  await typeInto(r.root, he('expauth.password'), 'not the password');
  await press(r.root, he('expauth.ok'));
  await flushAll();
  expect(texts(r.root)).toContain(he('del.pwWrong'));
  expect(h.phone.exportShared).toEqual([]);
  await typeInto(r.root, he('expauth.password'), h.account.password);
  await press(r.root, he('expauth.ok'));
  await flushAll();
  expect(h.phone.exportShared).toEqual(['export-1']);
  expect(texts(r.root)).toContain(he('exp.ready'));
});
