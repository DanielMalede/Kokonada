// MB-401: the finished-request notification's setting and words reach native, and stay after the store is gone.
import { Platform } from 'react-native';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../../state/v3/appStore';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import { fakeBackground, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';
import { t } from '../../i18n/v3/t';
import { mountRequestDoneSync } from '../requestDoneSync';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

function setup() {
  const srv = new FakeServer({ hrOffers: true });
  const services: AppServices = {
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player: new FakePlayer(), now: () => new Date('2026-12-17T10:00:00.000Z'),
  };
  const store = createAppStore(services);
  const bg = fakeBackground();
  install('KokonadaBackground', bg.mod);
  return { store, bg };
}

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('the finished-request notification', () => {
  it('is off by default, and on with the catalog\'s words when the person turns it on', async () => {
    const { store, bg } = setup();
    await store.getState().boot();
    const un = mountRequestDoneSync(store);
    await flush();
    expect(bg.s.requestDone).toMatchObject({ enabled: false });
    const st = store.getState();
    store.setState({ device: { ...st.device, prefs: { ...st.device.prefs, notifyRequestDone: true } } });
    await flush();
    expect(bg.s.requestDone).toEqual({
      enabled: true, appLockOn: false, texts: { title: t('notif.reqDone', 'he'), body: t('ntf.reqDoneBody', 'he') },
    });
    un();
  });

  it('follows the Kokonada lock and the language, sends nothing for other changes, and stays after the store is gone', async () => {
    const { store, bg } = setup();
    await store.getState().boot();
    const st = store.getState();
    store.setState({ device: { ...st.device, prefs: { ...st.device.prefs, notifyRequestDone: true } } });
    const un = mountRequestDoneSync(store);
    await flush();
    store.setState({ appLock: { on: true, after: 'now', gone: false } });
    store.getState().setLang('en');
    await flush();
    expect(bg.s.requestDone).toMatchObject({ appLockOn: true, texts: { title: t('notif.reqDone', 'en') } });
    const calls = bg.mod.configureRequestDone.mock.calls.length;
    store.setState({ online: false });
    await flush();
    expect(bg.mod.configureRequestDone.mock.calls.length).toBe(calls);
    un();
    await flush();
    expect(bg.s.requestDone.enabled).toBe(true);
  });
});
