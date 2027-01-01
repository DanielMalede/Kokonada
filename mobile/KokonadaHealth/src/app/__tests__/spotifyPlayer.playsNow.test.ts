// MB-754: a pause passed its limit while this app slept. Before the set is ended Spotify is asked what it plays, and what
// the person chose there themselves is neither started over nor paused. Spotify here holds its own song and link; a deaf
// app is told nothing, as a sleeping one.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const A = 'spotify:track:a';
const B = 'spotify:track:b';
const THEIRS = 'spotify:track:theirs';

class World implements RemoteLike {
  uri: string | null = null;
  paused = true;
  deaf = false;
  hung = false;
  linked = false;
  connects = 0;
  /** The phone's own word on its sound; null: it does not know. */
  sound: boolean | null | undefined = undefined;
  played: string[] = [];
  private states = new Set<(s: RemoteState) => void>();
  private closed = new Set<() => void>();
  private snap = (): RemoteState => ({ trackUri: this.uri, isPaused: this.paused, positionMs: 60_000, durationMs: 180_000 });
  /** Something happened in Spotify, from here or by the person's own hand there. */
  now(uri: string | null, paused: boolean) { this.uri = uri; this.paused = paused; if (!this.deaf) this.states.forEach((cb) => cb(this.snap())); }
  close() { this.linked = false; this.now(this.uri, true); this.closed.forEach((cb) => cb()); }
  async isConnected() { return this.linked; }
  async connect() { this.connects += 1; this.linked = true; }
  async playUri(uri: string) { this.played.push(uri); this.now(uri, false); }
  async pause() { this.now(this.uri, true); }
  async resume() { this.now(this.uri, false); }
  getPlayerState(): Promise<RemoteState> { return this.hung ? new Promise(() => undefined) : Promise.resolve(this.snap()); }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.states.add(cb); return () => { this.states.delete(cb); }; }
  onDropped(cb: () => void) { this.closed.add(cb); return () => { this.closed.delete(cb); }; }
  phone = {
    watch: () => undefined,
    sounding: async () => (this.sound === undefined ? !this.paused : this.sound),
    soundAfter: async () => (this.sound === undefined ? !this.paused : this.sound),
    onSound: () => () => undefined,
    pauseCause: async () => null,
  };
}
async function pausedSet() {
  const w = new World();
  const p = spotifyPlayer(w);
  const seen: Array<[number, boolean, string | null]> = [];
  p.subscribe((s, cause) => seen.push([s.index, s.playing, cause]));
  expect(await p.play([A, B])).toBe(true);
  await p.pause();
  w.deaf = true;
  seen.length = 0;
  return { w, p, seen };
}

it('our song plays again, unheard: yes, and it is told as playing with no change of place', async () => {
  const { w, p, seen } = await pausedSet();
  w.now(A, false);
  expect(await p.playsNow!()).toBe(true);
  expect(seen).toEqual([[0, true, null]]);
});

it('still paused: no, and the stop that follows pauses Spotify as always', async () => {
  const { w, p } = await pausedSet();
  expect(await p.playsNow!()).toBe(false);
  w.now(A, false);
  await p.stop();
  expect(w.paused).toBe(true);
});

it('the person\'s own music plays: no, nothing of the set starts over it, and ending the set does not pause it', async () => {
  const { w, p } = await pausedSet();
  w.now(THEIRS, false);
  expect(await p.playsNow!()).toBe(false);
  await p.stop();
  await pass(60_000);
  expect([w.uri, w.paused, w.played]).toEqual([THEIRS, false, [A]]);
});

it('after that, a new set is stopped like any other', async () => {
  const { w, p } = await pausedSet();
  w.now(THEIRS, false);
  await p.playsNow!();
  await p.stop();
  w.deaf = false;
  expect(await p.play([B])).toBe(true);
  await p.stop();
  expect([w.uri, w.paused]).toEqual([B, true]);
});

it.each([[true, null], [null, null], [false, false]] as const)('Spotify does not answer and the phone\'s sound is %s: %s', async (sound, want) => {
  const { w, p } = await pausedSet();
  w.hung = true;
  w.sound = sound;
  const got: Array<boolean | null> = [];
  void p.playsNow!().then((v) => got.push(v));
  await pass(4_999);
  expect(got).toEqual([]);
  await pass(1);
  expect(got).toEqual([want]);
});

it('Spotify was closed during the pause: it is not opened again to be asked', async () => {
  const { w, p } = await pausedSet();
  const opened = w.connects;
  w.close();
  expect(await p.playsNow!()).toBe(false);
  expect(w.connects).toBe(opened);
});

it('no set: no', async () => {
  expect(await spotifyPlayer(new World()).playsNow!()).toBe(false);
});
