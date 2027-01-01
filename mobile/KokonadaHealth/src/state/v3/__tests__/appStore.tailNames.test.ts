// MB-848 (BE-870; http.md H-03, socket.md S-20): after a long pause the server may answer with built songs whose names are null.
// The phone uses the names it holds by id: those of the set as it was made and of every change that carried names.
import { accountHarness } from './__fixtures__/accountHarness';

const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
type Harness = Awaited<ReturnType<typeof accountHarness>>;
const open: Harness[] = [];
afterEach(() => { open.splice(0).forEach((h) => h.s().dispose()); });

async function playing() {
  const h = await accountHarness({ signedIn: 'uA', covers: true });
  open.push(h);
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await flush();
  expect(h.s().set.phase).toBe('playing');
  return { h, setId: h.s().set.setId! };
}
const bare = (n: number) => ({ id: `t${n}`, uri: `spotify:track:t${n}`, title: null, artist: null, art: null });
const tail = (h: Harness, setId: string, rev: number, ...n: number[]) => { h.srv.push('set_tail', { v: 3, setId, rev, fromIndex: 1, tracks: n.map(bare) }); return flush(); };

it('a named change, then the built songs without names: the names of the build are back, covers too', async () => {
  const { h, setId } = await playing();
  const built = h.s().tracks;
  h.srv.retail(setId, [11, 12, 13, 14]);
  await flush();
  expect(h.s().tracks[1].title).toBe('Song 11');
  await tail(h, setId, 9, 2, 3, 4, 5);
  expect(h.player.uris).toEqual([1, 2, 3, 4, 5].map((n) => `spotify:track:t${n}`));
  expect(h.s().tracks).toEqual(built);
  expect(built[1]).toMatchObject({ title: 'Song 2', artist: 'Artist 2' });
});

it('the names of an earlier change are held too; a song never named stays without one', async () => {
  const { h, setId } = await playing();
  h.srv.retail(setId, [11, 12, 13, 14]);
  await flush();
  h.srv.retail(setId, [21, 22, 23, 24]);
  await flush();
  await tail(h, setId, 9, 11, 99);
  expect(h.s().tracks.slice(1)).toEqual([
    expect.objectContaining({ id: 't11', title: 'Song 11', artist: 'Artist 11' }),
    expect.objectContaining({ id: 't99', title: null, artist: null }),
  ]);
});
