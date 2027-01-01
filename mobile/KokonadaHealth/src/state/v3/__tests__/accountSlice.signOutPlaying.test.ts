// MB-838: a person who signs out (or deletes the account) while a set plays ends it: the music stops, the server hears of it while there is
// still a session, and what it did not take is owed and goes before the next set, which it would refuse otherwise.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { endKey, setKey } from '../accountKeys';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);

async function press(h: Awaited<ReturnType<typeof accountHarness>>) {
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  void h.s().makeSet();
  await run(100);
}
async function playing() {
  const srv = new FakeServer();
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  await press(h);
  expect(h.s().set.phase).toBe('playing');
  return { h, srv, local, setId: h.s().set.setId!, stop: jest.spyOn(h.player, 'stop') };
}
const owed = (local: FakeLocal) => JSON.parse(local.getItem(endKey('uA')) ?? '[]') as Array<{ setId: string }>;
/** The same account signs in on this phone again and presses. */
async function nextPress(e: Awaited<ReturnType<typeof playing>>) {
  e.h.s().dispose();
  const again = await accountHarness({ srv: e.srv, local: e.local, signedIn: 'uA' });
  await press(again);
  return again.s().set;
}

it('the server ends the set before the session goes, nothing is owed, and the next press plays', async () => {
  const e = await playing();
  let atSignOut = '';
  const real = e.h.account.signOut.bind(e.h.account);
  e.h.account.signOut = async () => { atSignOut = e.srv.sets.get(e.setId)!.status; await real(); };
  void e.h.s().signOut();
  await run(100);
  expect([atSignOut, e.stop.mock.calls.length > 0, e.h.s().screen]).toEqual(['ended', true, 'age']);
  expect([owed(e.local), e.local.getItem(setKey('uA'))]).toEqual([[], null]);
  const next = await nextPress(e);
  expect([next.phase, next.setId !== e.setId]).toEqual(['playing', true]);
});

it('a server that does not answer the end holds the sign-out two seconds, and the end stays owed', async () => {
  const e = await playing();
  e.srv.holdAck.set('set_end', new Promise(() => undefined));
  void e.h.s().signOut();
  await run(1_900);
  expect([e.stop.mock.calls.length > 0, e.h.account.signedOut]).toEqual([true, 0]);
  await run(300);
  expect([e.h.s().screen, e.h.account.signedOut, owed(e.local).map((x) => x.setId)]).toEqual(['age', 1, [e.setId]]);
});

it('no network: out at once, the music stops, and the owed end goes before the next set', async () => {
  const e = await playing();
  e.srv.online = false;
  e.h.s().setOnline(false);
  void e.h.s().signOut();
  await run(50);
  expect([e.h.s().screen, e.stop.mock.calls.length > 0, owed(e.local).map((x) => x.setId)]).toEqual(['age', true, [e.setId]]);
  expect(e.srv.sets.get(e.setId)!.status).toBe('playing');
  e.srv.online = true;
  const next = await nextPress(e);
  expect([next.phase, next.setId !== e.setId, e.srv.sets.get(e.setId)!.status, owed(e.local)]).toEqual(['playing', true, 'ended', []]);
});

it('no set plays: the sign-out sends no end', async () => {
  const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
  void h.s().signOut();
  await run(100);
  expect([h.s().screen, h.srv.log.filter((l) => l.event === 'set_end')]).toEqual(['age', []]);
});

it.each([[true, 'sent'], [false, 'queued']] as const)('deleting the account, online %s: the music stops behind the waiting screen (%s)', async (online, phase) => {
  const e = await playing();
  e.h.lock.can = 'ok';
  e.h.account.deletionCompletes = false;
  if (!online) { e.srv.online = false; e.h.s().setOnline(false); }
  void e.h.s().deleteAccount();
  await run(100);
  expect([e.h.s().deletion.phase, e.h.s().screen, e.stop.mock.calls.length > 0, e.h.s().set.phase]).toEqual([phase, 'delpend', true, 'ended']);
  expect(owed(e.local).map((x) => x.setId)).toEqual(online ? [] : [e.setId]);
});

it('an account that is gone leaves no owed end on the phone', async () => {
  const e = await playing();
  e.h.lock.can = 'ok';
  e.srv.holdAck.set('set_end', new Promise(() => undefined));
  void e.h.s().deleteAccount();
  await run(3_000);
  expect([e.h.s().endNote?.kind, e.stop.mock.calls.length > 0, e.local.getItem(endKey('uA'))]).toEqual(['deleted', true, null]);
});
