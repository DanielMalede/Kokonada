// SP-6: after a sign-out nothing of the person is left in the store: every field but the ones named here is as a new store has it.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';
import type { AppState } from '../appStore';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
/** The app's own, not the person's: where it is, what it just said, the phone's settings and its line to the server. */
const OURS: ReadonlyArray<keyof AppState> = [
  'screen', 'endNote', 'toast', 'ready', 'online', 'serverDown', 'startDown', 'downKind', 'onbStep', 'firstRun', 'coachDone', 'coachAck',
  'update', 'lang', 'langChoice', 'appLock', 'locked', 'covered', 'doc',
];

it('every personal field is back to its first value', async () => {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  srv.pulse = { body: { bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' }, restingHr: { bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' } };
  const device = new FakeDevice();
  device.strapNow = { name: 'My strap' };
  const h = await accountHarness({ srv, device, local: new FakeLocal(), signedIn: true });
  await tick();
  const first = (await accountHarness({ local: new FakeLocal(), device: new FakeDevice(), boot: false })).s();
  h.live.read(70);
  await h.s().refreshPulse();
  h.s().tapPlate({ x: 0.2, y: 0.3 });
  await h.s().makeSet(); await tick();
  await h.s().openReceipt(h.s().set.momentId!, 'playing'); await tick();
  h.s().openEmail({ lockEmail: 'me@example.com', relog: true });
  h.store.setState({
    exportView: { phase: 'ready', handle: 'x1', sizeLabel: '1 MB' }, stepUpToken: 'tok-9f3', minor: true,
    stepUp: { action: 'export', sent: true, sendErr: null, err: null, busy: false }, wdHeld: { at: 'a', model: 'm', deleteAt: 'd' },
  });
  expect([h.s().pulse.data?.restingHr?.bpm, h.s().device.strap.name, !!h.s().receipt.momentId, h.s().liveHr?.bpm]).toEqual([55, 'My strap', true, 70]);
  await h.s().signOut(); await tick();
  const now = h.s();
  const left = (Object.keys(first) as Array<keyof AppState>).filter((k) => typeof first[k] !== 'function' && !OURS.includes(k) && JSON.stringify(now[k]) !== JSON.stringify(first[k]));
  expect(left).toEqual([]);
  expect(JSON.stringify(now)).not.toMatch(/My strap|me@example\.com|tok-9f3/);
});
