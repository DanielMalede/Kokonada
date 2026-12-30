// MB-486: a set built right after ending one. An end belongs to its own set: its late answer, or none, never touches the
// set that was built meanwhile; and a server that says nothing does not hold the person on a silent playing screen.
// Over the stateful fake server and player.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { END_WAIT_MS } from '../appStore';
import { endKey, setKey } from '../accountKeys';
import { ACK_TIMEOUT_MS } from '../../../app/params';

type Harness = Awaited<ReturnType<typeof accountHarness>>;
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const open: Harness[] = [];
beforeEach(() => jest.useFakeTimers());
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });

const board = async (h: Harness) => { h.s().newSet(); h.s().tapPlate({ x: 0.2, y: 0.3 }); await h.s().makeSet(); await tick(10); };
async function playing() {
  const local = new FakeLocal();
  const h = await accountHarness({ local, signedIn: 'uA' });
  open.push(h);
  await board(h);
  expect(h.s().set.phase).toBe('playing');
  return { ...h, local, first: h.s().set.setId! };
}
/** The next answer to `event`: the server acts, and what it said comes only when released (`lose`: never). */
function holdAnswer(h: Harness, event: string) {
  const real = h.srv.socket.emitWithAck;
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  h.srv.socket.emitWithAck = async (e, payload, ms) => {
    const answer = await real(e, payload, ms);
    if (e === event) { h.srv.socket.emitWithAck = real; await gate; }
    return answer;
  };
  return release;
}
const starts = (h: Harness) => h.srv.log.filter((l) => l.event === 'set_start').length;

it('ended, then built at once: one start reaches the server and the new set plays', async () => {
  const h = await playing();
  await h.s().endSet('user_stopped');
  await h.s().again();
  await tick(10);
  expect([h.s().set.phase, starts(h), h.player.playing]).toEqual(['playing', 2, true]);
  expect(h.s().set.setId).not.toBe(h.first);
});

it.each(['never comes', 'comes late'] as const)('"end" pressed twice and the first answer %s: the set built after it goes on', async (how) => {
  const h = await playing();
  const release = holdAnswer(h, 'set_end');
  void h.s().endSet('user_stopped');
  await tick(100);
  void h.s().endSet('user_stopped');
  await tick(END_WAIT_MS + 10);
  expect(h.s().set.phase).toBe('ended');
  await board(h);
  const next = h.s().set.setId!;
  expect([h.s().set.phase, next === h.first]).toEqual(['playing', false]);
  if (how === 'comes late') release();
  await tick(ACK_TIMEOUT_MS * 2);
  expect([h.s().set.phase, h.s().set.setId, h.player.playing, h.s().player.index]).toEqual(['playing', next, true, 0]);
  expect(h.local.getItem(setKey('uA'))).toContain(next); // the mark by which a killed app still finds it
  // The person is not locked out: that set ends, and one more is built.
  await h.s().endSet('user_stopped');
  await board(h);
  expect([h.s().set.phase, [...h.srv.sets.values()].filter((x) => x.status === 'playing').length]).toEqual(['playing', 1]);
});

it('the server says nothing to the end: the end screen comes within the wait, and its question when the answer does', async () => {
  const h = await playing();
  const release = holdAnswer(h, 'set_end');
  void h.s().endSet('user_stopped');
  await tick(END_WAIT_MS - 100);
  expect([h.s().set.phase, h.player.playing]).toEqual(['playing', false]);
  await tick(200);
  expect([h.s().set.phase, h.s().set.end?.fitAsk]).toEqual(['ended', false]);
  release();
  await tick();
  expect(h.s().set.end?.fitAsk).toBe(true);
  expect(h.local.getItem(setKey('uA'))).toBeNull();
});

it.each(['the board', '"again"'] as const)('two presses of build from %s: one set is built and plays', async (from) => {
  const h = await playing();
  await h.s().endSet('user_stopped');
  const builds = h.srv.builds;
  if (from === 'the board') {
    h.s().newSet();
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    void h.s().makeSet();
    void h.s().makeSet();
  } else {
    void h.s().again();
    void h.s().again();
  }
  await tick(10);
  expect([h.s().set.phase, h.srv.builds - builds, starts(h)]).toEqual(['playing', 1, 2]);
});

it.each(['other_phone', 'session_revoked'] as const)('the server ended it (%s), also while the phone\'s own end waits: the set built after it goes on', async (reason) => {
  const h = await playing();
  holdAnswer(h, 'set_end');
  void h.s().endSet('user_stopped');
  await tick(10);
  h.srv.push('set_ended', { v: 3, setId: h.first, reason });
  expect(h.s().set.phase).toBe('ended');
  await board(h);
  const next = h.s().set.setId;
  await tick(ACK_TIMEOUT_MS * 2);
  expect([h.s().set.phase, h.s().set.setId, next === h.first, h.player.playing, h.s().player.index]).toEqual(['playing', next, false, true, 0]);
});

it('the end was lost and the phone owes it no more: the start is refused at once, the end button is there, and trying again plays', async () => {
  const h = await playing();
  h.srv.socket.emitWithAck = ((real) => async (e: string, p: unknown, ms: number) => {
    h.srv.socket.emitWithAck = real;
    throw new Error(`socket has been disconnected: ${e} ${String(p)} ${ms}`);
  })(h.srv.socket.emitWithAck);
  await h.s().endSet('user_stopped');
  h.local.removeItem(endKey('uA'));
  h.srv.endRefuse = 'RATE_LIMITED'; // MB-1020: else the press ends it by itself
  await h.s().again();
  await tick(10);
  expect([h.s().set.phase, h.s().set.failure, h.s().orphanSet]).toEqual(['failed', 'already_playing', h.first]);
  h.srv.endRefuse = null;
  await h.s().endOrphan();
  await h.s().retryBuild();
  await tick(10);
  expect([h.s().set.phase, h.s().set.setId === h.first]).toEqual(['playing', false]);
});
