// MB-891: why the link of the last start was refused, kept for the store: a play that answers false says only that nothing plays.
import { spotifyPlayer, type RemoteLike, type RemoteState } from '../spotifyPlayer';

const SET = ['spotify:track:a', 'spotify:track:b'];

class World implements RemoteLike {
  linked = false;
  refuses: string | null = null;
  installed = true;
  asked: string[] = [];
  gate: Promise<void> | null = null;
  private cbs = new Set<(s: RemoteState) => void>();
  async isConnected() { return this.linked; }
  async isInstalled() { return this.installed; }
  async connect() {
    this.asked.push('connect');
    if (this.gate) await this.gate;
    if (this.refuses) throw Object.assign(new Error('refused'), { code: this.refuses });
    this.linked = true;
  }
  async playUri(uri: string) { this.cbs.forEach((cb) => cb({ trackUri: uri, isPaused: false })); }
  async pause() { /* not here */ }
  async resume() { /* not here */ }
  async getPlayerState() { this.asked.push('read'); return { trackUri: null, isPaused: true }; }
  onPlayerStateChanged(cb: (s: RemoteState) => void) { this.cbs.add(cb); return () => { this.cbs.delete(cb); }; }
}

// NEEDS_SIGN_IN is what the app's own connect makes of the module's NOT_LOGGED_IN; CONNECTION_FAILED is its 20 s limit too.
it.each([['NEEDS_SIGN_IN', true, 'needs_sign_in'], ['CONNECTION_FAILED', true, 'failed'], ['CONNECTION_FAILED', false, 'not_installed']] as const)(
  'refused with %s (installed: %s): %s, known in the step in which play() answers false', async (code, installed, why) => {
    const w = new World(); w.refuses = code; w.installed = installed;
    const p = spotifyPlayer(w);
    expect(p.startRefusal!()).toBeNull(); // no start was made
    const read = await p.play(SET).then((ok) => [ok, p.startRefusal!()]);
    expect(read).toEqual([false, why]);
  });

it('gone as soon as a new start begins, and null after one that had its link', async () => {
  const w = new World(); w.refuses = 'NEEDS_SIGN_IN';
  const p = spotifyPlayer(w);
  await p.play(SET);
  expect(p.startRefusal!()).toBe('needs_sign_in');
  w.refuses = null;
  const next = p.play(SET);
  expect(p.startRefusal!()).toBeNull();
  expect([await next, p.startRefusal!()]).toEqual([true, null]);
});

it('a start that was given up while its link was opening leaves no refusal behind', async () => {
  const w = new World(); w.refuses = 'NEEDS_SIGN_IN';
  let go: () => void = () => undefined;
  w.gate = new Promise<void>((r) => { go = r; });
  const p = spotifyPlayer(w);
  const play = p.play(SET);
  const stopped = p.stop();
  go();
  await stopped.catch(() => undefined);
  await new Promise((r) => setTimeout(r, 0));
  expect([await play, p.startRefusal!()]).toEqual([false, null]);
});

it('reading it opens no link and asks Spotify nothing', async () => {
  const w = new World(); w.refuses = 'CONNECTION_FAILED';
  const p = spotifyPlayer(w);
  await p.play(SET);
  w.asked = [];
  for (let i = 0; i < 3; i += 1) p.startRefusal!();
  await new Promise((r) => setTimeout(r, 0));
  expect(w.asked).toEqual([]);
});

it('a play with no songs says nothing of an older refusal (RA-B38)', async () => {
  const w = new World(); w.refuses = 'NEEDS_SIGN_IN';
  const p = spotifyPlayer(w);
  await p.play(SET);
  expect([await p.play([]), p.startRefusal!()]).toEqual([false, null]);
});
