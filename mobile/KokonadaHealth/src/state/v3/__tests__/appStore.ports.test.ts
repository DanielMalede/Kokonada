// The two device ports side by side: lane A's device layer (`device`: the Spotify link, Health Connect, the strap,
// notifications) and lane B's phone side doors (`phone`: mail, copy, the phone's settings, the share card and the
// export). A store built with both reaches each through its own port, never the other's.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { FakeAccount, FakeDevice as FakePhone } from './__fixtures__/fakeAccount';
import { createAppStore } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function both() {
  const srv = new FakeServer();
  const device = new FakeDevice();
  const phone = new FakePhone();
  const account = new FakeAccount();
  account.current = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
  const store = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player: new FakePlayer(), device, phone, account,
  });
  await store.getState().boot();
  await flush();
  return { device, phone, s: () => store.getState() };
}

describe('the device layer and the phone side doors coexist', () => {
  it('the device layer loads from `device`: the Spotify state comes from lane A’s port', async () => {
    const { device, s } = await both();
    device.sp.status = 'not_connected';
    await s().loadDevice();
    expect(s().device.spotify).toBe('not_connected');
    await s().spotifyOpenApp('spotify:track:t1');
    expect(device.sp.opened).toEqual(['spotify:track:t1']);
  });

  it('the phone settings, the support mail and the copy go through `phone`', async () => {
    const { phone, device, s } = await both();
    await s().openPhoneSettings();
    expect(phone.settingsOpened).toBe(1);
    await s().copySupport('details');
    expect(phone.copied).toEqual(['Kokonada 1.0 · Pixel 8 · Android 15']);
    expect(device.sp.opened).toEqual([]);
  });
});
