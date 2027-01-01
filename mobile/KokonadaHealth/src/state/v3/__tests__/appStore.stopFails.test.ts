// MB-498: Spotify did not pause when the set ended. The set is over, and the person is told that Spotify did not answer: never a
// silent "ended" screen over music.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';

const flush = async (n = 5) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function playing(more: { device?: FakeDevice } = {}) {
  const h = await accountHarness({ ...more, signedIn: 'uA', local: new FakeLocal() });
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

it('the last song ended and Spotify plays on (MB-849): told, and a disposed store hears nothing', async () => {
  const h = await playing();
  h.player.playOnAfterEnd();
  expect(h.s().toast?.key).toBe('play.noControl');
  const said = h.s().toast?.id;
  h.s().dispose();
  h.player.playOnAfterEnd();
  expect(h.s().toast?.id).toBe(said);
});

describe('the line comes back and the server says the set is over (MB-850)', () => {
  async function back(h: Awaited<ReturnType<typeof playing>>) {
    h.srv.push('disconnect' as never, 'transport close');
    expect(h.s().serverDown).toBe(true);
    h.srv.sets.get(h.s().set.setId!)!.status = 'ended';
    h.srv.push('connect' as never, undefined);
  }

  it('Spotify never answers the stop: the server is no longer said to be down after two seconds', async () => {
    const h = await playing();
    h.player.stop = () => new Promise<never>(() => undefined);
    jest.useFakeTimers();
    try {
      await back(h);
      await jest.advanceTimersByTimeAsync(2_100);
      expect([h.s().set.phase, h.s().serverDown]).toEqual(['ended', false]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('Spotify did not pause: told', async () => {
    const h = await playing();
    h.player.stopFails = true;
    await back(h);
    await flush(12);
    expect([h.s().set.phase, h.s().serverDown, h.s().toast?.key]).toEqual(['ended', false, 'play.noControl']);
  });
});

it.each([[true, 'spoff.done'], [false, 'spoff.queued']] as const)('Spotify is disconnected while it plays on (online: %s): %s, and then that it did not answer (MB-851)', async (online, first) => {
  const device = new FakeDevice();
  const h = await playing({ device });
  h.player.stopFails = true;
  if (!online) { h.srv.online = false; device.online = false; h.s().setOnline(false); }
  const said: string[] = [];
  h.store.subscribe((s) => { if (s.toast && said[said.length - 1] !== s.toast.key) said.push(s.toast.key); });
  await h.s().spotifyDisconnect();
  await flush();
  expect([h.s().device.spotify, said.slice(-2)]).toEqual(['not_connected', [first, 'play.noControl']]);
});

it('the account\'s deletion waits, and Spotify plays on behind its screen: told (MB-851)', async () => {
  const h = await playing();
  h.player.stopFails = true;
  h.lock.can = 'ok';
  h.srv.online = false;
  h.s().setOnline(false);
  void h.s().deleteAccount();
  await flush(12);
  expect([h.s().screen, h.s().deletion.phase, h.s().toast?.key]).toEqual(['delpend', 'queued', 'play.noControl']);
});
