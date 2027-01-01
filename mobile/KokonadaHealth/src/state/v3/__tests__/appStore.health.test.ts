// MB-557 in the store: a source linked in the app tells the health lane, a source taken away too; a grant or a paired strap
// this account did not link here is not shown as its own; the number and the two cards say what is really known.
import { accountHarness, FakeLiveHr } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import { bodyReading } from '../bodyReading';
import { healthCards, STRAP_LOST_MS } from '../healthCards';
import { pillOf } from '../boardHeader';
import { createAppStore } from '../appStore';

const tick = async (n = 6) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function setup(phone: (d: FakeDevice) => void = () => undefined) {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  const device = new FakeDevice();
  device.systemDialogs = 'native';
  phone(device);
  const h = await accountHarness({ signedIn: true, srv, device, boot: false });
  const lane = { linked: false, log: [] as string[] };
  const live = new FakeLiveHr();
  const store = createAppStore({
    ...h.svc, liveHr: live,
    health: { isLinked: () => lane.linked, linked: async () => { lane.linked = true; lane.log.push('linked'); }, changed: async () => { lane.log.push('changed'); } },
  });
  await store.getState().boot();
  await tick();
  return { ...h, device, lane, live, store, s: () => store.getState() };
}

it('Health Connect allowed: the lane hears of the link once; disconnected: it hears of the change', async () => {
  const h = await setup();
  await h.s().hcLink();
  await tick();
  expect([h.lane.log, h.s().device.hcGrant]).toEqual([['linked'], 'all']);
  await h.s().hcDisconnect();
  await tick();
  expect([h.lane.log, h.s().device.hcGrant]).toEqual([['linked', 'changed'], 'none']);
});

it('Health Connect refused: nothing is linked', async () => {
  const h = await setup((d) => { d.hc.grantOnAllow = 'none'; });
  await h.s().hcLink();
  expect(h.lane.log).toEqual([]);
});

it('a strap paired and forgotten; a pick that was cancelled links nothing', async () => {
  const h = await setup();
  h.device.strapSupported = false;
  await h.s().strapLink();
  expect(h.lane.log).toEqual([]);
  h.device.strapSupported = true;
  await h.s().strapLink();
  await tick();
  expect([h.lane.log, h.s().device.strap.name]).toEqual([['linked'], 'HRM-Pro']);
  await h.s().strapForget();
  expect([h.lane.log, h.s().device.strap.name]).toEqual([['linked', 'changed'], null]);
});

it('what another account left on the phone is not this one\'s: not shown as connected, and one press links it', async () => {
  const h = await setup((d) => { d.hc.granted = 'all'; d.strapNow = { name: 'HRM-Pro' }; });
  expect([h.s().device.hcGrant, h.s().device.strap.name, h.s().device.hcLost, pillOf(h.s(), h.account.clock)]).toEqual(['none', null, false, { kind: 'moodOnly' }]);
  await h.s().strapLink();
  await tick();
  expect([h.device.strapAsked, h.lane.log, h.s().device.strap.name, h.s().device.hcGrant]).toEqual([0, ['linked'], 'HRM-Pro', 'all']);
});

it('MB-817: Android\'s sheet closed with no answer: back in the app, the next press asks again', async () => {
  const h = await setup();
  let asked = 0;
  h.device.healthConnect.request = () => { asked += 1; return new Promise(() => undefined); };
  const first = h.s().hcLink();
  void h.s().hcLink();
  await tick();
  expect(asked).toBe(1);
  h.fg.leave();
  h.fg.back();
  await first; // the control that waited for it is free too
  void h.s().hcLink();
  await tick();
  expect(asked).toBe(2);
});

it('the way back from the phone\'s settings reads the sources again: access removed, "nearby devices" off', async () => {
  const h = await setup();
  await h.s().hcLink();
  await h.s().strapLink();
  await tick();
  h.device.hc.granted = 'none';
  h.device.nearby = false;
  h.fg.leave();
  h.fg.back();
  await tick();
  expect([h.s().device.hcLost, h.s().device.strapBlocked]).toEqual([true, true]);
  const c = healthCards(h.s(), h.account.clock);
  expect([c.hc.state, c.strap]).toEqual(['lost', { state: 'needsPermission', name: 'HRM-Pro', lastReadAt: null }]);
});

it('Health Connect\'s number has its own age and source and is never called live; the strap\'s wins while it is fresh', async () => {
  const h = await setup();
  await h.s().hcLink();
  const t0 = h.account.clock;
  h.live.current = () => ({ bpm: 74, ageMs: 4 * 60_000, source: 'health_connect' as const });
  h.live.read(74);
  expect(bodyReading(h.s(), t0)).toEqual({ bpm: 74, age: 'min', ageN: 4, source: 'health_connect', confidence: 'medium', baseline: null });
  expect(bodyReading(h.s(), t0 + 3 * 3_600_000)).toMatchObject({ bpm: 74, age: 'hours', confidence: 'low' });
  expect(pillOf(h.s(), t0)).toMatchObject({ kind: 'reading', reading: { bpm: 74 } });
  h.live.current = () => ({ bpm: 74, ageMs: 5_000, source: 'health_connect' as const });
  h.live.read(74);
  expect(bodyReading(h.s(), t0)).toMatchObject({ age: 'min', ageN: 1 });
  await h.s().strapLink();
  h.live.current = () => ({ bpm: 61, ageMs: 0 });
  h.live.read(61);
  expect([bodyReading(h.s(), t0), pillOf(h.s(), t0)]).toMatchObject([{ bpm: 61, age: 'live', source: 'ble_strap' }, { kind: 'live', bpm: 61 }]);
  expect(healthCards(h.s(), t0)).toEqual({
    hc: { state: 'connected', canSee: ['heartRate', 'restingHeartRate'], lastReadAt: null },
    strap: { state: 'connected', name: 'HRM-Pro', lastReadAt: t0 },
  });
  // The strap goes silent: the number is not live any more and the card says the link is gone; the last reading keeps its time.
  expect(healthCards(h.s(), t0 + STRAP_LOST_MS + 1).strap).toEqual({ state: 'lost', name: 'HRM-Pro', lastReadAt: t0 });
  await h.s().strapForget();
  expect(healthCards(h.s(), t0 + STRAP_LOST_MS + 1).strap).toEqual({ state: 'notConnected', name: null, lastReadAt: null });
});

it('a consent of an older wording is no consent: the store says it is outdated, and a new one clears it', async () => {
  const srv = new FakeServer();
  srv.consent = { grantId: 'g0', stale: true };
  const h = await accountHarness({ signedIn: true, srv });
  expect([h.s().grantId, h.s().consentOutdated]).toEqual([null, true]);
  h.svc.grantConsent = async () => { srv.consent = { grantId: 'g1' }; return 'g1'; };
  expect(await h.s().giveConsent()).toBe('ok');
  expect([h.s().grantId, h.s().consentOutdated]).toEqual(['g1', false]);
});

it('RA-8: a strap reading is one write of the store, with the number and when the strap was seen', async () => {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  const h = await accountHarness({ srv, signedIn: 'uA' });
  h.live.read(61); // the first one also ends "the strap is silent"
  const seen: Array<[number | undefined, number | null]> = [];
  const un = h.store.subscribe((s) => { seen.push([s.liveHr?.bpm, s.device.strapSeenAt]); });
  h.account.clock += 1_000;
  h.live.read(62);
  h.account.clock += 1_000;
  h.live.read(63);
  un();
  expect(seen).toEqual([[62, h.account.clock - 1_000], [63, h.account.clock]]);
  h.s().dispose();
});
