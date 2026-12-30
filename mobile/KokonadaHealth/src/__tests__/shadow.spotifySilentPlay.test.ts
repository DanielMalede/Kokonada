// Spotify that accepts a play and stays silent is never shown as playing (#378 track 2, resilience re-audit at
// 195a817: RA-27, RA-29). On the owner's phone App Remote resolved playUri, then reported `uri=null paused=true` and
// nothing more, and the app sent set_playing and drew the Playing screen over silence. Over a fake App Remote that
// keeps real state, including that silent mode, and the stateful fake server.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../app/spotifyPlayer';
import { createAppStore, type AppServices } from '../state/v3/appStore';
import { FakeServer } from '../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../state/v3/__tests__/__fixtures__/fakePlayer';
import { SetClient, PlanApi } from '../net/setClient';
import { OfferClient } from '../net/offerClient';
import { MomentsApi } from '../net/momentsApi';
import { LearnedApi } from '../net/learnedApi';
import { ConsentClient } from '../state/v3/consentClient';
import type { PlayerState } from '../app/ports/player';

/** App Remote. `silent`: playUri is accepted and Spotify reports no track, paused (the phone's trace). */
class Remote implements RemoteLike {
  current: string | null = null;
  paused = true;
  silent = false;
  /** The state stream is lost: nothing is reported, the state is only read. */
  quiet = false;
  /** Spotify starts only after this long (a cold start), when not silent. */
  delayMs = 0;
  played: string[] = [];
  reads = 0;
  private pending: ReturnType<typeof setTimeout> | null = null;
  private cbs = new Set<(s: RemoteState) => void>();
  report(s: Partial<RemoteState> = {}) { if (this.quiet) return; const st = { trackUri: this.current, isPaused: this.paused, ...s }; this.cbs.forEach((c) => c(st)); }
  async playUri(uri: string) {
    this.played.push(uri);
    if (this.silent) { this.current = null; this.paused = true; setTimeout(() => this.report(), 300); return; }
    // A newer playUri replaces a start Spotify had not made yet (its commands are one queue).
    if (this.pending) clearTimeout(this.pending);
    this.pending = null;
    const go = () => { this.pending = null; this.current = uri; this.paused = false; this.report(); };
    if (this.delayMs) this.pending = setTimeout(go, this.delayMs); else go();
  }
  async pause() { this.paused = true; this.report(); }
  async resume() { if (!this.silent) { this.paused = false; this.report(); } }
  async getPlayerState(): Promise<RemoteState> { this.reads += 1; return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
}

const URIS = ['spotify:track:a', 'spotify:track:b', 'spotify:track:c'];

describe('RA-27: play() is true only once Spotify is heard playing the track', () => {
  afterEach(() => jest.useRealTimers());

  it('silent Spotify: play() is false after the bounded wait and one read, and playing was never reported', async () => {
    jest.useFakeTimers();
    const remote = new Remote();
    remote.silent = true;
    const player = spotifyPlayer(remote);
    const seen: PlayerState[] = [];
    player.subscribe((s) => seen.push(s));
    const p = player.play(URIS);
    await jest.advanceTimersByTimeAsync(10_000);
    expect(await p).toBe(false);
    expect([remote.reads, remote.played.length]).toEqual([3, 3]); // MB-1011: two looks, each with the dropped play sent again; then the one that decides
    expect(seen.some((s) => s.playing)).toBe(false);
  });

  it('Spotify that starts a few seconds late: play() waits for it and is true', async () => {
    jest.useFakeTimers();
    const remote = new Remote();
    remote.delayMs = 3_000;
    const player = spotifyPlayer(remote);
    const p = player.play(URIS);
    await jest.advanceTimersByTimeAsync(3_500);
    expect(await p).toBe(true);
  });

  it('no report but the one read says it plays the track: true', async () => {
    jest.useFakeTimers();
    const remote = new Remote();
    remote.quiet = true;
    const player = spotifyPlayer(remote);
    const p = player.play(URIS);
    await jest.advanceTimersByTimeAsync(9_000);
    expect(await p).toBe(true);
    expect(remote.reads).toBe(1);
  });

  it('mid-set, Spotify reports no track and paused: playing turns false (never a stale "playing")', async () => {
    const remote = new Remote();
    const player = spotifyPlayer(remote);
    const seen: PlayerState[] = [];
    player.subscribe((s) => seen.push(s));
    expect(await player.play(URIS)).toBe(true);
    remote.report({ trackUri: null, isPaused: true });
    expect(seen[seen.length - 1].playing).toBe(false);
  });
});

describe('RA-29: a play that a newer one superseded never plays', () => {
  it('play(A) waiting for the link, then play(B): A is false with no playUri, B plays', async () => {
    const remote = new Remote();
    let linked = false;
    let open!: () => void;
    const gate = new Promise<void>((r) => { open = r; });
    Object.assign(remote, {
      isConnected: async () => linked,
      connect: async () => { await gate; linked = true; },
    });
    const player = spotifyPlayer(remote);
    const a = player.play(['spotify:track:A1', 'spotify:track:A2']);
    const b = player.play(['spotify:track:B1']);
    open();
    expect(await a).toBe(false);
    expect(await b).toBe(true);
    expect(remote.played).toEqual(['spotify:track:B1']);
  });
});

function storeOver(player: AppServices['player']) {
  const srv = new FakeServer();
  const svc: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player,
  };
  return { srv, store: createAppStore(svc) };
}

describe('RA-27 in the store: accepted but silent is a failed set, never a playing one', () => {
  afterEach(() => jest.useRealTimers());

  it('no set_playing is sent, the set is failed no_provider (so OPEN SPOTIFY is offered), nothing claims to play', async () => {
    jest.useFakeTimers();
    const remote = new Remote();
    remote.silent = true;
    const { srv, store } = storeOver(spotifyPlayer(remote));
    await store.getState().boot();
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    const made = store.getState().makeSet();
    // In steps: the build's answer schedules its timers only after a few microtasks.
    for (let i = 0; i < 12; i++) await jest.advanceTimersByTimeAsync(1_000);
    await made;
    expect(srv.log.filter((l) => l.event === 'set_playing')).toHaveLength(0);
    expect(store.getState().set.phase).toBe('failed');
    expect(store.getState().set.failure).toBe('no_provider');
    expect(store.getState().screen).not.toBe('playing');
  });

  it('the store fake models it too: a silent FakePlayer fails the set the same way', async () => {
    const player = new FakePlayer();
    player.silent = true;
    const { srv, store } = storeOver(player);
    await store.getState().boot();
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    await store.getState().makeSet();
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    expect(srv.log.filter((l) => l.event === 'set_playing')).toHaveLength(0);
    expect(store.getState().set.failure).toBe('no_provider');
  });
});

describe('RA-29 in the store: a late answer for a left set never stops the newer one', () => {
  it('A\'s play resolves after the person left A and B is playing: B keeps playing', async () => {
    const player = new FakePlayer();
    const real = player.play.bind(player);
    let releaseA!: (ok: boolean) => void;
    let first = true;
    player.play = (u: string[]) => {
      if (!first) return real(u);
      first = false;
      return new Promise<boolean>((res) => { releaseA = res; });
    };
    const { store } = storeOver(player);
    await store.getState().boot();
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    await store.getState().makeSet();
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().set.phase).toBe('ready');
    store.getState().backToBoard();
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    await store.getState().makeSet();
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().set.phase).toBe('playing');
    releaseA(true);
    for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
    expect(player.playing).toBe(true);
    expect(store.getState().set.phase).toBe('playing');
  });
});

describe('RA-37: the store fake supersedes a play the way the adapter does', () => {
  afterEach(() => jest.useRealTimers());

  it('FakePlayer: a play still waiting to be heard when a newer one comes answers false; the newer one plays', async () => {
    jest.useFakeTimers();
    const player = new FakePlayer();
    player.heardDelayMs = 2_000;
    const a = player.play(['spotify:track:A1']);
    const b = player.play(['spotify:track:B1']);
    for (let i = 0; i < 3; i++) await jest.advanceTimersByTimeAsync(1_000);
    expect(await a).toBe(false);
    expect(await b).toBe(true);
    expect(player.uris).toEqual(['spotify:track:B1']);
  });

  it('the store over the real adapter: A\'s start still pending when the person leaves it and B arrives: only B plays, only B is sent playing', async () => {
    jest.useFakeTimers();
    const remote = new Remote();
    remote.delayMs = 5_000; // A's first track starts late
    const { srv, store } = storeOver(spotifyPlayer(remote));
    await store.getState().boot();
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    const madeA = store.getState().makeSet();
    for (let i = 0; i < 2; i++) await jest.advanceTimersByTimeAsync(100);
    await madeA;
    const setA = store.getState().set.setId;
    expect(store.getState().set.phase).toBe('ready');
    store.getState().backToBoard();
    remote.delayMs = 0;
    store.getState().tapPlate({ x: 0.2, y: 0.3 });
    const madeB = store.getState().makeSet();
    for (let i = 0; i < 12; i++) await jest.advanceTimersByTimeAsync(1_000);
    await madeB;
    const setB = store.getState().set.setId;
    expect(setB).not.toBe(setA);
    expect(store.getState().set.phase).toBe('playing');
    expect(remote.played).toHaveLength(2); // A's first track once, B's once (the fake server's sets share URIs)
    expect(remote.current).toBe(remote.played[1]); // B's first track, and nothing moved past it
    expect(srv.log.filter((l) => l.event === 'set_playing').map((l) => l.payload.setId)).toEqual([setB]);
  });
});
