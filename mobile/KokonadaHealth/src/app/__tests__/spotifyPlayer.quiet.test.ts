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
    await spotifyPlayer(w).quiet!(OLD);
    await settle();
    expect(w.did).toEqual(did);
  });

it('the phone is silent, or Spotify cannot be reached: nothing is opened, nothing breaks', async () => {
  const w = new World(); w.sounds = false;
  await spotifyPlayer(w).quiet!(OLD);
  expect(w.did).toEqual([]);
  const v = new World(); v.refuses = true;
  await expect(spotifyPlayer(v).quiet!(OLD)).resolves.toBeUndefined();
  expect(v.did).toEqual(['connect']);
});

it('a set was started meanwhile: it is not paused, also when it has one of those songs', async () => {
  const w = new World();
  let open!: () => void;
  w.gate = new Promise<void>((r) => { open = r; });
  const p = spotifyPlayer(w);
  const quiet = p.quiet!(OLD);
  await settle();
  const play = p.play([OLD[1]]);
  open();
  await quiet;
  expect(await play).toBe(true);
  expect([w.did.includes('pause'), w.paused, w.linked]).toEqual([false, false, true]);
});
