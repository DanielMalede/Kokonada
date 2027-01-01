// MB-804 (prototype L490): the note above the mail link after coming back to a code step; it is not there before, nor over an error.
import React from 'react';
import { accountMount, act, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { NativeModules, Platform } from 'react-native';
import { EmailScreen } from '../EmailScreen';

const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; NM.KokonadaMail = { inboxAvailable: async () => true, openInbox: async () => true }; });
afterEach(() => { delete NM.KokonadaMail; (Platform as { OS: string }).OS = os; });

async function back(ms: number) {
  const h = await accountMount({ emailAccounts: true });
  h.s().openEmail({ mode: 'signup' });
  const r = await h.mount(<EmailScreen />);
  await typeInto(r.root, t('e.email', 'he'), 'dana@example.com');
  await typeInto(r.root, t('e.password', 'he'), 'a long sentence to recall');
  await press(r.root, t('e.signup.go', 'he'));
  await flushAll();
  expect(byTestId(r.root, 'email-restored')).toHaveLength(0);
  await act(async () => { h.fg.leave(); h.account.clock += ms; h.fg.back(); });
  return { h, r };
}

it('says the code still holds, for how long, and stands above the link', async () => {
  const { r } = await back(2 * 60_000);
  const all = texts(r.root);
  const at = all.indexOf('חזרת. אפשר להזין את הקוד ששלחנו. הוא בתוקף עוד 8 דקות.');
  expect(at).toBeGreaterThan(-1);
  expect(at).toBeLessThan(all.indexOf(t('e.mailapp', 'he')));
});

it('one minute is said as one', async () => {
  const { r } = await back(9 * 60_000);
  expect(texts(r.root)).toContain(t('e.restore1', 'he'));
});

it('a wrong code: the error alone', async () => {
  const { r } = await back(60_000);
  await typeInto(r.root, t('e.code.label', 'he'), '000000');
  await flushAll();
  expect(byTestId(r.root, 'email-restored')).toHaveLength(0);
});
