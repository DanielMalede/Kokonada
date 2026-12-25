// MB-665, MB-666, MB-667: where a moment's heart rate came from goes with a withdrawal, a moment keeps the zone it was made
// in, and the body reading carries the server's personal baseline.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { bodyReading } from '../bodyReading';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const row = (src: 'user' | 'hr', kind: 'steer' | 'body_state') => ({ src, kind, d: null, bodyState: null, at: '2026-12-01T10:05:00.000Z', atTrack: 1 }) as never;
const moment = (momentId: string) => ({
  momentId, kind: 'set' as const, createdAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:40:00.000Z', taps: [{ x: 0, y: 0 }], contextKey: null, plan: null,
  answers: { fit: null, reasons: [], howNow: null }, tz: 'Asia/Jerusalem', hrSource: 'ble_strap' as const, hrUsed: true,
  trail: [row('user', 'steer'), row('hr', 'body_state')], tracks: null, tracksExpired: false, learnRows: 0,
});
async function granted() {
  const srv = new FakeServer();
  srv.consent.grantId = 'gA';
  srv.moments.push(moment('m1'), moment('m2'));
  const h = await accountHarness({ srv, local: new FakeLocal(), signedIn: 'uA' });
  await h.s().loadMoments();
  await h.s().openMoment('m1');
  const hr = () => [...h.s().moments.items, h.s().momentDetail!].map((m) => [m.hrSource, m.hrUsed, m.tz]);
  return { h, srv, hr };
}
const KEPT = ['ble_strap', true, 'Asia/Jerusalem'];
const GONE = [null, false, 'Asia/Jerusalem'];

describe('MB-665: a withdrawal clears the heart-rate source from every moment the phone holds', () => {
  it('at once, offline too; the zone and the person\'s own rows stay', async () => {
    const { h, srv, hr } = await granted();
    expect(hr()).toEqual([KEPT, KEPT, KEPT]);
    srv.online = false; h.s().setOnline(false);
    expect(await h.s().withdrawConsent()).toBe('pending');
    expect(hr()).toEqual([GONE, GONE, GONE]);
    expect(h.s().momentDetail!.trail.map((r) => r.src)).toEqual(['user']);
  });

  it('withdrawn on another phone', async () => {
    const { srv, hr } = await granted();
    srv.push('consent_withdrawn', { v: 3, grantId: 'gA', at: '2026-12-01T11:00:00.000Z' });
    await tick();
    expect(hr()).toEqual([GONE, GONE, GONE]);
  });

  it('a list read while the withdrawal is still owed does not bring it back', async () => {
    const { h, srv, hr } = await granted();
    srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    expect(await h.s().withdrawConsent()).toBe('pending');
    await h.s().loadMoments();
    await h.s().openMoment('m1');
    expect(hr()).toEqual([GONE, GONE, GONE]);
  });
});

describe('MB-666: the zone of the phone', () => {
  it('a set starts with it', async () => {
    const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
    h.svc.timeZone = () => 'Asia/Jerusalem';
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().makeSet();
    expect(h.srv.log.find((l) => l.event === 'set_start')!.payload.tz).toBe('Asia/Jerusalem');
  });

  it('a moment uploaded later keeps the zone it was made in, through a restart', async () => {
    const local = new FakeLocal();
    const h = await accountHarness({ signedIn: 'uA', local });
    h.svc.timeZone = () => 'Asia/Jerusalem';
    h.srv.online = false; h.s().setOnline(false);
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().saveMoment();
    h.srv.online = true;
    const next = await accountHarness({ signedIn: 'uA', local, srv: h.srv, boot: false });
    next.svc.timeZone = () => 'America/New_York';
    await next.s().boot();
    await tick();
    expect(h.srv.moments.map((m) => m.tz)).toEqual(['Asia/Jerusalem']);
  });

  it('none from the phone: kept as null, and the moment is saved', async () => {
    const h = await accountHarness({ signedIn: 'uA', local: new FakeLocal() });
    h.svc.timeZone = () => null;
    h.s().tapPlate({ x: 0.3, y: 0.3 });
    await h.s().saveMoment();
    expect(h.srv.moments.map((m) => m.tz)).toEqual([null]);
  });
});

it('MB-667: the body reading carries the baseline of H-26, and none when the server has none', async () => {
  const { h, srv } = await granted();
  const body = { bodyState: 'steady' as const, estimate: true as const, source: 'health_connect' as const, sampleAt: new Date(h.account.clock).toISOString() };
  const baseline = { bpm: 58, days: 12, compare: 'slightly_above' as const };
  srv.pulse = { body, restingHr: null, baseline };
  await h.s().refreshPulse();
  expect(bodyReading(h.s(), h.account.clock)?.baseline).toEqual(baseline);
  srv.pulse = { body, restingHr: null };
  await h.s().refreshPulse();
  expect(bodyReading(h.s(), h.account.clock)?.baseline).toBeNull();
});
