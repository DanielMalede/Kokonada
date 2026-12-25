// A start whose own URI is never heard (#378 track 2, resilience re-audit at c8aba9d: RA-39 to RA-44). Spotify can report
// another URI of the set than the one asked for (the owner's phone, MB-499), refuse a mid-set track while its autoplay
// plays, start a track after the wait, or never answer a command. Proposed by the auditor; over a fake App Remote.
import { spotifyPlayer, START_HEARD_MS, type RemoteLike, type RemoteState } from '../app/spotifyPlayer';
import type { PlayerState } from '../app/ports/player';

class Remote implements RemoteLike {
  current: string | null = null;
  paused = true;
  played: string[] = [];
  pauses = 0;
  delayMs = 0;
  /** Spotify plays and reports another URI than the one asked for (the owner's phone, MB-499). */
  relink = new Map<string, string>();
  refuse = new Set<string>();
  /** The command's answer waits for this; the track itself starts. */
  answerGate = new Map<string, Promise<void>>();
  /** The command never answers and nothing plays. */
  hang = false;
  private cbs = new Set<(s: RemoteState) => void>();
  report() { const s = { trackUri: this.current, isPaused: this.paused }; [...this.cbs].forEach((c) => c(s)); }
  async playUri(uri: string) {
    this.played.push(uri);
    if (this.hang) { await new Promise<void>(() => undefined); return; }
    if (this.refuse.has(uri)) throw new Error('cannot play');
    const go = () => { this.current = this.relink.get(uri) ?? uri; this.paused = false; this.report(); };
    if (this.delayMs) setTimeout(go, this.delayMs); else go();
    const gate = this.answerGate.get(uri);
    if (gate) await gate;
  }
  async pause() { this.pauses += 1; this.paused = true; this.report(); }
  async resume() { this.paused = false; this.report(); }
  async getPlayerState() { return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
  autoplay(uri: string) { this.current = uri; this.paused = false; this.report(); }
}

const A = ['spotify:track:a1', 'spotify:track:a2', 'spotify:track:a3', 'spotify:track:a4'];
const step = async (ms: number, n = 1) => { for (let i = 0; i < n; i++) await jest.advanceTimersByTimeAsync(ms); };
const pastTheWait = () => step(1_000, START_HEARD_MS / 1_000 + 2);

describe('a start whose own URI is never heard', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('1 RA-39: Spotify reports another set URI for track 2; its natural end still starts track 3', async () => {
    const remote = new Remote();
    remote.relink.set(A[1], A[3]);
    const player = spotifyPlayer(remote);
    const p = player.play(A);
    await step(10);
    expect(await p).toBe(true);
    remote.autoplay('spotify:track:x');
    await pastTheWait();
    remote.autoplay('spotify:track:y');
    await pastTheWait();
    expect(remote.played).toEqual([A[0], A[1], A[2]]);
  });

  it('2 RA-39: track 2 is refused while the autoplayed track plays: the next outside track moves the set on', async () => {
    const remote = new Remote();
    remote.refuse.add(A[1]);
    const player = spotifyPlayer(remote);
    const p = player.play(A);
    await step(10);
    expect(await p).toBe(true);
    remote.autoplay('spotify:track:x');
    await pastTheWait();
    if (!remote.played.includes(A[2])) remote.autoplay('spotify:track:y');
    await pastTheWait();
    expect(remote.played).toContain(A[2]);
  });

  it('3 RA-40: play() is never true while the player says nothing plays', async () => {
    const remote = new Remote();
    remote.relink.set(A[0], A[2]);
    const player = spotifyPlayer(remote);
    let last: PlayerState | null = null;
    player.subscribe((s) => { last = s; });
    const p = player.play(A);
    await pastTheWait();
    const ok = await p;
    expect(ok).toBe((last as PlayerState | null)?.playing ?? false);
  });

  it('4 RA-41: a track that starts after the wait never plays under a failed set', async () => {
    const remote = new Remote();
    remote.delayMs = START_HEARD_MS + 1_000;
    const player = spotifyPlayer(remote);
    const p = player.play(A);
    await step(1_000, 14);
    expect((await p) || remote.paused).toBe(true);
  });

  it('5 RA-42: a playUri that never answers fails the start once the wait is over', async () => {
    const remote = new Remote();
    remote.hang = true;
    const player = spotifyPlayer(remote);
    let answer: boolean | null = null;
    void player.play(A).then((ok) => { answer = ok; });
    await pastTheWait();
    expect(answer).toBe(false);
  });

  it('6 RA-43: a late answer of a superseded skip never marks the playing track as paused', async () => {
    const remote = new Remote();
    const player = spotifyPlayer(remote);
    let last: PlayerState | null = null;
    player.subscribe((s) => { last = s; });
    const p = player.play(A);
    await step(10);
    await p;
    let release!: () => void;
    remote.answerGate.set(A[1], new Promise<void>((r) => { release = r; }));
    const n1 = player.next();
    const n2 = player.next();
    await step(10, 3);
    await n2;
    release();
    await n1;
    await step(10);
    expect(remote.current).toBe(A[2]);
    expect(last).toMatchObject({ index: 2, playing: true });
  });

  it('7 RA-44: a disposed adapter never pauses the music of the next one', async () => {
    const remote = new Remote();
    const old = spotifyPlayer(remote);
    const a = old.play(A);
    await step(10);
    await a;
    old.dispose?.();
    const fresh = spotifyPlayer(remote);
    const b = fresh.play(['spotify:track:b1']);
    await step(10);
    expect(await b).toBe(true);
    const before = remote.pauses;
    await old.stop();
    expect(remote.pauses).toBe(before);
    expect(remote.paused).toBe(false);
  });
});
