// MB-709: Android can kill the app during a long pause (a pause stops the service). The pause's end is kept on the
// phone, so the next start ends the set at the time it was due. BE-809: a set the server let expire is ended too, so its
// moment closes and teaches. The timers here are real, so P-11's never fires: only the store's clock moves.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { endKey, setKey } from '../accountKeys';
import { PAUSE_END_MIN } from '../../../app/params';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const LIMIT = PAUSE_END_MIN * 60_000;
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const ends = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload);
const connect = (srv: FakeServer) => srv.push('connect' as never, undefined);
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });

async function playing() {
  const local = new FakeLocal();
  const h = await accountHarness({ local, signedIn: 'uA' });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, local, setId: h.s().set.setId! };
}
/** Android killed the app: nothing of the old store runs again. The next start is `ms` later. */
async function killedThen(h: Harness & { local: FakeLocal }, ms: number, who = 'uA') {
  h.s().dispose();
  const n = await accountHarness({ srv: h.srv, local: h.local, signedIn: who, boot: false, lastExit: 'system' });
  open.push(n);
  n.account.clock = h.account.clock + ms;
  await n.s().boot();
  connect(h.srv);
  await flush();
  return n;
}

describe('MB-709: killed during a pause', () => {
  it('the next start after the limit ends the set at the time it was due, and says nothing of a set that was cut', async () => {
    const h = await playing();
    const at = new Date(h.account.clock + LIMIT).toISOString();
    await h.s().pause();
    const n = await killedThen(h, LIMIT + 5 * 60_000);
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'pause_timeout', at }]);
    expect(h.srv.moments[0].endedAt).toBe(at);
    expect([n.s().orphanSet, n.s().bgKilled, h.local.getItem(endKey('uA')), h.local.getItem(setKey('uA'))]).toEqual([null, null, null, null]);
    n.s().tapPlate({ x: 0.1, y: 0.1 });
    await n.s().makeSet();
    await flush();
    expect(n.s().set.phase).toBe('playing');
  });

  it('a pause from outside (a call) too', async () => {
    const h = await playing();
    await h.player.pause();
    await killedThen(h, LIMIT);
    expect(ends(h.srv).map((e) => e.reason)).toEqual(['pause_timeout']);
  });

  it('started again before the limit: the set is still there to end, and the pause\'s end comes once it is due', async () => {
    const h = await playing();
    await h.s().pause();
    const n = await killedThen(h, LIMIT - 60_000);
    expect([ends(h.srv), n.s().orphanSet]).toEqual([[], h.setId]);
    n.account.clock += 60_000;
    connect(h.srv);
    await flush();
    expect([ends(h.srv).length, n.s().orphanSet]).toEqual([1, null]);
  });

  it('the person ended it from the next start: no second end follows', async () => {
    const h = await playing();
    await h.s().pause();
    const n = await killedThen(h, LIMIT - 60_000);
    await n.s().endOrphan();
    n.account.clock += LIMIT;
    connect(h.srv);
    await flush();
    expect(ends(h.srv).map((e) => e.reason)).toEqual(['user_stopped']);
  });

  it.each(['resume', 'next'] as const)('"%s" ends the pause: a kill later is not taken for a pause that ran out', async (press) => {
    const h = await playing();
    await h.s().pause();
    await h.s()[press]();
    await flush();
    const n = await killedThen(h, LIMIT * 2);
    expect([ends(h.srv), n.s().orphanSet, n.s().bgKilled]).toEqual([[], h.setId, 'system']);
  });

  it('the person ends it during the pause: that end stands, at its own time', async () => {
    const h = await playing();
    await h.s().pause();
    await h.s().endSet('user_stopped');
    await killedThen(h, LIMIT * 2);
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'user_stopped' }]);
  });

  it('it is this account\'s: another person on this phone never sends it', async () => {
    const h = await playing();
    await h.s().pause();
    await killedThen(h, LIMIT * 2, 'uB');
    expect(ends(h.srv)).toEqual([]);
    expect(h.local.getItem(endKey('uA'))).toContain(h.setId);
  });

  it('a reconnect during a pause that is not over sends no end', async () => {
    const h = await playing();
    await h.s().pause();
    connect(h.srv);
    await flush();
    expect([ends(h.srv), h.s().set.phase]).toEqual([[], 'playing']);
  });
});

describe('BE-809: a set the server let expire', () => {
  it('killed while it played, back a day later: the server is told it ended, with no time the phone does not know', async () => {
    const h = await playing();
    h.srv.sets.get(h.setId)!.status = 'ended'; // H-03 of a set whose live state is gone
    const n = await killedThen(h, 24 * 3_600_000);
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'user_stopped' }]);
    expect([n.s().orphanSet, h.local.getItem(setKey('uA')), h.local.getItem(endKey('uA'))]).toEqual([null, null, null]);
  });

  it('the app that lived through it says so too, and the end it could not send stays owed with no time', async () => {
    const h = await playing();
    h.srv.sets.get(h.setId)!.status = 'ended';
    h.srv.endRefuse = 'SERVER_ERROR';
    connect(h.srv);
    await flush();
    expect([h.s().set.phase, h.player.playing]).toEqual(['ended', false]);
    expect(JSON.parse(h.local.getItem(endKey('uA'))!)).toEqual([{ setId: h.setId, reason: 'user_stopped' }]);
    h.srv.endRefuse = null;
    connect(h.srv);
    await flush();
    expect(ends(h.srv).pop()).toEqual({ v: 3, setId: h.setId, reason: 'user_stopped' });
    expect(h.local.getItem(endKey('uA'))).toBeNull();
  });
});
