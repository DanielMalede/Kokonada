// D-16 (MB-854). A withdrawal made offline, then the person's own sign-out: the sign-in screen says it goes on its own, until the
// phone's outbox had an answer. Every state is reached by the real flow, the restart included.
import React from 'react';
import { accountMount, act, flushAll } from '../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../app/ui/__tests__/__fixtures__/rt';
import { AppProvider } from '../app/AppContext';
import { render } from '../app/ui/__tests__/__fixtures__/rt';
import { FakeLocal } from '../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../state/v3/__tests__/__fixtures__/fakeServer';
import { OWED_LEFT_KEY } from '../state/v3/accountKeys';
import { createAppStore } from '../state/v3/appStore';
import { SignInScreen } from '../pages/P11/v3/SignInScreen';
import { t } from '../i18n/v3/t';

const ALONE = t('si.prevWaits', 'he');
const LOGIN = t('vault.c.pendingLogin', 'he');

async function owing() {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountMount({ srv, local: new FakeLocal(), signedIn: 'uA' });
  srv.online = false;
  h.s().setOnline(false);
  await h.s().withdrawConsent();
  return h;
}
type H = Awaited<ReturnType<typeof owing>>;
/** The app is closed and opened again with nobody signed in: a new store over the same phone (its disk and its outbox). */
async function restarted(h: H) {
  h.s().dispose();
  h.account.current = null; // the session is over on this phone
  const store = createAppStore({ ...h.svc, signedOut: true });
  await store.getState().boot();
  await flushAll();
  const r = await render(<AppProvider store={store}><SignInScreen /></AppProvider>);
  return { store, r };
}

it('says the request goes on its own after a real sign-out, and stops once it was sent', async () => {
  const h = await owing();
  await h.s().signOut();
  expect(h.outbox.items).toHaveLength(1);
  const r = await h.mount(<SignInScreen />);
  expect(texts(r.root)).toContain(ALONE);
  await act(() => h.outbox.withdrawals('done'));
  expect(texts(r.root)).not.toContain(ALONE);
  expect(texts(r.root)).not.toContain(LOGIN);
});

it('refused: the promise goes, and the screen asks for a sign-in instead', async () => {
  const h = await owing();
  await h.s().signOut();
  const r = await h.mount(<SignInScreen />);
  await act(() => h.outbox.withdrawals('needs_sign_in'));
  expect(texts(r.root)).not.toContain(ALONE);
  expect(texts(r.root)).toContain(LOGIN);
});

it('the outbox did not take it: nothing is promised', async () => {
  const h = await owing();
  h.outbox.allow = false;
  await h.s().signOut();
  expect(texts((await h.mount(<SignInScreen />)).root)).not.toContain(ALONE);
});

it('after a restart while signed out it still says so, and hears the answer', async () => {
  const h = await owing();
  await h.s().signOut();
  const { store, r } = await restarted(h);
  expect(texts(r.root)).toContain(ALONE);
  await act(() => h.outbox.withdrawals('done'));
  expect(texts(r.root)).not.toContain(ALONE);
  store.getState().dispose();
});

it.each([['done', false], ['needs_sign_in', true]] as const)('answered "%s" while the app was closed: the next start promises nothing', async (answer, asks) => {
  const h = await owing();
  await h.s().signOut();
  h.s().dispose();
  h.account.current = null; // the session is over on this phone
  h.outbox.withdrawals(answer);
  const { store, r } = await restarted(h);
  expect(texts(r.root)).not.toContain(ALONE);
  expect(texts(r.root).includes(LOGIN)).toBe(asks);
  expect(h.svc.local!.getItem(OWED_LEFT_KEY) === null).toBe(!asks); // MB-860: the record goes with the request it names
  store.getState().dispose();
});

it('the outbox could not be read at the start: nothing is promised, and the record waits for a start that can (MB-860)', async () => {
  const h = await owing();
  await h.s().signOut();
  h.outbox.unread = true;
  const first = await restarted(h);
  expect(texts(first.r.root)).not.toContain(ALONE);
  first.store.getState().dispose();
  h.outbox.unread = false;
  const { store, r } = await restarted(h);
  expect(texts(r.root)).toContain(ALONE);
  store.getState().dispose();
});

it('someone signed in: the next signed-out screen says nothing of the older request', async () => {
  const h = await owing();
  await h.s().signOut();
  h.account.googleNext = { type: 'signedIn', session: { id: 'uB', kind: 'google', email: 'b@example.com', newPhoneUntil: null } };
  h.srv.online = true;
  await act(async () => { h.s().setOnline(true); await h.s().signInGoogle(true); });
  expect(h.s().withdrawQueued).toBe(false);
  await act(() => h.s().signOut());
  expect(texts((await h.mount(<SignInScreen />)).root)).not.toContain(ALONE);
});

// These ends stop this phone's right to send (devices.js eraseTokenCurrent), and an expired sign-in may be one of them (MB-833).
it.each(['signed_out_everywhere', 'password_reset', 'expired'] as const)('%s: no promise, then or after a restart', async (end) => {
  const h = await owing();
  if (end === 'expired') { h.s().sessionExpired(); await flushAll(); h.s().relogin(); } else { h.s().endedRemotely(end); await flushAll(); h.s().leaveRemote(); }
  expect(h.outbox.items).toHaveLength(1);
  expect(texts((await h.mount(<SignInScreen />)).root)).not.toContain(ALONE);
  const { store, r } = await restarted(h);
  expect(texts(r.root)).not.toContain(ALONE);
  store.getState().dispose();
});
