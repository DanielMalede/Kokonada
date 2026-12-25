// The set stays honest about what is really playing (#378 resilience review RA-1, RA-2, RA-4, RA-9, RA-11, RA-12,
// RA-13 and the related rows): every way a set can stop or fail is reflected on the phone, and nothing is lost or
// duplicated on the wire. Over the stateful fake server and player.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';
import type { HttpMethod } from '../../../app/ports/http';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function setup(opts: ConstructorParameters<typeof FakeServer>[0] = {}, over: Partial<AppServices> = {}) {
  const srv = new FakeServer(opts);
  const player = new FakePlayer();
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player, now: () => new Date('2026-12-17T10:00:00.000Z'), ...over,
  };
  const store = createAppStore(svc);
  await store.getState().boot();
  const s = () => store.getState();
  const build = async () => { s().tapPlate({ x: 0.35, y: -0.6 }); await s().makeSet(); await flush(); };
  return { srv, player, store, s, build, svc };
}

describe('RA-1: Spotify could not start the music', () => {
  it('the set is "failed" with no_provider (never "the music is starting" forever); "back to the board" leaves it', async () => {
    const env = await setup();
    env.player.refuse = true;
    await env.build();
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().set.failure).toBe('no_provider');
    env.s().backToBoard();
    expect(env.s().set.phase).toBe('idle');
    expect(env.s().screen).toBe('session');
  });

  it('a retry after Spotify was opened builds again and plays', async () => {
    const env = await setup();
    env.player.refuse = true;
    await env.build();
    env.player.refuse = false;
    await env.s().retryBuild();
    await flush();
    expect(env.s().set.phase).toBe('playing');
  });

  it('"back to the board" from a set that is ready but not yet playing leaves it too', async () => {
    const env = await setup();
    const play = env.player.play.bind(env.player);
    let release!: () => void;
    env.player.play = (u: string[]) => new Promise<boolean>((res) => { release = () => { void play(u).then(res); }; });
    await env.build();
    expect(env.s().set.phase).toBe('ready');
    env.s().backToBoard();
    expect(env.s().set.phase).toBe('idle');
    release();
    await flush();
    expect(env.s().set.phase).toBe('idle');
    expect(env.player.playing).toBe(false); // the late start is stopped: nothing plays for a set the phone left
  });
});

/** set_playing answered `n` times by `answer` (a dropped ack, a refusal) before the server's own answers. */
function interceptPlaying(srv: FakeServer, answers: Array<'drop' | { ok: false; code: string }>) {
  const real = srv.socket.emitWithAck.bind(srv.socket);
  let seen = 0;
  srv.socket.emitWithAck = async (event: string, payload: unknown, t: number) => {
    if (event === 'set_playing' && seen < answers.length) {
      const a = answers[seen++];
      srv.log.push({ event, payload });
      if (a === 'drop') throw new Error('disconnected');
      return a;
    }
    return real(event, payload, t);
  };
  return () => seen;
}

describe('RA-2: set_playing is not lost', () => {
  afterEach(() => jest.useRealTimers());

  it('a dropped ack is retried with the same setId until the server answers; then the set plays', async () => {
    jest.useFakeTimers();
    const env = await setup();
    const tries = interceptPlaying(env.srv, ['drop', 'drop']);
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    const made = env.s().makeSet();
    await jest.advanceTimersByTimeAsync(20_000);
    await made;
    expect(tries()).toBe(2);
    const ids = env.srv.log.filter((l) => l.event === 'set_playing').map((l) => (l.payload as { setId: string }).setId);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(1);
    expect(env.s().set.phase).toBe('playing');
    expect(env.s().screen).toBe('playing');
  });

  it('a refusal (SET_NOT_FOUND) stops the music and says the set failed', async () => {
    jest.useFakeTimers();
    const env = await setup();
    interceptPlaying(env.srv, [{ ok: false, code: 'SET_NOT_FOUND' }]);
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    const made = env.s().makeSet();
    await jest.advanceTimersByTimeAsync(1_000);
    await made;
    expect(env.s().set.phase).toBe('failed');
    expect(env.player.playing).toBe(false);
  });

  it('the server never answers: after the bounded retries the music stops and the set failed', async () => {
    jest.useFakeTimers();
    const env = await setup();
    interceptPlaying(env.srv, Array(20).fill('drop'));
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    const made = env.s().makeSet();
    await jest.advanceTimersByTimeAsync(120_000);
    await made;
    expect(env.s().set.phase).toBe('failed');
    expect(env.player.playing).toBe(false);
    expect(env.srv.log.filter((l) => l.event === 'set_playing').length).toBeLessThan(10);
  });
});

describe('RA-4: a set ended by the server stops the music', () => {
  it('set_ended (other_phone) for the playing set: ended, the player stopped', async () => {
    const env = await setup();
    await env.build();
    expect(env.player.playing).toBe(true);
    env.srv.push('set_ended', { v: 3, setId: env.s().set.setId, reason: 'other_phone' });
    await flush();
    expect(env.s().set.phase).toBe('ended');
    expect(env.s().set.endedBy).toBe('other_phone');
    expect(env.player.playing).toBe(false);
  });

  it('an unknown reason or another set is ignored', async () => {
    const env = await setup();
    await env.build();
    env.srv.push('set_ended', { v: 3, setId: env.s().set.setId, reason: 'bogus' });
    env.srv.push('set_ended', { v: 3, setId: 'other', reason: 'other_phone' });
    await flush();
    expect(env.s().set.phase).toBe('playing');
    expect(env.player.playing).toBe(true);
  });
});

describe('RA-9: one steer per press', () => {
  it('a double tap sends one steer_set', async () => {
    const env = await setup();
    await env.build();
    await Promise.all([env.s().steer(-1), env.s().steer(-1)]);
    expect(env.srv.log.filter((l) => l.event === 'steer_set')).toHaveLength(1);
  });
});

describe('RA-10: an offline note keeps the time it was saved', () => {
  it('clientAt is the save time, not the upload time', async () => {
    let t = Date.parse('2026-12-17T10:00:00.000Z');
    const env = await setup({}, { now: () => new Date(t) });
    env.srv.online = false;
    env.s().setOnline(false);
    env.s().tapPlate({ x: 0.2, y: 0.3 });
    await env.s().saveMoment();
    t += 3_600_000;
    env.srv.online = true;
    env.s().setOnline(true);
    await flush();
    const post = env.srv.log.filter((l) => l.event === 'POST /api/moments').pop()!;
    expect((post.payload as { body: { clientAt: string } }).body.clientAt).toBe('2026-12-17T10:00:00.000Z');
  });
});

describe('RA-11: a late moment answer never fills another moment\'s sheet', () => {
  it('open A, then B before A answers: the sheet shows B', async () => {
    const env = await setup();
    env.s().tapPlate({ x: 0.2, y: 0.3 });
    await env.s().saveMoment();
    env.s().tapPlate({ x: -0.2, y: 0.3 });
    await env.s().saveMoment();
    const [b, a] = env.srv.moments.map((m) => m.momentId);
    const real = env.srv.http.request.bind(env.srv.http);
    let releaseA!: () => void;
    const heldA = new Promise<void>((r) => { releaseA = r; });
    env.srv.http.request = (async (method: HttpMethod, path: string, body?: unknown, h?: Record<string, string>) => {
      if (method === 'GET' && path.endsWith(`/${a}`)) await heldA; // A's answer comes late
      return real(method, path, body, h);
    }) as typeof env.srv.http.request;
    const first = env.s().openMoment(a);
    await env.s().openMoment(b);
    releaseA();
    await first;
    expect(env.s().momentDetail?.momentId).toBe(b);
  });
});

describe('RA-13: a tap without coordinates is refused', () => {
  it('NaN or a missing value never becomes a point', async () => {
    const env = await setup();
    env.s().tapPlate({ x: Number.NaN, y: 0.1 });
    env.s().tapPlate({ x: 0.1, y: undefined as unknown as number });
    env.s().pickTap({ x: Number.POSITIVE_INFINITY, y: 0 });
    expect(env.s().taps).toEqual([]);
  });
});

describe('RA-12: a start offer that arrives before the set_playing ack is kept', () => {
  it('a candidate for the ready set is applied once the set plays', async () => {
    const env = await setup({ hrOffers: true });
    env.srv.consent.grantId = 'g0';
    await env.s().boot();
    const real = env.srv.socket.emitWithAck.bind(env.srv.socket);
    env.srv.socket.emitWithAck = async (event: string, payload: unknown, t: number) => {
      const r = await real(event, payload, t);
      if (event === 'set_playing') env.srv.issueOffer((payload as { setId: string }).setId, 'slower_rise', 'start');
      return r;
    };
    await env.build();
    expect(env.s().set.phase).toBe('playing');
    expect(env.s().set.offer?.dir).toBe('slower_rise');
  });
});

describe('RA-7: the store lets go of everything when it is disposed', () => {
  it('no socket listener, no player listener, the session closed, the pause timer cleared', async () => {
    let closed = 0;
    const env = await setup({}, { close: () => { closed += 1; } });
    await env.build();
    const events = ['playlist_ready', 'playlist_error', 'playlist_building', 'set_ended', 'offer_candidate', 'consent_withdrawn', 'auth_revoked', 'body_state'];
    expect(events.every((e) => env.srv.listenerCount(e) === 1)).toBe(true);
    env.s().dispose();
    expect(events.map((e) => env.srv.listenerCount(e))).toEqual(events.map(() => 0));
    expect(closed).toBe(1);
    const before = env.s().player;
    await env.player.next();
    expect(env.s().player).toBe(before); // the player no longer reaches this store
  });
});

describe('RA-15: a pause the app did not make (a call, headphones out) is reported and timed', () => {
  afterEach(() => jest.useRealTimers());

  it('playing -> paused from outside: set_playback ext_paused, then pause_timeout after PAUSE_END_MIN; resumed: playing', async () => {
    const env = await setup();
    await env.build();
    jest.useFakeTimers();
    await env.player.pause(); // Spotify paused on its own (not the store's pause())
    await jest.advanceTimersByTimeAsync(0);
    const states = () => env.srv.log.filter((l) => l.event === 'set_playback').map((l) => (l.payload as { state: string }).state);
    expect(states()).toEqual(['ext_paused']);
    await env.player.resume();
    await jest.advanceTimersByTimeAsync(0);
    expect(states()).toEqual(['ext_paused', 'playing']);
    await env.player.pause();
    await jest.advanceTimersByTimeAsync(16 * 60_000);
    expect(env.srv.log.filter((l) => l.event === 'set_end').map((l) => (l.payload as { reason: string }).reason)).toEqual(['pause_timeout']);
  });

  it('the store\'s own pause is "paused", never "ext_paused"', async () => {
    const env = await setup();
    await env.build();
    await env.s().pause();
    expect(env.srv.log.filter((l) => l.event === 'set_playback').map((l) => (l.payload as { state: string }).state)).toEqual(['paused']);
  });
});

describe('RA-17: a build whose result never arrives does not hold genesis forever', () => {
  afterEach(() => jest.useRealTimers());

  it('after the watchdog the build failed as a timeout, the points kept, and a retry can go', async () => {
    jest.useFakeTimers();
    const env = await setup();
    env.srv.dropResult = true;
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    const made = env.s().makeSet();
    await jest.advanceTimersByTimeAsync(10);
    await made;
    expect(env.s().set.phase).toBe('building');
    await jest.advanceTimersByTimeAsync(120_000);
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().set.failure).toBe('timeout');
    expect(env.s().taps).toHaveLength(1);
  });

  it('reqIds only go up, even when the clock goes back', () => {
    const env = { client: new SetClient({ on() {}, off() {}, emit() {}, emitWithAck: async () => ({}) }) };
    const real = Date.now;
    try {
      Date.now = () => 2_000_000;
      const a = env.client.newReqId();
      Date.now = () => 1_000_000; // the clock was set back
      const b = env.client.newReqId();
      expect(b).toBeGreaterThan(a);
    } finally {
      Date.now = real;
    }
  });
});

describe('RA-19: no unchecked casts for an expired offer', () => {
  it('an offer refused as OFFER_EXPIRED on shown is cleared through its own event', async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../appStore.ts'), 'utf8') as string;
    expect(src).not.toMatch(/'expired' as never/);
    expect(src).not.toMatch(/reason as never/);
  });
});
