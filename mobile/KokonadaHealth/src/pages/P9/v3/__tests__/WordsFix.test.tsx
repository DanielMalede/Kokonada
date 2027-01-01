// UI-1134, the words audit on the account sheets and the vault: no sentence about a mail that is never sent (W-02), and the support
// dialog says what is true while the address is not set (W-03).
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { dayText, todayText } from '../../../../i18n/v3/format';
import { VaultScreen } from '../VaultScreen';
import { DelPendScreen } from '../DelPendScreen';
import { LockPreviewScreen } from '../LockScreens';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };
const Blank = () => null;

describe('W-02: mail sentences only where mail can be sent (EMAIL_ACCOUNTS_ENABLED, the app\'s one switch)', () => {
  it('the export sheet says nothing about a mail while email is off', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.intro'));
    expect(texts(r.root)).not.toContain(he('exp.mail'));
  });

  it('the export sheet says it when email is on', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn(GOOGLE);
    h.s().openSheet({ kind: 'exp' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('exp.mail'));
  });

  it('a new phone: no "code sent by email" note and no "signing in sends an email" line while email is off', async () => {
    const h = await accountMount();
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    const r = await h.mount(<VaultScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'vault-newphone')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('vault.phone.mail'));
    expect(texts(r.root)).not.toContain('קוד שנשלח למייל');
  });

  it('a new phone with email on: the note and the line are drawn', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    const r = await h.mount(<VaultScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'vault-newphone' && typeof n.type === 'string')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('vault.phone.mail'));
  });
});

describe('W-03: the support dialog while the address is a placeholder', () => {
  it('says the address is not set, never "there is no email app here"', async () => {
    const h = await accountMount();
    h.s().openSheet({ kind: 'nomail' });
    const r = await h.mount(<Blank />);
    expect(texts(r.root)).toContain(he('nomail.unset'));
    expect(texts(r.root)).not.toContain(he('nomail.title'));
  });
});

describe('W-09 and W-10 on a screen: the count and the date of the deletion that waits', () => {
  const queued = (tries: number, since: string | null) => ({ phase: 'queued' as const, receipt: null, since, tries, check: 'idle' as const });

  it('one try: "פעם אחת", with the day isolated and no seconds', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: queued(1, '2026-12-01T10:00:00Z'), screen: 'delpend' }));
    const r = await h.mount(<DelPendScreen />);
    expect(texts(r.root)).toContain(he('delpend.tries', { n: 1, since: dayText('2026-12-01T10:00:00Z', 'he') }));
    expect(texts(r.root)).toContain('ניסינו פעם אחת מאז');
    expect(texts(r.root)).not.toContain('1 פעמים');
  });

  it('two tries: the dual; four: the number', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: queued(2, '2026-12-01T10:00:00Z'), screen: 'delpend' }));
    const r = await h.mount(<DelPendScreen />);
    expect(texts(r.root)).toContain('ניסינו פעמיים מאז');
    await act(() => h.store.setState({ deletion: queued(4, '2026-12-01T10:00:00Z') }));
    expect(texts(r.root)).toContain('ניסינו 4 פעמים מאז');
  });

  it('no day known: the sentence without "since", never "מאז ."', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: queued(3, null), screen: 'delpend' }));
    const r = await h.mount(<DelPendScreen />);
    expect(texts(r.root)).toContain(he('delpend.triesNoSince', { n: 3 }));
    expect(texts(r.root)).not.toContain('מאז .');
  });
});

describe('W-13: the lock preview shows today\'s date, not a fixed example day', () => {
  it('the line under the back bar is today, in the app\'s language', async () => {
    const h = await accountMount();
    const r = await h.mount(<LockPreviewScreen />);
    expect(texts(r.root)).toContain(todayText('he'));
  });
});
