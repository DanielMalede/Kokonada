// MB-401: the reminder on the phone follows the store. Real store over the stateful fake server; native is the
// stateful fake of the native fixtures (it holds the configuration the way the WorkManager side would).
import { Platform } from 'react-native';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { createAppStore, type AppServices } from '../../state/v3/appStore';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import { defaultPrefs } from '../../state/v3/deviceServices';
import { emit, fakeBackground, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';
import { t } from '../../i18n/v3/t';
import { mountReminderSync } from '../reminderSync';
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
type Env = ReturnType<typeof setup>;

const prefs = (env: Env, patch: Partial<ReturnType<typeof defaultPrefs>>) => {
  const st = env.store.getState();
  env.store.setState({ device: { ...st.device, prefs: { ...st.device.prefs, ...patch } } });
};

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('the reminder follows the setting', () => {
  it('is off by default: native holds no reminder', async () => {
    const env = setup();
    await env.s().boot();
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    expect(env.bg.s.reminder).toBeNull();
    un();
  });

  it('turning it on (with a grant) hands native the time, the lock and the catalog\'s words', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    const un = mountReminderSync(env.store, env.vis);
    prefs(env, { reminder: true, reminderTime: 'morning' });
    await flush();
    expect(env.bg.s.reminder).toEqual({
      enabled: true, slot: 'morning', appLockOn: false,
      texts: { title: t('lock.remind', 'he'), body: t('lock.remindTap', 'he'), off: t('ntf.remindOff', 'he') },
    });
    prefs(env, { reminderTime: 'midday' });
    env.store.setState({ appLock: { on: true, after: 'now', gone: false } });
    await flush();
    expect(env.bg.s.reminder).toMatchObject({ slot: 'midday', appLockOn: true });
    prefs(env, { reminder: false });
    await flush();
    expect(env.bg.s.reminder).toBeNull();
    un();
  });

  it('a withdrawn grant cancels it, and so does the store going away', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    expect(env.bg.s.reminder).not.toBeNull();
    env.store.setState({ grantId: null });
    await flush();
    expect(env.bg.s.reminder).toBeNull();
    env.store.setState({ grantId: 'g1' });
    await flush();
    expect(env.bg.s.reminder).not.toBeNull();
    un();
    await flush();
    expect(env.bg.s.reminder).toBeNull();
  });

  it('SP-7: a sign-out forgets the last set\'s day and a pending turn-off; a withdrawn grant or a switch-off does not', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    await env.s().makeSet();
    await flush();
    expect(env.bg.s.lastSetDay).not.toBeNull();
    env.bg.s.lastPostedDay = '2026-12-23';
    env.bg.s.turnedOff = true;
    env.store.setState({ grantId: null });
    prefs(env, { reminder: false });
    await flush();
    expect(env.bg.s.reminder).toBeNull();
    expect(env.bg.s.lastSetDay).not.toBeNull();
    expect(env.bg.s.lastPostedDay).toBe('2026-12-23');
    un();
    await flush();
    expect(env.bg.s).toMatchObject({ reminder: null, setActive: false, lastSetDay: null, lastPostedDay: null, turnedOff: false });
  });

  it('sends nothing again for a change that is not about it, and re-plans every return to the app', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    const calls = () => env.bg.mod.configureReminder.mock.calls.length;
    const before = calls();
    env.store.setState({ online: false });
    env.store.setState({ online: true });
    await flush();
    expect(calls()).toBe(before);
    env.vis.set('background');
    env.vis.set('active');
    await flush();
    expect(calls()).toBe(before + 1);
    un();
  });

  it('the language is in the words', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    env.s().setLang('en');
    await flush();
    expect(env.bg.s.reminder.texts.title).toBe(t('lock.remind', 'en'));
    un();
  });
});

describe('a set and the day', () => {
  it('a playing set is noted once when it starts and once when it ends', async () => {
    const env = setup();
    await env.s().boot();
    const un = mountReminderSync(env.store, env.vis);
    env.s().tapPlate({ x: 0.35, y: -0.6 });
    await env.s().makeSet();
    await flush();
    expect(env.bg.mod.noteSet.mock.calls).toEqual([[true]]);
    await env.s().endSet('user_stopped');
    await flush();
    expect(env.bg.mod.noteSet.mock.calls).toEqual([[true], [false]]);
    un();
  });
});

describe('"לכבות את התזכורת" on the notification', () => {
  it('turns the setting off in the app, with its toast, when the app was listening', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    env.bg.s.turnedOff = true;
    emit('reminderOff', {});
    await flush();
    expect(env.s().device.prefs.reminder).toBe(false);
    expect(env.s().toast?.key).toBe('notif.reminderOff');
    expect(env.bg.s.reminder).toBeNull();
    expect(env.bg.s.turnedOff).toBe(false);
    un();
  });

  it('turns it off the next time the app looks, when it was not listening', async () => {
    const env = setup();
    await env.s().boot();
    env.store.setState({ grantId: 'g1' });
    prefs(env, { reminder: true });
    const un = mountReminderSync(env.store, env.vis);
    await flush();
    env.vis.set('background');
    env.bg.s.turnedOff = true;
    env.vis.set('active');
    await flush();
    expect(env.s().device.prefs.reminder).toBe(false);
    un();
  });

  it('a setting that is already off is not toasted about', async () => {
    const env = setup();
    await env.s().boot();
    const un = mountReminderSync(env.store, env.vis);
    env.bg.s.turnedOff = true;
    emit('reminderOff', {});
    await flush();
    expect(env.s().toast).toBeNull();
    un();
  });
});
