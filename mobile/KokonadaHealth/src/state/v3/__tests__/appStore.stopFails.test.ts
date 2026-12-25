// MB-498: Spotify did not pause when the set ended. The set is over, and the person is told that Spotify did not answer: never a
// silent "ended" screen over music.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

const flush = async (n = 5) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function playing() {
  const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
  h.s().tapPlate({ x: 0.35, y: -0.6 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return h;
}

it.each([false, true])('the set is ended by the person (Spotify refuses the pause: %s)', async (fails) => {
  const h = await playing();
  h.player.stopFails = fails;
  await h.s().endSet('user_stopped');
  await flush();
  expect([h.s().set.phase, h.player.playsOn, h.s().toast?.key === 'play.noControl']).toEqual(['ended', fails, fails]);
});

it('ended with no connection: told as well', async () => {
  const h = await playing();
  h.player.stopFails = true;
  h.s().setOnline(false);
  await h.s().endSet('user_stopped');
  await flush();
  expect([h.s().set.phase, h.s().toast?.key]).toEqual(['ended', 'play.noControl']);
});

it('the sign-out: it goes through, and Spotify that plays on is told', async () => {
  const h = await playing();
  h.player.stopFails = true;
  await h.s().signOut();
  await flush();
  expect([h.s().session, h.s().screen, h.s().toast?.key]).toEqual([null, 'age', 'play.noControl']);
});
