// The device layer through the app store, against the stateful fake server, player and device: the Spotify link
// (its sheets and ways back), Health Connect behind the consent, the strap, the notification permission, the
// on-phone settings, the body read, the receipt and the pending moment. Prototype: A.spotify, A.spgo, A.spcancel,
// A.spotoff, A.hclink, A.osAllow, A.ble, A.blelocok, A.ntfask, A.ntfgo, A.bgtog, A.bgyes, A.pmdel, A.mwhy.
import { FakeServer } from './__fixtures__/fakeServer';
import { FakePlayer } from './__fixtures__/fakePlayer';
import { FakeDevice } from './__fixtures__/fakeDevice';
import { createAppStore } from '../appStore';
import { SetClient, PlanApi } from '../../../net/setClient';
import { OfferClient } from '../../../net/offerClient';
import { MomentsApi } from '../../../net/momentsApi';
import { LearnedApi } from '../../../net/learnedApi';
import { ConsentClient } from '../consentClient';
import { PulseClient } from '../pulseClient';
import type { MomentDetail } from '../../../net/wire';

const flush = async (n = 4) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function setup(opts: ConstructorParameters<typeof FakeServer>[0] = {}, o: { granted?: boolean; device?: (d: FakeDevice) => void } = {}) {
  const srv = new FakeServer(opts);
  if (o.granted) srv.consent.grantId = 'g0';
  const player = new FakePlayer();
  const device = new FakeDevice();
  o.device?.(device);
  const store = createAppStore({
    set: new SetClient(srv.socket), plan: new PlanApi(srv.http), offers: new OfferClient(srv.socket, srv.http),
    moments: new MomentsApi(srv.http), learned: new LearnedApi(srv.http), consent: new ConsentClient(srv.http, () => 'device-1'),
    player, device, pulse: new PulseClient(srv.http),
    grantConsent: async () => {
      const r = await srv.http.request<{ grantId: string }>('POST', '/api/consent', {});
      return r.ok ? r.data.grantId : null;
    },
  });
  await store.getState().boot();
  await flush();
  const s = () => store.getState();
  const toPlaying = async () => { s().tapPlate({ x: 0.3, y: -0.4 }); await s().makeSet(); await flush(); };
  return { srv, player, device, store, s, toPlaying };
}

describe('device — boot and the Spotify link', () => {
  it('boot reads the link, Health Connect, the strap, the notification state and the settings', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.strapNow = { name: 'HRM-Pro' }; d.hc.granted = 'all'; d.ntf.enabled = true; d.stored = { ...d.stored, bgOffers: true }; } });
    expect(env.s().device).toMatchObject({
      loaded: true, spotify: 'connected', hcAvailability: 'available', hcGrant: 'all', strap: { name: 'HRM-Pro' }, notif: { enabled: true }, prefs: { bgOffers: true },
    });
  });

  it('"חיבור" opens the Spotify sheet; "להמשיך ל-Spotify" waits, then the link is made and the person is told', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; d.holdSpotify = true; } });
    env.s().spotifyOpen();
    expect(env.s().sheet).toEqual({ kind: 'spotify' });
    const going = env.s().spotifyGo();
    await flush();
    expect(env.s().device.spotifyFlow).toBe('waiting');
    env.device.answerSpotify('connected');
    await going;
    expect(env.s().device.spotify).toBe('connected');
    expect(env.s().device.spotifyFlow).toBe('idle');
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('spotify.ok');
  });

  it('every way back: no approval, no answer in 30 s, an account not on the tester list, no Premium', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; } });
    env.s().spotifyOpen();
    env.device.sp.next = 'denied';
    await env.s().spotifyGo();
    expect(env.s().device.spotifyFlow).toBe('denied');
    expect(env.s().sheet).toEqual({ kind: 'spotify' });
    env.device.sp.next = 'no_answer';
    await env.s().spotifyGo();
    expect(env.s().device.spotifyFlow).toBe('no_answer');
    env.device.sp.next = 'not_listed';
    await env.s().spotifyGo();
    expect(env.s().sheet).toEqual({ kind: 'spnotlisted' });
    expect(env.s().device.spotifyFlow).toBe('idle');
    env.s().spotifyOpen();
    env.device.sp.next = 'no_premium';
    await env.s().spotifyGo();
    expect(env.s().sheet).toEqual({ kind: 'nopremium' });
    expect(env.s().device.spotify).toBe('not_connected');
  });

  it('offline: "להמשיך ל-Spotify" makes no call and says so', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; } });
    env.s().spotifyOpen();
    env.s().setOnline(false);
    await env.s().spotifyGo();
    expect(env.device.spConnects).toBe(0);
    expect(env.s().sheet).toEqual({ kind: 'spotify' });
  });

  it('"ביטול" while waiting closes the sheet, says it did not finish, and a late answer changes nothing', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; d.holdSpotify = true; } });
    env.s().spotifyOpen();
    const going = env.s().spotifyGo();
    await flush();
    env.s().spotifyCancel();
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('spotify.cancelled');
    expect(env.device.spCancelled).toBe(1);
    env.device.answerSpotify('connected');
    await going.catch(() => undefined);
    await flush();
    expect(env.s().device.spotify).toBe('not_connected');
    expect(env.s().toast?.key).toBe('spotify.cancelled');
  });

  it('"בלי מוזיקה" closes the sheet and the app goes on without Spotify', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; } });
    env.s().spotifyOpen();
    env.s().spotifyNoMusic();
    expect(env.s().sheet).toBeNull();
  });

  it('within 5 days of a disconnect the first ask is the reconnect dialog', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; d.sp.recentlyDisconnected = true; } });
    env.s().spotifyOpen();
    expect(env.s().sheet).toEqual({ kind: 'spreconn' });
    env.s().spotifyReconnect();
    expect(env.s().sheet).toEqual({ kind: 'spotify' });
  });

  it('disconnect: the music stops, a playing set is dropped, and the link shows as not connected', async () => {
    const env = await setup();
    await env.toPlaying();
    expect(env.player.playing).toBe(true);
    env.s().openSheet({ kind: 'spotoff' });
    const r = await env.s().spotifyDisconnect();
    expect(r).toBe('done');
    expect(env.player.playing).toBe(false);
    expect(env.s().set.phase).toBe('idle');
    expect(env.s().device).toMatchObject({ spotify: 'not_connected', spotifyRecent: true });
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('spoff.done');
  });

  it('disconnect offline is done on the phone and the server side is owed; a failure changes nothing', async () => {
    const env = await setup();
    env.device.sp.disconnectResult = 'queued';
    env.s().openSheet({ kind: 'spotoff' });
    expect(await env.s().spotifyDisconnect()).toBe('queued');
    expect(env.s().device.spotify).toBe('not_connected');
    expect(env.s().toast?.key).toBe('spoff.queued');

    const env2 = await setup();
    env2.device.sp.disconnectResult = 'failed';
    env2.s().openSheet({ kind: 'spotoff' });
    expect(await env2.s().spotifyDisconnect()).toBe('failed');
    expect(env2.s().device.spotify).toBe('connected');
    expect(env2.s().sheet).toEqual({ kind: 'spotoff' });
    expect(env2.s().toast?.key).toBe('spoff.failed');
  });

  it('"ליצור סט" with Spotify known to be off opens the Spotify sheet and builds nothing', async () => {
    const env = await setup({}, { device: (d) => { d.sp.status = 'not_connected'; } });
    env.s().go('session');
    env.s().tapPlate({ x: 0.3, y: -0.4 });
    await env.s().makeSet();
    expect(env.s().sheet).toEqual({ kind: 'spotify' });
    expect(env.s().screen).toBe('session');
    expect(env.srv.log.some((l) => l.event === 'set_start')).toBe(false);
  });

  // MB-803: the server cannot know (BE-858), so no build is refused for it; the sheet opens from the board, when Spotify says so.
  it('no Premium: the sheet opens from what Spotify said, never from a build; the points stay', async () => {
    const env = await setup({ failBuild: 'GENERIC' });
    env.s().go('session');
    env.s().tapPlate({ x: 0.3, y: -0.4 });
    await env.s().makeSet();
    await flush();
    expect([env.s().screen, env.s().sheet, env.s().set.failure]).toEqual(['genesis', null, 'server']);
    env.s().backToBoard();
    env.player.onDemand = false; env.player.askOnDemand();
    expect(env.s().device.spotifyPremium).toBe(false);
    env.s().openSheet({ kind: 'nopremium' });
    expect(env.s().sheet).toEqual({ kind: 'nopremium' });
    expect(env.s().taps).toHaveLength(1);
    expect(env.s().set.phase).toBe('idle');
  });

  it('"לפתוח את Spotify" and a track in "הבא בתור" open Spotify through the device', async () => {
    const env = await setup();
    await env.s().spotifyOpenApp();
    await env.s().spotifyOpenApp('spotify:track:t2');
    expect(env.device.sp.opened).toEqual(['app', 'spotify:track:t2']);
  });
});

describe('device — Health Connect (heart rate and resting heart rate only, DEC-212)', () => {
  it('without a health consent "חיבור" goes to the consent first and returns to where it started', async () => {
    const env = await setup();
    env.s().go('connect');
    await env.s().hcLink();
    expect(env.s().screen).toBe('consent');
    expect(env.s().sheet).toBeNull();
    env.s().back();
    expect(env.s().screen).toBe('connect');
  });

  it('after the consent is given the Health Connect sheet follows, and "אישור" connects', async () => {
    const env = await setup();
    env.s().go('connect');
    await env.s().hcLink();
    expect(await env.s().giveConsent()).toBe('ok');
    expect(env.s().screen).toBe('connect');
    expect(env.s().sheet).toEqual({ kind: 'os' });
    await env.s().hcAnswer('allow');
    expect(env.s().device.hcGrant).toBe('all');
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('connect.hc.ok');
  });

  it('"לא עכשיו" leaves it unconnected and says the person did not allow it', async () => {
    const env = await setup({}, { granted: true });
    env.s().go('connect');
    await env.s().hcLink();
    expect(env.s().sheet).toEqual({ kind: 'os' });
    await env.s().hcAnswer('deny');
    expect(env.s().device).toMatchObject({ hcGrant: 'none', hcDenied: true });
    expect(env.s().sheet).toBeNull();
  });

  it('after two denials Android shows nothing more: the app opens Health Connect\'s own settings instead', async () => {
    const env = await setup({}, { granted: true });
    await env.s().hcLink(); await env.s().hcAnswer('deny');
    await env.s().hcLink(); await env.s().hcAnswer('deny');
    await env.s().hcLink();
    expect(env.device.hc.sheets).toBe(2);
    expect(env.device.hc.settingsOpened).toBe(1);
    expect(env.s().sheet).toBeNull();
  });

  it('a partly granted set is shown as partial', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.grantOnAllow = 'partial'; } });
    await env.s().hcLink(); await env.s().hcAnswer('allow');
    expect(env.s().device.hcGrant).toBe('partial');
  });

  it('not installed or needing an update: no sheet, the state is shown instead', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.availability = 'needsUpdate'; } });
    await env.s().hcLink();
    expect(env.s().sheet).toBeNull();
    expect(env.s().device.hcAvailability).toBe('needsUpdate');
    expect(env.device.hc.sheets).toBe(0);
  });

  it('a withdrawal that waits for the server blocks connecting again, and says when it may', async () => {
    const env = await setup({}, { granted: true });
    env.srv.online = false;
    env.s().setOnline(false);
    await env.s().withdrawConsent();
    env.s().go('connect');
    await env.s().hcLink();
    expect(env.s().screen).toBe('connect');
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('connect.afterWd');
  });

  it('disconnect: Health Connect is asked to close the permissions and the link shows as off', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.granted = 'all'; } });
    await env.s().loadDevice();
    env.s().openSheet({ kind: 'hcdisc' });
    await env.s().hcDisconnect();
    expect(env.device.hc.disconnected).toBe(1);
    expect(env.s().device.hcGrant).toBe('none');
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('hcd.done');
  });

  describe('MB-817: one press at a time, from wherever it is pressed', () => {
    const native = () => setup({}, { granted: true, device: (d) => { d.systemDialogs = 'native'; } });
    /** Android's sheet: each request waits for the answer the test gives it. */
    const sheets = (env: Awaited<ReturnType<typeof setup>>) => {
      const answers: Array<(g: 'none' | 'all') => void> = [];
      env.device.healthConnect.request = () => new Promise((r) => { answers.push(r); });
      return answers;
    };

    it('two hcLink() before the first answer ask once, and one refusal counts once', async () => {
      const env = await native();
      const asked = sheets(env);
      const first = env.s().hcLink();
      const second = env.s().hcLink();
      await flush();
      void env.s().hcLink();
      await flush();
      expect(asked).toHaveLength(1);
      asked[0]('none');
      await Promise.all([first, second]);
      expect(env.s().device).toMatchObject({ hcDenied: true, hcDenials: 1 });
      void env.s().hcLink(); await flush();
      expect(asked).toHaveLength(2); // the next press asks again
      expect(env.device.hc.settingsOpened).toBe(0);
    });

    it('a throw lets go', async () => {
      const env = await setup({}, { granted: true, device: (d) => { d.systemDialogs = 'native'; d.hc.availability = 'needsUpdate'; } });
      let opened = 0;
      env.device.healthConnect.openSettings = async () => { opened += 1; throw new Error('no handler'); };
      await env.s().hcLink().catch(() => undefined);
      await env.s().hcLink().catch(() => undefined);
      expect(opened).toBe(2);
    });

    it('an answer that never comes lets go after a while, and one that comes late is not counted a second time', async () => {
      const env = await native();
      const asked = sheets(env);
      jest.useFakeTimers();
      try {
        const first = env.s().hcLink();
        await jest.advanceTimersByTimeAsync(30_001);
        await first; // the control that waited for it is free too
        void env.s().hcLink();
        await jest.advanceTimersByTimeAsync(0);
        expect(asked).toHaveLength(2);
        asked[0]('none'); asked[1]('none');
        await jest.advanceTimersByTimeAsync(0);
        expect(env.s().device.hcDenials).toBe(1);
      } finally { jest.useRealTimers(); }
    });
  });

  it('C3: a request that failed is not a refusal: no denial is counted, and a retry line is said', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.requestFails = true; } });
    await env.s().hcLink(); await env.s().hcAnswer('allow');
    expect(env.s().device).toMatchObject({ hcDenied: false, hcDenials: 0 });
    expect(env.s().toast?.key).toBe('connect.hc.error');
  });

  it('C2: availability that could not be read: no sheet, no store page, a retry line', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.availability = 'unknown'; } });
    await env.s().hcLink();
    expect(env.device.hc.sheets).toBe(0);
    expect(env.device.hc.settingsOpened).toBe(0);
    expect(env.s().toast?.key).toBe('connect.hc.error');
  });

  it('access removed in the phone settings is noticed on the next read', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.hc.granted = 'all'; } });
    expect(env.s().device.hcGrant).toBe('all');
    env.device.hc.granted = 'none';
    await env.s().loadDevice();
    expect(env.s().device.hcGrant).toBe('none');
    expect(env.s().device.hcLost).toBe(true);
  });
});

describe('device — the strap (DEC-211: any Bluetooth heart-rate device)', () => {
  it('"חיבור" opens the chooser; picking a device connects it', async () => {
    const env = await setup({}, { granted: true });
    await env.s().strapLink();
    expect(env.s().sheet).toEqual({ kind: 'blepick' });
    await env.s().strapPicked();
    expect(env.s().device.strap).toMatchObject({ name: 'HRM-Pro', state: 'idle' });
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('connect.strap.toast');
  });

  it('cancelling the chooser leaves no strap and says none was found', async () => {
    const env = await setup({}, { granted: true });
    await env.s().strapLink();
    await env.s().strapPicked('cancel');
    expect(env.s().device.strap).toMatchObject({ name: null, state: 'notFound' });
  });

  it('a phone that cannot connect a strap says so, once, and offers nothing to press', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.strapSupported = false; } });
    await env.s().strapLink();
    await env.s().strapPicked('pick');
    expect(env.s().device.strap).toMatchObject({ name: null, state: 'unsupported' });
    expect(env.s().toast).toBeNull();
  });

  it('on Android 8 to 11 the location sheet comes first, and "להמשיך" asks, then searches', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.androidApi = 29; } });
    await env.s().strapLink();
    expect(env.s().sheet).toEqual({ kind: 'bleloc' });
    await env.s().strapLocationOk();
    expect(env.device.locationOk).toBe(true);
    expect(env.s().sheet).toEqual({ kind: 'blepick' });
  });

  it('without a health consent the strap goes to the consent first (the strap is "after consent")', async () => {
    const env = await setup();
    env.s().go('connect');
    await env.s().strapLink();
    expect(env.s().screen).toBe('consent');
  });

  it('with the system chooser the app opens no illustration and reads the answer', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.systemDialogs = 'native'; } });
    await env.s().strapLink();
    expect(env.s().sheet).toBeNull();
    expect(env.s().device.strap.name).toBe('HRM-Pro');
  });

  it('"לנתק את הרצועה" forgets it and says Health Connect is not affected', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.strapNow = { name: 'HRM-Pro' }; } });
    await env.s().loadDevice();
    await env.s().strapForget();
    expect(env.s().device.strap.name).toBeNull();
    expect(env.s().toast?.key).toBe('connect.strap.off');
  });
});

describe('device — notifications (N-08: our sheet first, then the system prompt)', () => {
  it('"לאשר התראות" asks in our words first; "להמשיך" leads to the system prompt; "לאפשר" turns the reminder on', async () => {
    const env = await setup();
    env.s().ntfAsk('remind');
    expect(env.s().sheet).toEqual({ kind: 'ntfask', after: 'remind' });
    env.s().ntfGo();
    expect(env.s().sheet).toEqual({ kind: 'ntfsys', after: 'remind' });
    await env.s().ntfAnswer('allow');
    expect(env.s().device.notif).toMatchObject({ enabled: true, denied: false });
    expect(env.s().device.prefs.reminder).toBe(true);
    expect(env.device.stored.reminder).toBe(true);
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('notif.reminderOn');
  });

  it('"לא לאפשר" is remembered and says where to change it', async () => {
    const env = await setup();
    env.s().ntfAsk('none');
    env.s().ntfGo();
    await env.s().ntfAnswer('deny');
    expect(env.s().device.notif).toMatchObject({ enabled: false, denied: true });
    expect(env.s().toast?.key).toBe('notif.denied');
  });

  it('"לא עכשיו" in our sheet never reaches the system', async () => {
    const env = await setup();
    env.s().ntfAsk('none');
    env.s().ntfNo();
    expect(env.device.ntf.asked).toBe(0);
    expect(env.s().sheet).toBeNull();
  });

  it('the reminder: on when permitted, asks first when not; the time is kept', async () => {
    const env = await setup({}, { device: (d) => { d.ntf.enabled = true; } });
    await env.s().setPrefs({ reminder: true, reminderTime: 'morning' });
    expect(env.device.stored).toMatchObject({ reminder: true, reminderTime: 'morning' });
    const env2 = await setup();
    await env2.s().notifToggle('remind');
    expect(env2.s().sheet).toEqual({ kind: 'ntfask', after: 'remind' });
    expect(env2.s().device.prefs.reminder).toBe(false);
  });

  it('a blocked channel: the reminder cannot be turned on and says so', async () => {
    const env = await setup({}, { device: (d) => { d.ntf.enabled = true; d.ntf.channelBlocked = true; } });
    await env.s().notifToggle('remind');
    expect(env.s().toast?.key).toBe('notif.offInSettings');
    expect(env.s().device.prefs.reminder).toBe(false);
  });
});

describe('MB-840: the notification question is asked only while it was never answered (prototype :1056, :1061)', () => {
  it('refused once: the reminder says where it is allowed, and Android is not asked again', async () => {
    const env = await setup();
    env.s().ntfAsk('none'); env.s().ntfGo();
    await env.s().ntfAnswer('deny');
    env.s().ntfAsk('remind');
    expect([env.s().sheet, env.s().toast?.key, env.device.ntf.asked]).toEqual([null, 'notif.offInSettings', 1]);
  });

  it('refused once: offers with the screen off are turned on with no second question, and the refusal is said', async () => {
    const env = await setup({}, { granted: true });
    env.s().ntfAsk('none'); env.s().ntfGo();
    await env.s().ntfAnswer('deny');
    await env.s().bgToggle(); await env.s().bgYes();
    expect([env.s().device.prefs.bgOffers, env.s().sheet, env.s().toast?.key]).toEqual([true, null, 'notif.denied']);
  });

  it('allowed later in the phone\'s settings: no longer refused', async () => {
    const env = await setup();
    env.s().ntfAsk('none'); env.s().ntfGo();
    await env.s().ntfAnswer('deny');
    env.device.ntf.enabled = true;
    await env.s().loadDevice();
    expect(env.s().device.notif).toMatchObject({ enabled: true, denied: false });
  });
});

describe('device — offers with the screen off (DEC-210)', () => {
  it('MB-840: a consent of an earlier wording comes first (prototype :1066); turning it off is never held', async () => {
    const env = await setup({}, { granted: true });
    env.store.setState({ grantId: null, consentOutdated: true });
    await env.s().bgToggle();
    expect([env.s().sheet, env.s().toast?.key, env.s().screen, env.s().doc.id]).toEqual([null, 'bgi.consentFirst', 'doc', 'what']);
    await env.s().setPrefs({ bgOffers: true });
    await env.s().bgToggle();
    expect(env.s().device.prefs.bgOffers).toBe(false);
  });

  it('turning it on explains first; "גם כשהמסך כבוי" turns it on and, without notifications, asks for them in context', async () => {
    const env = await setup({}, { granted: true });
    await env.s().bgToggle();
    expect(env.s().sheet).toEqual({ kind: 'bgintro' });
    await env.s().bgYes();
    expect(env.s().device.prefs.bgOffers).toBe(true);
    expect(env.device.stored.bgOffers).toBe(true);
    expect(env.s().sheet).toEqual({ kind: 'ntfask', after: 'bg' });
    env.s().ntfGo();
    await env.s().ntfAnswer('allow');
    expect(env.s().toast?.key).toBe('bgi.toastYes');
    expect(env.s().sheet).toBeNull();
  });

  it('"לא עכשיו" to the notification still keeps the offers on and says they continue', async () => {
    const env = await setup({}, { granted: true });
    await env.s().bgToggle(); await env.s().bgYes();
    env.s().ntfNo();
    expect(env.s().device.prefs.bgOffers).toBe(true);
    expect(env.s().toast?.key).toBe('bgi.toastYes');
  });

  it('"רק כשהאפליקציה פתוחה" keeps it off and says offers wait; turning it off later needs no sheet', async () => {
    const env = await setup({}, { granted: true });
    await env.s().bgToggle(); await env.s().bgNo();
    expect(env.s().device.prefs.bgOffers).toBe(false);
    expect(env.s().toast?.key).toBe('bgi.toastNo');
    await env.s().setPrefs({ bgOffers: true });
    await env.s().bgToggle();
    expect(env.s().device.prefs.bgOffers).toBe(false);
    expect(env.s().sheet).toBeNull();
  });

  it('with notifications already allowed "גם כשהמסך כבוי" asks nothing more', async () => {
    const env = await setup({}, { granted: true, device: (d) => { d.ntf.enabled = true; } });
    await env.s().bgToggle(); await env.s().bgYes();
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('bgi.toastYes');
    expect(env.device.ntf.asked).toBe(0);
  });
});

describe('device — the body read (H-26: an estimate, DEC-207)', () => {
  it('reads the body word with its source and the resting heart rate', async () => {
    const env = await setup({}, { granted: true });
    env.srv.pulse = {
      body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' },
      restingHr: { bpm: 58, source: 'health_connect', at: '2026-12-17T07:00:00.000Z' },
    };
    await env.s().refreshPulse();
    expect(env.s().pulse).toMatchObject({ state: 'ready', data: { body: { bodyState: 'quiet', source: 'ble_strap' }, restingHr: { bpm: 58 } } });
  });

  it('a failed read keeps the last data and says it failed', async () => {
    const env = await setup({}, { granted: true });
    env.srv.pulse = { body: { bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: null }, restingHr: null };
    await env.s().refreshPulse();
    env.srv.failPulse = true;
    await env.s().refreshPulse();
    expect(env.s().pulse.state).toBe('error');
    expect(env.s().pulse.data?.body.bodyState).toBe('active');
  });

  it('with no grant nothing is read and the data is dropped (the grant is the gate)', async () => {
    const env = await setup();
    await env.s().refreshPulse();
    expect(env.srv.log.some((l) => l.event === 'GET /api/pulse/state')).toBe(false);
    expect(env.s().pulse).toMatchObject({ state: 'idle', data: null });
  });

  it('withdrawing the consent drops what was read', async () => {
    const env = await setup({}, { granted: true });
    env.srv.pulse = { body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: null }, restingHr: null };
    await env.s().refreshPulse();
    await env.s().withdrawConsent();
    expect(env.s().pulse.data).toBeNull();
  });
});

describe('device — the receipt (H-06) and a moment waiting on the phone', () => {
  const detail = (over: Partial<MomentDetail> = {}): MomentDetail & { learnRows: number } => ({
    momentId: 'mx', kind: 'set', createdAt: '2026-12-17T10:00:00.000Z', endedAt: null, taps: [{ x: 0.3, y: -0.4 }], contextKey: 'walking',
    plan: { v: 1, setLenMin: 40, dir: 'auto', line: { start: 0, end: 0, shape: 'auto' }, styles: ['pop'], excludeStyles: [], noLearn: false, fitAskDrawn: true, lang: 'he' },
    answers: { fit: null, reasons: [], howNow: null }, trail: [], tracks: [{ id: 't1' }], tracksExpired: false, learnRows: 0, ...over,
  });

  it('opening the receipt loads the moment and remembers where "חזרה" leads', async () => {
    const env = await setup();
    env.srv.moments.push(detail());
    await env.s().openReceipt('mx', 'archive');
    expect(env.s().screen).toBe('receipt');
    expect(env.s().receipt).toMatchObject({ momentId: 'mx', back: 'archive', state: 'ready' });
    expect(env.s().momentDetail?.momentId).toBe('mx');
    env.s().back();
    expect(env.s().screen).toBe('archive');
  });

  it('a moment that is gone says so; the app never invents an explanation', async () => {
    const env = await setup();
    await env.s().openReceipt('nope', 'playing');
    expect(env.s().receipt.state).toBe('gone');
  });

  it('a pending moment: "למחוק" removes it from the phone and says it never reached the account', async () => {
    const env = await setup();
    env.s().setOnline(false);
    env.s().tapPlate({ x: 0.3, y: -0.4 });
    await env.s().saveMoment();
    const [p] = env.s().pendingMoments;
    expect(p).toBeDefined();
    env.s().openSheet({ kind: 'pmoment', clientId: p.clientId });
    env.s().deletePending(p.clientId);
    expect(env.s().pendingMoments).toEqual([]);
    expect(env.s().sheet).toBeNull();
    expect(env.s().toast?.key).toBe('pm.done');
    env.s().setOnline(true);
    await flush();
    expect(env.srv.moments).toHaveLength(0);
  });
});

describe('MB-479: "OPEN SPOTIFY" on a set Spotify did not start', () => {
  const failed = async (link: 'needs_sign_in' | 'not_installed' | 'failed') => {
    const env = await setup();
    env.player.link = link;
    env.s().tapPlate({ x: 0.3, y: -0.4 });
    await env.s().makeSet();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(env.s().set.failure).toBe('no_provider');
    return env;
  };

  it('wakes Spotify (a pressed connect, so its sign-in may show) and plays the set again; nothing opens the Play listing', async () => {
    const env = await failed('needs_sign_in');
    await env.s().spotifyWake();
    await new Promise((r) => setTimeout(r, 0));
    expect(env.player.connects).toContain(true);
    expect(env.s().set.phase).toBe('playing');
    expect(env.device.sp.opened).toEqual([]);
  });

  it('Spotify is not installed: its Play listing', async () => {
    const env = await failed('not_installed');
    await env.s().spotifyWake();
    expect(env.device.sp.opened).toEqual(['app']);
    expect(env.s().set.phase).toBe('failed');
  });

  it('the connect fails: it says so, and the set stays failed with its retry', async () => {
    const env = await failed('failed');
    await env.s().spotifyWake();
    expect(env.s().toast?.key).toBe('play.noControl');
    expect(env.s().set.phase).toBe('failed');
  });

  it('MB-896: Spotify woke for a set the person left: the link is let go of, however it was left', async () => {
    for (const leave of ['backToBoard', 'saveWithoutMusic', 'newSet'] as const) {
      const env = await failed('needs_sign_in');
      env.player.refuse = true; // Spotify is there now, and still does not start the song
      await env.s().spotifyWake();
      await flush();
      expect([env.s().set.phase, env.player.up]).toEqual(['failed', true]);
      void env.s()[leave]();
      await flush();
      expect([env.s().set.phase, env.player.up]).toEqual(['idle', false]);
    }
  });

  it('MB-896: a failed set tried again keeps the link: only leaving it lets go', async () => {
    const env = await failed('needs_sign_in');
    const release = jest.spyOn(env.player, 'release');
    await env.s().spotifyWake();
    await flush();
    expect([env.s().set.phase, release.mock.calls.length]).toEqual(['playing', 0]);
  });

  it('A1: while Spotify wakes the press is pending, and a second press does nothing (one connect, one build)', async () => {
    const env = await failed('needs_sign_in');
    let open!: () => void;
    env.player.connectGate = new Promise<void>((r) => { open = r; });
    const starts = () => env.srv.log.filter((l) => l.event === 'set_start').length;
    const before = starts();
    const first = env.s().spotifyWake();
    expect(env.s().spotifyWaking).toBe(true);
    const second = env.s().spotifyWake();
    open();
    await Promise.all([first, second]);
    await new Promise((r) => setTimeout(r, 0));
    expect(env.player.connects.filter((c) => c)).toHaveLength(1);
    expect(starts() - before).toBe(1);
    expect(env.s().spotifyWaking).toBe(false);
  });

  it('A3: the sign-in was left unfinished: its own line, and nothing opens', async () => {
    const env = await failed('needs_sign_in');
    env.player.signInCompletes = false;
    await env.s().spotifyWake();
    expect(env.s().toast?.key).toBe('play.wake.signIn');
    expect(env.device.sp.opened).toEqual([]);
    expect(env.s().set.phase).toBe('failed');
    expect(env.s().spotifyWaking).toBe(false);
  });

  it('A3: not installed: says so, then the Play listing', async () => {
    const env = await failed('not_installed');
    await env.s().spotifyWake();
    expect(env.s().toast?.key).toBe('play.wake.notInstalled');
    expect(env.device.sp.opened).toEqual(['app']);
  });
});
