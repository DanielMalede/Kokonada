// MB-827: a withdrawal still owed goes to the phone's outbox at every end of the session but the account's own deletion, dated by the
// press; and the page of that end promises it only where the server still takes it from this phone (devices.js eraseTokenCurrent:
// a phone replaced by a new sign-in may still withdraw, one that was signed out by "every other phone" or a password reset may not).
import React from 'react';
import { accountMount, act, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../../../../state/v3/__tests__/__fixtures__/fakeServer';
import { owedKey } from '../../../../state/v3/accountKeys';
import { RemoteScreen } from '../RemoteScreens';
import { AgeScreen } from '../../../P11/v3/AgeScreen';
import { SignInScreen } from '../../../P11/v3/SignInScreen';
import { t } from '../../../../i18n/v3/t';

const PRESS = '2026-12-19T10:00:00.000Z';
const PROMISE = 'ביטול הסכמה שחיכה לחיבור יישלח בכל זאת.';

async function owing(withdraw = true) {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const local = new FakeLocal();
  const h = await accountMount({ srv, local, signedIn: 'uA' });
  if (withdraw) {
    srv.online = false;
    h.s().setOnline(false);
    h.account.clock = Date.parse(PRESS);
    await h.s().withdrawConsent();
    h.account.clock += 3_600_000; // the end comes an hour after the press
  }
  return { ...h, local };
}
const ITEM = { kind: 'consent_withdraw', id: 'wd-gA', accountId: 'uA', grantId: 'gA', clientAt: PRESS };

it.each(['other_phone', 'signed_out_everywhere', 'password_reset', 'email_changed'] as const)('%s: queued once, dated by the press, and still the store\'s own debt', async (reason) => {
  const h = await owing();
  h.s().endedRemotely(reason);
  await flushAll();
  expect([h.outbox.items, h.local.getItem(owedKey('uA')), h.s().screen]).toEqual([[ITEM], 'gA', 'remote']);
});

it('the session is gone with nobody saying why: the same', async () => {
  const h = await owing();
  await h.s().sessionEnded();
  expect([h.outbox.items, h.local.getItem(owedKey('uA')), h.s().screen]).toEqual([[ITEM], 'gA', 'age']);
});

it('the person\'s own sign-out carries the press too, not the time of the sign-out', async () => {
  const h = await owing();
  await h.s().signOut();
  expect(h.outbox.items).toEqual([ITEM]);
});

it('the account was deleted, or nothing is owed: nothing is queued', async () => {
  const gone = await owing();
  gone.s().endedRemotely('account_deleted');
  await flushAll();
  expect(gone.outbox.items).toEqual([]);
  const none = await owing(false);
  none.s().endedRemotely('other_phone');
  await flushAll();
  expect(none.outbox.items).toEqual([]);
});

it.each([
  ['other_phone', true, true], ['email_changed', true, true], ['signed_out_everywhere', true, false], ['password_reset', true, false], ['signed_out_everywhere', false, true],
] as const)('%s with a withdrawal owed %s: the page says it is still sent: %s', async (reason, owes, promised) => {
  const h = await owing(owes);
  h.s().endedRemotely(reason);
  const said = texts((await h.mount(<RemoteScreen />)).root);
  expect(said.includes(PROMISE)).toBe(promised);
  expect(said.includes(t('vault.c.pendingLogin', 'he'))).toBe(!promised);
});

const LOGIN = t('vault.c.pendingLogin', 'he');

describe('the sign-in expired for good (MB-833)', () => {
  it('queued under the dialog, dated by the press; the words ask for a sign-in and promise nothing', async () => {
    const h = await owing();
    h.s().sessionExpired();
    await flushAll();
    expect([h.outbox.items, h.local.getItem(owedKey('uA')), h.s().sheet, h.s().withdrawNeedsLogin]).toEqual([[ITEM], 'gA', { kind: 'expired' }, true]);
  });

  it('the server took it: nothing says any more that a sign-in is needed to send it, nor that the readings were deleted', async () => {
    const h = await owing();
    h.s().sessionExpired();
    await flushAll();
    h.outbox.withdrawals('done');
    expect([h.s().withdrawPending, h.s().withdrawNeedsLogin, h.s().consentRecord, h.s().bgNote, h.local.getItem(owedKey('uA'))]).toEqual([null, false, 'unknown', null, 'gA']);
  });

  it('it was refused: the age check, where "sign in" leads, says a sign-in is needed', async () => {
    const h = await owing();
    h.s().sessionExpired();
    await flushAll();
    h.outbox.withdrawals('needs_sign_in');
    h.s().relogin();
    expect(texts((await h.mount(<AgeScreen />)).root)).toContain(LOGIN);
  });
});

describe('the outbox is refused after the session ended (MB-834)', () => {
  it('replaced by another phone, then signed out by it: the open page takes its promise back', async () => {
    const h = await owing();
    h.s().endedRemotely('other_phone');
    await flushAll();
    const r = await h.mount(<RemoteScreen />);
    expect(texts(r.root)).toContain(PROMISE);
    await act(() => h.outbox.withdrawals('needs_sign_in'));
    expect(texts(r.root)).not.toContain(PROMISE);
    expect(texts(r.root)).toContain(t('remote.out.bodyOwed', 'he'));
  });

  it.each([['the age check', AgeScreen], ['the sign-in', SignInScreen]] as const)('%s says it too, only once it was refused, and until someone signs in', async (_where, Screen) => {
    const h = await owing();
    await h.s().signOut();
    const r = await h.mount(<Screen />);
    expect(texts(r.root)).not.toContain(LOGIN);
    await act(() => h.outbox.withdrawals('needs_sign_in'));
    expect(texts(r.root)).toContain(LOGIN);
    h.account.googleNext = { type: 'signedIn', session: { id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null } };
    h.srv.online = true;
    await act(async () => { h.s().setOnline(true); await h.s().signInGoogle(true); });
    expect([h.s().session?.id, h.s().withdrawRefused]).toEqual(['uB', false]);
  });

  it('an answer about another item changes nothing', async () => {
    const h = await owing();
    h.s().endedRemotely('other_phone');
    await flushAll();
    h.s().withdrawalAnswered('wd-other', 'needs_sign_in');
    expect(h.s().withdrawRefused).toBe(false);
  });
});

it('sent from inside the app an hour later: the server gets the time of the press (MB-835)', async () => {
  const h = await owing();
  h.srv.online = true;
  await act(async () => { h.s().setOnline(true); await h.s().flushPending(); });
  await flushAll();
  const sent = h.srv.log.filter((l) => l.event === 'POST /api/consent/withdraw').map((l) => (l.payload as { body: { clientAt: string } }).body.clientAt);
  expect(sent.length).toBeGreaterThan(0);
  expect([...new Set(sent)]).toEqual([PRESS]);
});
