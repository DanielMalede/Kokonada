// A start's wait to hear its track is its own (#378 track 2, resilience re-audit at ecd948b: RA-35, RA-36, RA-38).
// App Remote reports Spotify's state as it is: right after a playUri it can still report the track Spotify played
// before (a stale report), and the person can press next while the first track has not been heard yet. With one shared
// wait, a second start overwrote the first one's unsettled; the first timed out, play() cleared the queue and returned
// false while Spotify played the set's second track. Over a fake App Remote that keeps real state and answers late.
import { spotifyPlayer, START_HEARD_MS, type RemoteLike, type RemoteState } from '../app/spotifyPlayer';
import type { PlayerState } from '../app/ports/player';

class Remote implements RemoteLike {
  current: string | null = 'spotify:track:before'; // what Spotify played before the set
  paused = false;
  played: string[] = [];
  /** Spotify reports the track it played before once, right after the playUri (a stale report). */
  staleFirst = false;
  /** Spotify starts a track only after this long. */
  delayMs = 0;
  /** Spotify reports the started track paused (it loaded it and did not play). */
  loadsPaused = false;
  /** pause()'s answer comes only when this is released. */
  pauseGate: Promise<void> | null = null;
  pauses = 0;
  private cbs = new Set<(s: RemoteState) => void>();
  report(s: Partial<RemoteState> = {}) { const st = { trackUri: this.current, isPaused: this.paused, ...s }; this.cbs.forEach((c) => c(st)); }
  async playUri(uri: string) {
    this.played.push(uri);
    if (this.staleFirst) { this.staleFirst = false; setTimeout(() => this.report(), 10); }
    const go = () => { this.current = uri; this.paused = this.loadsPaused; this.report(); };
    setTimeout(go, this.delayMs);
  }
  /** Spotify pauses when the command arrives; only its answer can come late (`pauseGate`). */
  async pause() { this.pauses += 1; this.paused = true; this.report(); if (this.pauseGate) await this.pauseGate; }
  async resume() { this.paused = false; this.report(); }
  async getPlayerState(): Promise<RemoteState> { return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
}

const A = ['spotify:track:a1', 'spotify:track:a2', 'spotify:track:a3'];
const B = ['spotify:track:b1', 'spotify:track:b2'];
const step = async (ms: number, n = 1) => { for (let i = 0; i < n; i++) await jest.advanceTimersByTimeAsync(ms); };

describe('RA-35: each start waits on its own', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a stale report during the wait never leaves the set failed while it plays', async () => {
    const remote = new Remote();
    remote.staleFirst = true;
    remote.delayMs = 1_000;
    const player = spotifyPlayer(remote);
    let last: PlayerState | null = null;
    player.subscribe((s) => { last = s; });
    const p = player.play(A);
    await step(500, 20);
    expect(await p).toBe(true);
    expect(remote.played).toEqual([A[0]]); // the stale report of the track before was no boundary
    expect(last).toMatchObject({ index: 0, playing: true, count: 3 });
  });

  it('next pressed before the first track was heard: play() is true for the track that plays, and the queue stays', async () => {
    const remote = new Remote();
    remote.delayMs = 2_000;
    const player = spotifyPlayer(remote);
    let last: PlayerState | null = null;
    player.subscribe((s) => { last = s; });
    const p = player.play(A);
    await step(100);
    const n = player.next();
    await step(500, 20);
    await n;
    expect(await p).toBe(true);
    expect(last).toMatchObject({ index: 1, playing: true, count: 3 });
  });

  it('RA-38: the expected track reported paused during the wait is not heard playing: false after the wait', async () => {
    const remote = new Remote();
    remote.loadsPaused = true;
    const player = spotifyPlayer(remote);
    const p = player.play(A);
    await step(1_000, Math.ceil(START_HEARD_MS / 1_000) + 2);
    expect(await p).toBe(false);
  });
});

describe('RA-36: a stop and a dispose never act on a newer play', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a stop whose pause answers late never wipes the newer play', async () => {
    const remote = new Remote();
    const player = spotifyPlayer(remote);
    let last: PlayerState | null = null;
    player.subscribe((s) => { last = s; });
    expect(await (async () => { const p = player.play(A); await step(100, 3); return p; })()).toBe(true);
    let release!: () => void;
    remote.pauseGate = new Promise<void>((r) => { release = r; });
    const stopped = player.stop();
    remote.pauseGate = null; // B's own commands answer at once
    const b = player.play(B);
    await step(100, 3);
    expect(await b).toBe(true);
    release();
    await stopped;
    await step(100, 3);
    expect(last).toMatchObject({ index: 0, playing: true, count: 2 });
  });

  it('dispose settles a pending start at once (no wait left behind)', async () => {
    const remote = new Remote();
    remote.delayMs = 60_000;
    const player = spotifyPlayer(remote);
    const p = player.play(A);
    await step(10);
    player.dispose?.();
    await step(10);
    expect(await p).toBe(false);
    expect(jest.getTimerCount()).toBeLessThanOrEqual(1); // only the fake Spotify's own late start
  });
});
