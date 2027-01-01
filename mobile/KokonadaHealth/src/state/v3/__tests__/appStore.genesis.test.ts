// The build's screen as the prototype has it (L972-982), on real events and not the demo's fixed waits: a stage that takes
// long says so until it moves on; a build that failed says why (the line dropped, the server is busy, it took too long); a
// set that became ready behind another app waits for the press. Over the stateful fake server and player.
import { accountHarness } from './__fixtures__/accountHarness';
import { genFailOf } from '../genesis';
import { GEN_BUSY_RETRY_MS, GEN_OFF_GRACE_MS, GEN_SLOW_MS, GEN_STEP_2_MS } from '../../../app/params';

type H = Awaited<ReturnType<typeof accountHarness>>;
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
/** A server that took the build and says nothing yet; `say` and `done` are its later words. */
async function building(): Promise<H> {
  const h = await accountHarness({ signedIn: true });
  h.srv.dropResult = true;
  h.s().tapPlate({ x: 0.3, y: 0.2 });
  void h.s().makeSet();
  await tick();
  expect(h.s().set.phase).toBe('building');
  return h;
}
const done = (h: H) => {
  const reqId = h.s().set.reqId!;
  const [setId, held] = [...h.srv.sets.entries()].find(([, v]) => v.reqId === reqId)!;
  h.srv.push('playlist_ready', { reqId, setId, plan: held.plan, tracks: [1, 2].map((i) => ({ id: `t${i}`, uri: `spotify:track:t${i}`, title: `Song ${i}`, artist: 'A' })) });
};
const starts = (h: H) => h.srv.log.filter((l) => l.event === 'set_start').length;

describe('genSlow (L973)', () => {
  it('is said once a stage took longer than the agreed wait, counted again from the second stage, and goes when the set is there', async () => {
    const h = await building();
    await tick(GEN_STEP_2_MS); // the second stage starts, and its wait with it
    await tick(GEN_SLOW_MS - 1);
    expect(h.s().genSlow).toBe(false);
    await tick(1);
    expect(h.s().genSlow).toBe(true);
    done(h);
    await tick();
    expect([h.s().genSlow, h.s().set.phase, h.s().screen]).toEqual([false, 'playing', 'playing']);
  });

  it('leaving the build ends it: "save without music" keeps the points as a moment, and nothing is said later', async () => {
    const h = await building();
    await tick(GEN_STEP_2_MS + GEN_SLOW_MS);
    expect(h.s().genSlow).toBe(true);
    void h.s().saveWithoutMusic();
    await tick(GEN_SLOW_MS * 2);
    expect([h.s().genSlow, h.s().screen, h.srv.moments.length]).toEqual([false, 'session', 1]);
  });
});

describe('genFail (L974-976, L979-980)', () => {
  it('off: the phone lost its connection mid-build; when it is back the set is built by itself and waits for the press', async () => {
    const h = await building();
    h.srv.online = false;
    h.net.set(false);
    expect([genFailOf(h.s()), h.s().set.failure]).toEqual([{ why: 'off' }, 'offline']);
    h.srv.online = true;
    h.srv.dropResult = false;
    h.net.set(true);
    await tick();
    expect([genFailOf(h.s()), h.s().genReady, h.s().screen, h.player.playing]).toEqual([null, true, 'genesis', false]);
    h.s().genPlay();
    await tick();
    expect([h.s().genReady, h.s().set.phase, h.s().screen, h.player.playing]).toEqual([false, 'playing', 'playing', true]);
  });

  it('off: a line that drops for a moment is not a failure; one that stays down past the grace is', async () => {
    const h = await building();
    h.s().setServerDown(true);
    await tick(GEN_OFF_GRACE_MS - 1);
    h.s().setServerDown(false);
    await tick(GEN_OFF_GRACE_MS);
    expect(genFailOf(h.s())).toBeNull();
    h.s().setServerDown(true);
    await tick(GEN_OFF_GRACE_MS);
    expect(genFailOf(h.s())).toEqual({ why: 'off' });
  });

  it('off: the person who went back to the board is not given a set later', async () => {
    const h = await building();
    h.net.set(false);
    h.s().backToBoard();
    const before = starts(h);
    h.srv.dropResult = false;
    h.net.set(true);
    await tick(1_000);
    expect([starts(h) - before, h.s().screen, h.s().set.phase]).toEqual([0, 'session', 'idle']);
  });

  it('busy: the server refused for load; it is tried again by itself after each wait, then it is a plain failure', async () => {
    const h = await accountHarness({ signedIn: true });
    const real = h.srv.socket.emitWithAck.bind(h.srv.socket);
    let refusals = 0;
    h.srv.socket.emitWithAck = async (e: string, p: unknown, t: number) => { if (e !== 'set_start') return real(e, p, t); refusals += 1; return { ok: false, code: 'RATE_LIMITED' }; };
    h.s().tapPlate({ x: 0.3, y: 0.2 });
    void h.s().makeSet();
    await tick();
    expect(genFailOf(h.s())).toEqual({ why: 'busy' });
    for (const wait of GEN_BUSY_RETRY_MS) { const n = refusals; await tick(wait - 1); expect(refusals).toBe(n); await tick(1); expect(refusals).toBe(n + 1); }
    expect(genFailOf(h.s())).toEqual({ why: 'other' });
    await tick(600_000);
    expect(refusals).toBe(1 + GEN_BUSY_RETRY_MS.length);
  });

  // BE-624: the account's budget of builds is spent. The set was taken (ack), so the refusal comes as playlist_error.
  it('busy: a build refused for the account\'s budget ends the wait at once, and the next try by itself plays', async () => {
    const h = await accountHarness({ signedIn: true });
    h.srv.opts.failBuild = 'RATE_LIMITED';
    h.s().tapPlate({ x: 0.3, y: 0.2 });
    void h.s().makeSet();
    await tick();
    expect([genFailOf(h.s()), h.s().set.phase]).toEqual([{ why: 'busy' }, 'failed']);
    h.srv.opts.failBuild = null;
    await tick(GEN_BUSY_RETRY_MS[0]);
    expect([h.s().set.phase, h.player.playing]).toEqual(['playing', true]);
  });

  it('busy: the server took it on its own try, and the music starts', async () => {
    const h = await accountHarness({ signedIn: true });
    const real = h.srv.socket.emitWithAck.bind(h.srv.socket);
    let first = true;
    h.srv.socket.emitWithAck = async (e: string, p: unknown, t: number) => { if (e === 'set_start' && first) { first = false; return { ok: false, code: 'RATE_LIMITED' }; } return real(e, p, t); };
    h.s().tapPlate({ x: 0.3, y: 0.2 });
    void h.s().makeSet();
    await tick();
    await tick(GEN_BUSY_RETRY_MS[0]);
    expect([h.s().set.phase, h.player.playing]).toEqual(['playing', true]);
  });

  it('timeout: the server said it took too long', async () => {
    const h = await building();
    h.srv.push('playlist_error', { reqId: h.s().set.reqId, reason: 'TIMEOUT' });
    expect(genFailOf(h.s())).toEqual({ why: 'timeout' });
  });
});

describe('genReady (L977-981)', () => {
  it('ready behind another app: nothing plays, before or after the way back, until the press', async () => {
    const h = await building();
    h.fg.leave();
    done(h);
    await tick();
    expect([h.s().genReady, h.s().set.phase, h.player.playing]).toEqual([true, 'ready', false]);
    h.fg.back();
    await tick(5_000);
    expect([h.s().screen, h.player.playing, h.srv.log.some((l) => l.event === 'set_playing')]).toEqual(['genesis', false, false]);
    h.s().genPlay();
    h.s().genPlay(); // a second press does nothing
    await tick();
    expect([h.s().set.phase, h.player.playing, h.srv.log.filter((l) => l.event === 'set_playing').length]).toEqual(['playing', true, 1]);
  });

  it('back to the board leaves it, and it never plays', async () => {
    const h = await building();
    h.fg.leave();
    done(h);
    await tick();
    h.fg.back();
    h.s().backToBoard();
    h.s().genPlay();
    await tick(1_000);
    expect([h.s().genReady, h.s().set.phase, h.s().screen, h.player.playing]).toEqual([false, 'idle', 'session', false]);
  });

  it('with the app in front it starts at once, as before', async () => {
    const h = await building();
    h.fg.leave();
    h.fg.back();
    done(h);
    await tick();
    expect([h.s().genReady, h.s().set.phase]).toEqual([false, 'playing']);
  });
});
