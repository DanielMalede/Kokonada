// UI-1154 (prototype L468, mqAcct 'other'): signing in on a phone whose last account left a request that has not gone yet says so, and
// that it goes on its own. The account lane's note (MB-834: the outbox was refused, only a sign-in can send it) says the opposite
// ("sign in to send it"), so the two never show together: the refused one wins, as it is the true one.
import React from 'react';
import { accountMount, act, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../../../../state/v3/__tests__/__fixtures__/fakeServer';
import { t } from '../../../../i18n/v3/t';
import { SignInScreen } from '../SignInScreen';

const OTHER = t('si.prevWaits', 'he');
const NEEDS_LOGIN = t('vault.c.pendingLogin', 'he');
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

type End = (h: Awaited<ReturnType<typeof accountMount>>) => unknown;
/** A withdrawal made with no line (or none), then an end of the session, as the app does them; the state is never written by hand. */
async function signIn(end: End, owes = true) {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountMount({ srv, local: new FakeLocal(), signedIn: 'uA' });
  if (owes) {
    srv.online = false;
    h.s().setOnline(false);
    await h.s().withdrawConsent();
  }
  await act(async () => { await end(h); });
  await flushAll();
  return h.mount(<SignInScreen />);
}

describe('sign-in with a request of the previous account still waiting', () => {
  it('prototype wording, exactly', () => {
    expect(OTHER).toBe('יש בקשה של החשבון הקודם שעוד לא נשלחה. היא תישלח לבד כשהחיבור יחזור, בלי להיכנס אליו.');
  });
  it('a withdrawal that waits in the outbox: the note says it goes on its own', async () => {
    const r = await signIn((h) => h.s().signOut());
    expect(texts(r.root)).toContain(OTHER);
    expect(texts(r.root)).not.toContain(NEEDS_LOGIN);
    expect(host(r.root, 'signin-prev-note')).toHaveLength(1);
  });
  it('a withdrawal the outbox refused: only the note that asks for a sign-in, never the promise that it goes alone', async () => {
    const r = await signIn(async (h) => { await h.s().signOut(); h.outbox.withdrawals('needs_sign_in'); });
    expect(texts(r.root)).toContain(NEEDS_LOGIN);
    expect(texts(r.root)).not.toContain(OTHER);
  });
  it('a withdrawal that needs a sign-in because the session ended: no promise either', async () => {
    const r = await signIn((h) => { h.s().sessionExpired(); h.s().relogin(); });
    expect(texts(r.root)).not.toContain(OTHER);
  });
  it('nothing waits: no note', async () => {
    const r = await signIn((h) => h.s().signOut(), false);
    expect(texts(r.root)).not.toContain(OTHER);
    expect(texts(r.root)).not.toContain(NEEDS_LOGIN);
  });
});
