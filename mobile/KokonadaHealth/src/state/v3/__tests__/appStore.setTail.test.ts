// BE-417, MB-760: a steer that is heard. The server says which songs come now (S-20, or H-03 after a lost line); the player
// and the screen take the same ones, the song that plays is never touched, and the words claim only what changed.
import { accountHarness } from './__fixtures__/accountHarness';
import { tailOf } from '../../../net/setClient';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });

async function playing() {
  const h = await accountHarness({ signedIn: 'uA' });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { ...h, setId: h.s().set.setId! };
}
const uris = (...n: number[]) => n.map((i) => `spotify:track:t${i}`);
const shown = (h: Harness) => h.s().tracks.map((t) => t.uri);
const same = (h: Harness, ...n: number[]) => { expect(h.player.uris).toEqual(uris(...n)); expect(shown(h)).toEqual(uris(...n)); };

describe('S-20: the songs after the current one', () => {
  it('softer: the server\'s new songs play next, and up next shows them with their names', async () => {
    const h = await playing();
    h.srv.steerSongs = () => [11, 12, 13, 14];
    await h.s().steer(-1);
    await flush();
    same(h, 1, 11, 12, 13, 14);
    expect(h.s().tracks[1]).toMatchObject({ id: 't11', title: 'Song 11', artist: 'Artist 11' });
    expect([h.s().set.steer.waiting, h.s().toast?.key]).toEqual([-1, 'steer.toast.softer']);
    h.player.finishTrack();
    await flush();
    expect([h.player.uris[h.player.index], h.s().set.steer]).toEqual([uris(11)[0], { waiting: null, now: -1 }]);
    expect(h.srv.log.filter((l) => l.event === 'set_boundary').pop()!.payload).toMatchObject({ toIndex: 1, trackId: 't11' });
  });

  it('a repeated and an older change are ignored; a newer one is taken', async () => {
    const h = await playing();
    h.srv.retail(h.setId, [21, 22, 23, 24]);
    const old = h.srv.tailOf(h.setId)!;
    h.srv.retail(h.setId, [31, 32, 33, 34]);
    h.srv.push('set_tail', { v: 3, setId: h.setId, ...old });
    await flush();
    same(h, 1, 31, 32, 33, 34);
    h.srv.retail(h.setId, [41, 42, 43, 44]);
    await flush();
    same(h, 1, 41, 42, 43, 44);
  });

  it('another set\'s change, and one that is not a whole list, change nothing', async () => {
    const h = await playing();
    const tracks = [{ id: 't9', uri: 'spotify:track:t9', title: null, artist: null, art: null }];
    h.srv.push('set_tail', { v: 3, setId: 'other', rev: 1, fromIndex: 1, tracks });
    h.srv.push('set_tail', { v: 3, setId: h.setId, rev: 1, fromIndex: 1, tracks: [{ id: 't9' }, ...tracks] });
    h.srv.push('set_tail', { v: 3, setId: h.setId, rev: 1, fromIndex: 9, tracks });
    await flush();
    same(h, 1, 2, 3, 4, 5);
    h.srv.retail(h.setId, [11, 12, 13, 14]); // rev 1 was not used up by what was refused
    await flush();
    same(h, 1, 11, 12, 13, 14);
  });

  it('the phone is ahead of the change: only what comes after its song is replaced, and the server is told the song', async () => {
    const h = await playing();
    let release!: () => void;
    h.srv.holdAck.set('set_boundary', new Promise<void>((r) => { release = r; }));
    await h.s().next();
    h.srv.retail(h.setId, [11, 12, 13, 14]); // made for a phone still on the first song
    await flush();
    same(h, 1, 2, 12, 13, 14);
    release();
    await flush();
    expect(h.srv.sets.get(h.setId)!.songs).toEqual([1, 2, 12, 13, 14]);
  });

  it('the line was down when the songs changed: they are taken after it comes back, once', async () => {
    const h = await playing();
    h.srv.online = false;
    h.srv.retail(h.setId, [11, 12, 13, 14]);
    await flush();
    same(h, 1, 2, 3, 4, 5);
    h.srv.online = true;
    h.srv.push('connect' as never, undefined);
    await flush();
    same(h, 1, 11, 12, 13, 14);
  });

  it('the next set starts its own count of changes', async () => {
    const h = await playing();
    h.srv.retail(h.setId, [11, 12, 13, 14]);
    h.srv.retail(h.setId, [21, 22, 23, 24]);
    await flush();
    await h.s().endSet('user_stopped');
    await flush();
    h.s().backToBoard();
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet();
    await flush();
    same(h, 1, 2, 3, 4, 5);
    h.srv.retail(h.s().set.setId!, [31, 32, 33, 34]);
    await flush();
    same(h, 1, 31, 32, 33, 34);
  });

  it.each([null, {}, { rev: 0, fromIndex: 1, tracks: [] }, { rev: 1, fromIndex: -1, tracks: [] }, { rev: 1, fromIndex: 1 }, { rev: 1, fromIndex: 1, tracks: [null] }])(
    'not a tail: %j', (raw) => { expect(tailOf(raw)).toBeNull(); });
});

describe('the words of a press (S-06)', () => {
  it('no fitting song for now: nothing is claimed, and a later change is still taken', async () => {
    const h = await playing();
    h.srv.steerSongs = () => null;
    await h.s().steer(-1);
    expect([h.s().set.steer, h.s().set.trail, h.s().toast?.key]).toEqual([{ waiting: null, now: 0 }, [], 'steer.toast.kept']);
    h.srv.retail(h.setId, [11, 12, 13, 14]);
    await flush();
    same(h, 1, 11, 12, 13, 14);
    h.player.finishTrack();
    await flush();
    expect(h.s().set.steer).toEqual({ waiting: null, now: 0 }); // the change says no reason, so none is given
  });

  it('pressed in the last seconds of a song: the time left is the one now, and it lands one song later', async () => {
    const h = await playing();
    h.srv.steerSongs = () => [12, 13, 14];
    h.player.clock = { positionMs: 0, durationMs: 200_000 };
    await h.player.resume(); // the player's last word: the song's start
    h.account.clock += 190_000;
    await h.s().steer(1);
    await flush();
    expect(h.srv.log.filter((l) => l.event === 'steer_set').pop()!.payload.msToTrackEnd).toBe(10_000);
    expect(h.s().toast?.key).toBe('steer.toast.later.livelier');
    same(h, 1, 2, 12, 13, 14);
    await h.s().steer(1);
    expect(h.s().toast?.key).toBe('steer.already.later');
    h.player.finishTrack();
    expect(h.s().set.steer).toEqual({ waiting: 1, now: 0 });
    h.player.finishTrack();
    expect(h.s().set.steer).toEqual({ waiting: null, now: 1 });
  });

  it('an older server answers as before', async () => {
    const h = await playing();
    await h.s().steer(1);
    expect([h.s().set.steer.waiting, h.s().toast?.key]).toEqual([1, 'steer.toast.livelier']);
  });
});
