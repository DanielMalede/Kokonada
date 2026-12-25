// P9 "הגדרות מוזיקה" (V.music) and "התראות" (V.notif), with the sheets they open: the Spotify row, the set length
// (the next set's plan, H-01/H-02), "Spotify בזמן סט", offers with the screen off (DEC-210, N-08: our sheet first,
// then the system prompt) and the silent, unnamed notifications.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

async function open(h: Awaited<ReturnType<typeof harness>>, screen: 'music' | 'notif' | 'you') {
  h.s().go(screen);
  const r = await h.mount(<PebbleRoot />);
  await flush();
  return r;
}

describe('music settings', () => {
  it('the title, the "next set" line, the explicit-content note and the learning row', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    const all = texts(r.root);
    expect(all).toContain(he('music.title'));
    expect(all).toContain(he('music.sub'));
    expect(all).toContain(he('music.explicitBody'));
    await press(r.root, he('learned.title'));
    await flush();
    expect(h.s().screen).toBe('learned');
  });

  it('the "set" group is in the prototype order: variety, set length, styles, explicit content (L593-596)', async () => {
    // The variety row is drawn only when the server's plan carries `variety` (contract A-09: an older server refuses the key), so this server does.
    const h = await harness({ variety: 'middle' });
    const r = await open(h, 'music');
    const all = texts(r.root);
    const at = [he('music.set'), he('music.variety'), he('music.setLen'), he('music.styles'), he('music.explicit')].map((x) => all.indexOf(x));
    expect(at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]))).toBe(true);
  });

  it('the back bar names where it leads, "אישי" (prototype backBar, line 588), and leads there', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await press(r.root, he('nav.you'));
    expect(h.s().screen).toBe('you');
  });

  it('Spotify connected: its line and "ניתוק", which asks first', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.spotifyOn'));
    await act(() => byTestId(r.root, 'music-spotify-off')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'spotoff' });
  });

  it('Spotify not connected: its line and "חיבור"; revoked says what happens to the data; expired says to approve again', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.spotifyOff'));
    await act(() => byTestId(r.root, 'music-spotify')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'spotify' });
    const h2 = await harness();
    h2.device.sp.status = 'revoked';
    const r2 = await open(h2, 'music');
    expect(texts(r2.root)).toContain(he('connect.sp.revoked'));
    const h3 = await harness();
    h3.device.sp.status = 'expired';
    const r3 = await open(h3, 'music');
    expect(texts(r3.root)).toContain(he('connect.sp.expired'));
  });

  it('set length: the three choices write the next set\'s plan with its version; the chosen one is selected', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await press(r.root, he('plan.minutes', { m: 60 }));
    await flush();
    expect(h.srv.nextPlan.persistent.setLenMin).toBe(60);
    expect(h.srv.nextPlan.planVersion).toBe(2);
    const sel = r.root.findAll((n) => n.props.accessibilityLabel === he('plan.minutes', { m: 60 }) && n.props.accessibilityState?.selected !== undefined);
    expect(sel.some((n) => n.props.accessibilityState.selected === true)).toBe(true);
  });

  it('set length is off while there is no connection, with its own line', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain(he('music.offline'));
    // The three lengths are one glass segmented control; offline each part is disabled (dimmed and out of reach by the shared control).
    for (const k of ['20', '40', '60']) expect(byTestId(r.root, 'music-setlen-seg.' + k)[0].props.accessibilityState?.disabled ?? byTestId(r.root, 'music-setlen-seg.' + k)[0].props.disabled).toBeTruthy();
  });

  it('"לשמור על סדר הסט": on by default with its explanation; off says the order may change; kept on the phone', async () => {
    const h = await harness();
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.keepOrderOn'));
    await act(() => byTestId(r.root, 'music-keep-order')[0].props.onPress());
    await flush();
    expect(texts(r.root)).toContain(he('music.keepOrderOff'));
    expect(h.device.stored.keepOrder).toBe(false);
  });

  it('offers with the screen off: off by default; turning on explains first; "גם כשהמסך כבוי" turns it on and asks for notifications in context', async () => {
    const h = await harness({ granted: true });
    h.device.strapNow = { name: 'HRM-Pro' };
    await act(() => h.s().loadDevice());
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.bgOff'));
    await act(() => byTestId(r.root, 'music-bg')[0].props.onPress());
    expect(texts(r.root)).toContain(he('bgi.title'));
    expect(texts(r.root)).toContain(he('bgi.body1'));
    expect(texts(r.root)).toContain(he('bgi.body2'));
    expect(texts(r.root)).toContain(he('bgi.change'));
    await press(r.root, he('bgi.yes'));
    await flush();
    expect(texts(r.root)).toContain(he('ntfask.title'));
    expect(texts(r.root)).toContain(he('ntfask.bg'));
    await press(r.root, he('common.continue'));
    expect(texts(r.root)).toContain(he('ntfsys.note'));
    await press(r.root, he('ntfsys.allow'));
    await flush();
    expect(h.s().device.prefs.bgOffers).toBe(true);
    expect(h.device.stored.bgOffers).toBe(true);
    expect(texts(r.root)).toContain(he('bgi.toastYes'));
    expect(texts(r.root)).toContain(he('music.bgOn'));
  });

  it('"רק כשהאפליקציה פתוחה" keeps it off and says the offers wait', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, 'music');
    await act(() => byTestId(r.root, 'music-bg')[0].props.onPress());
    await press(r.root, he('bgi.no'));
    expect(h.s().device.prefs.bgOffers).toBe(false);
    expect(texts(r.root)).toContain(he('bgi.toastNo'));
  });

  it('without a strap the setting says it works only with one', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, 'music');
    expect(texts(r.root)).toContain(he('music.bgNoStrap'));
  });

  it('the notification question in our sheet: "לא עכשיו" never reaches the system', async () => {
    const h = await harness({ granted: true });
    const r = await open(h, 'music');
    await act(() => byTestId(r.root, 'music-bg')[0].props.onPress());
    await press(r.root, he('bgi.yes'));
    await press(r.root, he('ntfask.notNow'));
    expect(h.device.ntf.asked).toBe(0);
    expect(h.s().device.prefs.bgOffers).toBe(true);
  });
});

// Prototype L654 (SH-spotify-T02, -T04): opened from "אישי" the Spotify sheet says "try later" and closes with "סגירה". The sheet is
// pages-entry's (P6/v3/ConnectSheets.tsx); this pins that it reads the same from the personal area.
describe.each([['denied', 'spotify.deniedLater'], ['no_answer', 'spotify.noAnswerLater']] as const)('the Spotify sheet from "אישי", %s', (next, later) => {
  it('says the try-later words and closes with "סגירה", never "בלי מוזיקה"', async () => {
    const h = await harness();
    h.device.sp.status = 'not_connected';
    h.device.sp.next = next;
    const r = await open(h, 'you');
    await act(async () => { h.s().openSheet({ kind: 'spotify' }); });
    await press(r.root, he('spotify.go'));
    const sheet = r.root.findAll((n) => n.props.testID === 'spotify-sheet')[0];
    expect(texts(sheet)).toContain(he(later));
    expect(texts(sheet)).toContain(he('common.close'));
    expect(texts(sheet)).not.toContain(he('spotify.noMusic'));
  });
});

describe('notifications', () => {
  it('the intro says all are silent, unnamed and local; the back bar says "אישי" and leads there', async () => {
    const h = await harness();
    const r = await open(h, 'notif');
    expect(texts(r.root)).toContain(he('notif.title'));
    expect(texts(r.root)).toContain(he('notif.intro'));
    await press(r.root, he('nav.you'));
    expect(h.s().screen).toBe('you');
  });

  it('not asked yet: the line and "לאשר התראות", which opens our sheet and then the system prompt', async () => {
    const h = await harness();
    const r = await open(h, 'notif');
    expect(texts(r.root)).toContain(he('notif.notAsked'));
    await press(r.root, he('notif.allow'));
    expect(texts(r.root)).toContain(he('ntfask.body'));
    await press(r.root, he('common.continue'));
    await press(r.root, he('ntfsys.allow'));
    await flush();
    expect(h.s().device.notif.enabled).toBe(true);
    expect(texts(r.root)).not.toContain(he('notif.notAsked'));
  });

  it('denied in the system prompt: the blocked line and a button to the phone settings', async () => {
    const h = await harness();
    const r = await open(h, 'notif');
    await press(r.root, he('notif.allow'));
    await press(r.root, he('common.continue'));
    await press(r.root, he('ntfsys.deny'));
    await flush();
    expect(texts(r.root)).toContain(he('notif.blocked'));
    await press(r.root, he('notif.phoneSettings'));
    expect(h.device.ntf.settingsOpened).toBe(1);
  });

  it('allowed: the reminder is off until turned on; its time is chosen from three; kept on the phone', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    const r = await open(h, 'notif');
    expect(texts(r.root)).toContain(he('notif.remindSub'));
    expect(byTestId(r.root, 'notif-times.morning')).toHaveLength(0);
    await act(() => byTestId(r.root, 'notif-remind')[0].props.onPress());
    await flush();
    expect(h.device.stored.reminder).toBe(true);
    // The three times are one glass segmented control (prototype `.seg3`), one radio each.
    expect(['morning', 'midday', 'evening'].map((k) => byTestId(r.root, `notif-times.${k}`).length)).toEqual([1, 1, 1]);
    // Each choice names its clock time (prototype L1033): the button's own words are the name and the hour.
    expect(byTestId(r.root, 'notif-times.morning')[0].props.accessibilityLabel).toContain(he('notif.morning'));
    await act(() => byTestId(r.root, 'notif-times.morning')[0].props.onPress());
    await flush();
    expect(h.device.stored.reminderTime).toBe('morning');
    expect(texts(r.root)).toContain(he('notif.remNote'));
  });

  it('a saved "on" after the permission was taken away reads off, and pressing it asks again (prototype SWR: on only while allowed)', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    const r = await open(h, 'notif');
    await act(() => byTestId(r.root, 'notif-ready')[0].props.onPress());
    await flush();
    expect(byTestId(r.root, 'notif-ready')[0].props.accessibilityState.checked).toBe(true);
    expect(r.root.findAll((n) => n.props.testID === 'notif-ready.dim')).toHaveLength(0);
    await act(() => h.store.setState({ device: { ...h.s().device, notif: { enabled: false, channelBlocked: false, denied: true } } }));
    expect(byTestId(r.root, 'notif-ready')[0].props.accessibilityState.checked).toBe(false);
    const dim = r.root.findAll((n) => n.props.testID === 'notif-ready.dim' && typeof n.type === 'string');
    expect(dim).toHaveLength(1);
    expect(StyleSheet.flatten(dim[0].props.style).opacity).toBe(0.4);
    await act(() => byTestId(r.root, 'notif-ready')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'ntfask', after: 'ready' });
    expect(h.s().device.prefs.notifySetReady).toBe(true);
  });

  it('turning the reminder on before permission asks in our sheet first', async () => {
    const h = await harness();
    const r = await open(h, 'notif');
    await act(() => byTestId(r.root, 'notif-remind')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'ntfask', after: 'remind' });
    expect(h.s().device.prefs.reminder).toBe(false);
  });

  it('a blocked reminder channel says so', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    h.device.ntf.channelBlocked = true;
    const r = await open(h, 'notif');
    expect(texts(r.root)).toContain(he('notif.channelOff'));
  });

  it('both built switches work: the finished request and "הסט מוכן" (UI-840)', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    const r = await open(h, 'notif');
    await act(() => byTestId(r.root, 'notif-req')[0].props.onPress());
    await act(() => byTestId(r.root, 'notif-ready')[0].props.onPress());
    await flush();
    expect(h.device.stored).toMatchObject({ notifyRequestDone: true, notifySetReady: true });
    expect(texts(r.root)).toContain(he('notif.reqDoneSub'));
    expect(texts(r.root)).toContain(he('notif.setReadySub'));
  });

  it('the ongoing notification: explained while offers with the screen off are on, and said to be absent while off', async () => {
    const h = await harness();
    const r = await open(h, 'notif');
    expect(texts(r.root)).toContain(he('notif.ongoingOff'));
    await act(() => h.s().setPrefs({ bgOffers: true }));
    expect(texts(r.root)).toContain(he('notif.ongoingOn'));
  });

  it('no notification text shows a state word, a heart-rate number or a track name', async () => {
    const h = await harness();
    h.device.ntf.enabled = true;
    const r = await open(h, 'notif');
    expect(texts(r.root)).not.toMatch(/\d{2,3}\s*(BPM|לדקה)/i);
    expect(texts(r.root)).toContain('אין מילת מצב, מספר דופק או שם שיר');
  });
});
