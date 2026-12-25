// MB-706: a steer press whose answer was lost may have moved the line already. The same press again, on the same song,
// is the same request (its reqId), so the server answers the first one again and the line moves once.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const steers = (srv: FakeServer) => srv.log.filter((l) => l.event === 'steer_set').map((l) => l.payload as { dir: string; reqId: string });
const open: Array<Awaited<ReturnType<typeof accountHarness>>> = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });

async function playing() {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, setId: h.s().set.setId! };
}
/** The server acts on the next packet and its answer never reaches the phone. */
function loseAnswer(srv: FakeServer) {
  const real = srv.socket.emitWithAck;
  srv.socket.emitWithAck = async (event, payload, timeoutMs) => {
    srv.socket.emitWithAck = real;
    await real(event, payload, timeoutMs);
    throw new Error('operation has timed out');
  };
}

describe('MB-706: a steer whose answer was lost', () => {
  it('pressed again on the same song: one move of the line, and the person sees it taken', async () => {
    const h = await playing();
    loseAnswer(h.srv);
    await h.s().steer(-1);
    expect(h.s().set.steer.waiting).toBeNull();
    await h.s().steer(-1);
    const [a, b] = steers(h.srv);
    expect(b.reqId).toBe(a.reqId);
    expect(h.srv.sets.get(h.setId)!.cum).toBeCloseTo(-0.08);
    expect(h.s().set.steer.waiting).toBe(-1);
  });

  it('on the next song it is a new press', async () => {
    const h = await playing();
    loseAnswer(h.srv);
    await h.s().steer(-1);
    await h.s().next();
    await h.s().steer(-1);
    const [a, b] = steers(h.srv);
    expect(b.reqId).not.toBe(a.reqId);
  });

  it('the other direction is a new press, and after its answer so is the first one', async () => {
    const h = await playing();
    loseAnswer(h.srv);
    await h.s().steer(-1);
    await h.s().steer(1);
    await h.s().steer(-1);
    expect(steers(h.srv).map((p) => p.dir)).toEqual(['softer', 'livelier', 'softer']);
    expect(new Set(steers(h.srv).map((p) => p.reqId)).size).toBe(3);
  });
});
