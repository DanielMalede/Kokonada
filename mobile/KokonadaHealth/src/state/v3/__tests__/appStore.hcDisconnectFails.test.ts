// RA-A14: Health Connect did not take its permissions back. The reads are off all the same: the person is told, and the row says so.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeServer } from './__fixtures__/fakeServer';

it('a failed disconnect says so, shows the source as not connected and keeps the dialog for another try', async () => {
  const srv = new FakeServer();
  srv.consent.grantId = 'g0';
  const device = new FakeDevice();
  device.hc.granted = 'all';
  const h = await accountHarness({ signedIn: true, srv, device });
  await h.s().loadDevice();
  expect(h.s().device.hcGrant).toBe('all');
  const real = device.healthConnect.disconnect;
  device.healthConnect.disconnect = async () => false;
  h.s().openSheet({ kind: 'hcdisc' });
  await h.s().hcDisconnect();
  expect([h.s().toast?.key, h.s().device.hcGrant, h.s().device.hcLost, h.s().sheet]).toEqual(['spoff.failed', 'none', false, { kind: 'hcdisc' }]);
  device.healthConnect.disconnect = real;
  await h.s().hcDisconnect();
  expect([h.s().toast?.key, h.s().sheet]).toEqual(['hcd.done', null]);
});
