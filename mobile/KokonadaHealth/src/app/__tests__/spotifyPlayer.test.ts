// The PlayerPort over Spotify App Remote. App Remote plays one URI; the set's queue is ours, and the phone owns
// the boundary (socket.md rule 3): when Spotify moves to a track that is not the one we started (it ran out and
// auto-played something), the current track ended naturally, and the adapter starts the next one. Our own
// skip/previous are reported with their cause; the adapter's own playUri is never mistaken for a boundary.
import { spotifyPlayer, type RemoteLike } from '../spotifyPlayer';

type St = { trackUri: string | null; isPaused: boolean; positionMs?: number; durationMs?: number };

class FakeRemote implements RemoteLike {
  current: string | null = null;
  paused = true;
  played: string[] = [];
  /** RA-28: Spotify accepts playUri and plays nothing (the owner's phone): it reports no track, paused. */
  silent = false;
  private cbs = new Set<(s: St) => void>();
  emit(s: Partial<St> = {}) { const st = { trackUri: this.current, isPaused: this.paused, positionMs: 1000, durationMs: 180_000, ...s }; this.cbs.forEach((c) => c(st)); }
  async playUri(uri: string) {
    this.played.push(uri);
    if (this.silent) { this.current = null; this.paused = true; this.emit(); return; }
    this.current = uri; this.paused = false; this.emit({ positionMs: 0 });
  }
  async getPlayerState() { return { trackUri: this.current, isPaused: this.paused }; }
  async pause() { this.paused = true; this.emit(); }
  async resume() { this.paused = false; this.emit(); }
  onPlayerStateChanged(cb: (s: St) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
  /** Spotify finished our track and auto-played something else. */
  autoplay(uri = 'spotify:track:radio') { this.current = uri; this.emit({ positionMs: 0 }); }
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const URIS = ['spotify:track:a', 'spotify:track:b', 'spotify:track:c'];

function setup() {
  const remote = new FakeRemote();
  const player = spotifyPlayer(remote);
  const seen: Array<[number, boolean, string | null]> = [];
  player.subscribe((s, cause) => seen.push([s.index, s.playing, cause]));
  return { remote, player, seen };
}

describe('spotifyPlayer', () => {
  it('the player state carries Spotify\'s own clock for the track when it reports finite numbers, and leaves it out otherwise', async () => {
    const { remote, player } = setup();
    const states: Array<Record<string, unknown>> = [];
    player.subscribe((s) => states.push({ ...s }));
    await player.play(URIS);
    remote.emit({ positionMs: 42_000, durationMs: 180_000 });
    expect(states[states.length - 1]).toMatchObject({ index: 0, positionMs: 42_000, durationMs: 180_000, msToTrackEnd: 138_000 });
    remote.emit({ positionMs: Number.NaN, durationMs: undefined });
    const last = states[states.length - 1];
    expect('positionMs' in last).toBe(false);
    expect('durationMs' in last).toBe(false);
  });

  it('play starts the first track and reports index 0 playing, with no boundary', async () => {
    const { remote, player, seen } = setup();
    expect(await player.play(URIS)).toBe(true);
    expect(remote.played).toEqual(['spotify:track:a']);
    expect(seen[seen.length - 1]).toEqual([0, true, null]);
    expect(seen.some(([, , c]) => c !== null)).toBe(false);
  });

  it('Spotify moving on by itself is a natural boundary; the adapter starts the next track', async () => {
    const { remote, player, seen } = setup();
    await player.play(URIS);
    remote.autoplay();
    await tick();
    expect(seen.filter(([, , c]) => c === 'natural')).toEqual([[1, true, 'natural']]);
    expect(remote.played).toEqual(['spotify:track:a', 'spotify:track:b']);
  });

  it('after the last track the index passes the end and playback pauses', async () => {
    const { remote, player, seen } = setup();
    await player.play(URIS);
    remote.autoplay(); await tick();
    remote.autoplay(); await tick();
    remote.autoplay(); await tick();
    expect(seen[seen.length - 1]).toEqual([3, false, 'natural']);
    expect(remote.paused).toBe(true);
    expect(remote.played).toHaveLength(3);
  });

  it('skip and previous carry their cause; the adapter\'s own playUri is not a boundary', async () => {
    const { remote, player, seen } = setup();
    await player.play(URIS);
    await player.next();
    await player.previous();
    expect(seen.filter(([, , c]) => c !== null)).toEqual([[1, true, 'skip'], [0, true, 'previous']]);
    expect(remote.played).toEqual(['spotify:track:a', 'spotify:track:b', 'spotify:track:a']);
  });

  it('a late report of the track we just left is not a boundary', async () => {
    const { remote, player, seen } = setup();
    await player.play(URIS);
    await player.next();
    remote.emit({ trackUri: 'spotify:track:a' });
    await tick();
    expect(seen.filter(([, , c]) => c !== null)).toEqual([[1, true, 'skip']]);
    expect(remote.played).toEqual(['spotify:track:a', 'spotify:track:b']);
  });

  it('RA-28: an accepted but silent play reports false once the wait is over, and never says playing', async () => {
    jest.useFakeTimers();
    try {
      const remote = new FakeRemote();
      remote.silent = true;
      const player = spotifyPlayer(remote);
      const seen: boolean[] = [];
      player.subscribe((s) => seen.push(s.playing));
      const p = player.play(URIS);
      for (let i = 0; i < 9; i++) await jest.advanceTimersByTimeAsync(1_000);
      expect(await p).toBe(false);
      expect(remote.played).toEqual([URIS[0]]);
      expect(seen).not.toContain(true);
    } finally { jest.useRealTimers(); }
  });

  it('a refused play reports false and changes nothing', async () => {
    const remote = new FakeRemote();
    remote.playUri = async () => { throw new Error('not premium'); };
    const player = spotifyPlayer(remote);
    expect(await player.play(URIS)).toBe(false);
  });

  it('msToTrackEnd follows the player state', async () => {
    const { remote, player } = setup();
    let last = 0;
    player.subscribe((s) => { last = s.msToTrackEnd; });
    await player.play(URIS);
    remote.emit({ positionMs: 170_000, durationMs: 180_000 });
    expect(last).toBe(10_000);
  });
});

describe('spotifyPlayer — RA-7 dispose', () => {
  it('dispose releases the remote listener; the old adapter plays nothing afterwards; a fresh one is the only listener', async () => {
    const remote = new FakeRemote();
    const old = spotifyPlayer(remote);
    await old.play(URIS);
    const count = () => (remote as unknown as { cbs: Set<unknown> }).cbs.size;
    expect(count()).toBe(1);
    expect(old.dispose).toBeDefined();
    old.dispose!();
    expect(count()).toBe(0);
    const fresh = spotifyPlayer(remote);
    expect(count()).toBe(1);
    await fresh.play(['spotify:track:x']);
    remote.autoplay();
    await tick();
    // Only the fresh adapter moves on (to the end of its one-track set); the old set's next track is never started.
    expect(remote.played).not.toContain('spotify:track:b');
    expect(await old.play(URIS)).toBe(false);
  });
});

/**
 * App Remote as the native module behaves (SpotifyRemoteModule.kt): every command rejects CONNECTION_FAILED until a
 * connect succeeded; a connect that needs Spotify's one-time sign-in rejects NEEDS_SIGN_IN unless it is interactive.
 */
class LinkedRemote extends FakeRemote {
  linked = false;
  installed = true;
  signedIn = true;
  connectFails = false;
  connects: boolean[] = [];
  async connect(o: { interactive: boolean }) {
    this.connects.push(o.interactive);
    if (!this.installed || this.connectFails) throw Object.assign(new Error('Spotify is not installed'), { code: 'CONNECTION_FAILED' });
    if (!this.signedIn && !o.interactive) throw Object.assign(new Error('Spotify sign-in is required'), { code: 'NEEDS_SIGN_IN' });
    this.signedIn = true;
    this.linked = true;
  }
  async isConnected() { return this.linked; }
  async isInstalled() { return this.installed; }
  private guard() { if (!this.linked) throw Object.assign(new Error('not connected'), { code: 'CONNECTION_FAILED' }); }
  async playUri(uri: string) { this.guard(); await super.playUri(uri); }
  async resume() { this.guard(); await super.resume(); }
  async pause() { this.guard(); await super.pause(); }
  /** Spotify was killed: the link is gone. */
  drop() { this.linked = false; }
}

describe('spotifyPlayer — MB-478: v3 owns the App Remote link', () => {
  it('a play with no link connects first (non-interactive, once) and the set starts', async () => {
    const remote = new LinkedRemote();
    const player = spotifyPlayer(remote);
    expect(await player.play(URIS)).toBe(true);
    expect(remote.connects).toEqual([false]);
    expect(remote.played).toEqual(['spotify:track:a']);
    await player.next();
    expect(remote.connects).toEqual([false]); // linked: no second connect
    expect(remote.played).toEqual(['spotify:track:a', 'spotify:track:b']);
  });

  it('a link lost mid-set (Spotify killed) is made again before resume and next', async () => {
    const remote = new LinkedRemote();
    const player = spotifyPlayer(remote);
    await player.play(URIS);
    remote.drop();
    await player.resume();
    expect(remote.paused).toBe(false);
    remote.drop();
    await player.next();
    expect(remote.played).toEqual(['spotify:track:a', 'spotify:track:b']);
    expect(remote.connects).toEqual([false, false, false]);
  });

  it('two plays at once open one link', async () => {
    const remote = new LinkedRemote();
    const player = spotifyPlayer(remote);
    await Promise.all([player.play(URIS), player.play(URIS)]);
    expect(remote.connects).toEqual([false]);
  });

  it('a connect that fails: play is false, nothing played, and the reason is kept (failed / needs sign-in / not installed)', async () => {
    const remote = new LinkedRemote();
    remote.connectFails = true;
    const player = spotifyPlayer(remote);
    expect(await player.play(URIS)).toBe(false);
    expect(remote.played).toEqual([]);
    expect(player.connect && (await player.connect({ interactive: false }))).toBe('failed');
    remote.connectFails = false;
    remote.signedIn = false;
    expect(await player.play(URIS)).toBe(false);
    expect(await player.connect!({ interactive: false })).toBe('needs_sign_in');
    remote.installed = false;
    expect(await player.connect!({ interactive: true })).toBe('not_installed');
  });

  it('an interactive connect (the person pressed "open Spotify") signs in, and the next play goes through', async () => {
    const remote = new LinkedRemote();
    remote.signedIn = false;
    const player = spotifyPlayer(remote);
    expect(await player.play(URIS)).toBe(false);
    expect(await player.connect!({ interactive: true })).toBe('connected');
    expect(await player.play(URIS)).toBe(true);
    expect(remote.played).toEqual(['spotify:track:a']);
  });
});

describe('spotifyPlayer: what it says of the sound (watchSound)', () => {
  const heard = (player: ReturnType<typeof spotifyPlayer>) => { const out: string[] = []; player.watchSound!((s) => out.push(s)); return out; };

  it('loading while a song is started, ok once it is heard', async () => {
    const { player } = setup();
    const out = heard(player);
    await player.play(URIS);
    expect(out).toEqual(['loading', 'ok']);
  });

  it('a song that cannot start mid-set: stopped; "continue" starts that song again, never whatever Spotify had before', async () => {
    const { remote, player, seen } = setup();
    await player.play(URIS);
    const out = heard(player);
    const real = remote.playUri.bind(remote);
    remote.playUri = async (uri) => { remote.played.push(uri); throw new Error('refused'); };
    await player.next();
    expect([out, seen[seen.length - 1]]).toEqual([['loading', 'stopped'], [1, false, 'skip']]);
    remote.playUri = real;
    await player.resume();
    expect(remote.played.slice(-2)).toEqual([URIS[1], URIS[1]]);
    expect([out.slice(-1), seen[seen.length - 1], remote.current]).toEqual([['ok'], [1, true, null], URIS[1]]);
  });

  it('Spotify reports no track at all: stopped, and "continue" starts the song again', async () => {
    const { remote, player } = setup();
    await player.play(URIS);
    const out = heard(player);
    remote.emit({ trackUri: null, isPaused: true });
    expect(out).toEqual(['stopped']);
    await player.resume();
    expect([out, remote.played]).toEqual([['stopped', 'loading', 'ok'], [URIS[0], URIS[0]]]);
  });

  it('a plain pause is not "stopped"', async () => {
    const { player } = setup();
    await player.play(URIS);
    const out = heard(player);
    await player.pause();
    await player.resume();
    expect(out).toEqual([]);
  });
});
