// MB-441: the store before a sign-in and at its end, over the stateful fakes. Nobody signed in: the boot reads nothing and
// the splash leads to the onboarding or the age check, never to the board. A restored session: the board, no onboarding.
// An end the store did not make runs its teardown once; one it made runs nothing twice.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { createAppStore, ONB_SEEN_KEY } from '../appStore';
import { GEN_OFF_GRACE_MS } from '../../../app/params';

const tick = () => new Promise((r) => setTimeout(r, 0));

it('nobody signed in: the boot sends nothing; the splash leads to the onboarding once, then to the age check', async () => {
  const h = await accountHarness({ boot: false });
  const local = new FakeLocal();
  const store = createAppStore({ ...h.svc, local, signedOut: true });
  const sent = h.srv.log.length;
  await store.getState().boot();
  expect([store.getState().ready, h.srv.log.length - sent, store.getState().serverDown]).toEqual([true, 0, false]);
  store.getState().go('onb');
  expect(store.getState().screen).toBe('onb');
  local.setItem(ONB_SEEN_KEY, '1');
  store.getState().go('onb');
  expect(store.getState().screen).toBe('age');
});

it('a restored session goes from the splash to the board, on a phone with no onboarding mark too', async () => {
  const h = await accountHarness({ boot: false, signedIn: true });
  const store = createAppStore({ ...h.svc, restored: true });
  store.getState().go('onb');
  expect(store.getState().screen).toBe('session');
});

it('a sign-in just made starts where the mount says, with its toast; the app lock still comes first', async () => {
  const h = await accountHarness({ boot: false, signedIn: true });
  const arrived = { screen: 'connect' as const, toast: 'toast.googleIn' as const };
  const s = createAppStore({ ...h.svc, arrived }).getState();
  expect([s.screen, s.toast?.key]).toEqual(['connect', 'toast.googleIn']);
  const local = new FakeLocal();
  local.setItem('pebble.applock.v1', JSON.stringify({ on: true, after: 'now', gone: false }));
  expect(createAppStore({ ...h.svc, local, arrived }).getState().screen).toBe('applock');
});

it('the splash ending does not take away the "expired" dialog', async () => {
  const h = await accountHarness({ signedIn: true });
  h.s().go('splash');
  h.s().sessionExpired();
  h.s().go('session');
  expect([h.s().screen, h.s().sheet]).toEqual(['session', { kind: 'expired' }]);
});

it('an end this store did not make: its services close, the phone is wiped, the entry is up; a second word does nothing', async () => {
  const h = await accountHarness({ signedIn: true });
  h.s().tapPlate({ x: 0.2, y: 0.2 });
  await h.s().sessionEnded();
  expect([h.s().screen, h.s().session, h.s().taps, h.closed.count]).toEqual(['age', null, [], 1]);
  await h.s().sessionEnded();
  expect(h.closed.count).toBe(1);
});

it('its own sign-out ends the session once: the news of it runs no second teardown and opens no dialog', async () => {
  const h = await accountHarness({ signedIn: true });
  const out = h.account.signOut.bind(h.account);
  h.account.signOut = async () => { await out(); void h.s().sessionEnded(); h.s().sessionExpired(); };
  await h.s().signOut();
  expect([h.s().screen, h.s().sheet, h.s().endNote, h.closed.count]).toEqual(['age', null, { kind: 'out' }, 1]);
});

it('the line that closes with the session is not a server that does not answer: the next sign-in goes out', async () => {
  const h = await accountHarness({ signedIn: true });
  h.svc.close = () => { h.closed.count += 1; h.srv.push('disconnect' as never, 'io client disconnect'); };
  h.s().sessionExpired();
  h.s().relogin();
  await tick();
  expect(h.s().serverDown).toBe(false);
  expect(await h.s().signInGoogle(true)).toBe('ok');
});

// closeSession puts serverDown back by itself; what only the guard on the closed line keeps is a build under way: its
// "the connection was lost" clock (RA-A3) never starts for a line this phone closed.
it('the line that closes with the session is not a lost build either', async () => {
  jest.useFakeTimers();
  try {
    const h = await accountHarness({ signedIn: true });
    h.svc.close = () => { h.closed.count += 1; h.srv.push('disconnect' as never, 'io client disconnect'); };
    h.srv.dropResult = true; // the build is still under way
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet();
    await jest.advanceTimersByTimeAsync(0);
    expect(h.s().set.phase).toBe('building');
    h.s().sessionExpired();
    h.s().relogin();
    await jest.advanceTimersByTimeAsync(GEN_OFF_GRACE_MS * 2);
    expect([h.closed.count, h.s().set.phase, h.s().set.failure]).toEqual([1, 'building', null]);
    h.s().dispose();
  } finally {
    jest.useRealTimers();
  }
});

it('a remote end takes the tokens this phone holds with it', async () => {
  const h = await accountHarness({ signedIn: true });
  const ended: string[] = [];
  h.svc.account!.ended = async (r) => { ended.push(r); };
  h.s().endedRemotely('other_phone');
  expect([ended, h.s().screen]).toEqual([['other_phone'], 'remote']);
});

it('the account\'s details arriving later are shown; another account\'s never are', async () => {
  const h = await accountHarness({ signedIn: true });
  h.account.current = { ...h.account.current!, email: 'new@example.com' };
  h.s().refreshSession();
  expect(h.s().session?.email).toBe('new@example.com');
  const previousPhone = { model: 'Pixel 6', platform: 'android' as const, signedOutAt: '2026-12-20T08:00:00.000Z', how: 'replaced' as const };
  h.account.current = { ...h.account.current!, previousPhone };
  h.s().refreshSession();
  expect(h.s().session?.previousPhone).toEqual(previousPhone);
  h.account.current = { ...h.account.current!, id: 'other', previousPhone: { ...previousPhone, model: 'Galaxy S24' } };
  h.s().refreshSession();
  expect([h.s().session?.id, h.s().session?.previousPhone?.model]).toEqual(['u1', 'Pixel 6']);
});

it('a withdrawal stops the health lane on this phone, made here or on another one', async () => {
  const h = await accountHarness({ signedIn: true, boot: false });
  let stops = 0;
  const store = createAppStore({ ...h.svc, stopHealth: async () => { stops += 1; } });
  store.setState({ grantId: 'g1' });
  await store.getState().withdrawConsent();
  expect(stops).toBe(1);
  store.setState({ grantId: 'g2' });
  h.srv.push('consent_withdrawn', { v: 3, grantId: 'g2', at: 'x' });
  expect(stops).toBe(2);
});

it('sign-out clears the shared file', async () => {
  const h = await accountHarness({ signedIn: true });
  h.phone.leftFile = true;
  await h.s().signOut();
  expect(h.phone.leftFile).toBe(false);
});
