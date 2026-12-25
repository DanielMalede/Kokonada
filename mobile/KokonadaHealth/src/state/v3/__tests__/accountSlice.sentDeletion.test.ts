// MB-744 (RA-A17): a queued deletion that the outbox carried out is told to the person as done, also when the app was closed
// then. The refresh of a deleted account is refused like any dead sign-in, so a waiting deletion never raises "your sign-in
// expired": nobody is asked to sign in to an account they deleted.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { deletionKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function queued() {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  h.s().setOnline(false);
  expect(await h.s().deleteAccount()).toBe('queued');
  return { h, local };
}
/** The app is opened again over the same phone: the store and the native outbox are the ones that were left. */
async function reopened(from: Awaited<ReturnType<typeof queued>>) {
  from.h.store.getState().dispose();
  const h = await accountHarness({ signedIn: 'uA', local: from.local, boot: false });
  h.outbox.items = from.h.outbox.items;
  h.outbox.confirmed = from.h.outbox.confirmed;
  await h.s().boot();
  return h;
}

it('carried out while the app was closed: the next start says the account is gone, and queues nothing', async () => {
  const q = await queued();
  q.h.store.getState().dispose();
  q.h.outbox.serverDeleted();
  const h = await reopened(q);
  await tick();
  expect([h.s().screen, h.s().session, h.s().endNote]).toEqual(['age', null, { kind: 'deleted' }]);
  expect([h.outbox.items, h.outbox.forgotten, q.local.getItem(deletionKey('uA'))]).toEqual([[], ['uA'], null]);
});

it('the sign-in is refused before the phone\'s own answer came: no "expired" dialog on the way', async () => {
  const q = await queued();
  q.h.store.getState().dispose();
  q.h.outbox.serverDeleted();
  const h = await reopened(q);
  h.s().sessionExpired();
  expect(h.s().sheet).toBeNull();
  await tick();
  expect([h.s().screen, h.s().sheet, h.s().endNote?.kind]).toEqual(['age', null, 'deleted']);
});

it('carried out while the app is open: said at once', async () => {
  const { h } = await queued();
  h.outbox.serverDeleted();
  await tick();
  expect([h.s().screen, h.s().endNote?.kind]).toEqual(['age', 'deleted']);
});

it('the sign-in is refused and nothing confirms the deletion: "not known", never the dialog', async () => {
  const h = await reopened(await queued());
  h.s().sessionExpired();
  await tick();
  expect([h.s().screen, h.s().sheet, h.s().deletion.phase, h.s().deletion.check]).toEqual(['delpend', null, 'queued', 'unknown']);
});

it('it is then taken back: the account is still there and its sign-in did end, so now the dialog is true', async () => {
  const h = await reopened(await queued());
  h.s().sessionExpired();
  await tick();
  expect(await h.s().cancelDeletion()).toBe('ok');
  expect(h.s().sheet).toEqual({ kind: 'expired' });
});

it('pressing cancel on one that was carried out ends as deleted, never as cancelled', async () => {
  const { h } = await queued();
  h.outbox.items = [];
  h.outbox.confirmed.add('uA'); // carried out, and nobody heard it
  expect(await h.s().cancelDeletion()).toBe('unavailable');
  expect([h.s().screen, h.s().endNote?.kind]).toEqual(['age', 'deleted']);
  expect(h.s().toast?.key).not.toBe('delpend.cancelled');
});
