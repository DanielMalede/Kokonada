// UI-1107, MB-804 (prototype :490, mailapp :951): the code step offers "open the mail app". It opens the inbox (KokonadaMail,
// N-14), only when the phone says it has one; when it does not the link is not drawn.
import React from 'react';
import { NativeModules, Platform } from 'react-native';
import { accountMount, act, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { EmailScreen } from '../EmailScreen';

const MAIL = 'dana@example.com';
const NM = NativeModules as Record<string, unknown>;
const os = Platform.OS;
beforeEach(() => { (Platform as { OS: string }).OS = 'android'; });
async function codeStep(allowed: boolean, opens: 'ok' | 'throws' = 'ok') {
  const open = jest.fn(async () => { if (opens === 'throws') throw new Error('none'); return true; });
  NM.KokonadaMail = { inboxAvailable: async () => allowed, openInbox: open };
  const h = await accountMount({ emailAccounts: true });
  h.s().openEmail({ mode: 'signup', step: 'code', lockEmail: MAIL });
  const r = await h.mount(<EmailScreen />);
  await flushAll();
  return { r, open };
}
afterEach(() => { delete NM.KokonadaMail; (Platform as { OS: string }).OS = os; });

describe('the mail app link on the code step', () => {
  it('is drawn above the paste line when the phone has an inbox, and a press opens it', async () => {
    const { r, open } = await codeStep(true);
    const all = texts(r.root);
    expect(all.indexOf(t('e.mailapp', 'he'))).toBeGreaterThan(-1);
    expect(all.indexOf(t('e.mailapp', 'he'))).toBeLessThan(all.indexOf(t('e.code.paste', 'he')));
    await press(r.root, t('e.mailapp', 'he'));
    expect(open).toHaveBeenCalledTimes(1);
  });
  it('is not drawn when the phone has no inbox to open', async () => {
    const { r } = await codeStep(false);
    expect(texts(r.root)).not.toContain(t('e.mailapp', 'he'));
    expect(byTestId(r.root, 'mailapp')).toHaveLength(0);
  });
  it('goes away if opening it fails, rather than leaving a button that does nothing', async () => {
    const { r } = await codeStep(true, 'throws');
    await press(r.root, t('e.mailapp', 'he'));
    await act(async () => { await Promise.resolve(); });
    expect(byTestId(r.root, 'mailapp')).toHaveLength(0);
  });
});
