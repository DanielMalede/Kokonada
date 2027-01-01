// MB-716: "ביטול המחיקה" says "cancelled" only when the deletion certainly never left this phone. The server has no way
// to take a deletion back (H-47 deletes at once), so for anything else the screen says that it is not known.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { deletionKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
const view = (h: H) => [h.s().screen, h.s().deletion.phase, h.s().deletion.check];
const NOT_KNOWN = ['delpend', 'queued', 'unknown'];

async function queued(local = new FakeLocal()) {
  const h = await accountHarness({ signedIn: 'uA', local });
  h.lock.can = 'ok';
  h.s().setOnline(false);
  expect(await h.s().deleteAccount()).toBe('queued');
  return { h, local };
}

it('still waiting: taken out of the queue by its own id, and said in the prototype\'s words', async () => {
  const { h, local } = await queued();
  expect(await h.s().cancelDeletion()).toBe('ok');
  expect([h.outbox.items, view(h), local.getItem(deletionKey('uA'))]).toEqual([[], ['vault', 'idle', 'idle'], null]);
  expect(h.s().toast?.key).toBe('delpend.cancelled');
});

it('its request is out: not cancelled, the mark stays, and nothing says it was', async () => {
  const { h, local } = await queued();
  h.outbox.sending();
  expect(await h.s().cancelDeletion()).toBe('unavailable');
  expect(view(h)).toEqual(NOT_KNOWN);
  expect(h.s().toast?.key).not.toBe('delpend.cancelled');
  expect(local.getItem(deletionKey('uA'))).not.toBeNull();
});

it('it is not in the queue at the next start (it may have gone out): queueing it again is no proof that it waited', async () => {
  const { h, local } = await queued();
  h.store.getState().dispose();
  const again = await accountHarness({ signedIn: 'uA', local });
  await tick();
  expect(again.outbox.items).toHaveLength(1);
  expect(await again.s().cancelDeletion()).toBe('unavailable');
  expect(view(again)).toEqual(NOT_KNOWN);
});

it('"try now" got no answer: it may have arrived, also after a restart; a try that was refused changes nothing', async () => {
  const { h, local } = await queued();
  h.s().setOnline(true);
  h.account.deleteAccount = async () => ({ ok: false, code: 'RATE_LIMITED' });
  await h.s().retryDeletion();
  expect(JSON.parse(local.getItem(deletionKey('uA'))!).tried).toBeUndefined();
  h.account.deleteAccount = async () => ({ ok: false, code: 'NETWORK' });
  await h.s().retryDeletion();
  expect(await h.s().cancelDeletion()).toBe('unavailable');
  expect(view(h)).toEqual(NOT_KNOWN);
  h.store.getState().dispose();
  const again = await accountHarness({ signedIn: 'uA', local });
  await tick();
  expect(await again.s().cancelDeletion()).toBe('unavailable');
});

it('the phone cannot answer: not cancelled', async () => {
  const { h } = await queued();
  h.outbox.cancel = async () => { throw new Error('module host gone'); };
  expect(await h.s().cancelDeletion()).toBe('unavailable');
  expect(view(h)).toEqual(NOT_KNOWN);
});

it('a queueing that is still on its way does not bring back what was cancelled', async () => {
  const { h } = await queued();
  const real = h.outbox.enqueue.bind(h.outbox);
  let go: () => void = () => undefined;
  const held = new Promise<void>((r) => { go = r; });
  h.outbox.enqueue = async (item) => { await held; return real(item); };
  void h.s().requeueDeletion();
  await tick();
  const cancelled = h.s().cancelDeletion();
  await tick();
  go();
  expect(await cancelled).toBe('ok');
  await tick();
  expect(h.outbox.items).toEqual([]);
});
