// MB-726: a pause stops the Android service, so JavaScript timers sleep with the screen off and P-11's end does not fire.
// When the app returns after PAUSE_END_MIN the set ends at once, as if it had ended on time. MB-707: an end that reaches
// the server late says when it happened. The timers here are real, so P-11's never fires: only the store's clock moves.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { endKey } from '../accountKeys';
import { PAUSE_END_MIN } from '../../../app/params';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const LIMIT = PAUSE_END_MIN * 60_000;
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const ends = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload);
const connect = (srv: FakeServer) => srv.push('connect' as never, undefined);
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });

async function playing(local = new FakeLocal()) {
  const h = await accountHarness({ local, signedIn: 'uA' });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, local, setId: h.s().set.setId! };
}
/** Paused, the screen went off, and `ms` passed with every timer asleep. */
async function away(h: Harness, ms: number) {
  const due = new Date(h.account.clock + LIMIT).toISOString();
  await h.s().pause();
  h.fg.leave();
  h.account.clock += ms;
  return due;
}

describe('MB-726: back after a pause longer than PAUSE_END_MIN', () => {
  it('the set ends at once, at the time it was due, with no music, no toast and the note of a long pause', async () => {
    const h = await playing();
    const at = await away(h, LIMIT + 40 * 60_000);
    const toast = h.s().toast;
    h.fg.back();
    await flush();
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'pause_timeout', at }]);
    expect(h.srv.moments[0].endedAt).toBe(at);
    expect([h.s().set.phase, h.player.playing, h.player.resumes, h.s().toast]).toEqual(['ended', false, 0, toast]);
    expect([h.s().playIssue, h.s().extKind]).toEqual(['ext', 'long']);
  });

  it('back a second before the limit: nothing ends, and the music goes on when asked', async () => {
    const h = await playing();
    await away(h, LIMIT - 1000);
    h.fg.back();
    await h.s().resume();
    await flush();
    expect([ends(h.srv), h.s().set.phase, h.player.playing]).toEqual([[], 'playing', true]);
  });

  it('a set that plays is never ended by the time away', async () => {
    const h = await playing();
    h.fg.leave();
    h.account.clock += LIMIT * 4;
    h.fg.back();
    await flush();
    expect([ends(h.srv), h.s().set.phase]).toEqual([[], 'playing']);
  });

  it('a pause that came from outside (a call) ends the same way', async () => {
    const h = await playing();
    const at = new Date(h.account.clock + LIMIT).toISOString();
    await h.player.pause();
    h.fg.leave();
    h.account.clock += LIMIT * 2;
    h.fg.back();
    await flush();
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'pause_timeout', at }]);
  });

  it.each(['resume', 'next', 'previous'] as const)('"%s" that comes before the return was told: not a second of music, no toast', async (press) => {
    const h = await playing();
    await away(h, LIMIT + 1);
    const heard: boolean[] = [];
    h.player.subscribe((p) => { heard.push(p.playing); });
    const toast = h.s().toast;
    await h.s()[press]();
    await flush();
    expect([h.s().set.phase, heard.includes(true), h.player.resumes, h.s().toast]).toEqual(['ended', false, 0, toast]);
  });

  it('a pause that ended with its set says nothing about the next one', async () => {
    const h = await playing();
    await h.s().pause();
    h.srv.sets.get(h.setId)!.status = 'ended';
    h.srv.push('set_ended', { v: 3, setId: h.setId, reason: 'other_phone' });
    await flush();
    h.s().newSet();
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet();
    await flush();
    expect(h.s().set.phase).toBe('playing');
    h.account.clock += LIMIT * 2;
    h.fg.leave();
    h.fg.back();
    await flush();
    expect([ends(h.srv), h.s().set.phase]).toEqual([[], 'playing']);
  });

  it('MB-708: paused here and played again from the headphones: the pause is over, and the set is not ended', async () => {
    const h = await playing();
    await h.s().pause();
    h.fg.leave();
    await h.player.resume(); // Spotify's own play, not this app's
    expect(h.srv.log.filter((l) => l.event === 'set_playback').map((l) => l.payload.state)).toEqual(['paused', 'playing']);
    h.account.clock += LIMIT * 2;
    h.fg.back();
    await flush();
    expect([ends(h.srv), h.s().set.phase, h.player.playing]).toEqual([[], 'playing', true]);
  });

  it('the line coming back first ends it too, and nothing says the set is paused', async () => {
    const h = await playing();
    const at = await away(h, LIMIT + 1);
    const told = h.srv.log.filter((l) => l.event === 'set_playback').length;
    connect(h.srv);
    await flush();
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'pause_timeout', at }]);
    expect(h.srv.log.filter((l) => l.event === 'set_playback')).toHaveLength(told);
  });

  it('back with no line: the end is owed with its own time', async () => {
    const h = await playing();
    const at = await away(h, LIMIT + 1);
    h.srv.online = false;
    h.fg.back();
    await flush();
    expect(h.s().set.phase).toBe('ended');
    h.srv.online = true;
    h.account.clock += 3 * 3_600_000;
    connect(h.srv);
    await flush();
    expect(ends(h.srv).pop()).toEqual({ v: 3, setId: h.setId, reason: 'pause_timeout', at });
    expect(h.srv.moments[0].endedAt).toBe(at);
  });
});

describe('MB-707: an owed end says when it happened', () => {
  it('the person ended it with no line; two hours later the server hears the time of the press', async () => {
    const h = await playing();
    const pressed = new Date(h.account.clock).toISOString();
    h.srv.online = false;
    await h.s().endSet('user_stopped');
    h.srv.online = true;
    h.account.clock += 2 * 3_600_000;
    connect(h.srv);
    await flush();
    expect(ends(h.srv).pop()).toEqual({ v: 3, setId: h.setId, reason: 'user_stopped', at: pressed });
    expect(h.local.getItem(endKey('uA'))).toBeNull();
  });

  it('MB-839: with no connection the set is over on this phone at once, and the server hears of it later', async () => {
    const h = await playing();
    const pressed = new Date(h.account.clock).toISOString();
    h.s().setOnline(false);
    h.svc.set.end = (() => new Promise(() => undefined)) as typeof h.svc.set.end; // no answer comes
    await h.s().endSet('user_stopped');
    expect([h.s().set.phase, h.player.playing, h.s().player.index]).toEqual(['ended', false, -1]);
    expect(JSON.parse(h.local.getItem(endKey('uA'))!)).toEqual([{ setId: h.setId, reason: 'user_stopped', at: pressed }]);
  });

  it('MB-839: a server that does not answer is no reason to wait either', async () => {
    const h = await playing();
    h.srv.push('disconnect' as never, 'transport close' as never);
    h.svc.set.end = (() => new Promise(() => undefined)) as typeof h.svc.set.end;
    await h.s().endSet('user_stopped');
    expect(h.s().set.phase).toBe('ended');
  });

  it('an end sent at once carries no time: the server\'s own clock is the better one', async () => {
    const h = await playing();
    await h.s().endSet('user_stopped');
    expect(ends(h.srv)).toEqual([{ v: 3, setId: h.setId, reason: 'user_stopped' }]);
  });

  it('an end kept by the version before this one has no time and is still sent', async () => {
    const local = new FakeLocal();
    local.setItem(endKey('uA'), JSON.stringify([{ setId: 'old', reason: 'completed' }]));
    const h = await accountHarness({ local, signedIn: 'uA' });
    open.push(h);
    connect(h.srv);
    await flush();
    expect(ends(h.srv)).toEqual([{ v: 3, setId: 'old', reason: 'completed' }]);
  });
});
