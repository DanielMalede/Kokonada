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
  const songs = a.s().tracks.map((t) => t.uri);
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
  return { h, srv: a.srv, local, old, last, songs, phases, sent: starts(a.srv) };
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
  it('nothing is ended by this phone\'s clock, which may have jumped: the set is left for the press, and the start goes on (RA-7, RA-9)', async () => {
    const w = await killed(24 * 60 * MIN);
    expect([ends(w.srv), w.h.s().orphanSet, w.srv.sets.get(w.old)!.status]).toEqual([[], w.old, 'playing']);
    expect(w.h.s().moments.items.map((m) => m.momentId)).toEqual(w.srv.moments.map((m) => m.momentId));
    await presses[0][1](w.h); await tick(10);
    expect(ends(w.srv).map((e) => e.at)).toEqual([w.last]);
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

describe('what the archive then says of the old set', () => {
  const ended = (w: Awaited<ReturnType<typeof killed>>) => w.srv.moments[w.srv.moments.length - 1].endedAt;

  it('its last known time, which the server takes', async () => {
    const w = await killed();
    await presses[0][1](w.h); await tick(10);
    expect(ended(w)).toBe(w.last);
  });

  it('a phone clock behind the server\'s: that time is from before the last boundary, so the server takes its own (accepted)', async () => {
    const w = await killed(5 * MIN, { before: async (a) => { const phone = a.account; a.srv.clock = () => phone.clock + 10 * MIN; await a.s().next(); await tick(10); } });
    const server = w.h.account.clock + 10 * MIN;
    w.srv.clock = () => server;
    await presses[0][1](w.h); await tick(10);
    expect([ends(w.srv)[0].at, ended(w)]).toEqual([w.last, new Date(server).toISOString()]);
  });
});

describe('the old set\'s music under the failure page (RA-6)', () => {
  /** The old set still plays in Spotify; the press ends it on the server, and then the build fails. */
  const fails = async (w: Awaited<ReturnType<typeof killed>>, on: string) => {
    w.h.player.other = on;
    w.h.svc.set.start = (async () => ({ ack: { ok: false, code: 'SERVER_ERROR' } })) as never;
    await presses[0][1](w.h); await tick(10);
    expect([w.h.s().set.phase, w.srv.sets.get(w.old)!.status]).toEqual(['failed', 'ended']);
  };

  /** The press, with the old set's second song on. */
  const fails2 = async (w: Awaited<ReturnType<typeof killed>>) => { w.h.player.other = w.songs[1]; await presses[0][1](w.h); await tick(10); };

  it('it is paused, as no set of ours is on any more', async () => {
    const w = await killed();
    await fails(w, w.songs[1]);
    expect(w.h.player.other).toBeNull();
  });

  it('other music is the person\'s, and is not touched', async () => {
    const w = await killed();
    await fails(w, 'spotify:track:theirs');
    expect(w.h.player.other).toBe('spotify:track:theirs');
  });

  it('the old set was not ended: its music is left alone', async () => {
    const w = await killed();
    w.srv.endRefuse = 'RATE_LIMITED';
    w.h.player.other = w.songs[1];
    await presses[0][1](w.h); await tick(10);
    expect([w.h.s().set.phase, w.h.player.other]).toEqual(['failed', w.songs[1]]);
  });

  it('the app is behind another one when it fails: paused when the person is back at the failure page', async () => {
    const w = await killed();
    w.h.fg.leave();
    await fails(w, w.songs[0]);
    expect(w.h.player.other).toBe(w.songs[0]);
    w.h.fg.back(); await tick(10);
    expect(w.h.player.other).toBeNull();
  });

  it.each([['within the minute', 60 * SEC, true], ['later: the person may have put it on themselves (RA-11)', 60 * SEC + 1, false]] as const)('back at the failure page %s', async (_, ms, paused) => {
    const w = await killed();
    w.h.fg.leave();
    await fails(w, w.songs[0]);
    w.h.lock.clock += ms;
    w.h.fg.back(); await tick(10);
    expect(w.h.player.other).toBe(paused ? null : w.songs[0]);
    w.h.fg.leave(); w.h.fg.back(); await tick(10);
    expect(w.h.player.other).toBe(paused ? null : w.songs[0]);
  });

  it.each([['the app', true], ['the page', false]] as const)('the person leaves %s while the link to Spotify is being opened: nothing is paused (RA-12)', async (_, app) => {
    const w = await killed();
    let open!: () => void;
    w.h.player.quietGate = new Promise<void>((r) => { open = r; });
    await fails(w, w.songs[1]);
    if (app) w.h.fg.leave(); else w.h.s().backToBoard();
    open(); await tick(10);
    expect(w.h.player.other).toBe(w.songs[1]);
    if (!app) return;
    w.h.fg.back(); await tick(10); // back at once: it is the old set's music still
    expect(w.h.player.other).toBeNull();
  });

  it.each(['before', 'after'] as const)('left for the board while the link opens, and a new press fails too, %s the link is open: the old music goes on (RA-14)', async (when) => {
    const w = await killed();
    let open!: () => void;
    w.h.player.quietGate = new Promise<void>((r) => { open = r; });
    await fails(w, w.songs[1]);
    w.h.s().backToBoard();
    if (when === 'after') {
      let answer!: () => void;
      w.h.svc.set.start = (() => new Promise((r) => { answer = () => r({ ack: { ok: false, code: 'SERVER_ERROR' } }); })) as never;
      void w.h.s().makeSet(); await tick(10);
      open(); await tick(10);
      answer(); await tick(10);
    } else {
      await w.h.s().makeSet(); await tick(10);
      open(); await tick(10);
    }
    expect([w.h.s().set.phase, w.h.player.other]).toEqual(['failed', w.songs[1]]);
    w.h.fg.leave(); w.h.fg.back(); await tick(10);
    expect(w.h.player.other).toBe(w.songs[1]);
  });

  it.each([['4 minutes', 4 * MIN, true], ['4 minutes and a millisecond', 4 * MIN + 1, false]] as const)('the build fails %s after the press', async (_, ms, paused) => {
    const w = await killed();
    w.h.player.other = w.songs[1];
    let answer!: () => void;
    w.h.svc.set.start = (() => new Promise((r) => { answer = () => r({ ack: { ok: false, code: 'SERVER_ERROR' } }); })) as never;
    void presses[0][1](w.h); await tick(10);
    w.h.lock.clock += ms;
    answer(); await tick(10);
    expect([w.h.s().set.phase, w.h.player.other]).toEqual(['failed', paused ? null : w.songs[1]]);
  });

  it('the end was refused at the press and taken later, and the build fails then: paused (RA-13)', async () => {
    const w = await killed();
    w.srv.endRefuse = 'RATE_LIMITED';
    await fails2(w);
    expect([w.h.s().set.failure, w.h.player.other]).toEqual(['already_playing', w.songs[1]]);
    w.srv.endRefuse = null;
    w.h.svc.set.start = (async () => ({ ack: { ok: false, code: 'SERVER_ERROR' } })) as never;
    await tick(16 * SEC);
    expect([w.srv.sets.get(w.old)!.status, w.h.s().set.failure, w.h.player.other]).toEqual(['ended', 'server', null]);
  });

  it('the same long after the press: the song may be the person\'s own by now, so it plays on', async () => {
    const w = await killed();
    w.srv.endRefuse = 'RATE_LIMITED';
    await fails2(w);
    w.h.lock.clock += 60 * MIN;
    w.srv.endRefuse = null;
    w.h.svc.set.start = (async () => ({ ack: { ok: false, code: 'SERVER_ERROR' } })) as never;
    await tick(16 * SEC);
    expect([w.h.s().set.failure, w.h.player.other]).toEqual(['server', w.songs[1]]);
  });

  it('a decision: back to the board while the new set is built, the old music goes on, and no later failure pauses it', async () => {
    const w = await killed();
    w.h.player.other = w.songs[1];
    let answer!: () => void;
    w.h.svc.set.start = (() => new Promise((r) => { answer = () => r({ ack: { ok: false, code: 'SERVER_ERROR' } }); })) as never;
    void presses[0][1](w.h); await tick(10);
    w.h.s().backToBoard();
    answer(); await tick(10);
    expect([w.h.s().screen, w.h.player.other]).toEqual(['session', w.songs[1]]);
    w.h.svc.set.start = (async () => ({ ack: { ok: false, code: 'SERVER_ERROR' } })) as never;
    await w.h.s().makeSet(); await tick(10);
    expect([w.h.s().set.phase, w.h.player.other]).toEqual(['failed', w.songs[1]]);
  });

  it('an end of its own set that the person pressed and the server took late pauses nothing', async () => {
    const h = (await killed()).h;
    await presses[0][1](h); await tick(10);
    const songs = h.s().tracks.map((t) => t.uri);
    h.srv.endRefuse = 'RATE_LIMITED';
    await h.s().endSet('user_stopped');
    h.player.other = songs[0];
    h.srv.endRefuse = null;
    h.svc.set.start = (async () => ({ ack: { ok: false, code: 'SERVER_ERROR' } })) as never;
    await h.s().again(); await tick(10);
    expect([h.s().set.phase, h.player.other]).toEqual(['failed', songs[0]]);
  });

  it('a set that plays again later does not pause it a second time', async () => {
    const w = await killed();
    await fails(w, w.songs[1]);
    w.h.player.other = w.songs[1]; // the person put it on again
    w.h.fg.leave(); w.h.fg.back(); await tick(10);
    expect(w.h.player.other).toBe(w.songs[1]);
  });
});
