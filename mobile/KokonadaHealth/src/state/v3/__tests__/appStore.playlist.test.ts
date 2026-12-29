// MB-661: the set's playlist goes from the server's answer to the player, and a set that went on while the app slept is
// told to the server once, where it really is.
import { accountHarness } from './__fixtures__/accountHarness';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const LIST = 'spotify:playlist:kokonadaSession';
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });
const boundaries = (h: Harness) => h.srv.log.filter((l) => l.event === 'set_boundary').map((l) => [l.payload.toIndex, l.payload.cause]);

async function playing(contextUri: string | null) {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.srv.contextUri = contextUri;
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return h;
}

it.each([LIST, null])('the player gets the playlist the server attached (%s)', async (uri) => {
  const h = await playing(uri);
  expect(h.player.contexts).toEqual([uri]);
});

it('the next set never gets the playlist of the one before', async () => {
  const h = await playing(LIST);
  await h.s().endSet('user_stopped');
  await flush();
  h.srv.contextUri = null;
  h.s().backToBoard();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.player.contexts).toEqual([LIST, null]);
});

it('back after three songs: one boundary, to the song that plays, and the server is there too', async () => {
  const h = await playing(LIST);
  h.fg.leave();
  h.player.asleepAt = 3;
  h.fg.back();
  await flush();
  expect(boundaries(h)).toEqual([[3, 'natural']]);
  expect(h.s().set.trackIndex).toBe(3);
  expect(h.srv.sets.get(h.s().set.setId!)!.trackIndex).toBe(3);
});

it('the line comes back while that boundary is on its way: it is not sent twice', async () => {
  const h = await playing(LIST);
  let release!: () => void;
  h.srv.holdAck.set('set_boundary', new Promise<void>((r) => { release = r; }));
  h.fg.leave();
  h.player.asleepAt = 2;
  h.fg.back();
  await flush();
  h.srv.push('connect' as never, undefined);
  await flush();
  release();
  await flush();
  expect(boundaries(h)).toEqual([[2, 'natural']]);
});

it('back when the set was over: it ends as completed', async () => {
  const h = await playing(LIST);
  h.fg.leave();
  h.player.asleepAt = 5;
  h.fg.back();
  await flush();
  expect(h.srv.log.filter((l) => l.event === 'set_end').map((l) => l.payload.reason)).toEqual(['completed']);
});

it('back with nothing missed: nothing is sent', async () => {
  const h = await playing(LIST);
  h.fg.leave();
  h.fg.back();
  await flush();
  expect([h.player.looks, boundaries(h)]).toEqual([1, []]);
});

it('songs that change before the set starts: it starts song by song, and the set after it has its playlist again', async () => {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.srv.contextUri = LIST;
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  const built = h.s().makeSet();
  h.fg.leave(); // the set gets ready behind another app, and waits for the press
  await built;
  await flush();
  h.fg.back();
  await flush();
  const { setId } = h.s().set;
  expect([h.s().set.phase, h.s().genReady, h.player.contexts]).toEqual(['ready', true, []]);
  h.srv.push('set_tail', { v: 3, setId: setId!, rev: 1, fromIndex: 1, tracks: [{ id: 't11', uri: 'spotify:track:t11', title: null, artist: null, art: null }] });
  await flush();
  h.s().genPlay();
  await flush();
  expect([h.s().set.setId, h.s().set.phase, h.player.contexts]).toEqual([setId, 'playing', [null]]);
  await h.s().endSet('user_stopped');
  await flush();
  h.s().backToBoard();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.player.contexts).toEqual([null, LIST]);
});
