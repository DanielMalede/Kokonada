// UI-1154 (prototype L468, mqAcct 'other'): signing in on a phone whose last account left a request that has not gone yet says so, and
// that it goes on its own. The account lane's note (MB-834: the outbox was refused, only a sign-in can send it) says the opposite
// ("sign in to send it"), so the two never show together: the refused one wins, as it is the true one.
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { SignInScreen } from '../SignInScreen';

const OTHER = t('si.prevWaits', 'he');
const NEEDS_LOGIN = t('vault.c.pendingLogin', 'he');
const host = (root: any, id: string) => root.findAll((n: any) => n.props.testID === id && typeof n.type === 'string');

async function signIn(state: Record<string, unknown>) {
  const h = await accountMount();
  await act(() => h.store.setState(state as never));
  return h.mount(<SignInScreen />);
}

describe('sign-in with a request of the previous account still waiting', () => {
  it('prototype wording, exactly', () => {
    expect(OTHER).toBe('יש בקשה של החשבון הקודם שעוד לא נשלחה. היא תישלח לבד כשהחיבור יחזור, בלי להיכנס אליו.');
  });
  it('a withdrawal that waits in the outbox: the note says it goes on its own', async () => {
    const r = await signIn({ withdrawPending: 'g1', withdrawRefused: false, withdrawNeedsLogin: false });
    expect(texts(r.root)).toContain(OTHER);
    expect(texts(r.root)).not.toContain(NEEDS_LOGIN);
    expect(host(r.root, 'signin-prev-note')).toHaveLength(1);
  });
  it('a withdrawal the outbox refused: only the note that asks for a sign-in, never the promise that it goes alone', async () => {
    const r = await signIn({ withdrawPending: 'g1', withdrawRefused: true });
    expect(texts(r.root)).toContain(NEEDS_LOGIN);
    expect(texts(r.root)).not.toContain(OTHER);
  });
  it('a withdrawal that needs a sign-in because the session ended: no promise either', async () => {
    const r = await signIn({ withdrawPending: 'g1', withdrawRefused: false, withdrawNeedsLogin: true });
    expect(texts(r.root)).not.toContain(OTHER);
  });
  it('nothing waits: no note', async () => {
    const r = await signIn({ withdrawPending: null });
    expect(texts(r.root)).not.toContain(OTHER);
    expect(texts(r.root)).not.toContain(NEEDS_LOGIN);
  });
});
