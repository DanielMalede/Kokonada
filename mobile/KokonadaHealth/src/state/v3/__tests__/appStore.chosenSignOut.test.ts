// MB-717 (the prototype decides, L931): a sign-out the person confirms deletes the moments that never went up from this
// phone, and they are never sent. What is owed (deletions, forgotten facts, a withdrawal) stays for its account, and every
// end the person did not choose keeps the moments too.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { owedKey, pendingKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 8; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const notes = (srv: FakeServer) => srv.log.filter((l) => l.event === 'POST /api/moments');
const onPhone = (local: FakeLocal) => JSON.parse(local.getItem(pendingKey('uA')) ?? 'null');
const OWED = { moments: [], deletes: [{ momentId: 'm-old', forget: true }], forgets: [] };

async function owing() {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  srv.online = false;
  h.s().setOnline(false);
  await h.s().withdrawConsent();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().saveMoment();
  await h.s().deleteMoment('m-old', { forget: true });
  expect(onPhone(local).moments).toHaveLength(1);
  return { srv, local, h };
}
type H = Awaited<ReturnType<typeof owing>>['h'];

it('a chosen sign-out offline: the moment is gone from the phone and is never sent; the deletion and the withdrawal are', async () => {
  const { srv, local, h } = await owing();
  await h.s().signOut();
  expect(onPhone(local)).toEqual(OWED);
  expect(local.getItem(owedKey('uA'))).toBe('gA');
  srv.online = true;
  const again = await accountHarness({ srv, local, signedIn: 'uA' });
  await tick();
  expect([notes(srv).length, again.s().pendingMoments]).toEqual([0, []]);
  expect(srv.consent.grantId).toBeNull();
  expect(srv.log.filter((l) => l.event === 'DELETE /api/moments/m-old?forget=true')).toHaveLength(1);
});

it('with a connection too: what the dialog said will not go up does not go up on the way out', async () => {
  const { srv, h } = await owing();
  srv.online = true;
  h.store.setState({ online: true });
  await h.s().signOut();
  await tick();
  expect(notes(srv)).toEqual([]);
  expect(srv.log.filter((l) => l.event.startsWith('DELETE /api/moments'))).toHaveLength(1);
});

it('one that left for the server and got no answer may be there: its deletion is owed instead (MB-737)', async () => {
  const { local, h } = await owing();
  h.store.setState((s) => ({ pendingMoments: s.pendingMoments.map((m) => ({ ...m, sent: true as const })) }));
  const { clientId } = h.s().pendingMoments[0];
  await h.s().signOut();
  expect(onPhone(local).moments).toEqual([]);
  expect(onPhone(local).deletes).toEqual([{ momentId: 'm-old', forget: true }, expect.objectContaining({ momentId: clientId, forget: true, note: expect.any(String) })]);
});

it('a start that has not read the phone yet: the moment goes, and the owed deletion is not lost with it', async () => {
  const { srv, local, h } = await owing();
  h.store.getState().dispose();
  const again = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  await again.s().signOut();
  expect(onPhone(local)).toEqual(OWED);
});

it.each<[string, (h: H) => unknown]>([
  ['an expired sign-in', (h) => h.s().relogin()],
  ['another phone', (h) => h.s().endedRemotely('other_phone')],
  ['a session that ended by itself', (h) => h.s().sessionEnded()],
])('%s is not a choice: the moments stay for their account', async (_l, end) => {
  const { local, h } = await owing();
  await end(h);
  await tick();
  expect(onPhone(local).moments).toHaveLength(1);
});
