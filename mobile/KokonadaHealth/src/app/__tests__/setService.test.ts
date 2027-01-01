// MB-401, the screen-off part: the set service follows the store from outside. Real store over the stateful fake
// server and player; the native module is the stateful fake of src/native/__tests__/__fixtures__/fakes.ts, driven
// through the real facade (src/native/background.ts); the app's visibility is a fake AppState.
import { Platform } from 'react-native';
import { FakeServer } from '../../state/v3/__tests__/__fixtures__/fakeServer';
import { FakePlayer } from '../../state/v3/__tests__/__fixtures__/fakePlayer';
import { createAppStore, type AppServices, type AppStore } from '../../state/v3/appStore';
import { SetClient, PlanApi } from '../../net/setClient';
import { OfferClient } from '../../net/offerClient';
import { MomentsApi } from '../../net/momentsApi';
import { LearnedApi } from '../../net/learnedApi';
import { ConsentClient } from '../../state/v3/consentClient';
import { defaultPrefs } from '../../state/v3/deviceServices';
import { emit, fakeBackground, install, uninstallAll } from '../../native/__tests__/__fixtures__/fakes';
import { t } from '../../i18n/v3/t';
import { mountSetService, type AppVisibility } from '../setService';

const API = 'https://api.test';
const flush = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

class FakeVisibility implements AppVisibility {
  state: 'active' | 'background' = 'active';
  private subs = new Set<() => void>();
  current() { return this.state; }
  subscribe(cb: () => void) { this.subs.add(cb); return () => { this.subs.delete(cb); }; }
  set(next: 'active' | 'background') { this.state = next; this.subs.forEach((cb) => cb()); }
}

type Env = ReturnType<typeof setup>;

function setup(opts: { hrOffers?: boolean } = {}) {
  const srv = new FakeServer({ hrOffers: true, ...opts });
  const player = new FakePlayer();
  const set = new SetClient(srv.socket);
  const services: AppServices = {
    set,
    plan: new PlanApi(srv.http),
    offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http),
    learned: new LearnedApi(srv.http),
    consent: new ConsentClient(srv.http, () => 'device-1'),
    player,
    now: () => new Date('2026-12-17T10:00:00.000Z'),
  };
  const store = createAppStore(services);
  const bg = fakeBackground();
  install('KokonadaBackground', bg.mod);
  const vis = new FakeVisibility();
  return { srv, player, store, bg, vis, set, services, s: () => store.getState() };
}

/** The person's side of it: a strap on the phone, offers on, a grant: the three inputs the service needs. */
function ready(env: Env, patch: Partial<ReturnType<typeof defaultPrefs>> = {}, strap: string | null = 'HRM-Pro') {
  const st = env.store.getState();
  env.store.setState({
    grantId: 'g1',
    device: { ...st.device, strap: { name: strap, state: 'idle' }, prefs: { ...defaultPrefs(), bgOffers: true, ...patch } },
  });
}

async function playing(env: Env) {
  env.store.getState().tapPlate({ x: 0.35, y: -0.6 });
  await env.store.getState().makeSet();
  await flush();
  expect(env.s().set.phase).toBe('playing');
}

const mount = (env: Env) => mountSetService(env.store, { set: env.set, apiBase: API, appState: env.vis });

beforeEach(() => { (Platform as any).OS = 'android'; });
afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });

describe('starting the service', () => {
  it('starts when a set plays with a strap, offers on, an active app and the server\'s offer token', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    const unmount = mount(env);
    await playing(env);
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    const cfg = env.bg.s.lastConfig;
    expect(cfg.setId).toBe(env.s().set.setId);
    expect(cfg.offerToken).toBe('tok');
    expect(cfg.apiBase).toBe(API);
    expect(cfg.appLockOn).toBe(false);
    expect(env.bg.s.running).toBe(true);
    unmount();
  });

  it('every visible word comes from the catalog, in the app language, with no state word and no number', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    const x = env.bg.s.lastConfig.texts;
    expect(x.title).toBe(t('lock.active', 'he'));
    expect(x.idle).toBe(t('lock.setOn', 'he'));
    expect(x.open).toBe(t('ntf.open', 'he'));
    expect(x.continues).toBe(t('lock.continues', 'he'));
    expect(x.acceptStart).toBe(t('offer.accept.start', 'he'));
    expect(x.keepStart).toBe(t('offer.keep.start', 'he'));
    expect(x.locked).toBe(t('ntf.locked', 'he'));
    expect(x.stop).toBe(t('ntf.stop', 'he'));
    expect(x.accept).toBe(t('offer.accept', 'he'));
    expect(x.keep).toBe(t('offer.keep', 'he'));
    expect(x.offer).toEqual({ softer: t('offer.softer', 'he'), livelier: t('offer.livelier', 'he'), slower_rise: t('offer.slower_rise', 'he') });
    expect(x.lastOffer).toBe(t('ntf.lastOffer', 'he'));
    expect(JSON.stringify(x)).not.toMatch(/\d/);
  });

  it.each([
    ['no strap', () => undefined, null],
    ['offers off', () => ({ bgOffers: false }), 'HRM-Pro'],
  ])('does not start with %s', async (_name, patch, strap) => {
    const env = setup();
    await env.s().boot();
    ready(env, patch() as any, strap);
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.mod.startSetService).not.toHaveBeenCalled();
  });

  it('does not start without a grant', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    env.store.setState({ grantId: null });
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.mod.startSetService).not.toHaveBeenCalled();
  });

  it('does not start for a set the server gave no token, with offers on and everything else in place', async () => {
    const env = setup();
    env.srv.noOfferToken = true; // the grant came after the set was planned
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    // Nothing else holds it back: the flag, the grant, the setting, the strap and the visible app are all there.
    expect([env.s().features.hrOffers, env.s().grantId, env.s().device.prefs.bgOffers, env.s().device.strap.name, env.vis.current(), env.s().player.playing])
      .toEqual([true, 'g1', true, 'HRM-Pro', 'active', true]);
    expect(env.bg.mod.startSetService).not.toHaveBeenCalled();
  });

  it('does not start while the server\'s offers flag is off', async () => {
    const env = setup({ hrOffers: false });
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.mod.startSetService).not.toHaveBeenCalled();
  });

  it('does not start while the app is not visible, and starts once on the return', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    env.vis.set('background');
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.mod.startSetService).not.toHaveBeenCalled();
    env.vis.set('active');
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
  });

  it('a refused start is not retried in a loop; the next return to the app tries again', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    env.bg.s.associated = false; // N-05: the strap is not associated natively
    mount(env);
    await playing(env);
    await flush();
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    env.bg.s.associated = true;
    env.vis.set('background');
    env.vis.set('active');
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(2);
    expect(env.bg.s.running).toBe(true);
  });

  it('starts under the Kokonada lock with the lock flag, and follows the lock when it changes', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    env.store.setState({ appLock: { on: true, after: 'now', gone: false } } as any);
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.s.lastConfig.appLockOn).toBe(true);
    env.store.setState({ appLock: { on: false, after: 'now', gone: false } } as any);
    await flush();
    expect(env.bg.mod.updateSetService).toHaveBeenCalledWith(expect.objectContaining({ appLockOn: false }));
    expect(env.bg.s.appLockOn).toBe(false);
  });
});

describe('stopping and pausing', () => {
  it('the set ending stops the service and cancels the notifications', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    await env.s().endSet('user_stopped');
    await flush();
    expect(env.bg.mod.stopSetService).toHaveBeenCalled();
    expect(env.bg.s.running).toBe(false);
  });

  it('a set that ends after a pause stops it too, once, and its notifications go', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    await env.s().pause();
    await flush();
    emit('serviceStopped', { reason: 'user' }); // StrapLink.kt PAUSED: the native side's own word after `playing: false`
    await flush();
    expect(env.bg.mod.stopSetService).not.toHaveBeenCalled();
    await env.s().endSet('user_stopped');
    await flush();
    env.vis.set('background');
    env.vis.set('active');
    await flush();
    expect(env.bg.mod.stopSetService).toHaveBeenCalledTimes(1);
    expect([env.bg.s.running, env.bg.s.posted.size]).toEqual([false, 0]);
  });

  it.each([
    ['consent withdrawn', (e: Env) => e.store.setState({ grantId: null })],
    ['the setting turned off', (e: Env) => e.store.setState({ device: { ...e.s().device, prefs: { ...e.s().device.prefs, bgOffers: false } } })],
    ['the strap forgotten', (e: Env) => e.store.setState({ device: { ...e.s().device, strap: { name: null, state: 'idle' } } })],
  ])('%s stops it', async (_n, change) => {
    const env = setup();
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    expect(env.bg.s.running).toBe(true);
    change(env);
    await flush();
    expect(env.bg.s.running).toBe(false);
  });

  it('a pause tells the service to stop (it runs only while the set plays) and the resume starts it again from the visible app', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    await env.s().pause();
    await flush();
    expect(env.bg.mod.updateSetService).toHaveBeenCalledWith({ playing: false });
    emit('serviceStopped', { reason: 'user' });
    env.bg.s.running = false; // the native side stops itself on `playing: false`
    await env.s().resume();
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(2);
    expect(env.bg.s.running).toBe(true);
  });

  it('unmounting stops the service and lets go of every listener', async () => {
    const env = setup();
    await env.s().boot();
    ready(env);
    const unmount = mount(env);
    await playing(env);
    await flush();
    unmount();
    await flush();
    expect(env.bg.s.running).toBe(false);
    const before = env.bg.mod.startSetService.mock.calls.length;
    env.vis.set('background');
    env.vis.set('active');
    await flush();
    expect(env.bg.mod.startSetService.mock.calls.length).toBe(before);
  });
});

describe('offers with the screen off', () => {
  async function withOffer(env: Env, dir: 'softer' | 'livelier' | 'slower_rise' = 'softer') {
    await env.s().boot();
    ready(env);
    mount(env);
    await playing(env);
    await flush();
    const offerId = env.srv.issueOffer(env.s().set.setId!, dir)!;
    await flush();
    return offerId;
  }

  it('posts the offer once it is the store\'s, and takes it down when the store drops it', async () => {
    const env = setup();
    const offerId = await withOffer(env, 'livelier');
    expect(env.bg.mod.postOffer).toHaveBeenCalledTimes(1);
    expect(env.bg.mod.postOffer).toHaveBeenCalledWith({ offerId, dir: 'livelier', isLast: false });
    expect(env.bg.s.posted.has(offerId)).toBe(true);
    env.srv.push('offer_withdrawn', { v: 3, setId: env.s().set.setId, offerId, reason: 'steer' });
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.bg.mod.clearOffer).toHaveBeenCalledWith(offerId);
    expect(env.bg.s.posted.has(offerId)).toBe(false);
  });

  it('an unrelated store change posts nothing again', async () => {
    const env = setup();
    await withOffer(env);
    env.store.setState({ online: false });
    env.store.setState({ online: true });
    await flush();
    expect(env.bg.mod.postOffer).toHaveBeenCalledTimes(1);
  });

  it('an offer that was there before the service started is posted after it starts', async () => {
    const env = setup();
    await env.s().boot();
    ready(env, { bgOffers: false });
    mount(env);
    await playing(env);
    const offerId = env.srv.issueOffer(env.s().set.setId!, 'softer')!;
    await flush();
    expect(env.bg.mod.postOffer).not.toHaveBeenCalled();
    ready(env); // the person turns the setting on
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    expect(env.bg.mod.postOffer).toHaveBeenCalledWith({ offerId, dir: 'softer', isLast: false });
  });

  it('an answer from the notification reaches the store once, without a second post to the server', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    const sent = () => env.srv.log.filter((l) => l.event === 'offer_answer').length;
    expect(sent()).toBe(0);
    // The receiver answered over HTTP natively (H-21); the app behind hears the event.
    emit('offerAnswered', { offerId, accept: true, surface: 'notif', result: 'ok' });
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.offersShown).toBe(1);
    expect(env.s().set.trail.filter((r) => r.kind === 'offer_accepted')).toHaveLength(1);
    // The server's own fan-out arrives later over the socket: nothing counts twice.
    env.srv.push('offer_answered', { v: 3, setId: env.s().set.setId, offerId, accept: true });
    emit('offerAnswered', { offerId, accept: true, surface: 'notif', result: 'ok' });
    await flush();
    expect(env.s().set.offersShown).toBe(1);
    expect(env.s().set.trail.filter((r) => r.kind === 'offer_accepted')).toHaveLength(1);
    expect(sent()).toBe(0);
  });

  // BE-869: the notification's answer (H-21) says whether the songs changed; the phone draws the change only on true.
  it.each([[true, 1], [false, 0], [undefined, 0]] as const)('H-21 accept with changed %s: %s line shifts are drawn, the row of the answer always', async (changed, shifts) => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offerAnswered', { offerId, accept: true, surface: 'notif', result: 'ok', ...(changed === undefined ? {} : { changed }) });
    await flush();
    expect(env.s().set.shifts).toHaveLength(shifts);
    expect(env.s().set.trail.filter((r) => r.kind === 'offer_accepted')).toHaveLength(1);
  });

  it('BE-805: a notification accept the set did not take draws no change and no row', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offerAnswered', { offerId, accept: true, surface: 'lock', result: 'ok', applied: false });
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.offersShown).toBe(1);
    expect(env.s().set.shifts).toEqual([]);
    expect(env.s().set.trail).toEqual([]);
  });

  it('a "keep" from the notification is a decline in the store, once', async () => {
    const env = setup();
    const offerId = await withOffer(env, 'livelier');
    emit('offerAnswered', { offerId, accept: false, surface: 'lock', result: 'ok' });
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.trail.filter((r) => r.kind === 'offer_declined')).toHaveLength(1);
    expect(env.s().set.trail.filter((r) => r.kind === 'offer_accepted')).toHaveLength(0);
  });

  it('an answer that came too late drops the offer without counting an answer', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offerAnswered', { offerId, accept: true, surface: 'notif', result: 'expired' });
    await flush();
    expect(env.s().set.offer).toBeNull();
    expect(env.s().set.trail).toHaveLength(0);
  });

  it('an answer that failed leaves the offer where it is, for the card', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offerAnswered', { offerId, accept: true, surface: 'notif', result: 'error' });
    await flush();
    expect(env.s().set.offer?.offerId).toBe(offerId);
  });

  it('an event for an offer that is not the store\'s is ignored', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offerAnswered', { offerId: 'someone-else', accept: true, surface: 'notif', result: 'ok' });
    await flush();
    expect(env.s().set.offer?.offerId).toBe(offerId);
  });

  it('"shown" from the notification marks the offer shown once', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    expect(env.s().set.offer?.shown).toBe(false);
    emit('offerShown', { offerId, surface: 'notif' });
    emit('offerShown', { offerId, surface: 'lock' });
    await flush();
    expect(env.s().set.offer?.shown).toBe(true);
    expect(env.s().set.offersShown).toBe(1);
  });

  it('"stop the offers" from the notification: no restart for this set, and the in-app card still works', async () => {
    const env = setup();
    const offerId = await withOffer(env);
    emit('offersStopped', { setId: env.s().set.setId });
    emit('serviceStopped', { reason: 'user' });
    env.bg.s.running = false;
    await flush();
    env.vis.set('background');
    env.vis.set('active');
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    // the card in the app answers as before
    await env.s().answerOffer(true);
    expect(env.s().set.offer).toBeNull();
    expect(env.srv.log.filter((l) => l.event === 'offer_answer')).toHaveLength(1);
    expect(offerId).toBeTruthy();
  });
});

// UI-1127, prototype :929 on Playing: Android ended the service, the set plays on as it was built, and no offers came.
describe('bgKilledPlaying', () => {
  const NOW = 1_000_000;
  const stoppedBy = async (reason: 'system' | 'not_allowed' | 'user' | 'strap_never_connected', lastReadingAgo: number | null = 2_000) => {
    const env = setup();
    await env.s().boot();
    ready(env);
    const unmount = mountSetService(env.store, { set: env.set, apiBase: API, appState: env.vis, now: () => NOW });
    await playing(env);
    env.store.setState((st) => ({ device: { ...st.device, strapSeenAt: lastReadingAgo === null ? null : NOW - lastReadingAgo } }));
    await flush();
    env.vis.set('background');
    env.bg.s.running = false;
    emit('serviceStopped', { reason });
    await flush();
    return { env, unmount };
  };

  it('Android stopped it while the strap was heard: said, and still said back in the app, where the reading starts again', async () => {
    const { env, unmount } = await stoppedBy('system');
    expect([env.s().bgKilledPlaying, env.s().set.phase]).toEqual([true, 'playing']);
    env.vis.set('active');
    await flush();
    expect([env.bg.s.running, env.s().bgKilledPlaying]).toEqual([true, true]);
    unmount();
  });

  it('a strap that went silent, a refused start, and our own stop are not Android stopping it', async () => {
    for (const [reason, ago] of [['system', 30_000], ['system', null], ['strap_never_connected', null], ['not_allowed', 2_000], ['user', 2_000]] as const) {
      const { env, unmount } = await stoppedBy(reason, ago);
      expect([reason, ago, env.s().bgKilledPlaying]).toEqual([reason, ago, false]);
      unmount();
    }
  });

  it.each([
    ['the set ended', async (e: Env) => { await e.s().endSet('user_stopped'); }],
    ['offers were turned off', async (e: Env) => { await e.s().setPrefs({ bgOffers: false }); }],
    ['the consent was taken back', async (e: Env) => { e.store.setState({ grantId: null }); }],
  ])('it goes when %s', async (_n, over) => {
    const { env, unmount } = await stoppedBy('system');
    await over(env);
    await flush();
    expect(env.s().bgKilledPlaying).toBe(false);
    unmount();
  });
});

describe('RA-B15 (MB-729): the strap that came back brings the service back', () => {
  const lostStrap = async (reason: 'system' | 'strap_never_connected') => {
    const env = setup();
    await env.s().boot();
    ready(env);
    const seen = (at: number) => env.store.setState((st) => ({ device: { ...st.device, strapSeenAt: at } }));
    if (reason === 'system') seen(1_000_000);
    mount(env);
    await playing(env);
    await flush();
    env.bg.s.running = false;
    emit('serviceStopped', { reason });
    await flush();
    return { env, seen };
  };

  it.each(['system', 'strap_never_connected'] as const)('%s: the first new reading starts it again, in the open app', async (reason) => {
    const { env, seen } = await lostStrap(reason);
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    seen(1_040_000);
    await flush();
    expect([env.bg.mod.startSetService.mock.calls.length, env.bg.s.running]).toEqual([2, true]);
    seen(1_041_000);
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(2);
  });

  it('control: no new reading, the last one told again a moment off, or an app out of sight: no start', async () => {
    const { env, seen } = await lostStrap('system');
    seen(1_000_004);
    env.store.setState({ online: true });
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
    env.vis.set('background');
    seen(1_040_000);
    await flush();
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(1);
  });

  it('a start Android refused is not tried again at each reading', async () => {
    const { env, seen } = await lostStrap('system');
    env.bg.s.foreground = false;
    for (const at of [1_040_000, 1_041_500, 1_043_000]) { seen(at); await flush(); }
    expect(env.bg.mod.startSetService).toHaveBeenCalledTimes(2);
  });
});
