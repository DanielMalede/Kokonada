// A set the phone leaves, loses an answer for, or finds gone never leaves music or a server set behind it, and what
// the phone owes the server is sent again while the socket stays up (#378 track 2, resilience re-audit at f274342:
// RA-20 to RA-24, RA-26). Over the stateful fake server, player, account and on-phone store; Spotify's adapter over
// a fake App Remote with real play/pause state.
import { accountHarness, FakeLocal } from '../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../state/v3/__tests__/__fixtures__/fakeServer';
import { setKey } from '../state/v3/accountKeys';
import { createAppStore, type AppServices } from '../state/v3/appStore';
import { SetClient, PlanApi } from '../net/setClient';
import { OfferClient } from '../net/offerClient';
import { MomentsApi } from '../net/momentsApi';
import { LearnedApi } from '../net/learnedApi';
import { ConsentClient } from '../state/v3/consentClient';
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../app/spotifyPlayer';
import type { HttpMethod } from '../app/ports/http';

const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const POINT = { x: 0.2, y: 0.3 };
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const signedIn = (local = new FakeLocal(), srv = new FakeServer()) => accountHarness({ srv, local, signedIn: 'uA' });
const setEnds = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_end');

/** set_playing is held until `release()`: the server takes it then, and its answer comes back. */
function holdPlaying(srv: FakeServer) {
  const real = srv.socket.emitWithAck.bind(srv.socket);
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  srv.socket.emitWithAck = async (event: string, payload: unknown, t: number) => {
    if (event === 'set_playing') await gate;
    return real(event, payload, t);
  };
  return () => release();
}

/**
 * Every set_playing of the first set reaches the server, but its answer is lost on the way back; with `endLost`, a
 * set_end for that set never reaches the server either.
 */
function loseAnswers(srv: FakeServer, endLost = false) {
  const real = srv.socket.emitWithAck.bind(srv.socket);
  let first: string | null = null;
  srv.socket.emitWithAck = async (event: string, payload: unknown, t: number) => {
    const setId = (payload as { setId?: string }).setId;
    if (event === 'set_playing') {
      first = first ?? setId ?? null;
      if (setId === first) { await real(event, payload, t); throw new Error('ack lost'); }
    }
    if (event === 'set_end' && endLost && setId === first) { srv.log.push({ event, payload }); throw new Error('disconnected'); }
    return real(event, payload, t);
  };
  return () => first;
}

describe('RA-20: leaving a ready set whose music already started', () => {
  it('back to the board while set_playing is out: the music stops, a late ok ends the set on the server, the next build plays', async () => {
    const local = new FakeLocal();
    const h = await signedIn(local);
    const release = holdPlaying(h.srv);
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    const setId = h.s().set.setId!;
    expect(h.s().set.phase).toBe('ready');
    expect(h.player.playing).toBe(true); // Spotify started; set_playing still waits for its answer
    h.s().backToBoard(); // Genesis back / the hardware back
    await flush();
    expect(h.player.playing).toBe(false);
    release();
    await flush();
    expect(h.srv.sets.get(setId)!.status).not.toBe('playing');
    expect(setEnds(h.srv).map((l) => [l.payload.setId, l.payload.reason])).toEqual([[setId, 'user_stopped']]);
    expect(local.getItem(setKey('uA'))).toBeNull();
    expect(h.s().set.phase).toBe('idle');
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    expect(h.s().set.phase).toBe('playing');
  });

  it('the hardware back from genesis (back()) does the same', async () => {
    const h = await signedIn();
    const release = holdPlaying(h.srv);
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    const setId = h.s().set.setId!;
    h.s().back();
    await flush();
    expect(h.player.playing).toBe(false);
    release();
    await flush();
    expect(h.srv.sets.get(setId)!.status).toBe('ended');
  });
});

describe('RA-21: every set_playing answer lost while the server took it', () => {
  afterEach(() => jest.useRealTimers());

  it('the phone gives up, ends the set on the server best effort, and a retry plays', async () => {
    jest.useFakeTimers();
    const local = new FakeLocal();
    const h = await signedIn(local);
    const first = loseAnswers(h.srv);
    h.s().tapPlate(POINT);
    const made = h.s().makeSet();
    await jest.advanceTimersByTimeAsync(120_000);
    await made;
    expect(h.s().set.phase).toBe('failed');
    expect(h.player.playing).toBe(false);
    expect(h.srv.sets.get(first()!)!.status).toBe('ended');
    expect(local.getItem(setKey('uA'))).toBeNull();
    const retry = h.s().retryBuild();
    await jest.advanceTimersByTimeAsync(1_000);
    await retry;
    expect(h.s().set.phase).toBe('playing');
  });

  it('its set_end lost too: the next build\'s already_playing finds the set and offers to end it, in the same run', async () => {
    jest.useFakeTimers();
    const local = new FakeLocal();
    const h = await signedIn(local);
    const first = loseAnswers(h.srv, true);
    h.s().tapPlate(POINT);
    const made = h.s().makeSet();
    await jest.advanceTimersByTimeAsync(120_000);
    await made;
    expect(h.s().set.phase).toBe('failed');
    expect(h.srv.sets.get(first()!)!.status).toBe('playing'); // the server still holds it
    expect(local.getItem(setKey('uA'))).toBe(first()); // remembered before the first set_playing
    const retry = h.s().retryBuild();
    await jest.advanceTimersByTimeAsync(1_000);
    await retry;
    expect(h.s().set.failure).toBe('already_playing');
    expect(h.s().orphanSet).toBe(first());
  });

  it('an end that never gets through: the next build\'s already_playing offers to end the set left playing', async () => {
    const local = new FakeLocal();
    const h = await signedIn(local);
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    const setId = h.s().set.setId!;
    const real = h.srv.socket.emitWithAck.bind(h.srv.socket);
    h.srv.socket.emitWithAck = async (event: string, payload: unknown, t: number) => {
      if (event === 'set_end') throw new Error('disconnected');
      return real(event, payload, t);
    };
    await h.s().endSet('user_stopped');
    h.s().newSet();
    h.s().tapPlate(POINT);
    await h.s().makeSet(); // RA-A1: the owed end is tried again first, and is lost again
    await flush();
    expect(h.s().set.failure).toBe('already_playing');
    expect(h.s().orphanSet).toBe(setId);
    h.srv.socket.emitWithAck = real;
  });
});

describe('RA-22: a set the server no longer has after a reconnect', () => {
  it('H-03 answers 404 NOT_FOUND (setsController getSet): the set ends here and the music stops', async () => {
    const h = await signedIn();
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    const setId = h.s().set.setId!;
    expect(h.s().set.phase).toBe('playing');
    h.srv.push('disconnect' as never, 'transport close');
    h.srv.sets.delete(setId);
    h.srv.push('connect' as never, undefined);
    await flush();
    expect(h.srv.log.some((l) => l.event === `GET /api/sets/${setId}`)).toBe(true);
    expect(h.s().set.phase).toBe('ended');
    expect(h.player.playing).toBe(false);
  });

  it('a 404 without the typed code (an unmounted route, a proxy) changes nothing', async () => {
    const h = await signedIn();
    h.s().tapPlate(POINT);
    await h.s().makeSet();
    await flush();
    const real = h.srv.http.request.bind(h.srv.http);
    h.srv.http.request = (async (method: HttpMethod, path: string, body?: unknown, hd?: Record<string, string>) => {
      if (method === 'GET' && path.startsWith('/api/sets/')) return { ok: false, status: 404, error: 'not found' };
      return real(method, path, body, hd);
    }) as typeof h.srv.http.request;
    h.srv.push('disconnect' as never, 'transport close');
    h.srv.push('connect' as never, undefined);
    await flush();
    expect(h.s().set.phase).toBe('playing');
    expect(h.player.playing).toBe(true);
  });
});

describe('RA-23: the boot\'s plan read never undoes a reconnect', () => {
  it('a connect read the plan and cleared serverDown; the boot\'s own read fails after it: both stay', async () => {
    const h = await accountHarness({ boot: false, signedIn: 'uA', local: new FakeLocal() });
    const real = h.srv.http.request.bind(h.srv.http);
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    let planReads = 0;
    h.srv.http.request = (async (method: HttpMethod, path: string, body?: unknown, hd?: Record<string, string>) => {
      if (method === 'GET' && path === '/api/plan/next' && ++planReads === 1) {
        await gate;
        return { ok: false, status: 503, code: 'UNAVAILABLE', error: 'unavailable' };
      }
      return real(method, path, body, hd);
    }) as typeof h.srv.http.request;
    const booting = h.s().boot();
    await flush();
    h.srv.push('connect' as never, undefined);
    await flush();
    expect(h.s().nextPlan).not.toBeNull();
    expect(h.s().serverDown).toBe(false);
    release();
    await booting;
    await flush();
    expect(h.s().serverDown).toBe(false);
    expect(h.s().nextPlan).not.toBeNull();
  });

  it('with no connect, a failed boot read still says the server is down', async () => {
    const h = await accountHarness({ boot: false, signedIn: 'uA' });
    h.srv.http.request = (async () => ({ ok: false, status: 503, code: 'UNAVAILABLE', error: 'unavailable' })) as typeof h.srv.http.request;
    await h.s().boot();
    expect(h.s().serverDown).toBe(true);
    expect(h.s().nextPlan).toBeNull();
  });
});

describe('RA-24: what is owed is sent again while the socket stays up', () => {
  afterEach(() => jest.useRealTimers());

  /** The next `n` POST /api/moments answer 500. */
  const failNotes = (h: Harness, n: number) => {
    const real = h.srv.http.request.bind(h.srv.http);
    let left = n;
    h.srv.http.request = (async (method: HttpMethod, path: string, body?: unknown, hd?: Record<string, string>) => {
      if (method === 'POST' && path === '/api/moments' && left > 0) {
        left -= 1;
        h.srv.log.push({ event: `${method} ${path}`, payload: { body, headers: hd } });
        return { ok: false, status: 500, code: 'INTERNAL', error: 'INTERNAL' };
      }
      return real(method, path, body, hd);
    }) as typeof h.srv.http.request;
  };
  const notePosts = (h: Harness) => h.srv.log.filter((l) => l.event === 'POST /api/moments').length;

  it('a note refused with a 5xx is sent again on a backoff, with no reconnect', async () => {
    jest.useFakeTimers();
    const h = await signedIn();
    failNotes(h, 1);
    h.s().tapPlate(POINT);
    await h.s().saveMoment();
    expect(h.s().pendingMoments).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(h.s().pendingMoments).toHaveLength(0);
    expect(h.srv.moments.filter((m) => m.kind === 'note')).toHaveLength(1);
    expect(h.srv.listenerCount('connect')).toBe(1); // nothing reconnected: the same socket listener
  });

  it('a withdrawal refused with a 5xx is sent again on a backoff', async () => {
    jest.useFakeTimers();
    const srv = new FakeServer();
    srv.consent.grantId = 'gA';
    const h = await signedIn(new FakeLocal(), srv);
    expect(h.s().grantId).toBe('gA');
    h.srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    expect(await h.s().withdrawConsent()).toBe('pending');
    h.srv.withdrawFails = null;
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(h.s().withdrawPending).toBeNull();
    expect(h.srv.consent.grantId).toBeNull();
  });

  it('the retries are bounded, and a disposed store sends nothing more', async () => {
    jest.useFakeTimers();
    const h = await signedIn();
    failNotes(h, 1_000);
    h.s().tapPlate(POINT);
    await h.s().saveMoment();
    await jest.advanceTimersByTimeAsync(6 * 60 * 60_000);
    const bounded = notePosts(h);
    expect(bounded).toBeGreaterThan(1);
    expect(bounded).toBeLessThan(12);
    const h2 = await signedIn();
    failNotes(h2, 1_000);
    h2.s().tapPlate(POINT);
    await h2.s().saveMoment();
    h2.s().dispose();
    await jest.advanceTimersByTimeAsync(6 * 60 * 60_000);
    expect(notePosts(h2)).toBe(1);
  });
});

/** App Remote with real play/pause state. */
class FakeRemote implements RemoteLike {
  current: string | null = null;
  paused = true;
  private cbs = new Set<(s: RemoteState) => void>();
  private emit() { const st = { trackUri: this.current, isPaused: this.paused }; this.cbs.forEach((c) => c(st)); }
  async playUri(uri: string) { this.current = uri; this.paused = false; this.emit(); }
  async pause() { this.paused = true; this.emit(); }
  async resume() { this.paused = false; this.emit(); }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
}

describe('RA-26: an account switch does not leave the old account\'s music playing', () => {
  it('the store of A is disposed mid-set (B signed in): Spotify is paused', async () => {
    const srv = new FakeServer();
    const remote = new FakeRemote();
    const svc: AppServices = {
      set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
      moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
      player: spotifyPlayer(remote),
    };
    const store = createAppStore(svc);
    await store.getState().boot();
    store.getState().tapPlate(POINT);
    await store.getState().makeSet();
    await flush();
    expect(store.getState().set.phase).toBe('playing');
    expect(remote.paused).toBe(false);
    store.getState().dispose(); // PebbleApp's rebuild for account B
    await flush();
    expect(remote.paused).toBe(true);
  });

  it('a disposed adapter leaves music it did not start alone', async () => {
    const remote = new FakeRemote();
    const player = spotifyPlayer(remote);
    remote.current = 'spotify:track:the-persons-own';
    remote.paused = false;
    player.dispose?.();
    await flush();
    expect(remote.paused).toBe(false);
  });
});
