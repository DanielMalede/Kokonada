// N-01 facade over the Kotlin BackgroundModule (Android package `background`). Without the module (jest default, iOS, a
// build without it) every call resolves to "not available" and never throws; with it, calls pass through
// unchanged and the module's events reach listeners; a module that rejects still never throws to track 2.
import { Platform } from 'react-native';
import * as Background from '../background';
import { emit, fakeBackground, install, uninstallAll } from './__fixtures__/fakes';

const TEXTS: Background.NotifTexts = {
  title: 'Kokonada פעילה', continues: 'הסט ממשיך כמו שנבנה.', open: 'לפתוח',
  idle: 'סט פעיל · אפשר לעצור את ההצעות מכאן.', locked: 'סט פעיל.', stop: 'לעצור את ההצעות',
  accept: 'לעבור', keep: 'להשאיר כך',
  offer: { softer: 'soft', livelier: 'lively', slower_rise: 'slow' } as any,
  lastOffer: 'זו ההצעה האחרונה בסט הזה.', afterAccept: { next: 'n', after_next: 'an' } as any, expired: 'x',
};
const CFG = { setId: 'set-1', offerToken: 'tok', apiBase: 'https://api.example', texts: TEXTS, appLockOn: false };

const NONE = { enabled: false, channelBlocked: false, channels: { bg_tuning: false, reminder: false, set_ready: false, request_done: false } };

afterEach(() => { uninstallAll(); (Platform as any).OS = 'ios'; });
beforeEach(() => { (Platform as any).OS = 'android'; });

describe('without the native module', () => {
  it('is not supported, starts nothing, posts nothing, never throws', async () => {
    expect(Background.isSupported()).toBe(false);
    await expect(Background.startSetService(CFG)).resolves.toBe('not_allowed');
    await expect(Background.postOffer({ offerId: 'o1', dir: 'softer' as any, isLast: false })).resolves.toEqual({ posted: false });
    await expect(Background.notificationsState()).resolves.toEqual(NONE);
    await expect(Background.ensureChannels({ reminder: 'x' })).resolves.toBeUndefined();
    await expect(Background.takeLaunchTarget()).resolves.toBeNull();
    await expect(Background.stopSetService()).resolves.toBeUndefined();
    const sub = Background.addListener('offerShown', () => { throw new Error('never'); });
    emit('offerShown', { offerId: 'o1', surface: 'notif' });
    sub.remove();
  });
});

describe('with the native module', () => {
  it('passes the config through and reports the module\'s answer', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    expect(Background.isSupported()).toBe(true);
    await expect(Background.startSetService(CFG)).resolves.toBe('started');
    expect(s.lastConfig).toEqual(CFG);
    await expect(Background.postOffer({ offerId: 'o1', dir: 'softer' as any, isLast: false })).resolves.toEqual({ posted: true });
  });

  it('under Kokonada lock the module refuses to post, so the offer is never counted', async () => {
    const { mod } = fakeBackground();
    install('KokonadaBackground', mod);
    await Background.startSetService({ ...CFG, appLockOn: true });
    await expect(Background.postOffer({ offerId: 'o2', dir: 'livelier' as any, isLast: true })).resolves.toEqual({ posted: false });
  });

  it('no strap: start answers no_strap', async () => {
    const { mod, s } = fakeBackground();
    s.associated = false;
    install('KokonadaBackground', mod);
    await expect(Background.startSetService(CFG)).resolves.toBe('no_strap');
  });

  it('a rejecting module never throws: each call falls back to its "not available" answer', async () => {
    const { mod, broken } = fakeBackground();
    broken.on = true;
    install('KokonadaBackground', mod);
    await expect(Background.startSetService(CFG)).resolves.toBe('not_allowed');
    await expect(Background.postOffer({ offerId: 'o1', dir: 'softer' as any, isLast: false })).resolves.toEqual({ posted: false });
    await expect(Background.updateSetService({ playing: true })).resolves.toBeUndefined();
    await expect(Background.clearOffer('o1')).resolves.toBeUndefined();
    await expect(Background.stopSetService()).resolves.toBeUndefined();
    await expect(Background.notificationsState()).resolves.toEqual(NONE);
    await expect(Background.ensureChannels({ reminder: 'x' })).resolves.toBeUndefined();
    await expect(Background.takeLaunchTarget()).resolves.toBeNull();
  });

  it('says, per channel, which one the person turned off in the phone\'s settings', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    s.blocked.reminder = true;
    await expect(Background.notificationsState()).resolves.toEqual({
      enabled: true, channelBlocked: false, channels: { bg_tuning: false, reminder: true, set_ready: false, request_done: false },
    });
  });

  it('gives the channels the catalog\'s names', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    await Background.ensureChannels({ bg_tuning: 'התראה קבועה', reminder: 'תזכורת' });
    expect(s.channelNames).toEqual({ bg_tuning: 'התראה קבועה', reminder: 'תזכורת' });
  });

  it('hands over the last tap\'s target once, and only the two words', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    s.launchTarget = 'playing';
    await expect(Background.takeLaunchTarget()).resolves.toBe('playing');
    await expect(Background.takeLaunchTarget()).resolves.toBeNull();
    s.launchTarget = 'somewhere';
    await expect(Background.takeLaunchTarget()).resolves.toBeNull();
  });

  it('hands over "genesis" too: the tap on "הסט מוכן" lands where the set waits for its press', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    s.launchTarget = 'genesis';
    await expect(Background.takeLaunchTarget()).resolves.toBe('genesis');
  });

  it('posts "הסט מוכן" only while the app is away, and takes it down on request', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    const cfg = { appLockOn: false, texts: { title: 'a', body: 'b' } };
    s.foreground = true;
    await expect(Background.postSetReady(cfg)).resolves.toEqual({ posted: false });
    expect(s.setReady).toBeNull();
    s.foreground = false;
    await expect(Background.postSetReady(cfg)).resolves.toEqual({ posted: true });
    expect(s.setReady).toEqual(cfg);
    await Background.clearSetReady();
    expect(s.setReady).toBeNull();
  });

  it('"הסט מוכן" never throws without the module or with a rejecting one', async () => {
    const cfg = { appLockOn: false, texts: { title: 'a', body: 'b' } };
    await expect(Background.postSetReady(cfg)).resolves.toEqual({ posted: false });
    await expect(Background.clearSetReady()).resolves.toBeUndefined();
    const { mod, broken } = fakeBackground();
    broken.on = true;
    install('KokonadaBackground', mod);
    await expect(Background.postSetReady(cfg)).resolves.toEqual({ posted: false });
    await expect(Background.clearSetReady()).resolves.toBeUndefined();
  });

  it('configures the reminder, notes sets, and hands over a turn-off from the notification once', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    const cfg = { enabled: true as const, slot: 'evening' as const, appLockOn: false, texts: { title: 'a', body: 'b', off: 'c' } };
    await Background.configureReminder(cfg);
    expect(s.reminder).toEqual(cfg);
    await Background.configureReminder({ enabled: false });
    expect(s.reminder).toBeNull();
    await Background.noteSet(true);
    expect(s.setActive).toBe(true);
    s.turnedOff = true;
    await expect(Background.takeReminderOff()).resolves.toBe(true);
    await expect(Background.takeReminderOff()).resolves.toBe(false);
  });

  it('hands native the finished-request notification: on or off, with the catalog words', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    const cfg = { enabled: true, appLockOn: false, texts: { title: 'a', body: 'b' } };
    await Background.configureRequestDone(cfg);
    expect(s.requestDone).toEqual(cfg);
    await expect(Background.configureRequestDone({ ...cfg, enabled: false })).resolves.toBeUndefined();
    expect(s.requestDone.enabled).toBe(false);
  });

  it('the reminder calls never throw without the module or with a rejecting one', async () => {
    await expect(Background.configureReminder({ enabled: false })).resolves.toBeUndefined();
    await expect(Background.noteSet(true)).resolves.toBeUndefined();
    await expect(Background.configureRequestDone({ enabled: true, appLockOn: false, texts: { title: 'a', body: 'b' } })).resolves.toBeUndefined();
    await expect(Background.takeReminderOff()).resolves.toBe(false);
    const { mod, broken } = fakeBackground();
    broken.on = true;
    install('KokonadaBackground', mod);
    await expect(Background.takeReminderOff()).resolves.toBe(false);
    await expect(Background.noteSet(false)).resolves.toBeUndefined();
  });

  it('delivers the module\'s events to listeners until removed', () => {
    install('KokonadaBackground', fakeBackground().mod);
    const got: unknown[] = [];
    const sub = Background.addListener('offerAnswered', (p) => got.push(p));
    emit('offerAnswered', { offerId: 'o1', accept: true, surface: 'lock', result: 'ok' });
    sub.remove();
    emit('offerAnswered', { offerId: 'o2', accept: false, surface: 'notif', result: 'ok' });
    expect(got).toEqual([{ offerId: 'o1', accept: true, surface: 'lock', result: 'ok' }]);
  });

  it('on iOS the module is never used (iOS is frozen)', async () => {
    install('KokonadaBackground', fakeBackground().mod);
    (Platform as any).OS = 'ios';
    expect(Background.isSupported()).toBe(false);
    await expect(Background.startSetService(CFG)).resolves.toBe('not_allowed');
  });

  it('BE-414: the optional "match my body now" label passes through, and its tap reaches listeners', async () => {
    const { mod, s } = fakeBackground();
    install('KokonadaBackground', mod);
    await Background.startSetService({ ...CFG, texts: { ...TEXTS, matchBody: 'להתאים לגוף עכשיו' } });
    expect(s.lastConfig.texts.matchBody).toBe('להתאים לגוף עכשיו');
    const got: unknown[] = [];
    const sub = Background.addListener('matchBodyRequested', (p) => got.push(p));
    emit('matchBodyRequested', { setId: 'set-1' });
    sub.remove();
    expect(got).toEqual([{ setId: 'set-1' }]);
  });
});
