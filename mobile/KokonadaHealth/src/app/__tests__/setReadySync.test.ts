// UI-840: "הסט מוכן". When a set becomes ready while the app is not on screen, the live process posts it on its own
// channel, quietly, once per set; it comes down when the app comes forward or the set is no longer waiting. Real store
// over the stateful fake server; the native module is the stateful fake (it keeps the native floor: only while the app
// is away, not when the channel is off). A set that waits for its press is held with the store's own `ready` phase.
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
import { mountSetReadySync } from '../setReadySync';
import type { AppVisibility } from '../setService';

const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

class FakeVisibility implements AppVisibility {
  state: 'active' | 'background' = 'active';
  private subs = new Set<() => void>();
  current() { return this.state; }
  subscribe(cb: () => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  set(next: 'active' | 'background') { this.state = next; this.subs.forEach((cb) => cb()); }
}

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
  const vis = new FakeVisibility();
  return { store, bg, vis, s: () => store.getState() };
}

type Env = ReturnType<typeof setup>;

async function booted(opts: { on?: boolean } = {}): Promise<Env> {
  const env = setup();
  await env.s().boot();
  env.s().go('session');
  if (opts.on !== false) {
    const st = env.s();
    env.store.setState({ device: { ...st.device, prefs: { ...st.device.prefs, notifySetReady: true } } });
  }
  return env;
}

/** The app is away (the native flag follows the visibility, as BackgroundModule's host pause does). */
const leave = (env: Env) => { env.bg.s.foreground = false; env.vis.set('background'); };
/** A set that is built and waits for the press: the store's own `ready` phase. */
const holdReady = (env: Env, setId = 'set-A') =>
  env.store.setState({ set: { ...env.s().set, phase: 'ready', setId } });

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('"הסט מוכן" posted from the live process', () => {
  it('posts the catalog\'s words when a set becomes ready with the app away and the switch on', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.s.setReady).toEqual({
      appLockOn: false, texts: { title: t('notif.setReady', 'he'), body: t('ntf.setReadyBody', 'he') },
    });
    un();
  });

  it('speaks the language the app is in', async () => {
    const env = await booted();
    env.s().setLang('en');
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.s.setReady.texts).toEqual({ title: t('notif.setReady', 'en'), body: t('ntf.setReadyBody', 'en') });
    un();
  });

  it('tells native the Kokonada lock is on, so only the name shows', async () => {
    const env = await booted();
    env.store.setState({ appLock: { ...env.s().appLock, on: true } });
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.s.setReady.appLockOn).toBe(true);
    un();
  });

  it('is not posted with the switch off (the default)', async () => {
    const env = await booted({ on: false });
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.mod.postSetReady).not.toHaveBeenCalled();
    un();
  });

  it('is not posted while the app is on screen: the app says so itself', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    holdReady(env);
    await flush();
    expect(env.bg.mod.postSetReady).not.toHaveBeenCalled();
    un();
  });

  it('is posted once per set, whatever else the store does meanwhile', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    env.store.setState({ online: false });
    env.store.setState({ online: true });
    await flush();
    expect(env.bg.mod.postSetReady).toHaveBeenCalledTimes(1);
    un();
  });

  it('is posted again for the next set, and not again for one that was announced then came forward and left', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env, 'set-A');
    await flush();
    env.vis.set('active'); env.bg.s.foreground = true;
    leave(env);
    await flush();
    expect(env.bg.mod.postSetReady).toHaveBeenCalledTimes(1);
    env.store.setState({ set: { ...env.s().set, phase: 'idle', setId: null } });
    holdReady(env, 'set-B');
    await flush();
    expect(env.bg.mod.postSetReady).toHaveBeenCalledTimes(2);
    un();
  });

  it('comes down when the app comes forward', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.s.setReady).not.toBeNull();
    env.bg.s.foreground = true; env.vis.set('active');
    await flush();
    expect(env.bg.s.setReady).toBeNull();
    un();
  });

  it('comes down when the set is no longer waiting (it plays, or it is gone)', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    env.store.setState({ set: { ...env.s().set, phase: 'playing' } });
    await flush();
    expect(env.bg.s.setReady).toBeNull();
    un();
  });

  it('comes down when the person turns the switch off', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    const st = env.s();
    env.store.setState({ device: { ...st.device, prefs: { ...st.device.prefs, notifySetReady: false } } });
    await flush();
    expect(env.bg.s.setReady).toBeNull();
    un();
  });

  it('comes down with the store: a sign-out or a deletion rebuilds it', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    un();
    await flush();
    expect(env.bg.s.setReady).toBeNull();
  });

  it('does nothing where native cannot post (the phone refuses: the fake keeps the native floor)', async () => {
    const env = await booted();
    env.bg.s.blocked.set_ready = true;
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(env.bg.s.setReady).toBeNull();
    un();
  });

  it('carries no heart-rate value, track name or state word: the words are the two catalog keys, nothing else', async () => {
    const env = await booted();
    const un = mountSetReadySync(env.store, env.vis);
    leave(env);
    holdReady(env);
    await flush();
    expect(Object.keys(env.bg.s.setReady).sort()).toEqual(['appLockOn', 'texts']);
    expect(Object.keys(env.bg.s.setReady.texts).sort()).toEqual(['body', 'title']);
    un();
  });
});
