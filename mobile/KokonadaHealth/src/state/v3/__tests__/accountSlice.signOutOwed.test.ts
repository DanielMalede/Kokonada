// MB-740: a withdrawal still owed at a sign-out goes to the phone's outbox, which sends it with no session; the phone keeps
// the one permission it is sent with only while something waits. MB-742: a sign-out takes from the phone the right to delete
// (BE-824), so it does not happen while a deletion of the account waits: that one goes out first, or is cancelled.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { owedKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function granted() {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  return { h, srv, local };
}
const offline = ({ h, srv }: Awaited<ReturnType<typeof granted>>) => { srv.online = false; h.s().setOnline(false); };

it('owed at the sign-out: queued for its own account and grant before the session ends, and still the store\'s own debt', async () => {
  const e = await granted();
  offline(e);
  await e.h.s().withdrawConsent();
  let atSignOut = -1;
  const real = e.h.account.signOut.bind(e.h.account);
  e.h.account.signOut = async () => { atSignOut = e.h.outbox.items.length; await real(); };
  await e.h.s().signOut();
  expect(e.h.outbox.items).toEqual([expect.objectContaining({ kind: 'consent_withdraw', id: 'wd-gA', accountId: 'uA', grantId: 'gA' })]);
  expect([atSignOut, e.local.getItem(owedKey('uA')), e.h.s().screen]).toEqual([1, 'gA', 'age']);
});

it('the outbox sent it while signed out: the next sign-in settles the debt, and a second sending changes nothing', async () => {
  const e = await granted();
  offline(e);
  await e.h.s().withdrawConsent();
  await e.h.s().signOut();
  e.srv.online = true;
  e.srv.consent.grantId = null; // what the worker's request did
  e.srv.withdrawGrantNotFound = true;
  const again = await accountHarness({ srv: e.srv, local: e.local, signedIn: 'uA' });
  await tick();
  expect([again.s().withdrawPending, e.local.getItem(owedKey('uA'))]).toEqual([null, null]);
});

it('settled on the way out, or never owed: nothing is queued, and the permission leaves the phone', async () => {
  const e = await granted();
  await e.h.s().signOut();
  expect([e.h.outbox.items, e.h.outbox.forgotten]).toEqual([[], ['uA']]);
});

it('an outbox that refuses or throws does not hold the sign-out; the debt waits for the next sign-in', async () => {
  const e = await granted();
  offline(e);
  await e.h.s().withdrawConsent();
  e.h.outbox.enqueue = async () => { throw new Error('keystore'); };
  await e.h.s().signOut();
  expect([e.h.s().screen, e.local.getItem(owedKey('uA'))]).toEqual(['age', 'gA']);
});

it('a deletion that waits in the outbox: no sign-out, the waiting screen stays; once it is cancelled, the sign-out works', async () => {
  const e = await granted();
  e.h.lock.can = 'ok';
  offline(e);
  expect(await e.h.s().deleteAccount()).toBe('queued');
  await e.h.s().signOut();
  expect([e.h.s().screen, e.h.account.signedOut, e.h.outbox.items.length, e.h.outbox.forgotten]).toEqual(['delpend', 0, 1, []]);
  expect(e.h.s().session).not.toBeNull();
  expect(await e.h.s().cancelDeletion()).toBe('ok');
  await e.h.s().signOut();
  expect([e.h.s().screen, e.h.account.signedOut]).toEqual(['age', 1]);
});
