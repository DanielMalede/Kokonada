// Onboarding (designer must-fix 11): the "seen" mark is kept in the encrypted store, so a restart does not show it
// again, and it goes when the account is deleted; the first run ends at "connect" while Spotify is not connected
// (prototype order onboarding -> ... -> connect -> session).
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { FakeServer } from './__fixtures__/fakeServer';
import { FakeDevice } from './__fixtures__/fakeDevice';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function open(local: FakeLocal, spotify: 'connected' | 'not_connected' = 'connected', srv = new FakeServer()) {
  const device = new FakeDevice();
  device.sp.status = spotify;
  const h = await accountHarness({ srv, local, device, signedIn: 'uA' });
  await flush();
  return { ...h, device };
}

describe('onboarding — designer must-fix 11', () => {
  it('finished once: the mark is kept, and after a restart the splash goes to the board, not onboarding', async () => {
    const local = new FakeLocal();
    const a = await open(local);
    a.s().go('onb');
    expect(a.s().screen).toBe('onb');
    a.s().onbNext(); a.s().onbNext(); a.s().onbNext();
    expect(a.s().screen).toBe('session');
    expect(local.getItem('pebble.onb.seen')).toBe('1');
    const b = await open(local);
    b.s().go('onb');
    expect(b.s().screen).toBe('session');
  });

  it('skipping counts as seen too', async () => {
    const local = new FakeLocal();
    const a = await open(local);
    a.s().go('onb');
    a.s().onbFinish();
    expect(a.s().screen).toBe('session');
    expect(local.getItem('pebble.onb.seen')).toBe('1');
  });

  it('Spotify not connected: the first run ends at "connect"', async () => {
    const a = await open(new FakeLocal(), 'not_connected');
    a.s().go('onb');
    a.s().onbFinish();
    expect(a.s().screen).toBe('connect');
  });

  it('the account deleted: the mark goes with it', async () => {
    const local = new FakeLocal();
    const a = await open(local);
    a.s().go('onb');
    a.s().onbFinish();
    a.account.deletionCompletes = true;
    a.lock.can = 'ok';
    expect(await a.s().deleteAccount()).toBe('done');
    expect(local.getItem('pebble.onb.seen')).toBeNull();
  });
});
