// MB-801: the music service is down for everyone (BE-860, prototype BNR :929). MB-802: a read the server refused for load is asked
// again when the server said, not every minute.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';

beforeEach(() => { jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const pass = (ms: number) => jest.advanceTimersByTimeAsync(ms);
async function open(srv = new FakeServer(), device = new FakeDevice()) {
  const h = await accountHarness({ srv, device, local: new FakeLocal(), signedIn: 'uA' });
  await pass(0);
  return { h, srv, device };
}

describe('MB-801: device.providerDown', () => {
  it('playlist_error with the reason sets it, the build fails with its own reason, and Spotify stays connected', async () => {
    const { h } = await open(new FakeServer({ failBuild: 'PROVIDER_DOWN', retryAfterSec: 120 }));
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet(); await pass(0);
    expect([h.s().device.providerDown, h.s().set.failure, h.s().device.spotify]).toEqual([true, 'provider_down', 'connected']);
    await pass(119_000);
    expect(h.s().device.providerDown).toBe(true);
    await pass(2_000);
    expect(h.s().device.providerDown).toBe(false);
  });

  it('a refused set_start sets it too; the next accepted one clears it', async () => {
    const { h, srv } = await open();
    const real = srv.socket.emitWithAck;
    srv.socket.emitWithAck = async (event, payload, ms) => (event === 'set_start' ? { ok: false, code: 'PROVIDER_DOWN', retryAfterSec: 600 } : real(event, payload, ms));
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet(); await pass(0);
    expect([h.s().device.providerDown, h.s().set.failure]).toEqual([true, 'provider_down']);
    srv.socket.emitWithAck = real;
    await h.s().retryBuild(); await pass(0);
    expect(h.s().device.providerDown).toBe(false);
  });

  it('with no wait named it still ends by itself; another failure does not set it; a sign-out clears it', async () => {
    const { h, srv } = await open(new FakeServer({ failBuild: 'PROVIDER_DOWN' }));
    h.s().tapPlate({ x: 0.2, y: 0.3 });
    await h.s().makeSet(); await pass(0);
    await pass(5 * 60_000 + 1);
    expect(h.s().device.providerDown).toBe(false);
    srv.opts.failBuild = 'GENERIC';
    await h.s().retryBuild(); await pass(0);
    expect(h.s().device.providerDown).toBe(false);
    srv.opts.failBuild = 'PROVIDER_DOWN';
    await h.s().retryBuild(); await pass(0);
    expect(h.s().device.providerDown).toBe(true);
    const out = h.s().signOut(); await pass(10_000); await out;
    expect(h.s().device.providerDown).toBe(false);
  });
});

describe('MB-802: the reads of a start that were refused', () => {
  const reads = (srv: FakeServer) => srv.log.filter((l) => l.event.startsWith('GET ')).length;

  it('a 429 is asked again when the server said, and not before; then the start is whole', async () => {
    const srv = new FakeServer(); srv.consent.grantId = 'gA'; srv.limited = 600;
    const { h } = await open(srv);
    h.srv.push('connect' as never, undefined); await pass(0); // the socket is up: the server is there
    const first = reads(srv);
    await pass(590_000);
    expect(reads(srv)).toBe(first);
    srv.limited = null;
    await pass(11_000);
    expect([h.s().grantId, h.s().nextPlan !== null, h.s().serverDown]).toEqual(['gA', true, false]);
  });

  it('MB-821: a 429 while the socket is up is an answer: the server is not called down, and the plan is asked again after the wait', async () => {
    const srv = new FakeServer(); srv.limited = 30;
    const h = await accountHarness({ srv, signedIn: 'uA', boot: false });
    h.srv.push('connect' as never, undefined); await pass(0);
    await h.s().boot(); // the start that was put off (a deletion taken back)
    expect([h.s().serverDown, h.s().startDown, h.s().nextPlan]).toEqual([false, 'no', null]);
    srv.limited = null;
    await pass(31_000);
    expect([h.s().nextPlan !== null, h.s().serverDown]).toEqual([true, false]);
    h.s().dispose();
  });

  it("Spotify's status refused with a wait holds the others too", async () => {
    const device = new FakeDevice(); device.statusWait = 300;
    const { h } = await open(new FakeServer(), device);
    await h.s().loadDevice();
    device.spCalls = [];
    await pass(290_000);
    expect(device.spCalls).toEqual([]);
    device.statusWait = null;
    await pass(11_000);
    expect([device.spCalls, h.s().device.spotify]).toEqual([['status'], 'connected']);
  });

  it('another failure is asked again after 60 s, as before', async () => {
    const device = new FakeDevice(); device.statusFails = true;
    const { h } = await open(new FakeServer(), device);
    await h.s().loadDevice();
    device.statusFails = false; device.spCalls = [];
    await pass(59_000);
    expect(device.spCalls).toEqual([]);
    await pass(2_000);
    expect(device.spCalls).toEqual(['status']);
  });
});
