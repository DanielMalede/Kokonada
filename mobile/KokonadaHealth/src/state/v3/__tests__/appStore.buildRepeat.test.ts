// MB-770: a build whose connection dropped is asked for again as the same request (its reqId and body), so a set the
// server already built is sent again (BE-807) and not built, and paid for, twice. A new request goes only when the
// repeat brought no result in time. Over the stateful fake server, which counts its builds.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { GEN_OFF_GRACE_MS, GEN_REPEAT_MS } from '../../../app/params';

type Harness = Awaited<ReturnType<typeof accountHarness>>;
const drop = (srv: FakeServer) => srv.push('disconnect' as never, 'transport close');
const connect = (srv: FakeServer) => srv.push('connect' as never, undefined);
const starts = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload);
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const open: Harness[] = [];

beforeEach(() => jest.useFakeTimers());
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });

/** A build the server took and finished, whose result went to a connection that was gone. */
async function building() {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.srv.dropResult = true;
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await tick();
  expect([h.s().set.phase, h.srv.builds]).toEqual(['building', 1]);
  return h;
}

it('a short drop: the same request again, the set that was built plays, and nothing is built twice', async () => {
  const h = await building();
  drop(h.srv);
  h.srv.dropResult = false;
  connect(h.srv);
  await tick(10);
  const [a, b, ...more] = starts(h.srv);
  expect([b, more]).toEqual([a, []]);
  expect([h.srv.builds, h.s().set.phase, h.s().genReady]).toEqual([1, 'playing', false]);
  await tick(GEN_REPEAT_MS * 2);
  expect([starts(h.srv).length, h.s().set.phase]).toEqual([2, 'playing']);
});

it('a drop past the grace: said as lost, then the same request, and the set waits for the press', async () => {
  const h = await building();
  drop(h.srv);
  await tick(GEN_OFF_GRACE_MS);
  expect(h.s().set.failure).toBe('offline');
  h.srv.dropResult = false;
  connect(h.srv);
  await tick(10);
  const [a, b, ...more] = starts(h.srv);
  expect([b, more]).toEqual([a, []]);
  expect([h.srv.builds, h.s().set.phase, h.s().genReady]).toEqual([1, 'ready', true]);
});

it('the lost request\'s own answer comes late, as "no answer": the repeat goes on', async () => {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  const real = h.srv.socket.emitWithAck;
  let fail!: () => void;
  h.srv.socket.emitWithAck = (event, payload) => {
    h.srv.socket.emitWithAck = real;
    h.srv.log.push({ event, payload }); // it left the phone and reached nobody
    return new Promise((_, reject) => { fail = () => reject(new Error('operation has timed out')); });
  };
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  void h.s().makeSet();
  await tick();
  h.net.set(false);
  expect(h.s().set.failure).toBe('offline');
  h.srv.dropResult = true;
  h.net.set(true);
  await tick();
  fail();
  await tick();
  expect([h.s().set.phase, starts(h.srv).length]).toEqual(['building', 2]);
});

it('the repeat brings nothing in time: one new request, with a new reqId', async () => {
  const h = await building();
  drop(h.srv);
  connect(h.srv);
  await tick(GEN_REPEAT_MS - 100);
  expect([h.s().set.phase, starts(h.srv).length]).toEqual(['building', 2]);
  h.srv.dropResult = false;
  await tick(200);
  const [a, b, c] = starts(h.srv);
  expect(b.reqId).toBe(a.reqId);
  expect(c.reqId).not.toBe(a.reqId);
  expect([starts(h.srv).length, h.srv.builds, h.s().set.phase]).toEqual([3, 2, 'playing']);
});

it('after a long drop the new request that follows still waits for the press', async () => {
  const h = await building();
  drop(h.srv);
  await tick(GEN_OFF_GRACE_MS);
  connect(h.srv);
  await tick(GEN_REPEAT_MS - 100);
  h.srv.dropResult = false;
  await tick(200);
  expect([h.srv.builds, h.s().set.phase, h.s().genReady, h.player.playing]).toEqual([2, 'ready', true, false]);
});

it('a build the server said it could not make is a new request when tried again', async () => {
  const h = await building();
  h.srv.push('playlist_error', { reqId: h.s().set.reqId, reason: 'GENERIC' });
  h.srv.dropResult = false;
  await h.s().retryBuild();
  await tick();
  const [a, b] = starts(h.srv);
  expect(b.reqId).not.toBe(a.reqId);
});

it('other points on the board after a lost build are a new request, with those points', async () => {
  const h = await building();
  drop(h.srv);
  await tick(GEN_OFF_GRACE_MS);
  h.s().go('session');
  h.s().tapPlate({ x: -0.5, y: 0.1 });
  h.srv.dropResult = false;
  connect(h.srv);
  await tick(10);
  await h.s().makeSet();
  await tick();
  const all = starts(h.srv);
  expect(all).toHaveLength(2);
  expect(all[1].reqId).not.toBe(all[0].reqId);
  expect(all[1].taps).toHaveLength(2);
});

it('"try again" pressed twice sends one request', async () => {
  const h = await building();
  h.srv.push('playlist_error', { reqId: h.s().set.reqId, reason: 'GENERIC' });
  void h.s().retryBuild();
  void h.s().retryBuild();
  await tick();
  expect(starts(h.srv)).toHaveLength(2);
});
