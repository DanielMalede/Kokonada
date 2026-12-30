// The first run is a fact of the account on this phone, kept over a start: "only the first time" (gen.first.0), the board's greeting and
// the splash's way all read it. It goes with wipeLocal and with the account, and another account on the phone starts as a first run.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { COACH_DONE_KEY } from '../appStore';
import type { FakeServer } from './__fixtures__/fakeServer';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;
/** A start of the app on the same phone; `who` null: nobody is signed in. */
const start = (local: FakeLocal, who: string | null, srv?: FakeServer) => accountHarness({ local, ...(srv ? { srv } : {}), ...(who ? { signedIn: who } : {}) });
const note = async (h: H) => { h.s().tapPlate({ x: 0.2, y: 0.3 }); await h.s().saveMoment(); await tick(); };

it('a new account on a new phone is a first run, and still is at the next start when nothing was done', async () => {
  const local = new FakeLocal();
  expect((await start(local, 'uA')).s().firstRun).toBe(true);
  expect((await start(local, 'uA')).s().firstRun).toBe(true);
});

it('a set that played: the next start is not a first run, before anything is read', async () => {
  const local = new FakeLocal();
  const h = await start(local, 'uA');
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet(); await tick();
  expect([h.s().set.phase, h.s().firstRun]).toEqual(['playing', false]);
  expect((await accountHarness({ local, signedIn: 'uA', boot: false })).s().firstRun).toBe(false);
});

it('a saved moment: the next start is not a first run', async () => {
  const local = new FakeLocal();
  await note(await start(local, 'uA'));
  expect((await start(local, 'uA')).s().firstRun).toBe(false);
});

it('a phone from before this: the coach was done there, so it is not a first run, and the mark becomes the account\'s', async () => {
  const local = new FakeLocal();
  local.setItem(COACH_DONE_KEY, '1');
  expect((await start(local, 'uA')).s().firstRun).toBe(false);
  expect((await start(local, 'uA')).s().firstRun).toBe(false);
  const b = await start(local, 'uB');
  expect([b.s().firstRun, b.s().coachDone]).toEqual([true, true]);
});

it('moments that were read: not a first run, now and at the next start; an empty archive says nothing', async () => {
  const phone = new FakeLocal();
  const h = await start(phone, 'uA');
  await note(h);
  const other = new FakeLocal(); // the same account on another phone
  const g = await accountHarness({ local: other, srv: h.srv, signedIn: 'uA', boot: false });
  expect(g.s().firstRun).toBe(true); // before the start has read the list
  await g.s().boot(); await tick();
  expect([g.s().moments.state, g.s().firstRun]).toEqual(['list', false]);
  expect((await start(other, 'uA')).s().firstRun).toBe(false);
  const e = await start(new FakeLocal(), 'uC');
  await e.s().loadMoments();
  expect([e.s().moments.state, e.s().firstRun]).toEqual(['empty', true]);
});

it('a sign-out takes it: the next account is a first run at once and after a start, until its own first set or moment', async () => {
  const local = new FakeLocal();
  const h = await start(local, 'uA');
  await note(h);
  await h.s().signOut(); await tick();
  expect(h.s().firstRun).toBe(true);
  expect([...local.disk.values()].filter((v) => v === 'uA')).toEqual([]);
  expect((await start(local, 'uB')).s().firstRun).toBe(true);
  const b = await start(local, 'uB');
  expect([b.s().firstRun, b.s().coachDone]).toEqual([true, true]); // the coach is the phone's: it is not shown twice (prototype :824)
  await note(b);
  expect((await start(local, 'uB')).s().firstRun).toBe(false);
});

it('another account after a session that ended without a wipe is a first run; the one that left finds its own', async () => {
  const local = new FakeLocal();
  await note(await start(local, 'uA'));
  await start(local, null); // the app closed and opened with nobody signed in
  expect((await start(local, 'uB')).s().firstRun).toBe(true);
  expect((await start(local, 'uA')).s().firstRun).toBe(false);
});

it('an account that is gone leaves nothing of it', async () => {
  const local = new FakeLocal();
  const h = await start(local, 'uA');
  await note(h);
  h.s().endedRemotely('account_deleted'); await tick();
  expect([h.s().firstRun, local.getItem(COACH_DONE_KEY)]).toEqual([true, null]);
});

it.each(['sent', 'queued'] as const)('the splash of a returning person never passes a deletion that is %s', async (phase) => {
  const local = new FakeLocal();
  await note(await start(local, 'uA'));
  const h = await start(local, 'uA');
  h.store.setState((s) => ({ screen: 'splash', deletion: { ...s.deletion, phase } }));
  h.s().go(h.s().firstRun ? 'onb' : 'session'); // PebbleRoot, at the splash's end
  expect([h.s().firstRun, h.s().screen]).toEqual([false, 'delpend']);
});
