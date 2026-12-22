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
  private cbs = new Set<(s: St) => void>();
  emit(s: Partial<St> = {}) { const st = { trackUri: this.current, isPaused: this.paused, positionMs: 1000, durationMs: 180_000, ...s }; this.cbs.forEach((c) => c(st)); }
  async playUri(uri: string) { this.current = uri; this.paused = false; this.played.push(uri); this.emit({ positionMs: 0 }); }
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
