// MB-840: Android remembers that its notification question was answered, and so does the app after a restart: a person who said no is not asked
// again by the same press, and is told where to allow it.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';

const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };

it('refused, then the app is started again: still refused, until it is allowed in the settings', async () => {
  const local = new FakeLocal();
  const device = new FakeDevice();
  const a = await accountHarness({ local, device, signedIn: 'uA' });
  await tick();
  a.s().ntfAsk('none');
  await a.s().ntfAnswer('deny');
  a.s().dispose();
  const b = await accountHarness({ local, device, srv: a.srv, signedIn: 'uA' });
  await tick();
  expect(b.s().device.notif).toMatchObject({ enabled: false, denied: true });
  b.s().ntfAsk('remind');
  expect([b.s().sheet, b.s().toast?.key]).toEqual([null, 'notif.offInSettings']);
  device.ntf.enabled = true;
  await b.s().loadDevice();
  expect(b.s().device.notif.denied).toBe(false);
  b.s().dispose();
});

it('never answered: asked', async () => {
  const h = await accountHarness({ local: new FakeLocal(), device: new FakeDevice(), signedIn: 'uA' });
  await tick();
  h.s().ntfAsk('remind');
  expect(h.s().sheet).toEqual({ kind: 'ntfask', after: 'remind' });
  h.s().dispose();
});
