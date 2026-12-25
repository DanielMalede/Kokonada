// RA-A11: a deletion queued without a connection is still waited for after an app kill, and its mark goes once it is confirmed.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { deletionKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function queued(local = new FakeLocal()) {
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  h.s().setOnline(false);
  expect(await h.s().deleteAccount()).toBe('queued');
  return { h, local, since: h.s().deletion.since };
}
/** The app is opened again over the same phone; `from`: with the native queue as it was left. */
async function reopened(local: FakeLocal, who = 'uA', from?: Awaited<ReturnType<typeof queued>>['h']) {
  const h = await accountHarness({ signedIn: who, local, boot: false });
  h.lock.can = 'ok';
  if (from) h.outbox.items = from.outbox.items;
  await h.s().boot();
  h.s().go('onb');
  await tick();
  return h;
}

it('the app is killed and opened: the waiting screen, with the day it was asked for, and nothing of the account is read', async () => {
  const { local, since } = await queued();
  const h = await reopened(local);
  expect([h.s().screen, h.s().deletion]).toEqual(['delpend', { phase: 'queued', receipt: null, since, tries: 0, check: 'idle' }]);
  expect(h.srv.log).toEqual([]);
});

it('another account on this phone is not held by it', async () => {
  const { local } = await queued();
  expect((await reopened(local, 'uB')).s().deletion.phase).toBe('idle');
});

it('a deletion the phone refused to queue leaves no mark', async () => {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  h.outbox.allow = false;
  h.s().setOnline(false);
  expect(await h.s().deleteAccount()).toBe('failed');
  expect(local.getItem(deletionKey('uA'))).toBeNull();
});

it('the server says the account is gone: said as the person\'s own deletion, and the mark goes', async () => {
  const { local } = await queued();
  const h = await reopened(local);
  h.s().endedRemotely('account_deleted');
  await tick();
  expect([h.s().screen, h.s().endNote, h.s().remote, local.getItem(deletionKey('uA'))]).toEqual(['age', { kind: 'deleted' }, null, null]);
});

it('"try now" with a connection deletes; a try that fails leaves it queued on the screen and on the phone', async () => {
  const { local, since } = await queued();
  const h = await reopened(local);
  const real = h.account.deleteAccount.bind(h.account);
  h.account.deleteAccount = async () => ({ ok: false, code: 'NETWORK' });
  expect(await h.s().retryDeletion()).toBe('failed');
  expect([h.s().deletion.phase, h.s().deletion.since, local.getItem(deletionKey('uA')) !== null]).toEqual(['queued', since, true]);
  h.account.deleteAccount = real;
  expect(await h.s().retryDeletion()).toBe('done');
  expect([h.s().screen, h.s().endNote, local.getItem(deletionKey('uA'))]).toEqual(['age', { kind: 'deleted' }, null]);
});

it('taken back: the mark goes and the account is read as at any start', async () => {
  const { h: first, local } = await queued();
  const h = await reopened(local, 'uA', first); // the deletion still waits: only then can it be taken back (MB-716)
  expect(await h.s().cancelDeletion()).toBe('ok');
  await tick();
  expect([h.s().screen, h.s().deletion.phase, local.getItem(deletionKey('uA')), h.s().nextPlan !== null]).toEqual(['vault', 'idle', null, true]);
});
