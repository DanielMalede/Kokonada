// MB-898: one press opens Spotify's sign-in at most once. Spotify here has a sign-in of its own: a silent connect without it is
// refused, a pressed one shows the screen and goes by what the person does there.
import { spotifyPlayer, type RemoteLike } from '../spotifyPlayer';

const tick = () => new Promise((r) => setTimeout(r, 0));

class World implements RemoteLike {
  screens = 0;
  signedIn = false;
  linked = false;
  person: 'signs in' | 'cancels' | 'fails' = 'cancels';
  /** A silent connect waits for this. */
  gate: Promise<void> | null = null;
  async isConnected() { return this.linked; }
  async connect({ interactive }: { interactive: boolean }) {
    if (!interactive && this.gate) await this.gate;
    if (!this.signedIn) {
      if (!interactive) throw Object.assign(new Error('sign in'), { code: 'NEEDS_SIGN_IN' });
      this.screens += 1;
      await tick();
      if (this.person === 'cancels') throw Object.assign(new Error('left'), { code: 'NEEDS_SIGN_IN' });
      if (this.person === 'fails') throw Object.assign(new Error('no answer'), { code: 'CONNECTION_FAILED' });
      this.signedIn = true;
    }
    this.linked = true;
  }
  async playUri() { /* not here */ }
  async pause() { /* not here */ }
  async resume() { /* not here */ }
  onPlayerStateChanged() { return () => undefined; }
}

it.each([['cancels', 'needs_sign_in'], ['fails', 'failed'], ['signs in', 'connected']] as const)('one press, the person %s: one screen, and the answer is %s', async (person, answer) => {
  const w = new World(); w.person = person;
  const p = spotifyPlayer(w);
  expect([await p.connect!({ interactive: true }), w.screens]).toEqual([answer, 1]);
  await p.connect!({ interactive: true });
  expect(w.screens).toBe(person === 'signs in' ? 1 : 2); // a new press may show it again
});

it.each(['cancels', 'signs in'] as const)('a press while a silent attempt is still out reaches the sign-in, once (the person %s)', async (person) => {
  const w = new World(); w.person = person;
  let go: () => void = () => undefined;
  w.gate = new Promise<void>((r) => { go = r; });
  const p = spotifyPlayer(w);
  const silent = p.connect!({ interactive: false });
  const pressed = p.connect!({ interactive: true });
  await tick();
  expect(w.screens).toBe(0);
  go();
  expect([await silent, await pressed, w.screens]).toEqual(['needs_sign_in', person === 'signs in' ? 'connected' : 'needs_sign_in', 1]);
});

it('a second press while the screen is open shows no second one', async () => {
  const w = new World();
  const p = spotifyPlayer(w);
  await Promise.all([p.connect!({ interactive: true }), p.connect!({ interactive: true })]);
  expect(w.screens).toBe(1);
});

it('a silent connect never shows it', async () => {
  const w = new World();
  expect([await spotifyPlayer(w).connect!({ interactive: false }), w.screens]).toEqual(['needs_sign_in', 0]);
});
