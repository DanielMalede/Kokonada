// The build's waits against what the server really does (net report W-1, W-5 to W-8, W-10; backend biometricHandler.js): a
// new account's build may run 180 s and says WARMING_UP every 30 s; a normal build says nothing between the ack and the set;
// with no music profile yet the server answers LIBRARY_BUILDING and builds nothing; a set waits 15 minutes for the press and
// is then gone. Over the stateful fake server, which counts its builds.
import { accountHarness } from './__fixtures__/accountHarness';
import { genFailOf } from '../genesis';
import {
  BUILD_CEILING_MS, BUILD_WATCHDOG_MS, GEN_ASK_AGAIN_MS, GEN_BUSY_RETRY_MS, GEN_REPEAT_MS, GEN_SLOW_MS, GEN_STEP_2_MS,
} from '../../../app/params';

type H = Awaited<ReturnType<typeof accountHarness>>;
const open: H[] = [];
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); jest.useRealTimers(); });
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const starts = (h: H) => h.srv.log.filter((l) => l.event === 'set_start').map((l) => l.payload);
const warming = (h: H) => h.srv.push('playlist_building', { reqId: h.s().set.reqId, code: 'WARMING_UP' });

async function press(prepare: (h: H) => void = () => undefined): Promise<H> {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  prepare(h);
  h.s().tapPlate({ x: 0.3, y: 0.2 });
  void h.s().makeSet();
  await tick();
  return h;
}
/** The server took the build and works on it: nothing more is said until the test says it. */
const working = () => press((h) => { h.srv.dropResult = true; });
const ready = (h: H, setId?: string) => {
  const reqId = h.s().set.reqId!;
  const [id, held] = [...h.srv.sets.entries()].filter(([, v]) => v.reqId === reqId).pop()!;
  h.srv.push('playlist_ready', { reqId, setId: setId ?? id, plan: held.plan, tracks: [{ id: 't1', uri: 'spotify:track:t1', title: 'Song', artist: 'A' }] });
};

describe('MB-790: the first set of a new account', () => {
  it('while the server says it is warming up the phone waits past 90 s, and the set plays', async () => {
    const h = await working();
    for (let i = 0; i < 3; i += 1) { await tick(30_000); warming(h); }
    await tick(20_000);
    expect(h.s().set.phase).toBe('building');
    ready(h);
    await tick();
    expect([h.s().set.phase, h.s().screen, starts(h).length]).toEqual(['playing', 'playing', 1]);
  });

  it('never past 180 s from the press', async () => {
    const h = await working();
    for (let i = 0; i < 5; i += 1) { await tick(30_000); warming(h); }
    await tick(BUILD_CEILING_MS - 150_000 - 1);
    expect(h.s().set.phase).toBe('building');
    await tick(1);
    expect([h.s().set.phase, h.s().set.failure]).toEqual(['failed', 'timeout']);
  });

  it('a server that says nothing is still given up after 90 s, and another build\'s word does not keep it', async () => {
    const h = await working();
    await tick(BUILD_WATCHDOG_MS - 1);
    h.srv.push('playlist_building', { reqId: h.s().set.reqId! + 7, code: 'WARMING_UP' });
    await tick(1);
    expect([h.s().set.phase, h.s().set.failure]).toEqual(['failed', 'timeout']);
  });

  it('asked for again after a blink: the warming server is still building, so no second build is asked for', async () => {
    const h = await working();
    h.srv.push('disconnect' as never, 'transport close');
    h.srv.push('connect' as never, undefined);
    await tick();
    expect(starts(h)).toHaveLength(2);
    for (let i = 0; i < 3; i += 1) { await tick(30_000); warming(h); }
    expect([starts(h).length, h.s().set.phase]).toEqual([2, 'building']);
    await tick(GEN_REPEAT_MS); // it stopped saying so: the build is gone
    expect(starts(h)).toHaveLength(3);
    expect(starts(h)[2].reqId).not.toBe(starts(h)[0].reqId);
  });

  it('"longer than usual" stays while the server warms up', async () => {
    const h = await working();
    await tick(GEN_STEP_2_MS + GEN_SLOW_MS);
    expect(h.s().genSlow).toBe(true);
    warming(h);
    expect(h.s().genSlow).toBe(true);
  });
});

describe('MB-791: the Spotify link the server cannot use', () => {
  it.each([['TOKEN_REFRESH_FAILED', 'expired'], ['NO_PLAYABLE_PROVIDER', 'not_connected']])('%s: the Spotify failure, and its button leads to connecting again', async (reason, link) => {
    const h = await working();
    h.srv.push('playlist_error', { reqId: h.s().set.reqId, reason });
    expect([h.s().set.failure, h.s().device.spotify]).toEqual(['no_provider', link]);
    await h.s().spotifyWake();
    expect(h.s().sheet).toEqual({ kind: 'spotify' });
    expect([starts(h).length, h.player.connects]).toEqual([1, []]);
  });

  it('GENERIC and EMPTY stay the plain failure', async () => {
    const h = await working();
    h.srv.push('playlist_error', { reqId: h.s().set.reqId, reason: 'EMPTY' });
    expect([h.s().set.failure, h.s().device.spotify]).toEqual(['server', 'unknown']);
  });
});

describe('MB-792: the second step of a build the server says nothing about', () => {
  it('comes with the server\'s ack, and not before the prototype\'s 1.1 s', async () => {
    const h = await working();
    await tick(GEN_STEP_2_MS - 1);
    expect(h.s().set.buildCode).toBeNull();
    await tick(1);
    expect(h.s().set.buildCode).not.toBeNull();
  });

  it('a server that has not answered yet: the first step stays until it does', async () => {
    let release!: () => void;
    const h = await press((x) => { x.srv.dropResult = true; x.srv.holdAck.set('set_start', new Promise<void>((r) => { release = r; })); });
    await tick(GEN_STEP_2_MS * 3);
    expect(h.s().set.buildCode).toBeNull();
    release();
    await tick();
    expect(h.s().set.buildCode).not.toBeNull();
  });

  it('a new press starts from the first step', async () => {
    const h = await working();
    await tick(GEN_STEP_2_MS);
    h.s().backToBoard();
    await h.s().makeSet();
    await tick(GEN_STEP_2_MS - 1);
    expect([h.s().set.phase, h.s().set.buildCode]).toEqual(['building', null]);
  });
});

describe('MB-793: the music profile is not there yet', () => {
  it('the set is asked for again by itself, as a new request, without leaving the build', async () => {
    const h = await press((x) => { x.srv.noProfile = true; });
    const seen: string[] = [];
    h.store.subscribe((s) => { seen.push(s.set.phase); });
    await tick(GEN_ASK_AGAIN_MS - 1);
    expect(starts(h)).toHaveLength(1);
    await tick(1);
    expect(starts(h)).toHaveLength(2);
    h.srv.noProfile = false;
    await tick(GEN_ASK_AGAIN_MS);
    const [a, b, c] = starts(h);
    expect(new Set([a.reqId, b.reqId, c.reqId]).size).toBe(3);
    expect([b.taps, c.taps]).toEqual([a.taps, a.taps]);
    expect([h.srv.builds, h.s().set.phase]).toEqual([1, 'playing']);
    expect(seen).not.toContain('failed');
  });

  it('the asking stops after 180 s from the press, and "longer than usual" is said on the way', async () => {
    const h = await press((x) => { x.srv.noProfile = true; });
    await tick(GEN_STEP_2_MS + GEN_SLOW_MS);
    expect(h.s().genSlow).toBe(true);
    await tick(BUILD_CEILING_MS - GEN_STEP_2_MS - GEN_SLOW_MS);
    expect(genFailOf(h.s())).toEqual({ why: 'timeout' });
    const n = starts(h).length;
    await tick(BUILD_CEILING_MS);
    expect(starts(h)).toHaveLength(n);
  });

  it('back to the board stops it', async () => {
    const h = await press((x) => { x.srv.noProfile = true; });
    h.s().backToBoard();
    await tick(GEN_ASK_AGAIN_MS * 3);
    expect([starts(h).length, h.s().set.phase]).toEqual([1, 'idle']);
  });

  it('a refusal on the way is a refusal: a busy server is waited for', async () => {
    const h = await press((x) => { x.srv.noProfile = true; });
    const real = h.srv.socket.emitWithAck;
    h.srv.socket.emitWithAck = async () => ({ ok: false, code: 'RATE_LIMITED' });
    await tick(GEN_ASK_AGAIN_MS);
    expect(genFailOf(h.s())).toEqual({ why: 'busy' });
    h.srv.socket.emitWithAck = real;
    h.srv.noProfile = false;
    await tick(GEN_BUSY_RETRY_MS[0]);
    expect(h.s().set.phase).toBe('playing');
  });
});

describe('MB-794: a ready set the server no longer holds', () => {
  const waiting = async () => {
    const h = await working();
    h.fg.leave();
    ready(h);
    await tick();
    h.fg.back();
    expect(h.s().genReady).toBe(true);
    h.srv.expirePending();
    h.srv.dropResult = false;
    return h;
  };

  it('the press builds it again from the same source, and it plays', async () => {
    const h = await waiting();
    h.s().genPlay();
    await tick();
    const [a, b, ...more] = starts(h);
    expect([b.from, b.taps, more]).toEqual([a.from, a.taps, []]);
    expect(b.reqId).not.toBe(a.reqId);
    expect([h.s().set.phase, h.s().screen, h.player.playing]).toEqual(['playing', 'playing', true]);
  });

  it('a server that says it again for the new set is a failure, not a loop', async () => {
    const h = await waiting();
    const real = h.srv.socket.emitWithAck.bind(h.srv.socket);
    h.srv.socket.emitWithAck = async (e: string, p: unknown, t: number) => (e === 'set_playing' ? { ok: false, code: 'SET_EXPIRED' } : real(e, p, t));
    h.s().genPlay();
    await tick(1_000);
    expect([starts(h).length, h.s().set.phase, h.s().set.failure, h.player.playing]).toEqual([2, 'failed', 'server', false]);
  });

  it('the person went back to the board meanwhile: nothing is built', async () => {
    const h = await waiting();
    let release!: () => void;
    h.srv.holdAck.set('set_playing', new Promise<void>((r) => { release = r; }));
    h.s().genPlay();
    await tick();
    h.s().backToBoard();
    release();
    await tick(1_000);
    expect([starts(h).length, h.s().screen, h.s().set.phase, h.player.playing]).toEqual([1, 'session', 'idle', false]);
  });
});

describe('W-1, the phone\'s half: a ready of another set under this request', () => {
  it('is not played: the set is asked for again and its own one plays', async () => {
    const h = await working();
    ready(h, 'set-of-the-other-press');
    await tick();
    expect([h.s().set.phase, h.player.playing, h.srv.log.some((l) => l.event === 'set_playing')]).toEqual(['building', false, false]);
    h.srv.dropResult = false;
    await tick(GEN_ASK_AGAIN_MS);
    expect([starts(h).length, h.s().set.phase]).toEqual([2, 'playing']);
  });

  it('its own ready, late, still counts and ends the asking', async () => {
    const h = await working();
    ready(h, 'set-of-the-other-press');
    ready(h);
    await tick(GEN_ASK_AGAIN_MS * 2);
    expect([starts(h).length, h.s().set.phase]).toEqual([1, 'playing']);
  });
});
