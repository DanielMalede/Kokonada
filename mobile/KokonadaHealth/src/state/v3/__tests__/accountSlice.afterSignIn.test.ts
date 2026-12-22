// Where sign-in leads (designer round 2, item 11): to the connect screen while the phone has a device layer and Spotify is
// not connected (the rule onboarding's end uses), so the tester's first set does not fail with no_provider; to the board
// when Spotify is connected or the build has no device layer.
import { accountHarness } from './__fixtures__/accountHarness';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { clearSignupSecret } from '../signupSecret';

afterEach(() => clearSignupSecret());

describe('after sign-in (item 11)', () => {
  it('Spotify not connected on a phone with the device layer: sign-in leads to connect, and the device is loaded there', async () => {
    const device = new FakeDevice();
    device.sp.status = 'not_connected';
    const h = await accountHarness({ device });
    h.s().go('signin');
    expect(await h.s().signInGoogle(true)).toBe('ok');
    expect(h.s().screen).toBe('connect');
    expect(h.s().device.spotify).toBe('not_connected');
  });

  it('Spotify connected: sign-in leads to the board', async () => {
    const device = new FakeDevice();
    device.sp.status = 'connected';
    const h = await accountHarness({ device });
    h.s().go('signin');
    expect(await h.s().signInGoogle(true)).toBe('ok');
    expect(h.s().screen).toBe('session');
  });

  it('no device layer in this build: sign-in leads to the board', async () => {
    const h = await accountHarness();
    h.s().go('signin');
    expect(await h.s().signInGoogle(true)).toBe('ok');
    expect(h.s().screen).toBe('session');
  });
});
