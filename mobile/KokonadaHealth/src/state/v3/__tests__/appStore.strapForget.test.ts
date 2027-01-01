// RA-B17 (MB-746): "disconnected" is said only when Android really let the strap go.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';

const linked = async () => {
  const device = new FakeDevice();
  device.strapNow = { name: 'HRM-Pro' };
  const h = await accountHarness({ device, signedIn: true });
  await h.s().loadDevice();
  expect(h.s().device.strap.name).toBe('HRM-Pro');
  return { ...h, device };
};

it.each([
  ['Android refused', (d: FakeDevice) => { d.strapKept = true; }],
  ['the call failed', (d: FakeDevice) => { d.strap.forget = async () => { throw new Error('binder died'); }; }],
])('%s: the strap keeps its name and the press is said to have failed', async (_n, breakIt) => {
  const h = await linked();
  breakIt(h.device);
  await h.s().strapForget();
  expect([h.s().device.strap.name, h.s().toast?.key]).toEqual(['HRM-Pro', 'spoff.failed']);
});

it('control: a strap that was let go', async () => {
  const h = await linked();
  await h.s().strapForget();
  expect([h.s().device.strap.name, h.s().toast?.key]).toEqual([null, 'connect.strap.off']);
});
