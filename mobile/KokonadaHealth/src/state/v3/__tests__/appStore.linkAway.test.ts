// MB-1012 (F-12): the link to Spotify is not kept open behind another app for a set that does not play: one that failed and is left on
// the screen, one that waits for its press, one that is still being built. A set that plays keeps it.
import { accountHarness } from './__fixtures__/accountHarness';

type H = Awaited<ReturnType<typeof accountHarness>>;
beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const tick = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const press = async (h: H) => { h.s().tapPlate({ x: 0.3, y: 0.2 }); void h.s().makeSet(); await tick(); };

/** Spotify asked for its sign-in, the person pressed "open Spotify", and it still did not start the song. */
const failedLinked = async (): Promise<H> => {
  const h = await accountHarness({ signedIn: true });
  h.player.link = 'needs_sign_in';
  await press(h);
  h.player.refuse = true;
  await h.s().spotifyWake(); await tick();
  expect([h.s().set.phase, h.s().set.failure, h.player.up]).toEqual(['failed', 'no_provider', true]);
  return h;
};

it('a failed set on the screen: the link is let go of when the app goes behind, and "try again" plays afterwards', async () => {
  const h = await failedLinked();
  h.fg.leave(); await tick();
  expect([h.s().set.phase, h.player.up]).toEqual(['failed', false]);
  h.fg.back(); await tick();
  h.player.refuse = false;
  await h.s().retryBuild(); await tick();
  expect([h.s().set.phase, h.player.playing]).toEqual(['playing', true]);
});

it('a set that was being built, and then waits for its press behind another app: no link meanwhile; the press plays it', async () => {
  const h = await accountHarness({ signedIn: true });
  h.srv.dropResult = true;
  await press(h);
  h.player.up = true; // opened by the connect button for this set
  h.fg.leave(); await tick();
  expect([h.s().set.phase, h.player.up]).toEqual(['building', false]);
  const reqId = h.s().set.reqId!;
  const [setId, held] = [...h.srv.sets.entries()].find(([, v]) => v.reqId === reqId)!;
  h.srv.push('playlist_ready', { reqId, setId, plan: held.plan, tracks: [{ id: 't1', uri: 'spotify:track:t1', title: 'Song', artist: 'A' }] });
  await tick();
  expect([h.s().genReady, h.player.up, h.player.playing]).toEqual([true, false, false]);
  h.fg.back(); await tick();
  h.player.up = true;
  h.fg.leave(); await tick(); // again, with the set waiting
  expect([h.s().genReady, h.player.up]).toEqual([true, false]);
  h.fg.back(); await tick();
  h.s().genPlay(); await tick();
  expect([h.s().set.phase, h.player.playing]).toEqual(['playing', true]);
});

it('the song that was on its way fails while the app is behind: let go of then', async () => {
  const h = await accountHarness({ signedIn: true });
  h.player.up = true;
  let fail!: (ok: boolean) => void;
  jest.spyOn(h.player, 'play').mockImplementation(() => new Promise<boolean>((r) => { fail = r; }));
  const release = jest.spyOn(h.player, 'release');
  await press(h);
  h.fg.leave(); await tick();
  expect([h.s().set.phase, release.mock.calls.length]).toEqual(['ready', 0]); // its start owns the link
  fail(false); await tick();
  expect([h.s().set.phase, h.player.up]).toEqual(['failed', false]);
});

it('a set that plays keeps its link', async () => {
  const h = await accountHarness({ signedIn: true });
  const release = jest.spyOn(h.player, 'release');
  await press(h);
  h.fg.leave(); await tick(60_000);
  expect([h.s().set.phase, h.player.playing, release.mock.calls.length]).toEqual(['playing', true, 0]);
});

it('Spotify\'s own sign-in covers the app: the link that is being made for it is kept', async () => {
  const h = await accountHarness({ signedIn: true });
  h.player.link = 'needs_sign_in';
  await press(h);
  const release = jest.spyOn(h.player, 'release');
  let signedIn!: () => void;
  h.player.connectGate = new Promise<void>((r) => { signedIn = r; });
  const woke = h.s().spotifyWake();
  h.fg.leave(); await tick(5_000);
  expect(release).not.toHaveBeenCalled();
  h.fg.back(); signedIn();
  await woke; await tick();
  expect([h.s().set.phase, release.mock.calls.length]).toEqual(['playing', 0]);
});
