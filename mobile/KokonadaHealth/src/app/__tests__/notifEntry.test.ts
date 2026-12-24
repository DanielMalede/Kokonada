// MB-401: the channel names in the phone's settings, and where a notification tap lands. Real store over the
// stateful fake server; the native module is the stateful fake of the native test fixtures.
import { Platform } from 'react-native';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../../state/v3/appStore';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import { emit, fakeBackground, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';
import { t } from '../../i18n/v3/t';
import { channelNames, mountNotifEntry } from '../notifEntry';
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
  return { store, bg, vis: new FakeVisibility(), s: () => store.getState() };
}

async function booted() {
  const env = setup();
  await env.s().boot();
  env.s().go('session');
  return env;
}

async function playing(env: ReturnType<typeof setup>) {
  env.s().tapPlate({ x: 0.35, y: -0.6 });
  await env.s().makeSet();
  await flush();
  expect(env.s().set.phase).toBe('playing');
}

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('the channels\' names in the phone\'s settings', () => {
  it('are the catalog\'s words, named again when the language changes', async () => {
    const env = await booted();
    const un = mountNotifEntry(env.store, env.vis);
    await flush();
    expect(env.bg.s.channelNames).toEqual({
      bg_tuning: t('notif.ongoingHead', 'he'), reminder: t('notif.remind', 'he'), set_ready: t('notif.setReady', 'he'), request_done: t('notif.reqDone', 'he'),
    });
    env.s().setLang('en');
    await flush();
    expect(env.bg.s.channelNames).toEqual(channelNames('en'));
    expect(env.bg.s.channelNames.reminder).toBe(t('notif.remind', 'en'));
    un();
  });

  it('are sent once per language, not at every store change', async () => {
    const env = await booted();
    const un = mountNotifEntry(env.store, env.vis);
    await flush();
    env.store.setState({ online: false });
    env.store.setState({ online: true });
    await flush();
    expect(env.bg.mod.ensureChannels).toHaveBeenCalledTimes(1);
    un();
  });
});

describe('a notification tap', () => {
  it('opens the playing set when the app was started by the tap', async () => {
    const env = await booted();
    await playing(env);
    env.s().go('session');
    env.bg.s.launchTarget = 'playing';
    const un = mountNotifEntry(env.store, env.vis);
    await flush();
    expect(env.s().screen).toBe('playing');
    un();
  });

  it('lands on the board when no set plays any more', async () => {
    const env = await booted();
    env.s().go('archive');
    const un = mountNotifEntry(env.store, env.vis);
    emit('launchTarget', { target: 'playing' });
    await flush();
    expect(env.s().screen).toBe('session');
    un();
  });

  it('a reminder tap opens the board even while a set plays', async () => {
    const env = await booted();
    await playing(env);
    const un = mountNotifEntry(env.store, env.vis);
    emit('launchTarget', { target: 'session' });
    await flush();
    expect(env.s().screen).toBe('session');
    un();
  });

  it('waits for the Kokonada lock: nothing opens until it is open, and then once', async () => {
    const env = await booted();
    await playing(env);
    env.s().go('session');
    env.store.setState({ locked: true });
    const un = mountNotifEntry(env.store, env.vis);
    emit('launchTarget', { target: 'playing' });
    await flush();
    expect(env.s().screen).toBe('session');
    env.store.setState({ locked: false });
    await flush();
    expect(env.s().screen).toBe('playing');
    env.s().go('archive');
    await flush();
    expect(env.s().screen).toBe('archive');
    un();
  });

  it('comes back from the background: a tap that arrived while it was away is taken then', async () => {
    const env = await booted();
    await playing(env);
    env.s().go('session');
    const un = mountNotifEntry(env.store, env.vis);
    await flush();
    env.vis.set('background');
    env.bg.s.launchTarget = 'playing';
    env.vis.set('active');
    await flush();
    expect(env.s().screen).toBe('playing');
    un();
  });

  it('a "הסט מוכן" tap opens genesis while the set waits for its press, and the playing set once it plays', async () => {
    const env = await booted();
    env.store.setState({ set: { ...env.s().set, phase: 'ready', setId: 'set-A' } });
    env.bg.s.launchTarget = 'genesis';
    const un = mountNotifEntry(env.store, env.vis);
    await flush();
    expect(env.s().screen).toBe('genesis');
    env.s().go('session');
    env.store.setState({ set: { ...env.s().set, phase: 'playing' } });
    emit('launchTarget', { target: 'genesis' });
    await flush();
    expect(env.s().screen).toBe('playing');
    un();
  });

  it('a "הסט מוכן" tap lands on the board when no set waits any more', async () => {
    const env = await booted();
    env.s().go('archive');
    const un = mountNotifEntry(env.store, env.vis);
    emit('launchTarget', { target: 'genesis' });
    await flush();
    expect(env.s().screen).toBe('session');
    un();
  });

  it('does nothing after it is unmounted', async () => {
    const env = await booted();
    const un = mountNotifEntry(env.store, env.vis);
    un();
    emit('launchTarget', { target: 'playing' });
    await flush();
    expect(env.s().screen).toBe('session');
  });
});
