// MB-1010: "אי אפשר לבנות את הסט כרגע. ננסה שוב לבד עוד מעט" is also what a build says that met a set still playing for this account
// (SET_ALREADY_PLAYING), and nothing ever tried again: only a busy server was asked again. Over the stateful fake server and player.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { endKey, setKey } from '../accountKeys';

type Harness = Awaited<ReturnType<typeof accountHarness>>;
const SEC = 1_000;
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const open: Harness[] = [];
beforeEach(() => jest.useFakeTimers());
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });
const starts = (h: Harness) => h.srv.log.filter((l) => l.event === 'set_start').length;
const board = async (h: Harness) => { h.s().newSet(); h.s().tapPlate({ x: 0.2, y: 0.3 }); await h.s().makeSet(); await tick(10); };

/** A set this phone left playing on the server, and a new one refused because of it. `known`: the phone holds its mark. */
async function refused(known = true) {
  const local = new FakeLocal();
  const h = await accountHarness({ local, signedIn: 'uA' });
  open.push(h);
  await board(h);
  const first = h.s().set.setId!;
  h.srv.socket.emitWithAck = ((real) => async (_e: string, _p: unknown, _ms: number) => {
    h.srv.socket.emitWithAck = real;
    throw new Error('socket has been disconnected');
  })(h.srv.socket.emitWithAck);
  await h.s().endSet('user_stopped');
  local.removeItem(endKey('uA'));
  if (!known) local.removeItem(setKey('uA'));
  await board(h);
  expect([h.s().set.phase, h.s().set.failure, h.s().orphanSet]).toEqual(['failed', 'already_playing', known ? first : null]);
  const over = () => { h.srv.sets.get(first)!.status = 'ended'; };
  return { ...h, h, first, over, sent: starts(h) };
}

it('"end the other set": the new one is built by itself, once, also when "try again" is pressed at the same moment', async () => {
  const w = await refused();
  await w.s().endOrphan();
  void w.s().retryBuild();
  await tick(60 * SEC);
  expect([w.s().set.phase, starts(w.h) - w.sent]).toEqual(['playing', 1]);
});

it('"end the other set" alone is enough: no second press', async () => {
  const w = await refused();
  await w.s().endOrphan();
  await tick(10);
  expect([w.s().set.phase, starts(w.h) - w.sent]).toEqual(['playing', 1]);
});

it('the other set ends by itself: the page notices, and asks once', async () => {
  const w = await refused();
  await tick(5 * SEC);
  w.over();
  await tick(15 * SEC);
  expect([w.s().set.phase, starts(w.h) - w.sent, w.s().orphanSet]).toEqual(['playing', 1, null]);
});

it('while the other set plays, the page stands still: nothing is asked for, for ten minutes', async () => {
  const w = await refused();
  await tick(600 * SEC);
  expect([w.s().set.phase, w.s().set.failure, w.s().orphanSet, starts(w.h) - w.sent]).toEqual(['failed', 'already_playing', w.first, 0]);
  w.over();
  await tick(61 * SEC);
  expect([w.s().set.phase, starts(w.h) - w.sent]).toEqual(['playing', 1]);
});

it('the server is away meanwhile: nothing is sent; when the line is back, it is asked once', async () => {
  const w = await refused();
  w.s().setServerDown(true);
  w.over();
  await tick(180 * SEC);
  expect([w.s().set.phase, starts(w.h) - w.sent]).toEqual(['failed', 0]);
  w.s().setServerDown(false);
  await tick(SEC);
  expect([w.s().set.phase, starts(w.h) - w.sent, w.s().serverDown]).toEqual(['playing', 1, false]);
});

it('on another page nothing starts by itself', async () => {
  const w = await refused();
  w.s().backToBoard();
  w.over();
  w.s().setServerDown(true);
  w.s().setServerDown(false);
  await tick(600 * SEC);
  expect([w.s().screen, starts(w.h) - w.sent]).toEqual(['session', 0]);
});

it('a set this phone knows nothing of (another phone\'s): asked again as a busy server is, then the words stop promising', async () => {
  const w = await refused(false);
  await tick(200 * SEC);
  expect([w.s().set.phase, w.s().set.failure, starts(w.h) - w.sent]).toEqual(['failed', 'server', 2]);
});

it('a set that failed because the server went away is asked for once when it is back, and waits for the press', async () => {
  const h = await accountHarness({ local: new FakeLocal(), signedIn: 'uA' });
  open.push(h);
  h.srv.socket.emitWithAck = ((real) => async (_e: string, _p: unknown, _ms: number) => {
    h.srv.socket.emitWithAck = real;
    throw new Error('socket has been disconnected');
  })(h.srv.socket.emitWithAck);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  h.s().setServerDown(true);
  await tick(90 * SEC);
  expect([h.s().set.phase, h.s().set.failure, starts(h)]).toEqual(['failed', 'offline', 0]);
  h.s().setServerDown(false);
  h.s().setServerDown(false);
  await tick(60 * SEC);
  expect([h.s().set.phase, h.s().genReady, starts(h)]).toEqual(['ready', true, 1]);
});
