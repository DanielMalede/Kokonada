// RA-A6: App Remote takes a command and never answers it (a stopped Spotify). No call of the player waits for ever.
import { NO_ANSWER, spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

const NEVER = new Promise<never>(() => undefined);
const LIMIT = 10_000;

class HungRemote implements RemoteLike {
  current: string | null = null;
  paused = true;
  hung = false;
  /** playUri is taken and nothing is ever heard of it. */
  mute = false;
  asked: string[] = [];
  up = true;
  private cbs = new Set<(s: RemoteState) => void>();
  private drops = new Set<() => void>();
  async isConnected() { return this.up; }
  async connect() { this.up = true; }
  onDropped(cb: () => void) { this.drops.add(cb); return () => { this.drops.delete(cb); }; }
  /** The link ended; whether a new one is up since is `up`. */
  drop() { this.drops.forEach((cb) => cb()); }
  private tell() { this.cbs.forEach((c) => c({ trackUri: this.current, isPaused: this.paused, positionMs: 0, durationMs: 180_000 })); }
  async playUri(uri: string) { this.asked.push('play'); if (this.mute) return; this.current = uri; this.paused = false; this.tell(); }
  async pause() { this.asked.push('pause'); if (this.hung) return NEVER; this.paused = true; this.tell(); }
  async resume() { this.asked.push('resume'); if (this.hung) return NEVER; this.paused = false; this.tell(); }
  async getPlayerState(): Promise<RemoteState> { this.asked.push('read'); if (this.hung) return NEVER; return { trackUri: this.current, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
}
const outcome = (p: Promise<unknown>) => { const o = { is: 'waiting' }; p.then(() => { o.is = 'done'; }, () => { o.is = 'refused'; }); return o; };

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });

async function playing() {
  const remote = new HungRemote();
  const player = spotifyPlayer(remote);
  await player.play(['spotify:track:a', 'spotify:track:b']);
  return { remote, player };
}

it('stop: the link never went down and Spotify answers nothing: our song was the last thing heard, so it is told to pause once more (MB-498, D-42)', async () => {
  const { remote, player } = await playing();
  remote.hung = true;
  const o = outcome(player.stop());
  await jest.advanceTimersByTimeAsync(20_000);
  expect([o.is, remote.asked]).toEqual(['refused', ['play', 'pause', 'read', 'pause']]);
});

it.each(['before the press', 'after it'])('stop: the link went %s and Spotify answers nothing: nothing is paused blindly (MB-890)', async (when) => {
  const { remote, player } = await playing();
  remote.hung = true;
  if (when === 'before the press') remote.drop();
  const o = outcome(player.stop());
  await jest.advanceTimersByTimeAsync(1_000);
  if (when === 'after it') remote.drop();
  await jest.advanceTimersByTimeAsync(20_000);
  expect([o.is, remote.asked]).toEqual(['refused', ['play', 'pause', 'read']]);
});

it('stop: the link came back before the press and Spotify said nothing since: nothing is paused blindly (MB-890)', async () => {
  const { remote, player } = await playing();
  remote.drop(); remote.up = false;
  remote.hung = true;
  const back = outcome(player.look!());
  await jest.advanceTimersByTimeAsync(20_000);
  expect([back.is, remote.up]).toEqual(['done', true]);
  remote.asked = [];
  const o = outcome(player.stop());
  await jest.advanceTimersByTimeAsync(20_000);
  expect([o.is, remote.asked]).toEqual(['refused', ['pause', 'read']]);
});

it.each(['pause', 'resume'] as const)('%s: refused after the limit, and it does not claim the change', async (what) => {
  const { remote, player } = await playing();
  if (what === 'resume') await player.pause();
  const seen: boolean[] = [];
  player.subscribe((s) => seen.push(s.playing));
  remote.hung = true;
  const o = outcome(player[what]());
  await jest.advanceTimersByTimeAsync(LIMIT);
  expect([o.is, seen]).toEqual(['refused', []]);
});

it('the move to this phone: a "no" after the limit', async () => {
  const remote = Object.assign(new HungRemote(), { switchToLocalDevice: (): Promise<void> => NEVER });
  const got: boolean[] = [];
  void spotifyPlayer(remote).playHere!().then((ok) => got.push(ok));
  await jest.advanceTimersByTimeAsync(LIMIT);
  expect(got).toEqual([false]);
});

it('a read that never answers ends the start as not heard', async () => {
  const remote = new HungRemote();
  remote.mute = true;
  remote.hung = true;
  const got: boolean[] = [];
  void spotifyPlayer(remote).play(['spotify:track:a']).then((ok) => got.push(ok));
  await jest.advanceTimersByTimeAsync(20_000);
  expect([got, remote.asked]).toEqual([[false], ['play', 'read']]);
});

it('RA-B19: no answer has its own code, and Spotify\'s own refusal keeps Spotify\'s', async () => {
  const { remote, player } = await playing();
  remote.hung = true;
  const codes: unknown[] = [];
  const note = (e: { code?: unknown }) => { codes.push(e.code); };
  player.pause().catch(note);
  await jest.advanceTimersByTimeAsync(LIMIT);
  remote.pause = () => Promise.reject(Object.assign(new Error('refused'), { code: 'NOT_CONNECTED' }));
  player.pause().catch(note);
  await jest.advanceTimersByTimeAsync(0);
  expect(codes).toEqual([NO_ANSWER, 'NOT_CONNECTED']);
});
