// MB-820 (RA-A20): the delete dialog of a waiting moment was open while the moment went up. The moment is deleted at the server, and what
// is said is true: never "it did not reach your account".
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { pendingKey } from '../accountKeys';

const tick = async (n = 12) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

/** Saved offline, the dialog opened, and the network came back: the moment went up under the dialog. */
async function wentUpUnderDialog() {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: 'uA', local });
  await tick();
  h.srv.online = false; h.s().setOnline(false);
  h.s().tapPlate({ x: 0.3, y: 0.2 });
  await h.s().saveMoment();
  const [{ clientId }] = h.s().pendingMoments;
  h.s().openSheet({ kind: 'pmoment', clientId });
  h.srv.online = true; h.s().setOnline(true);
  await h.s().flushPending(); await tick();
  expect([h.srv.moments.length, h.s().pendingMoments, h.s().sheet?.kind]).toEqual([1, [], 'pmoment']);
  h.s().clearToast(h.s().toast?.id ?? 0);
  return { h, local, clientId, momentId: h.srv.moments[0].momentId };
}
const deletes = (h: Awaited<ReturnType<typeof wentUpUnderDialog>>['h']) => h.srv.log.filter((l) => l.event.startsWith('DELETE /api/moments')).length;

it('it is deleted at the server and from the archive, and then it is said', async () => {
  const { h, clientId } = await wentUpUnderDialog();
  await h.s().loadMoments();
  h.s().deletePending(clientId);
  expect([h.s().sheet, h.s().moments.items]).toEqual([null, []]);
  await tick();
  expect([h.srv.moments, h.s().pendingDeletes, h.s().offlineSaved, h.s().toast?.key]).toEqual([[], [], [], 'mdel.doneForgot']);
});

it('the server cannot delete it now: it is owed on the phone, and not called deleted there', async () => {
  const { h, local, clientId, momentId } = await wentUpUnderDialog();
  h.srv.failDelete = true;
  h.s().deletePending(clientId); await tick();
  expect(JSON.parse(local.disk.get(pendingKey('uA'))!).deletes).toEqual([{ momentId, forget: true }]);
  expect(h.s().toast?.key).toBe('mdel.notYet');
  h.srv.failDelete = false;
  await h.s().flushPending();
  expect(h.srv.moments).toEqual([]);
});

it('the line is gone again: it goes when it is back', async () => {
  const { h, clientId } = await wentUpUnderDialog();
  h.srv.online = false; h.s().setOnline(false);
  h.s().deletePending(clientId); await tick();
  expect([h.s().toast?.key, h.srv.moments.length]).toEqual(['mdel.offline', 1]);
  h.srv.online = true; h.s().setOnline(true);
  await h.s().flushPending(); await tick();
  expect(h.srv.moments).toEqual([]);
});

it('one press that arrives twice deletes once', async () => {
  const { h, clientId } = await wentUpUnderDialog();
  h.s().deletePending(clientId);
  h.s().deletePending(clientId);
  await tick();
  expect([deletes(h), h.srv.moments]).toEqual([1, []]);
});

it('saved with a connection while the dialog was open: the same', async () => {
  const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
  await tick();
  h.s().tapPlate({ x: 0.3, y: 0.2 });
  const saving = h.s().saveMoment();
  const [{ clientId }] = h.s().pendingMoments;
  h.s().openSheet({ kind: 'pmoment', clientId });
  await saving;
  expect(h.srv.moments).toHaveLength(1);
  h.s().deletePending(clientId); await tick();
  expect([h.srv.moments, h.s().pendingDeletes]).toEqual([[], []]);
});
