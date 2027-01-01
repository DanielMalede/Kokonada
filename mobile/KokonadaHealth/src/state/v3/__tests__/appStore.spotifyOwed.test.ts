// MB-807 (prototype :770, :591, :844): Spotify disconnected without a connection. The phone's half is at once; the server's half
// waits for its account, goes out before anything can say "connected" again, and before a new link is made.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { pendingKey } from '../accountKeys';

const tick = async (n = 12) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;

async function start(o: { srv?: FakeServer; device?: FakeDevice; local?: FakeLocal; who?: string; boot?: boolean } = {}) {
  const srv = o.srv ?? new FakeServer();
  const device = o.device ?? new FakeDevice();
  const local = o.local ?? new FakeLocal();
  const h = await accountHarness({ srv, device, local, signedIn: o.who ?? 'uA', boot: o.boot });
  await tick();
  return { h, srv, device, local };
}
const line = (e: { h: H; srv: FakeServer; device: FakeDevice }, on: boolean) => { e.srv.online = on; e.device.online = on; e.h.s().setOnline(on); };
const starts = (srv: FakeServer) => srv.log.filter((l) => l.event === 'set_start').length;

it('offline: the music, the set and the link end on the phone now, and the server half is kept for the account', async () => {
  const e = await start();
  e.h.s().tapPlate({ x: 0.2, y: 0.3 });
  await e.h.s().makeSet(); await tick();
  expect(e.h.s().set.phase).toBe('playing');
  line(e, false);
  expect(await e.h.s().spotifyDisconnect()).toBe('queued');
  expect([e.h.player.playing, e.h.s().set.phase, e.h.s().device.spotify, e.h.s().toast?.key]).toEqual([false, 'idle', 'not_connected', 'spoff.queued']);
  expect(e.h.s().spotifyOwed).toEqual(expect.any(String));
  expect(e.local.disk.get(pendingKey('uA'))).toContain('spotifyOwed');
});

it('the line is back: it goes out before the status is read, "connected" never shows, and it is said', async () => {
  const e = await start();
  line(e, false);
  await e.h.s().spotifyDisconnect();
  const seen: string[] = [];
  const un = e.h.store.subscribe((s) => { seen.push(s.device.spotify); });
  void e.h.s().loadDevice(); // a read that began before
  e.device.spCalls = [];
  e.h.account.clock += 60_000;
  line(e, true);
  void e.h.s().loadDevice();
  await tick();
  await e.h.s().loadDevice();
  un();
  expect(e.device.spCalls.filter((c) => c === 'disconnect')).toHaveLength(1);
  expect(seen).not.toContain('connected');
  expect([e.h.s().spotifyOwed, e.h.s().device.spotify, e.device.sp.status, e.h.s().toast?.key]).toEqual([null, 'not_connected', 'not_connected', 'back.spotifyDone']);
  expect(e.local.disk.has(pendingKey('uA'))).toBe(false);
});

it('it survives a restart, and that start never shows "connected" though the server still says so', async () => {
  const e = await start();
  line(e, false);
  await e.h.s().spotifyDisconnect();
  e.h.s().dispose();
  e.srv.online = true; e.device.online = true;
  e.device.sp.disconnectResult = 'failed'; // refused at first
  const next = await start({ ...e, boot: false });
  const seen: string[] = [];
  next.h.store.subscribe((s) => { seen.push(s.device.spotify); });
  await next.h.s().boot(); await tick();
  await next.h.s().loadDevice();
  expect([next.h.s().device.spotify, next.h.s().device.spotifyRecent, seen.includes('connected')]).toEqual(['not_connected', true, false]);
  e.device.sp.disconnectResult = 'done';
  await next.h.s().flushPending();
  expect([next.h.s().spotifyOwed, e.device.sp.status]).toEqual([null, 'not_connected']);
});

it('online, with no answer: the same; refused: nothing changed', async () => {
  const e = await start();
  e.device.sp.disconnectResult = 'queued';
  expect(await e.h.s().spotifyDisconnect()).toBe('queued');
  expect([e.h.s().device.spotify, e.h.s().spotifyOwed !== null]).toEqual(['not_connected', true]);
  const f = await start();
  f.device.sp.disconnectResult = 'failed';
  expect(await f.h.s().spotifyDisconnect()).toBe('failed');
  expect([f.h.s().device.spotify, f.h.s().spotifyOwed]).toEqual(['connected', null]);
});

it('connecting again: the old link is taken away first, and with no such answer no new one is asked for', async () => {
  const e = await start();
  e.device.sp.disconnectResult = 'queued';
  await e.h.s().spotifyDisconnect();
  e.device.spCalls = [];
  e.device.sp.disconnectResult = 'failed';
  e.h.s().spotifyReconnect();
  await e.h.s().spotifyGo();
  expect([e.device.spCalls, e.h.s().device.spotifyFlow, e.h.s().toast?.key]).toEqual([['disconnect'], 'idle', 'spoff.failed']);
  e.device.spCalls = [];
  e.device.sp.disconnectResult = 'done';
  await e.h.s().spotifyGo(); await tick();
  expect([e.device.spCalls.slice(0, 2), e.h.s().device.spotify, e.h.s().spotifyOwed]).toEqual([['disconnect', 'connect'], 'connected', null]);
  await e.h.s().flushPending();
  expect([e.device.spCalls.filter((c) => c === 'disconnect').length, e.device.sp.status]).toEqual([1, 'connected']); // never after the new link
});

it('nothing is built on the old link while it waits', async () => {
  const e = await start();
  e.h.s().tapPlate({ x: 0.2, y: 0.3 });
  await e.h.s().makeSet(); await tick();
  await e.h.s().endSet('user_stopped');
  e.device.sp.disconnectResult = 'queued';
  await e.h.s().spotifyDisconnect();
  const before = starts(e.srv);
  await e.h.s().playLastSet(); await tick();
  e.h.s().tapPlate({ x: 0.2, y: 0.3 });
  await e.h.s().makeSet(); await tick();
  await e.h.s().retryBuild(); await tick();
  expect([starts(e.srv), e.h.s().set.phase, e.h.s().screen]).toEqual([before, 'idle', 'session']);
});

it('a withdrawal goes first and its sentence is the one said; one that is refused does not hold the disconnect', async () => {
  const srv = new FakeServer(); srv.consent.grantId = 'gA';
  const e = await start({ srv });
  line(e, false);
  await e.h.s().withdrawConsent();
  await e.h.s().spotifyDisconnect();
  srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
  e.h.account.clock += 60_000;
  line(e, true); await tick();
  expect([e.h.s().spotifyOwed, e.h.s().withdrawPending, e.h.s().toast?.key]).toEqual([null, 'gA', 'back.wdWait']);
});

it('not finished yet: "everything is synced" is not said', async () => {
  const e = await start();
  line(e, false);
  await e.h.s().spotifyDisconnect();
  e.h.s().clearToast(e.h.s().toast!.id);
  e.device.sp.disconnectResult = 'failed';
  e.h.account.clock += 60_000;
  line(e, true); await tick();
  expect([e.h.s().toast, e.h.s().spotifyOwed !== null]).toEqual([null, true]);
});

it('a sign-out keeps it for its account: nobody else sends it, and the next sign-in of that person does', async () => {
  const e = await start();
  e.device.sp.disconnectResult = 'failed';
  line(e, false);
  await e.h.s().spotifyDisconnect();
  await e.h.s().signOut(); await tick();
  expect(e.h.s().spotifyOwed).toBeNull();
  e.srv.online = true; e.device.online = true;
  e.device.sp.disconnectResult = 'done';
  e.device.spCalls = [];
  const other = await start({ ...e, who: 'uB' });
  await other.h.s().flushPending();
  expect(e.device.spCalls).not.toContain('disconnect');
  other.h.s().dispose();
  const back = await start({ ...e, who: 'uA' });
  expect([e.device.spCalls.filter((c) => c === 'disconnect').length, back.h.s().spotifyOwed]).toEqual([1, null]);
});
