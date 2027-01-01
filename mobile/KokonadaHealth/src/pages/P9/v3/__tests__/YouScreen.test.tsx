// P9 "אישי" (V.you, prototype.html line 578), drawn as the prototype draws it: a back bar, the avatar letter on the pebble,
// the name and the account line, then glass groups under labels (connections, music, on this phone, your data, the legal
// documents), each row 52dp or more with a chevron or a pill at its end, and a hairline between rows.
import React from 'react';
import { StyleSheet } from 'react-native';
import { act, byTestId, flat, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { PRESS_WASH } from '../../../../design/pg/components/paint';
import { PEBBLE } from '../../../../design/pg/tokens/pebble.generated';
import type { AccountSession } from '../../../../state/v3/accountPort';
import { AccountSheets } from '../../../../navigation/v3/AccountSheets';
import { YouScreen } from '../YouScreen';


// The ink effect is a fake the test chooses: "ready" (the shader compiled) or "fallback" (this phone cannot run the living background).
const mockEffect = jest.fn();
jest.mock('../../../../design/pg/ink/inkEffect', () => ({ ...jest.requireActual('../../../../design/pg/ink/inkEffect'), inkEffect: () => mockEffect() }));
const READY = { status: 'ready', effect: { tag: 'effect' } };
const FALLBACK = { status: 'fallback', reason: 'the ink shader did not compile' };
beforeEach(() => mockEffect.mockReturnValue(READY));

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const en = (k: StrKey, v?: Record<string, string | number>) => t(k, 'en', v);
const GOOGLE: AccountSession = { id: 'u1', kind: 'google', email: 'g@example.com', newPhoneUntil: null };
const EMAIL: AccountSession = { id: 'u2', kind: 'email', email: 'dana@example.com', newPhoneUntil: null };
const hosts = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const order = (all: string, ...parts: string[]) => parts.map((p) => all.indexOf(p));
const inOrder = (xs: number[]) => xs.every((x, i) => x >= 0 && (i === 0 || x > xs[i - 1]));

/** A row's label is its title and its sub line ("title, sub", for TalkBack, LOOK-3 20): find a row by its title at the start of that label. */
const rowOf = (root: Node, title: string) => byTestId(root, 'row').find((x) => x.props.accessibilityLabel === title || String(x.props.accessibilityLabel).startsWith(`${title}, `))!;

async function mount(session = GOOGLE, opts: { spotify?: 'not_connected' | 'expired' | 'revoked'; granted?: boolean } = {}) {
  const h = await harness({ granted: opts.granted });
  if (opts.spotify) h.device.sp.status = opts.spotify;
  await h.s().loadDevice();
  h.store.setState({ session, screen: 'you' });
  const r = await h.mount(<><YouScreen /><AccountSheets /></>);
  await flush();
  return { h, r };
}

describe('אישי: the prototype layout', () => {
  it('the elements come in the prototype order, in Hebrew', async () => {
    const { r } = await mount();
    const all = texts(r.root);
    expect(inOrder(order(all, he('common.back'), he('you.acct.google'), he('you.connections'), 'Spotify', 'Health Connect', he('connect.strap'),
      he('you.musicSection'), he('you.music'), he('you.onPhone'), he('notif.title'), he('you.lang'), he('you.data'), he('vault.export'), he('you.vault'),
      he('logout.go'), he('doc.what'), he('doc.privacy'), he('doc.terms'), he('you.about')))).toBe(true);
  });

  it('the same in English', async () => {
    const { h, r } = await mount();
    await act(() => h.s().setLang('en'));
    const all = texts(r.root);
    expect(inOrder(order(all, en('common.back'), en('you.acct.google'), en('you.connections'), 'Spotify', en('you.musicSection'), en('you.onPhone'),
      en('you.data'), en('logout.go'), en('doc.what'), en('you.about')))).toBe(true);
  });

  it('every list is a glass group (radius 21) with one row per entry, and every row is at least 52dp', async () => {
    const { r } = await mount();
    const groups = r.root.findAll((n) => typeof n.type === 'string' && /^group(-|$)/.test(String(n.props.testID ?? '')));
    expect(groups.length).toBeGreaterThanOrEqual(5);
    for (const g of groups) expect(StyleSheet.flatten(g.props.style).borderRadius).toBe(PEBBLE.radius.group);
    const rows = byTestId(r.root, 'row');
    expect(rows.length).toBeGreaterThan(8);
    for (const row of rows) expect(flat(row).minHeight).toBeGreaterThanOrEqual(PEBBLE.spacing.row.minHeightDp);
  });

  it('a row that opens something ends with a drawn chevron, never a text character', async () => {
    const { r } = await mount();
    expect(hosts(r.root, 'chev').length).toBeGreaterThanOrEqual(8);
    expect(texts(r.root)).not.toMatch(/[›‹>]/);
  });

  it('a row washes while it is pressed: the shared press colour sits under its content, 5% white at night', async () => {
    const { r } = await mount();
    const wash = hosts(r.root, 'row.wash');
    expect(wash.length).toBeGreaterThan(8);
    expect(StyleSheet.flatten(wash[0].props.style).backgroundColor).toBe(PRESS_WASH.night);
  });

  it('the avatar letter is the account initial; the account line says which kind', async () => {
    const g = await mount(GOOGLE);
    expect(texts(g.r.root)).toContain('G');
    expect(texts(g.r.root)).toContain(he('you.acct.google'));
    const e = await mount(EMAIL);
    expect(texts(e.r.root)).toContain('D');
    expect(texts(e.r.root)).toContain('dana@example.com');
    expect(texts(e.r.root)).toContain(he('you.acct.email'));
  });
});

describe('אישי: what each row does', () => {
  it('connections: Spotify, Health Connect and the strap carry their own pill; Spotify connected offers "ניתוק", not connected "חיבור"', async () => {
    const on = await mount();
    expect(byTestId(on.r.root, 'you-spotify-off')).toHaveLength(1);
    await act(() => byTestId(on.r.root, 'you-spotify-off')[0].props.onPress());
    expect(on.h.s().sheet).toEqual({ kind: 'spotoff' });
    const { h, r } = await mount(GOOGLE, { spotify: 'not_connected', granted: true }); // the strap's "חיבור" stands only with the consent (L582)
    expect(byTestId(r.root, 'you-spotify')).toHaveLength(1);
    expect(byTestId(r.root, 'you-hc').length + byTestId(r.root, 'you-hc-off').length).toBe(1);
    expect(byTestId(r.root, 'you-strap')).toHaveLength(1);
    await act(() => byTestId(r.root, 'you-spotify')[0].props.onPress());
    expect(h.s().sheet).toEqual({ kind: 'spotify' });
  });

  it('Spotify expired or revoked: the line says so and the pill says "לחבר מחדש"', async () => {
    for (const [status, key] of [['expired', 'connect.sp.expired'], ['revoked', 'connect.sp.revoked']] as const) {
      const { r } = await mount(GOOGLE, { spotify: status });
      expect(texts(r.root)).toContain(he(key));
      expect(texts(r.root)).toContain(he('connect.reconnect'));
    }
  });

  it('every pill is a 48dp press area around a 40dp glass pill', async () => {
    const { r } = await mount(GOOGLE, { granted: true });
    for (const id of ['you-spotify-off', 'you-strap']) {
      const p = byTestId(r.root, id)[0];
      expect(StyleSheet.flatten(p.props.style).minHeight).toBe(PEBBLE.layout.touchTargetMin);
    }
  });

  it('the music row says the next set\'s length and opens the music settings', async () => {
    const { h, r } = await mount();
    expect(texts(r.root)).toContain(he('you.musicSub', { m: h.s().nextPlan!.persistent.setLenMin }));
    await act(() => rowOf(r.root, he('you.music')).props.onPress());
    expect(h.s().screen).toBe('music');
  });

  it('on this phone: notifications say where they stand, and the language opens its sheet', async () => {
    const { h, r } = await mount();
    expect(texts(r.root)).toContain(he('you.ntf.unasked'));
    await act(() => rowOf(r.root, he('notif.title')).props.onPress());
    expect(h.s().screen).toBe('notif');
  });

  it('on this phone: the language row opens a sheet whose choices set the language and the store closes it', async () => {
    const { h, r } = await mount();
    await act(() => rowOf(r.root, he('you.lang')).props.onPress());
    await flush();
    expect(hosts(r.root, 'lang-sheet')).toHaveLength(1);
    await act(() => byTestId(r.root, 'lang-en')[0].props.onPress());
    expect(h.s().lang).toBe('en');
    expect(hosts(r.root, 'lang-sheet')).toHaveLength(0);
  });

  it('your data: export, the health-data vault and sign-out open what they name', async () => {
    const { h, r } = await mount();
    const press = (label: string) => act(() => byTestId(r.root, 'row').find((x) => x.props.accessibilityLabel === label)!.props.onPress());
    await press(he('vault.export'));
    expect(h.s().sheet?.kind).toBe('exp');
    await act(() => h.s().closeSheet());
    await press(he('logout.go'));
    expect(h.s().sheet?.kind).toBe('logout');
    await act(() => h.s().closeSheet());
    await press(he('you.vault'));
    expect(h.s().screen).toBe('vault');
  });

  it('an email account can change its password and email; a Google account is told its email comes from Google', async () => {
    const e = await mount(EMAIL);
    expect(texts(e.r.root)).toContain(he('you.pw'));
    expect(texts(e.r.root)).toContain(he('you.em'));
    await act(() => byTestId(e.r.root, 'row').find((x) => x.props.accessibilityLabel === he('you.pw'))!.props.onPress());
    expect(e.h.s().sheet?.kind).toBe('pwchg');
    const g = await mount(GOOGLE);
    expect(texts(g.r.root)).not.toContain(he('you.pw'));
    expect(texts(g.r.root)).toContain(he('you.mailFromGoogle'));
  });

  it('the documents open the reader; the consent row says which wording it shows', async () => {
    const { h, r } = await mount();
    expect(texts(r.root)).toContain(he('you.consentSub.preview'));
    await act(() => byTestId(r.root, 'row').find((x) => x.props.accessibilityLabel === he('doc.privacy'))!.props.onPress());
    expect(h.s().screen).toBe('doc');
    expect(h.s().doc.id).toBe('privacy');
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('you.consentSub.given'));
  });

  it('"חזרה" goes back', async () => {
    const { h, r } = await mount();
    h.store.setState({ screen: 'you' });
    await act(() => byTestId(r.root, 'back')[0].props.onPress());
    expect(h.s().screen).toBe('session');
  });
});

describe('אישי: the header, the music row and the living background, round 3', () => {
  it('a Google account with a name: the name in the voice face and its first letter on the pebble; without a name the email stays', async () => {
    const { h, r } = await mount();
    expect(hosts(r.root, 'you-name')).toHaveLength(0);
    expect(texts(r.root)).toContain('g@example.com');
    await act(() => h.store.setState({ session: { ...GOOGLE, name: 'דניאל' } as never }));
    expect(texts(r.root)).toContain('דניאל');
    expect(texts(r.root)).toContain('ד');
    expect(texts(r.root)).toContain(he('you.acct.google'));
  });

  it('the music row leads with the chosen variety word, then the set length', async () => {
    const { h, r } = await mount();
    const m = h.s().nextPlan!.persistent.setLenMin;
    expect(texts(r.root)).toContain(he('you.musicSub', { m }));
    await act(() => h.store.setState({ nextPlan: { ...h.s().nextPlan!, persistent: { ...h.s().nextPlan!.persistent, variety: 'middle' } } }));
    expect(texts(r.root)).toContain(`${he('music.variety.2')} · ${he('you.musicSub', { m })}`);
    await act(() => h.store.setState({ nextPlan: { ...h.s().nextPlan!, persistent: { ...h.s().nextPlan!.persistent, variety: 'very_varied' } } }));
    expect(texts(r.root)).toContain(`${he('music.variety.4')} · ${he('you.musicSub', { m })}`);
  });

  it('a phone that cannot run the living background says so, and a phone that can says what the switch does', async () => {
    mockEffect.mockReturnValue(FALLBACK);
    const bad = await mount();
    expect(texts(bad.r.root)).toContain(he('field.fail'));
    expect(texts(bad.r.root)).not.toContain(he('field.sub'));
    mockEffect.mockReturnValue(READY);
    const good = await mount();
    expect(texts(good.r.root)).toContain(he('field.sub'));
  });
});
