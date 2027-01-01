// The first page of moments is read quietly at a start with a session, so "continue the last set" (prototype :532), "play the last set" of a
// failed build (:534) and the archive have their list at once. Quiet: no loading, no error, nothing kept on the phone.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { lastSetOf } from '../boardHeader';

const tick = async (n = 10) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(() => r(undefined), 0)); };
const reads = (srv: FakeServer) => srv.log.filter((l) => l.event.startsWith('GET /api/moments?')).length;
/** An account that has played one set, on a server the next start reads. */
async function played() {
  const srv = new FakeServer();
  const local = new FakeLocal();
  const h = await accountHarness({ srv, local, signedIn: 'uA' });
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet(); await tick();
  const id = h.s().set.momentId!;
  await h.s().endSet('user_stopped'); await tick();
  h.s().dispose();
  return { srv, local, id };
}

it('a start with a session: the last set is there with nothing opened, and no loading was shown on the way', async () => {
  const { srv, local, id } = await played();
  const kept = [...local.disk.keys()].sort();
  const h = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  const seen = new Set<string>();
  h.store.subscribe((s) => { seen.add(s.moments.state); });
  await h.s().boot(); await tick();
  expect([h.s().moments.state, lastSetOf(h.s())]).toEqual(['list', id]);
  expect([...seen].sort()).toEqual(['idle', 'list']);
  expect([...local.disk.keys()].sort()).toEqual(kept);
});

it('the first screen does not wait for it', async () => {
  const { srv, local } = await played();
  const h = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  h.svc.moments.list = () => new Promise(() => undefined);
  await h.s().boot();
  expect([h.s().ready, h.s().moments.state]).toEqual([true, 'idle']);
});

it('nobody signed in: nothing is read', async () => {
  const srv = new FakeServer();
  const h = await accountHarness({ srv, local: new FakeLocal() }); await tick();
  expect([reads(srv), h.s().moments.state]).toEqual([0, 'idle']);
});

it('a read that fails says nothing, and is made again when the line is back', async () => {
  const { srv, local, id } = await played();
  const h = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  const real = h.svc.moments.list.bind(h.svc.moments);
  h.svc.moments.list = async () => ({ ok: false as const, status: 503 }) as never;
  await h.s().boot(); await tick();
  expect([h.s().moments, h.s().toast, h.s().serverDown]).toEqual([{ state: 'idle', items: [] }, null, false]);
  h.svc.moments.list = real;
  srv.push('connect' as never, undefined); await tick(20);
  expect(lastSetOf(h.s())).toBe(id);
});

it('the archive opened meanwhile has its own read, and the quiet one never writes over it', async () => {
  const { srv, local, id } = await played();
  const h = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  const real = h.svc.moments.list.bind(h.svc.moments);
  let late: (r: unknown) => void = () => undefined;
  h.svc.moments.list = () => new Promise((r) => { late = r as never; });
  await h.s().boot();
  h.svc.moments.list = real;
  await h.s().loadMoments();
  late({ ok: true, status: 200, data: { items: [{ ...h.s().moments.items[0], momentId: 'old-page' }], next: null } }); await tick(); // RA-7: a good answer, and another page
  expect(h.s().moments.items.map((m) => m.momentId)).toEqual([id]);
  expect([h.s().moments.state, lastSetOf(h.s())]).toEqual(['list', id]);
});

it('a sign-out while it is out: nothing of the person comes in after it', async () => {
  const { srv, local } = await played();
  const h = await accountHarness({ srv, local, signedIn: 'uA', boot: false });
  const real = h.svc.moments.list.bind(h.svc.moments);
  let go: () => void = () => undefined;
  h.svc.moments.list = async (b) => { const r = await real(b); await new Promise<void>((x) => { go = x; }); return r; };
  await h.s().boot(); await tick();
  await h.s().signOut();
  go(); await tick();
  expect([h.s().moments, h.s().firstRun]).toEqual([{ state: 'idle', items: [] }, true]);
});

it('S-01: a last set that is gone on the server is not offered again from the list', async () => {
  const { srv, local, id } = await played();
  const h = await accountHarness({ srv, local, signedIn: 'uA' }); await tick();
  expect(lastSetOf(h.s())).toBe(id);
  srv.moments = [];
  await h.s().playLastSet(); await tick();
  expect([h.s().toast?.key, h.s().screen, lastSetOf(h.s())]).toEqual(['share.gone', 'session', null]);
});
