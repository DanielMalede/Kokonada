// MB-1020 (F-14): the app was killed while a set played. The person who then wants a new set is not shown a failure because of their own
// old one: the press ends it, with the last time it was known to play, and builds the new one on the same waiting page. A set of
// another phone is never ended this way. Over the stateful fake server and player.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { endKey, setKey } from '../accountKeys';

type Harness = Awaited<ReturnType<typeof accountHarness>>;
const SEC = 1_000;
const MIN = 60 * SEC;
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const open: Harness[] = [];
beforeEach(() => jest.useFakeTimers());
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });
const ends = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload as { setId: string; reason: string; at?: string });
const starts = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_start').length;
const point = (h: Harness) => h.s().tapPlate({ x: 0.2, y: 0.3 });
const iso = (h: Harness) => new Date(h.account.clock).toISOString();

/** A set that played to its second song; then the app was killed, and the phone's clock went on. */
async function killed(later = 5 * MIN, o: { before?: (h: Harness) => Promise<void>; forgets?: boolean } = {}) {
  const local = new FakeLocal();
  const a = await accountHarness({ local, signedIn: 'uA' });
  point(a);
  await a.s().makeSet(); await tick(10);
  const old = a.s().set.setId!;
  a.account.clock += 3 * MIN;
  await a.s().next(); await tick(10);
  await o.before?.(a);
  const last = iso(a);
  const len = a.s().set.plan!.setLenMin * MIN;
  a.s().dispose();
  const mark = local.getItem(setKey('uA'))!;
  if (o.forgets) local.removeItem(setKey('uA'));
  const h = await accountHarness({ srv: a.srv, local, signedIn: 'uA', boot: false, lastExit: 'system' });
  open.push(h);
  h.account.clock = a.account.clock + later;
  await h.s().boot(); await tick(10);
  if (o.forgets) local.setItem(setKey('uA'), mark);
  const phases: string[] = [];
  h.store.subscribe((s, was) => { if (s.set.phase !== was.set.phase) phases.push(s.set.phase); });
  return { h, srv: a.srv, local, old, last, len, phases, sent: starts(a.srv) };
}

const presses: Array<[string, (h: Harness) => Promise<void>]> = [
  ['"create set"', async (h) => { point(h); await h.s().makeSet(); }],
  ['"continue the last set"', (h) => h.s().playLastSet()],
];
it.each(presses)('%s: the old set ends at its last known time and the new one plays; no failure on the way', async (_, press) => {
  const w = await killed();
  expect(w.h.s().orphanSet).toBe(w.old);
  const stop = jest.spyOn(w.h.player, 'stop');
  await press(w.h); await tick(10);
  expect(w.phases).toEqual(['building', 'ready', 'playing']);
  expect(ends(w.srv)).toEqual([{ v: 3, setId: w.old, reason: 'user_stopped', at: w.last }]);
  expect([starts(w.srv) - w.sent, w.h.s().orphanSet, stop.mock.calls.length]).toEqual([1, null, 0]); // its music gives way to the new set's own
  expect([w.local.getItem(endKey('uA')), w.local.getItem(setKey('uA'))]).toEqual([null, w.h.s().set.setId]);
});

it('pressed before the phone asked about the old set: the refusal is not shown either', async () => {
  const w = await killed(5 * MIN, { forgets: true });
  expect(w.h.s().orphanSet).toBeNull();
  await presses[0][1](w.h); await tick(10);
  expect(w.phases).toEqual(['building', 'ready', 'playing']);
  expect([ends(w.srv).map((e) => [e.setId, e.at]), starts(w.srv) - w.sent]).toEqual([[[w.old, w.last]], 2]); // the refused one, and its repeat
});

it('however often it is pressed: one end, one set', async () => {
  const w = await killed();
  point(w.h);
  for (let i = 0; i < 4; i += 1) { void w.h.s().makeSet(); void w.h.s().retryBuild(); }
  await tick(MIN);
  expect([ends(w.srv).length, starts(w.srv) - w.sent, w.h.s().set.phase]).toEqual([1, 1, 'playing']);
});

it('the server has ended it already: the new set is built', async () => {
  const w = await killed();
  w.srv.sets.get(w.old)!.status = 'ended';
  w.srv.endRefuse = 'SET_NOT_PLAYING';
  await presses[0][1](w.h); await tick(10);
  expect([w.phases, starts(w.srv) - w.sent, w.h.s().orphanSet]).toEqual([['building', 'ready', 'playing'], 1, null]);
});

it('no server for the end: the page of today, and when the line is back the end goes with its time and the set is built once', async () => {
  const w = await killed();
  const real = w.srv.socket.emitWithAck;
  w.srv.socket.emitWithAck = async () => { throw new Error('socket has been disconnected'); };
  await presses[0][1](w.h);
  w.h.s().setServerDown(true);
  await tick(MIN);
  expect([w.h.s().set.phase, w.h.s().set.failure]).toEqual(['failed', 'offline']);
  w.srv.socket.emitWithAck = real;
  w.srv.push('connect' as never, undefined);
  await tick(SEC);
  expect([w.h.s().set.phase, w.h.s().genReady, starts(w.srv) - w.sent]).toEqual(['ready', true, 1]);
  expect(ends(w.srv).map((e) => e.at)).toEqual([w.last]);
});

it('the server refuses the end for now: the page with its button, and the end is tried again by itself', async () => {
  const w = await killed();
  w.srv.endRefuse = 'RATE_LIMITED';
  await presses[0][1](w.h); await tick(10);
  expect([w.h.s().set.phase, w.h.s().set.failure, w.h.s().orphanSet]).toEqual(['failed', 'already_playing', w.old]);
  w.srv.endRefuse = null;
  await tick(16 * SEC);
  expect([w.h.s().set.phase, w.h.s().orphanSet, w.srv.sets.get(w.old)!.status]).toEqual(['playing', null, 'ended']);
});

it('a set of another phone is never ended by a press', async () => {
  const w = await killed(5 * MIN, { forgets: true });
  w.local.removeItem(setKey('uA')); // this phone knows nothing of it
  await presses[0][1](w.h); await tick(5 * MIN);
  expect([ends(w.srv), w.srv.sets.get(w.old)!.status, w.h.s().set.phase]).toEqual([[], 'playing', 'failed']);
});

it('this phone\'s own old set is over, and another phone\'s plays: that one is left alone', async () => {
  const w = await killed(5 * MIN, { forgets: true });
  w.srv.sets.set('theirs', { ...w.srv.sets.get(w.old)!, momentId: 'mt' });
  w.srv.sets.get(w.old)!.status = 'ended';
  await presses[0][1](w.h); await tick(10);
  expect([w.h.s().set.phase, w.h.s().set.failure, w.srv.sets.get('theirs')!.status, ends(w.srv).some((e) => e.setId === 'theirs')]).toEqual(['failed', 'already_playing', 'playing', false]);
});

describe('at the start, with no press', () => {
  it('older than its own length: ended quietly, at its last known time', async () => {
    const w = await killed(24 * 60 * MIN);
    expect(ends(w.srv)).toEqual([{ v: 3, setId: w.old, reason: 'user_stopped', at: w.last }]);
    expect([w.h.s().orphanSet, w.local.getItem(setKey('uA')), w.h.s().toast, w.h.s().set.phase]).toEqual([null, null, null, 'idle']);
  });

  it('still within its length, or lengthened by a pause: it may be playing, so it is left', async () => {
    const w = await killed(5 * MIN);
    expect([ends(w.srv), w.h.s().orphanSet]).toEqual([[], w.old]);
    const p = await killed(0, { before: async (a) => {
      await a.s().pause();
      a.account.clock += 14 * MIN;
      await a.s().resume(); await tick(10);
      a.account.clock += a.s().set.plan!.setLenMin * MIN - 16 * MIN; // past its length by the clock, not by its music
    } });
    expect([ends(p.srv), p.h.s().orphanSet]).toEqual([[], p.old]);
  });

  it('killed in a pause: the end is the pause\'s beginning', async () => {
    let at = '';
    const w = await killed(5 * MIN, { before: async (a) => { a.account.clock += MIN; at = iso(a); await a.s().pause(); a.account.clock += MIN; } });
    await presses[0][1](w.h); await tick(10);
    expect(ends(w.srv)).toEqual([{ v: 3, setId: w.old, reason: 'user_stopped', at }]);
  });

  it('left for another app in the middle of a song: known until then', async () => {
    let at = '';
    const w = await killed(5 * MIN, { before: async (a) => { a.account.clock += MIN; at = iso(a); a.fg.leave(); a.account.clock += MIN; } });
    await presses[0][1](w.h); await tick(10);
    expect(ends(w.srv).map((e) => e.at)).toEqual([at]);
  });
});

describe('behind the Kokonada lock nothing starts to play by itself (S3-4)', () => {
  const locks = async (h: Harness) => { h.lock.can = 'ok'; await h.s().toggleAppLock(); h.s().setLockAfter('now'); };
  const lock = (h: Harness) => { h.fg.leave(); h.fg.back(); };
  const waits = async (h: Harness) => {
    expect([h.s().locked, h.s().set.phase, h.player.playing]).toEqual([true, 'ready', false]);
    await h.s().confirmDevice('unlock'); await tick(10);
    expect([h.s().screen, h.s().genReady]).toEqual(['genesis', true]);
    h.s().genPlay(); await tick(10);
    expect([h.s().set.phase, h.player.playing]).toEqual(['playing', true]);
  };

  it('the old set\'s end answered after the app was locked: the new set waits for its press', async () => {
    const w = await killed();
    await locks(w.h);
    let answer!: () => void;
    w.srv.holdAck.set('set_end', new Promise<void>((r) => { answer = r; }));
    void presses[0][1](w.h); await tick(10);
    lock(w.h); await tick(10);
    answer(); await tick(10);
    await waits(w.h);
  });

  it('a refused set whose way is free while the lock is up: the same', async () => {
    const w = await killed();
    await locks(w.h);
    w.srv.endRefuse = 'RATE_LIMITED';
    await presses[0][1](w.h); await tick(10);
    lock(w.h);
    w.srv.endRefuse = null;
    await tick(MIN);
    await waits(w.h);
  });
});
