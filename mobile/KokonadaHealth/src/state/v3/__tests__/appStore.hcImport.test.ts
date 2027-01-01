// UI-1026: the store tells the screens how far the Health Connect history is; MB-789: a set being made holds it back.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { createAppStore, type AppStore, type HcImport } from '../appStore';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

const open: AppStore[] = [];
afterEach(() => { open.splice(0).forEach((x) => x.getState().dispose()); });

async function setup() {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  const h = await accountHarness({ signedIn: true, srv, boot: false });
  const subs = new Set<() => void>();
  const lane = { state: 'part' as HcImport, holds: [] as string[] };
  const store: AppStore = createAppStore({
    ...h.svc,
    health: {
      isLinked: () => true, linked: async () => undefined, changed: async () => undefined,
      importState: () => lane.state, onImport: (cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, holdImport: (on) => { lane.holds.push(`${on}/${store.getState().set.phase}`); },
    },
  });
  open.push(store);
  await store.getState().boot();
  await tick();
  return { srv, lane, subs, store, s: () => store.getState(), tell: (v: HcImport) => { lane.state = v; subs.forEach((cb) => cb()); } };
}

it('what the last run left is there from the start, and each change after it', async () => {
  const h = await setup();
  const seen = [h.s().hcImport];
  for (const v of ['run', 'd30', 'idle'] as const) { h.tell(v); seen.push(h.s().hcImport); }
  expect(seen).toEqual(['part', 'run', 'd30', 'idle']);
  h.s().dispose();
  expect(h.subs.size).toBe(0);
});

it('a sign-out clears it', async () => {
  const h = await setup();
  await h.s().signOut();
  await tick();
  expect(h.s().hcImport).toBe('idle');
});

it('a set being made goes first: the import is held from the press until the music plays', async () => {
  const h = await setup();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet();
  await tick();
  expect(h.lane.holds).toEqual(['true/building', 'false/playing']);
});

it('a store that closes while a set is made lets the import go on', async () => {
  const h = await setup();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  h.srv.dropResult = true; // the server took it and has not answered yet
  void h.s().makeSet();
  await tick();
  h.s().dispose();
  expect(h.lane.holds).toEqual(['true/building', 'false/building']);
});
