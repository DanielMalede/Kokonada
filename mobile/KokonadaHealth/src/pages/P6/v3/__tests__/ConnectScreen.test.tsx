// P6 "מה לחבר?" (V.connect) and its sheets, mounted in the v3 root against the stateful fake server and device:
// Spotify (with every way back), Health Connect (behind the consent; heart rate and resting heart rate only,
// DEC-212) and the strap (any Bluetooth heart-rate device, DEC-211). One primary; every control 48dp.
import React from 'react';
import { Animated } from 'react-native';
import { act, press, texts, byTestId, flat, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import { isolated } from '../../../../i18n/v3/format';
import { M } from '../../../P12/v3/entryMetrics';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function open(h: Awaited<ReturnType<typeof harness>>) {
  h.s().go('connect');
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}

describe('connect — the rows', () => {
  it('nothing connected: three rows, three "חיבור" buttons, the strap waits for the consent, "אחר כך" is the quiet link under them', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    const r = await open(h);
    expect(texts(r.root)).toContain(he('connect.title'));
    expect(texts(r.root)).toContain(he('connect.sp.sub'));
    expect(byTestId(r.root, 'connect-spotify')).toHaveLength(1);
    expect(byTestId(r.root, 'connect-hc')).toHaveLength(1);
    // Prototype L507: before the consent the strap row is words alone ("נפתח אחרי ההסכמה"), with no button.
    expect(byTestId(r.root, 'connect-strap')).toHaveLength(0);
    expect(texts(r.root)).toContain(he('connect.strap.afterConsent'));
    // Prototype L512: with Spotify not connected the screen's solid ivory control is Spotify's own pill, and "אחר כך" is an
    // underlined text link under it, not a second primary.
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
    expect(byTestId(r.root, 'connect-later')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('connect.later'));
  });

  it('everything the screen presses is at least 48dp', async () => {
    const h = await harness({ granted: true });
    h.device.sp.status = 'not_connected';
    const r = await open(h);
    for (const id of ['connect-spotify', 'connect-hc', 'connect-strap', 'connect-later']) {
      const s = flat(byTestId(r.root, id)[0]);
      expect(Number(s.minHeight)).toBeGreaterThanOrEqual(48);
    }
  });

  it('Health Connect never names HRV, sleep or a 90-day history (DEC-212)', async () => {
    const h = await harness({ granted: true });
    h.device.hc.granted = 'all';
    const r = await open(h);
    const all = texts(r.root);
    expect(all).not.toMatch(/HRV|תנודתיות|שינה|90/);
    expect(all).toContain(he('connect.hc.on'));
  });

  it('Spotify connected: "✓ מחובר" and nothing to press here; the disconnect that asks first is on "אישי" (prototype L507, L582)', async () => {
    const h = await harness();
    const r = await open(h);
    expect(texts(r.root)).toContain('✓ מחובר');
    expect(byTestId(r.root, 'connect-spotify-off')).toHaveLength(0);
    await act(async () => { h.s().go('you'); });
    await flush();
    await act(() => byTestId(r.root, 'you-spotify-off')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'spotoff' });
  });

  it('Spotify expired or revoked says so, and offers to connect again', async () => {
    const h = await harness();
    h.device.sp.status = 'expired';
    const r = await open(h);
    expect(texts(r.root)).toContain(he('connect.sp.expired'));
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'spotify' });
    const h2 = await harness();
    h2.device.sp.status = 'revoked';
    const r2 = await open(h2);
    expect(texts(r2.root)).toContain(he('connect.sp.revoked'));
  });

  it.each([
    ['needsUpdate', 'connect.hc.update', 'connect.hc.needsUpdate'],
    ['notInstalled', 'connect.hc.install', 'connect.hc.notInstalled'],
  ] as const)('Health Connect %s: its own sentence and button', async (av, btn, line) => {
    const h = await harness({ granted: true });
    h.device.hc.availability = av;
    const r = await open(h);
    expect(texts(r.root)).toContain(he(btn));
    expect(texts(r.root)).toContain(he(line));
  });

  it('Health Connect unsupported has no button; partial offers to complete; lost access says nothing new is read', async () => {
    const h = await harness({ granted: true });
    h.device.hc.availability = 'unsupported';
    const r = await open(h);
    expect(byTestId(r.root, 'connect-hc')).toHaveLength(0);
    expect(texts(r.root)).toContain(he('connect.hc.unsupported'));

    const h2 = await harness({ granted: true });
    h2.device.hc.granted = 'partial';
    const r2 = await open(h2);
    expect(texts(r2.root)).toContain(he('connect.hc.partial'));
    expect(texts(r2.root)).toContain(he('connect.hc.complete'));

    const h3 = await harness({ granted: true });
    h3.device.hc.granted = 'all';
    const r3 = await open(h3);
    h3.device.hc.granted = 'none';
    await act(() => h3.s().loadDevice());
    expect(texts(r3.root)).toContain(he('connect.hc.gone'));
  });

  it('the strap: with a consent "חיבור" opens the chooser; connected it names the device and can be forgotten', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    expect(texts(r.root)).toContain(he('connect.strap.sub'));
    await act(() => byTestId(r.root, 'connect-strap')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'blepick' });
    await act(() => h.s().strapPicked());
    await flush();
    expect(texts(r.root)).toContain(he('connect.strap.on', { name: isolated('HRM-Pro') }));
    expect(byTestId(r.root, 'connect-strap-off')).toHaveLength(0); // the strap is let go on "אישי" (L582)
    await act(() => h.s().strapForget());
    await flush();
    expect(byTestId(r.root, 'connect-strap')).toHaveLength(1);
  });

  it('while the phone looks for the strap its row says so (prototype L771, S.ble), with the button off and no toast', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await act(async () => { h.store.setState((st) => ({ device: { ...st.device, strap: { name: null, state: 'searching' as const } } })); });
    await flush();
    expect(texts(r.root)).toContain(he('connect.strap.searching'));
    expect(texts(r.root)).not.toContain(he('connect.strap.sub'));
    expect(byTestId(r.root, 'connect-strap')[0].props.accessibilityState?.disabled).toBe(true);
    expect(h.s().toast).toBeNull();
  });

  it('a phone that cannot connect a strap says so, with no button', async () => {
    const h = await harness({ granted: true });
    h.device.strapSupported = false;
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-strap')[0].props.onPress());
    await act(() => h.s().strapPicked());
    expect(texts(r.root)).toContain(he('connect.strap.unsupported'));
    expect(byTestId(r.root, 'connect-strap')).toHaveLength(0);
  });

  it('without a consent Health Connect leads to the consent and comes back here', async () => {
    const h = await harness();
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-hc')[0].props.onPress());
    expect(h.s().screen).toBe('consent');
    await act(() => h.s().back());
    expect(h.s().screen).toBe('connect');
    expect(texts(r.root)).toContain(he('connect.title'));
  });

  it('"למה אנחנו מבקשים את זה?" opens and closes its explanation', async () => {
    const h = await harness();
    const r = await open(h);
    expect(texts(r.root)).not.toContain(he('connect.why.body').slice(0, 30));
    await press(r.root, he('connect.why'));
    expect(texts(r.root)).toContain(he('connect.why.body'));
    await press(r.root, he('connect.why'));
    expect(texts(r.root)).not.toContain(he('connect.why.body').slice(0, 30));
  });

  it('LOOK-1 13: no back bar on the first run (title at 58, :505); from settings the bar is there', async () => {
    const h = await harness();
    expect(h.s().firstRun).toBe(true);
    const first = await open(h);
    expect(texts(first.root)).not.toContain(he('common.back'));
    // The first run may end under the page (the start's read finds moments): a bar never appears under the finger. The next opening has it.
    await act(() => h.store.setState({ firstRun: false } as never));
    expect(texts(first.root)).not.toContain(he('common.back'));
    await act(() => first.unmount());
    expect(texts((await open(h)).root)).toContain(he('common.back'));
  });

  it('the "why" row is a button.row: pressed it washes white at 5% (prototype :119) and does not scale', async () => {
    const h = await harness();
    const r = await open(h);
    expect(byTestId(r.root, 'connect-why')).toHaveLength(1);
    expect(r.root.findAll((n) => n.props.testID === 'connect-why.wash')).not.toHaveLength(0);
    // The button takes the row's padding back (12 above and below, the row's side inset), so the wash covers the row whole.
    const why = flat(byTestId(r.root, 'connect-why')[0]);
    expect(why.marginVertical).toBe(-12);
    expect(why.marginHorizontal).toBe(-M.rowPadX);
    const timing = jest.spyOn(Animated, 'timing');
    try {
      await act(() => byTestId(r.root, 'connect-why')[0].props.onPressIn());
      expect(timing.mock.calls.map((c) => { const how = c[1] as { toValue: number; duration: number }; return [how.toValue, how.duration]; })).toEqual([[1, 200]]); // the wash alone, no .98
    } finally { timing.mockRestore(); }
  });

  it('with Spotify connected the primary is "להמשיך" and it goes to the board', async () => {
    const h = await harness();
    const r = await open(h);
    await press(r.root, he('common.continue'));
    expect(h.s().screen).toBe('session');
  });

  it('offline: the entry banner says the internet is needed', async () => {
    const h = await harness();
    const r = await open(h);
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain(he('banner.entryOffline'));
  });

  it('English: the screen reads in English', async () => {
    const h = await harness();
    h.s().setLang('en');
    const r = await open(h);
    expect(texts(r.root)).toContain('What to connect?');
  });
});

describe('connect — the Spotify sheets', () => {
  it('"חיבור" opens the explanation; "להמשיך ל-Spotify" waits with a cancel; the way back closes the sheet and says so', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.holdSpotify = true;
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    expect(texts(r.root)).toContain(he('spotify.intro'));
    await press(r.root, he('spotify.go'));
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await act(() => h.device.answerSpotify('connected'));
    await flush();
    expect(h.s().sheet).toBeNull();
    expect(texts(r.root)).toContain(he('spotify.ok'));
    expect(texts(r.root)).toContain('✓ מחובר');
  });

  it('while waiting "ביטול" leaves the wait and says it did not finish', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.holdSpotify = true;
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    await press(r.root, he('spotify.go'));
    await press(r.root, he('common.cancel'));
    expect(h.s().sheet).toBeNull();
    expect(texts(r.root)).toContain(he('spotify.cancelled'));
  });

  it('the explanation reads as the prototype draws it (L654): "עוברים ל-Spotify", the words, one solid "להמשיך ל-Spotify" and an underlined "ביטול"', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    expect(texts(r.root)).toContain(he('spotify.going'));
    // The sheet's own words (the screen behind it still has its "מוזיקה" label).
    const sheet = r.root.findAll((n) => n.props.testID === 'spotify-sheet')[0];
    expect(texts(sheet)).toContain(he('spotify.going'));
    expect(texts(sheet)).not.toContain(he('connect.music'));
    expect(texts(sheet)).toContain(he('spotify.intro'));
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    const cancel = r.root.findAll((n) => n.props.testID === 'quiet' && n.props.onPress);
    expect(cancel.length).toBeGreaterThan(0);
  });

  // Prototype L654: the same sheet opened from "מוזיקה" or "אישי" says "try later" and closes with "סגירה" (SH-spotify-T02, -T04);
  // from the entry flow ("מה לחבר?") it keeps "בלי מוזיקה" and the longer words.
  describe.each([['denied', 'spotify.deniedLater', 'spotify.denied'], ['no_answer', 'spotify.noAnswerLater', 'spotify.noAnswer']] as const)('%s', (next, later, entry) => {
    it('opened from the music page: "סגירה" and the try-later words', async () => {
      const h = await harness();
      h.device.sp.status = 'not_connected';
      h.device.sp.next = next;
      h.s().go('music');
      const r = await h.mount(<PebbleRoot />);
      await flush();
      await act(async () => { h.s().openSheet({ kind: 'spotify' }); });
      await press(r.root, he('spotify.go'));
      const sheet = r.root.findAll((n) => n.props.testID === 'spotify-sheet')[0];
      expect(texts(sheet)).toContain(he(later));
      expect(texts(sheet)).toContain(he('common.close'));
      expect(texts(sheet)).not.toContain(he('spotify.noMusic'));
    });

    it('opened from the entry flow: "בלי מוזיקה" and the longer words', async () => {
      const h = await harness();
      h.device.sp.status = 'not_connected';
      h.device.sp.next = next;
      const r = await open(h);
      await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
      await press(r.root, he('spotify.go'));
      const sheet = r.root.findAll((n) => n.props.testID === 'spotify-sheet')[0];
      expect(texts(sheet)).toContain(he(entry));
      expect(texts(sheet)).toContain(he('spotify.noMusic'));
    });
  });

  it('the scrim of the waiting sheet cancels the wait and says it did not finish (closeSheet)', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.holdSpotify = true;
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    await press(r.root, he('spotify.go'));
    expect(texts(r.root)).toContain(he('spotify.waiting'));
    await act(async () => { r.root.findAll((n) => n.props.testID === 'scrim')[0].props.onPress(); });
    await flush();
    expect(h.s().sheet).toBeNull();
    expect(h.s().device.spotifyFlow).toBe('idle');
    expect(texts(r.root)).toContain(he('spotify.cancelled'));
  });

  it('denied and no answer each have their text, "לנסות שוב" and "בלי מוזיקה"', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.sp.next = 'denied';
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    await press(r.root, he('spotify.go'));
    expect(texts(r.root)).toContain(he('spotify.denied'));
    h.device.sp.next = 'no_answer';
    await press(r.root, he('common.tryAgain'));
    expect(texts(r.root)).toContain(he('spotify.noAnswer'));
    await press(r.root, he('spotify.noMusic'));
    expect(h.s().sheet).toBeNull();
  });

  it('offline: the sheet says there is no connection and offers "סגירה" alone, no "להמשיך" that is off (prototype L654)', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    const r = await open(h);
    await act(() => h.s().setOnline(false));
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    expect(texts(r.root)).toContain(he('spotify.offlineTitle'));
    expect(texts(r.root)).toContain(he('spotify.offline'));
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('spotify.go'));
    await press(r.root, he('common.close'));
    expect(h.s().sheet).toBeNull();
  });

  it('an account not on the tester list: its sheet, "לבקש להצטרף" writes to support (no address set: the app says so), "בלי מוזיקה" closes', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.sp.next = 'not_listed';
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    await press(r.root, he('spotify.go'));
    expect(texts(r.root)).toContain(he('spnl.title'));
    expect(texts(r.root)).toContain(he('spnl.body'));
    await press(r.root, he('spnl.ask'));
    expect(h.s().sheet).toEqual({ kind: 'nomail' });
    h.s().openSheet({ kind: 'spnotlisted' });
    await flush();
    await press(r.root, he('spotify.noMusic'));
    expect(h.s().sheet).toBeNull();
  });

  it('no Premium: its sheet; "לפתוח את Spotify" opens Spotify', async () => {
    const h = await harness();
    h.device.sp.installed = false;
    await h.s().loadDevice();
    h.s().go('connect');
    h.s().openSheet({ kind: 'nopremium' });
    const r = await h.mount(<PebbleRoot />);
    expect(texts(r.root)).toContain(he('nopremium.title'));
    expect(texts(r.root)).toContain(he('nopremium.body'));
    await press(r.root, he('nopremium.open'));
    expect(h.device.sp.opened).toEqual(['app']);
    await press(r.root, he('spotify.noMusic'));
    expect(h.s().sheet).toBeNull();
  });

  it('B1-B2: no Premium with Spotify installed (or not known): no "לפתוח את Spotify" that would open nothing', async () => {
    for (const installed of [true, null] as const) {
      const h = await harness();
      h.device.sp.installed = installed;
      await h.s().loadDevice();
      h.s().go('connect');
      h.s().openSheet({ kind: 'nopremium' });
      const r = await h.mount(<PebbleRoot />);
      expect(texts(r.root)).toContain(he('nopremium.title'));
      expect(texts(r.root)).not.toContain(he('nopremium.open'));
      expect(texts(r.root)).toContain(he('spotify.noMusic'));
    }
  });

  it('within 5 days of a disconnect "חיבור" asks first; "לחבר" goes on to the explanation, "ביטול" does not', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.sp.recentlyDisconnected = true;
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    expect(texts(r.root)).toContain(he('sprc.title'));
    expect(texts(r.root)).toContain(he('sprc.body'));
    await press(r.root, he('common.cancel'));
    await fallen();
    expect(h.s().sheet).toBeNull();
    await act(() => byTestId(r.root, 'connect-spotify')[0].props.onPress());
    await press(r.root, he('sprc.go'));
    expect(h.s().sheet).toEqual({ kind: 'spotify' });
  });

  it('disconnect is an erasure dialog: two equal buttons, "אי אפשר לשחזר", and it stops the music', async () => {
    const h = await harness();
    await h.toPlaying();
    h.s().go('you');
    const r = await h.mount(<PebbleRoot />);
    await act(() => byTestId(r.root, 'you-spotify-off')[0].props.onPress());
    expect(texts(r.root)).toContain(he('spoff.title'));
    expect(texts(r.root)).toContain(he('spoff.cannot'));
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    await press(r.root, he('spoff.go'));
    await flush();
    expect(h.player.playing).toBe(false);
    expect(h.s().sheet).toBeNull();
    expect(texts(r.root)).toContain(he('spoff.done'));
  });

  it('"להשאיר מחובר" closes the dialog and changes nothing', async () => {
    const h = await harness();
    h.s().go('you');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => byTestId(r.root, 'you-spotify-off')[0].props.onPress());
    await press(r.root, he('spoff.keep'));
    await fallen();
    expect(h.s().sheet).toBeNull();
    expect(h.s().device.spotify).toBe('connected');
  });
});

describe('connect — Health Connect and strap sheets', () => {
  it('the Health Connect sheet is the illustration of the system sheet and lists heart rate and resting heart rate only', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-hc')[0].props.onPress());
    expect(texts(r.root)).toContain(he('os.note'));
    expect(texts(r.root)).toContain(he('os.title'));
    expect(texts(r.root)).toContain(he('os.data'));
    await press(r.root, he('os.allow'));
    await flush();
    expect(h.s().device.hcGrant).toBe('all');
    expect(texts(r.root)).toContain(he('connect.hc.ok'));
    expect(h.s().sheet).toBeNull();
  });

  it('"לא עכשיו" in it leaves Health Connect unconnected and the screen says it was not allowed', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-hc')[0].props.onPress());
    await press(r.root, he('os.deny'));
    await flush();
    expect(texts(r.root)).toContain(he('connect.hc.denied'));
  });

  it('with the consent just given, Health Connect\'s sheet opens on this screen', async () => {
    const h = await harness();
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-hc')[0].props.onPress());
    expect(h.s().screen).toBe('consent');
    await act(() => h.s().giveConsent());
    await flush();
    expect(h.s().screen).toBe('connect');
    expect(texts(r.root)).toContain(he('os.title'));
  });

  it('disconnecting Health Connect asks in two equal buttons and says what is kept', async () => {
    const h = await harness({ granted: true });
    h.device.hc.granted = 'all';
    await h.s().loadDevice(); // the You screen shows what the app has read of the phone; it does not read it again
    h.s().go('you');
    const r = await h.mount(<PebbleRoot />);
    await flush();
    await act(() => byTestId(r.root, 'you-hc-off')[0].props.onPress());
    expect(texts(r.root)).toContain(he('hcd.title'));
    expect(texts(r.root)).toContain(he('hcd.body'));
    await press(r.root, he('hcd.go'));
    await flush();
    expect(h.device.hc.disconnected).toBe(1);
    expect(texts(r.root)).toContain(he('hcd.done'));
  });

  it('the strap chooser is the illustration; "ביטול" leaves no strap and the row says none was found', async () => {
    const h = await harness({ granted: true });
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-strap')[0].props.onPress());
    expect(texts(r.root)).toContain(he('blep.note'));
    expect(texts(r.root)).toContain(he('blep.title'));
    await press(r.root, he('common.cancel'));
    await flush();
    expect(texts(r.root)).toContain(he('connect.strap.notFound'));
  });

  it('on Android 8 to 11 the location sheet comes first', async () => {
    const h = await harness({ granted: true });
    h.device.androidApi = 29;
    h.device.sp.status = 'not_connected'; // so the screen's own footer is the "אחר כך" link, not the same "להמשיך"
    const r = await open(h);
    await act(() => byTestId(r.root, 'connect-strap')[0].props.onPress());
    expect(texts(r.root)).toContain(he('blel.title'));
    expect(texts(r.root)).toContain(he('blel.body'));
    await press(r.root, he('common.continue'));
    await flush();
    expect(texts(r.root)).toContain(he('blep.title'));
    await press(r.root, he('blep.device'));
    await flush();
    expect(h.s().device.strap.name).toBe('HRM-Pro');
  });
});
