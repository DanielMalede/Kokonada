// RA-6: the old set's music, started by a run that was killed, is paused only while Spotify is really on one of its songs and no set
// of ours is on or on its way. Nothing is opened when the phone is silent.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

const OLD = ['spotify:track:o1', 'spotify:track:o2'];
class World implements RemoteLike {
  uri: string | null = OLD[1];
  paused = false;
  linked = false;
  sounds: boolean | null = true;
  refuses = false;
  gate: Promise<void> | null = null;
  did: string[] = [];
  private cbs = new Set<(s: RemoteState) => void>();
  async isConnected() { return this.linked; }
  async connect() { this.did.push('connect'); if (this.gate) await this.gate; if (this.refuses) throw new Error('no'); this.linked = true; }
  async unlink() { this.did.push('close'); this.linked = false; }
  async playUri(uri: string) { this.did.push('play'); this.uri = uri; this.paused = false; this.cbs.forEach((cb) => cb({ trackUri: uri, isPaused: false })); }
  async pause() { this.did.push('pause'); this.paused = true; }
  async resume() { /* not here */ }
  async getPlayerState() { return { trackUri: this.uri, isPaused: this.paused }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
  phone = { watch: () => undefined, sounding: async () => this.sounds, soundAfter: async () => null, onSound: () => () => undefined, pauseCause: async () => null };
}
const settle = () => new Promise<void>((r) => setTimeout(r, 20));

it.each([['on a song of it', OLD[1], false, ['connect', 'pause', 'close']], ['on other music', 'spotify:track:mine', false, ['connect', 'close']], ['paused already', OLD[0], true, ['connect', 'close']]] as const)(
  'Spotify is %s', async (_, uri, paused, did) => {
    const w = new World(); w.uri = uri; w.paused = paused;
    await spotifyPlayer(w).quiet!(OLD, () => true);
    await settle();
    expect(w.did).toEqual(did);
  });

it('the phone is silent, or Spotify cannot be reached: nothing is opened, nothing breaks', async () => {
  const w = new World(); w.sounds = false;
  await spotifyPlayer(w).quiet!(OLD, () => true);
  expect(w.did).toEqual([]);
  const v = new World(); v.refuses = true;
  await expect(spotifyPlayer(v).quiet!(OLD, () => true)).resolves.toBe(true);
  expect(v.did).toEqual(['connect']);
});

it('a set was started meanwhile: it is not paused, also when it has one of those songs', async () => {
  const w = new World();
  let open!: () => void;
  w.gate = new Promise<void>((r) => { open = r; });
  const p = spotifyPlayer(w);
  const quiet = p.quiet!(OLD, () => true);
  await settle();
  const play = p.play([OLD[1]]);
  open();
  await quiet;
  expect(await play).toBe(true);
  expect([w.did.includes('pause'), w.paused, w.linked]).toEqual([false, false, true]);
});

it.each(['while the link opens', 'while Spotify is read'])('it is not wanted any more (%s): nothing is paused, and the link is closed (RA-12)', async (when) => {
  const w = new World();
  let wanted = true;
  let go!: () => void;
  const gate = new Promise<void>((r) => { go = r; });
  if (when === 'while the link opens') w.gate = gate; else w.getPlayerState = async () => { await gate; return { trackUri: OLD[0], isPaused: false }; };
  const quiet = spotifyPlayer(w).quiet!(OLD, () => wanted);
  await settle();
  wanted = false;
  go();
  expect(await quiet).toBe(false);
  await settle();
  expect(w.did).toEqual(['connect', 'close']);
});

it('not wanted any more after a song that never started: the link is closed at once, as a sleeping app\'s timers stand still (RA-15)', async () => {
  jest.useFakeTimers();
  try {
    const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
    const w = new World();
    w.playUri = async () => { w.did.push('play'); }; // asked for, and never heard
    const p = spotifyPlayer(w);
    const play = p.play(['spotify:track:n1']);
    await pass(9_000);
    expect([await play, w.linked]).toEqual([false, true]);
    let wanted = true;
    let go!: () => void;
    const gate = new Promise<void>((r) => { go = r; });
    w.getPlayerState = async () => { await gate; return { trackUri: OLD[0], isPaused: false }; };
    const quiet = p.quiet!(OLD, () => wanted);
    await pass(0);
    wanted = false; // the app went behind another one: the store lets go of the link at once, and then the read answers
    p.release!({ now: true });
    go();
    await pass(0);
    expect(await quiet).toBe(false);
    await pass(0);
    expect([w.linked, w.did.includes('pause')]).toEqual([false, false]);
  } finally { jest.useRealTimers(); }
});
