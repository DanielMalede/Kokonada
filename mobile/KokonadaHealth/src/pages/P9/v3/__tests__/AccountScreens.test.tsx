// P9 account screens: the vault, the privacy documents, about, the two lock surfaces, a remote end and the terms dead
// end. The lock surfaces are always neutral (never mood-tinted); the vault is FLAG_SECURE while shown.
import React from 'react';
import { StyleSheet } from 'react-native';
import { neutralPalette } from '../../../../design/pg/color/mood';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, pressables, texts, type Node, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { isolated, whenText } from '../../../../i18n/v3/format';
import { Secure } from '../../../../native';
import { VaultScreen } from '../VaultScreen';
import { DocScreen } from '../DocScreen';
import { AboutScreen } from '../AboutScreen';
import { AppLockScreen, LockPreviewScreen } from '../LockScreens';
import { RemoteScreen, TermsNoScreen } from '../RemoteScreens';
import { DelPendScreen } from '../DelPendScreen';
import { isNeutralScreen } from '../../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../../../../navigation/v3/surface';
import { STRAP_LOST_MS } from '../../../../state/v3/healthCards';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const hostsById = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };

describe('P9 vault', () => {
  it('no consent: says so and offers to give it; with a grant: says it is active and offers the withdrawal', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    // "Not given" is said only when the server said so (bodyConsent 'none'); until it did, the card claims nothing (next test).
    await act(() => h.store.setState({ consentRecord: 'none' } as never));
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.c.none'));
    expect(texts(r.root)).toContain(he('vault.c.give'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('vault.c.active'));
    expect(texts(r.root)).toContain(he('vault.c.withdraw'));
    // The withdrawal is asked in place, in the dialog: it no longer goes through the whole consent text first (LOOK-3 finding 9).
    await press(r.root, he('vault.c.withdraw'));
    expect(h.s().screen).not.toBe('consent');
    expect(texts(r.root)).toContain(he('wd.title'));
  });

  it('a consent record that is not known: no chip says "not given" or "withdrawn"; the way to give it is there', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(h.s().consentRecord).toBe('unknown');
    expect(hostsById(r.root, 'vault-consent-state')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('vault.c.none'));
    expect(texts(r.root)).not.toContain(he('vault.c.withdrawn'));
    expect(texts(r.root)).toContain(he('vault.c.give'));
    expect(texts(r.root)).toContain(he('vault.c.anytime'));
  });

  it('a withdrawal the server confirmed shows "withdrawn" even with nothing held', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ consentRecord: 'withdrawn' } as never));
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.c.withdrawn'));
  });

  it('a withdrawal waiting for the server shows only its pending text and the retry: no "anytime" line, no give or withdraw button (prototype L602-604)', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ grantId: null, withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00Z' }));
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.c.pending'));
    expect(texts(r.root)).toContain(he('vault.c.retry'));
    expect(texts(r.root)).not.toContain(he('vault.c.anytime'));
    // The buttons themselves, not a substring: the pending sentence starts with the words of the withdraw button.
    const labels = pressables(r.root).map((p) => p.props.accessibilityLabel);
    expect(labels).not.toContain(he('vault.c.give'));
    expect(labels).not.toContain(he('vault.c.withdraw'));
    expect(labels).not.toContain(he('doc.what'));
    expect(byTestId(r.root, 'vault-consent-cta')).toHaveLength(0);
  });

  it('the active chip carries a dot in the pebble\'s accent (prototype data-acc); no dot while there is no consent', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(hostsById(r.root, 'vault-consent-state.dot')).toHaveLength(0);
    await act(() => h.store.setState({ grantId: 'g0' }));
    const dot = hostsById(r.root, 'vault-consent-state.dot')[0];
    expect(StyleSheet.flatten(dot.props.style).backgroundColor).toBe(neutralPalette('night').a);
  });

  it('after a withdrawal whose data a new phone holds, the chip says withdrawn, not "not given" (prototype wdHeld)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setWdHeld({ at: '2026-12-01T10:00:00Z', model: 'x', deleteAt: '2026-12-31T10:00:00Z' });
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.c.withdrawn'));
    expect(texts(r.root)).not.toContain(he('vault.c.none'));
  });

  it('is FLAG_SECURE while shown and released when it leaves', async () => {
    const on = jest.spyOn(Secure, 'setSecure');
    const h = await accountMount();
    const r = await h.mount(<VaultScreen />);
    expect(on).toHaveBeenLastCalledWith(true);
    await act(() => r.unmount());
    expect(on).toHaveBeenLastCalledWith(false);
    on.mockRestore();
  });

  it('is a legal surface: the pebble stays neutral even with a tap on the plate', async () => {
    const h = await accountMount();
    h.s().tapPlate({ x: 0.7, y: 0.6 });
    const r = await h.mount(<VaultScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('vault'))).toBe(true);
  });

  it('a new phone shows the 24 h note (email is on: the code is mailed); the rows open the rights, export, deletion and sign-out sheets', async () => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    const r = await h.mount(<VaultScreen />);
        expect(hostsById(r.root, 'vault-newphone')).toHaveLength(1);
    for (const [label, kind] of [[he('vault.rights'), 'rights'], [he('vault.export'), 'exp'], [he('vault.delete'), 'del'], [he('vault.logout'), 'logout'], [he('vault.notMe'), 'notme']] as const) {
      await press(r.root, label);
      expect(h.s().sheet?.kind).toBe(kind);
      h.s().closeSheet();
    }
  });

  it('held health data after a withdrawal: the notice with "keep" and "delete now"', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setWdHeld({ at: '2026-12-01T10:00:00Z', model: 'x', deleteAt: '2026-12-31T10:00:00Z' });
    const r = await h.mount(<VaultScreen />);
    expect(hostsById(r.root, 'vault-wdheld')).toHaveLength(1);
    await press(r.root, he('vault.wdh.now'));
    expect(h.s().sheet?.kind).toBe('wdheldel');
    h.s().closeSheet();
    await press(r.root, he('vault.wdh.keep'));
    expect(h.s().wdHeld).toBeNull();
  });

  it('a withdrawal that waits: the tries and since when, then the sign-in it needs, then the note that it finished (prototype L601-604)', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    const when = (iso: string) => whenText(iso, 'he'); // a day and a time with no seconds, isolated (W-10)
    const r = await h.mount(<VaultScreen />);
    const since = '2026-12-20T10:00:00.000Z';
    await act(() => h.store.setState({ grantId: null, withdrawPending: 'gA' }));
    expect(texts(r.root)).toContain(he('vault.c.pending'));
    await act(() => h.store.setState({ withdrawTries: 3, withdrawSince: since }));
    expect(texts(r.root)).toContain(he('vault.c.pendingTries', { n: 3, since: when(since) }));
    expect(texts(r.root)).not.toContain(he('vault.c.pending'));
    await act(() => h.store.setState({ withdrawNeedsLogin: true }));
    expect(texts(r.root)).toContain(he('vault.c.pendingLogin'));
    expect(texts(r.root)).not.toContain(he('vault.c.retry'));
    expect(hostsById(r.root, 'vault-wd-login').length).toBeGreaterThan(0);
    await act(() => h.store.setState({ withdrawPending: null, withdrawTries: 0, withdrawSince: null, withdrawNeedsLogin: false, bgNote: since }));
    expect(texts(r.root)).toContain(he('vault.c.finished', { at: when(since) }));
    await act(() => h.store.setState({ grantId: 'gB' }));
    expect(texts(r.root)).not.toContain(he('vault.c.finished', { at: when(since) }));
  });

  it('a minor sees the "turns 18" retention row; an adult does not', async () => {
    const h = await accountMount();
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).not.toContain(he('vault.k.turn18'));
    await act(() => h.store.setState({ minor: true }));
    expect(texts(r.root)).toContain(he('vault.k.turn18'));
  });
});

describe('P9 vault, round 3: Health Connect, the strap, the age check', () => {

  it('Health Connect says its permissions are separate from the consent: four states, in the prototype\'s words', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain('Health Connect');
    expect(texts(r.root)).toContain(he('vault.hc.separate'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('vault.hc.noPerms'));
    await act(() => h.store.setState({ device: { ...h.s().device, hcGrant: 'all' } }));
    expect(texts(r.root)).toContain(he('vault.hc.granted'));
    await act(() => h.store.setState({ grantId: null, withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00Z' }));
    expect(texts(r.root)).toContain(he('vault.hc.pending'));
  });

  it('Health Connect follows the store\'s card state beyond the four lines: partly allowed, access taken away, not installed, needs an update, not supported', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    const set = (d: Record<string, unknown>) => act(() => h.store.setState({ device: { ...h.s().device, ...d } }));
    await set({ hcGrant: 'partial' });
    expect(texts(r.root)).toContain(he('connect.hc.partial'));
    await set({ hcGrant: 'none', hcLost: true });
    expect(texts(r.root)).toContain(he('connect.hc.gone'));
    await set({ hcLost: false, hcAvailability: 'notInstalled' });
    expect(texts(r.root)).toContain(he('connect.hc.notInstalled'));
    await set({ hcAvailability: 'needsUpdate' });
    expect(texts(r.root)).toContain(he('connect.hc.needsUpdate'));
    await set({ hcAvailability: 'unsupported' });
    expect(texts(r.root)).toContain(he('connect.hc.unsupported'));
  });

  it('the strap row says what it sends and keeps, by the store\'s own card state, and leads to the personal area', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.strap.notOn'));
    await act(() => h.store.setState({ device: { ...h.s().device, strap: { name: 'Polar H10', state: 'idle' }, strapSeenAt: Date.now() } }));
    expect(texts(r.root)).toContain(he('vault.strap.on'));
    await act(() => h.store.setState({ device: { ...h.s().device, strapSeenAt: Date.now() - 2 * STRAP_LOST_MS } }));
    expect(texts(r.root)).toContain(he('vault.strap.lost'));
    await act(() => h.store.setState({ device: { ...h.s().device, strapSeenAt: Date.now(), strapBlocked: true } }));
    expect(texts(r.root)).toContain(he('vault.strap.noBt'));
    await act(() => h.store.setState({ withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00Z' }));
    expect(texts(r.root)).toContain(he('vault.strap.off'));
    await press(r.root, he('connect.strap'));
    expect(h.s().screen).toBe('you');
  });

  it('a strap that goes silent turns lost by the clock alone: the card re-reads time on its tick', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    try {
      jest.setSystemTime(new Date('2026-12-24T12:00:00Z'));
      const h = await accountMount();
      h.signIn(GOOGLE);
      await act(() => h.store.setState({ device: { ...h.s().device, strap: { name: 'Polar H10', state: 'idle' }, strapSeenAt: Date.now() - 30_000 } }));
      const r = await h.mount(<VaultScreen />);
      expect(texts(r.root)).toContain(he('vault.strap.on'));
      await act(async () => { jest.setSystemTime(new Date('2026-12-24T12:01:30Z')); jest.advanceTimersByTime(15_000); });
      expect(texts(r.root)).toContain(he('vault.strap.lost'));
    } finally { jest.useRealTimers(); }
  });

  it('the age-consent card keeps its words; withdrawing opens a dialog of two equal buttons whose way on is the deletion', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.age.title'));
    expect(texts(r.root)).toContain(he('vault.age.body'));
    await press(r.root, he('vault.age.withdraw'));
    expect(hostsById(r.root, 'agewd')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('agewd.body'));
    await press(r.root, he('agewd.keep'));
    await fallen();
    expect(hostsById(r.root, 'agewd')).toHaveLength(0);
    await press(r.root, he('vault.age.withdraw'));
    await press(r.root, he('agewd.go'));
    expect(h.s().sheet?.kind).toBe('del');
  });

  it('the age dialog offline says the account locks now; on a phone that signed in lately it waits and says where else to ask', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().setOnline(false);
    const r = await h.mount(<VaultScreen />);
    await press(r.root, he('vault.age.withdraw'));
    expect(texts(r.root)).toContain(he('agewd.bodyOffline'));
    await press(r.root, he('agewd.keep'));
    await fallen();
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    await press(r.root, he('vault.age.withdraw'));
    expect(texts(r.root)).toContain(he('agewd.bodyNewOffline'));
    // The deleting button waits: it is disabled (state and accessibility), and a call on the raw node opens nothing.
    const go = byTestId(r.root, 'agewd-go');
    expect(go).toHaveLength(1);
    expect(go[0].props.disabled).toBe(true);
    expect(go[0].props.accessibilityState).toMatchObject({ disabled: true });
    await expect(press(r.root, he('agewd.go'))).rejects.toThrow('is disabled');
    await act(() => go[0].props.onPress?.());
    expect(h.s().sheet).toBeNull();
  });

  it('the phone before this one (L609, BE-850): its model, how it left and when; nothing in its place when there is none', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(hostsById(r.root, 'vault-prev-phone')).toHaveLength(0);
    expect(texts(r.root)).not.toContain(he('vault.phone.prevHow'));
    const ago = (days: number) => { const d = new Date(); d.setDate(d.getDate() - days); return d.toISOString(); };
    const show = (days: number, how: 'replaced' | 'signed_out' = 'replaced') => act(() => { h.signIn({ ...GOOGLE, previousPhone: { model: 'Pixel 6', platform: 'android', signedOutAt: ago(days), how } }); });
    await show(3);
    for (const line of [he('vault.phone.prev', { model: isolated('Pixel 6') }), he('vault.phone.prevHow'), he('vault.phone.agoN', { n: 3 })]) expect(texts(r.root)).toContain(line);
    await show(0);
    expect(texts(r.root)).toContain(he('vault.phone.ago0'));
    await show(1);
    expect(texts(r.root)).toContain(he('vault.phone.ago1'));
    // Signed out in another way: the line that says this phone did it would be untrue.
    await show(2, 'signed_out');
    expect(texts(r.root)).toContain(he('vault.phone.prev', { model: isolated('Pixel 6') }));
    expect(texts(r.root)).not.toContain(he('vault.phone.prevHow'));
    // The server has dropped it by then; an app that stayed open does too.
    await show(31);
    expect(hostsById(r.root, 'vault-prev-phone')).toHaveLength(0);
  });
});

describe('P9 documents and about', () => {
  it('the privacy document shows every section and goes back to where it came from', async () => {
    const h = await accountMount();
    h.s().go('signin');
    h.s().openDoc('privacy');
    const r = await h.mount(<DocScreen />);
    for (const k of ['doc.s.who', 'doc.s.collect', 'doc.s.where', 'doc.s.basis', 'doc.s.share', 'doc.s.required', 'doc.s.long', 'doc.s.rights']) expect(texts(r.root)).toContain(he(k as StrKey));
    await press(r.root, he('doc.back'));
    expect(h.s().screen).toBe('signin');
  });

  it('the terms, the licences and the accessibility statement each have their own sections', async () => {
    const h = await accountMount();
    for (const [id, key] of [['terms', 'doc.terms'], ['licenses', 'doc.licenses'], ['a11y', 'doc.a11y']] as const) {
      h.s().openDoc(id);
      const r = await h.mount(<DocScreen />);
      expect(texts(r.root)).toContain(he(key));
      await act(() => r.unmount());
    }
  });

  it('"what we read": without a grant it says nothing is read; with one it says the consent is active', async () => {
    const h = await accountMount();
    h.s().openDoc('what');
    const r = await h.mount(<DocScreen />);
    expect(texts(r.root)).toContain(he('doc.connect'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).not.toContain(he('doc.connect'));
  });

  it('every document opens with its version line and the tile with the current address, before the sections; the "last updated" line is gone (prototype L624-625)', async () => {
    const h = await accountMount();
    for (const id of ['privacy', 'terms', 'licenses', 'a11y'] as const) {
      h.s().openDoc(id);
      const r = await h.mount(<DocScreen />);
      const all = texts(r.root);
      expect(all).toContain(he('doc.versionDate'));
      expect(all).toContain(he('doc.current'));
      expect(all.indexOf(he('doc.versionDate'))).toBeLessThan(all.indexOf(he('doc.current')));
      expect(all).not.toContain(he('doc.lastUpdated'));
      await act(() => r.unmount());
    }
  });

  it('"what I agreed to": the lead heading and the eight sections come with every state, the connect button only before any consent', async () => {
    const h = await accountMount();
    h.s().openDoc('what');
    await act(() => h.store.setState({ consentRecord: 'none' } as never));
    const r = await h.mount(<DocScreen />);
    const none = texts(r.root);
    expect(none).toContain(he('doc.what.none'));
    expect(none).toContain(he('doc.what.preview'));
    expect(none).toContain(he('consent.title'));
    expect(none).toContain(he('consent.sub'));
    expect(none.indexOf(he('consent.title'))).toBeLessThan(none.indexOf(he('consent.sub')));
    expect(none).toContain(he('doc.connect'));
    expect(none).not.toContain(he('doc.what.versions'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('doc.what.active'));
    expect(texts(r.root)).not.toContain(he('doc.connect'));
    await act(() => h.store.setState({ grantId: null, withdrawPending: 'g0', withdrawSince: '2026-12-01T10:00:00.000Z' }));
    expect(texts(r.root)).toContain(he('doc.what.pending', { at: whenText('2026-12-01T10:00:00.000Z', 'he') }));
    expect(texts(r.root)).not.toContain(he('doc.connect'));
    // One owed from a version that kept no date: a sentence with no hole in it.
    await act(() => h.store.setState({ withdrawSince: null }));
    expect(texts(r.root)).toContain(he('vault.c.pending'));
    expect(texts(r.root)).not.toContain(he('doc.what.pending', { at: '' }));
  });

  it('"what I agreed to": a withdrawn consent is not "not given yet", and one the phone could not read says neither', async () => {
    const h = await accountMount();
    h.s().openDoc('what');
    await act(() => h.store.setState({ grantId: null, consentRecord: 'withdrawn' } as never));
    const r = await h.mount(<DocScreen />);
    expect(texts(r.root)).toContain(he('doc.what.wordForWord'));
    expect(texts(r.root)).not.toContain(he('doc.what.none'));
    expect(texts(r.root)).not.toContain(he('doc.what.preview'));
    await act(() => h.store.setState({ consentRecord: 'unknown' } as never));
    expect(texts(r.root)).toContain(he('doc.what.preview'));
    expect(texts(r.root)).not.toContain(he('doc.what.none'));
    expect(texts(r.root)).not.toContain(he('doc.what.wordForWord'));
  });

  it('"what I agreed to": a newer wording says so and offers to read and agree; it does not offer to connect', async () => {
    const h = await accountMount();
    h.s().openDoc('what');
    const r = await h.mount(<DocScreen />);
    await act(() => h.store.setState({ grantId: null, consentOutdated: true }));
    expect(texts(r.root)).toContain(he('doc.what.newText'));
    expect(texts(r.root)).not.toContain(he('doc.connect'));
    await press(r.root, he('doc.what.readNew'));
    expect(h.s().screen).toBe('consent');
  });

  it('"what I agreed to": with a consent record it draws the agreed line, the versions list and the hash note; each line only when the record holds its value', async () => {
    const h = await accountMount();
    h.s().openDoc('what');
    const r = await h.mount(<DocScreen />);
    // The store holds no record today: only the sentence that stays true (no fingerprint clause).
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('doc.what.saved'));
    expect(texts(r.root)).not.toContain(he('doc.what.versions'));
    const at = '2026-11-01T08:30:00.000Z';
    await act(() => h.store.setState({ consentRow: { grantedAt: at, version: 3, locale: 'he', withdrawnAt: null, textHash: 'a1b2c3d4', earlier: [{ version: 2, grantedAt: '2026-06-01T08:30:00.000Z', replacedAt: at }] } } as never));
    const all = texts(r.root);
    expect(all).toContain('גרסה 3');
    expect(all).toContain('גרסה 2');
    expect(all).toContain(he('doc.what.versions'));
    expect(all).toContain('a1b2c3d4');
    expect(all).not.toContain(he('doc.what.saved'));
    expect(hostsById(r.root, 'doc-version-row')).toHaveLength(2);
  });

  it('about: the version and the links to the licences, the accessibility statement and support', async () => {
    const h = await accountMount();
    const r = await h.mount(<AboutScreen />);
    expect(hostsById(r.root, 'about-version')).toHaveLength(1);
    await press(r.root, he('about.licenses'));
    expect(h.s().doc.id).toBe('licenses');
    h.s().go('about');
    await press(r.root, he('about.support'));
    expect(h.s().sheet?.kind).toBe('support');
  });
});

describe('P9 lock surfaces: always neutral', () => {
  it('the lock-screen preview is neutral with a set playing, taps and body data', async () => {
    const h = await accountMount();
    h.s().tapPlate({ x: 0.7, y: 0.6 });
    const r = await h.mount(<LockPreviewScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('lock'))).toBe(true);
    // it never names a state word, a number or a track
    expect(texts(r.root)).not.toMatch(/\d{2,3}\s?(bpm|פעימות)/i);
  });

  it('the app lock is neutral; "open" asks the phone, and a confirmed unlock leaves the lock', async () => {
    const h = await accountMount();
    h.lock.answer = 'ok';
    h.s().go('applock');
    const r = await h.mount(<AppLockScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'pebble')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('applock'))).toBe(true);
    await press(r.root, he('applock.open'));
    await flushAll();
    expect(h.lock.asked).toHaveLength(1);
    expect(h.s().screen).not.toBe('applock');
  });

  it('a cancelled prompt keeps it locked; a failing prompt opens the help sheet', async () => {
    const h = await accountMount();
    h.store.setState({ locked: true, screen: 'applock' }); // the real lock, not only its screen
    const r = await h.mount(<AppLockScreen />);
    h.lock.answer = 'cancel';
    await press(r.root, he('applock.open'));
    await flushAll();
    expect([h.lock.asked.length, h.s().locked, h.s().screen]).toEqual([1, true, 'applock']);
    expect(h.s().sheet).toBeNull();
    h.lock.answer = 'error';
    await press(r.root, he('applock.open'));
    await flushAll();
    expect([h.lock.asked.length, h.s().locked, h.s().screen]).toEqual([2, true, 'applock']);
    expect(h.s().sheet).toEqual({ kind: 'bio', for: 'unlock' });
  });
});

describe('P9 remote end, terms dead end and deletion in progress', () => {
  it('another phone signed in: the screen says so and leaves to the age check, with the phone wiped', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().endedRemotely('other_phone');
    expect(h.s().screen).toBe('remote');
    const r = await h.mount(<RemoteScreen />);
    expect(texts(r.root)).toContain(he('remote.other.title'));
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, he('remote.other.notme'));
    expect(h.s().sheet?.kind).toBe('notme2');
    h.s().closeSheet();
    await press(r.root, he('remote.other.go'));
    expect(h.s().screen).toBe('age');
    expect(h.s().remote).toBeNull();
  });

  it('the plain message screens fade only the last 24dp of their text, above the buttons (prototype PLAIN)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().endedRemotely('other_phone');
    const r = await h.mount(<RemoteScreen />);
    const scroll = r.root.findAll((n) => n.props.fadingEdgeLength !== undefined)[0];
    expect(scroll.props.fadingEdgeLength).toEqual({ start: 0, end: 24 });
  });

  it('a deleted account says it was deleted', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    h.s().endedRemotely('account_deleted');
    const r = await h.mount(<RemoteScreen />);
    expect(texts(r.root)).toContain(he('remote.deleted.title'));
  });

  it('declining new terms leaves reading, export and deletion', async () => {
    const h = await accountMount();
    const r = await h.mount(<TermsNoScreen />);
    await press(r.root, he('termsno.export'));
    expect(h.s().sheet?.kind).toBe('exp');
    await press(r.root, he('termsno.delete'));
    expect(h.s().sheet?.kind).toBe('del');
    await press(r.root, he('termsno.read'));
    expect(h.s().sheet?.kind).toBe('termschg');
  });

  it('a queued deletion: the unsent-moments line and the uninstall warning are one tile, the moments first (prototype L629)', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    await act(() => h.store.setState({ deletion: { phase: 'queued', receipt: null, since: '2026-12-01T10:00:00Z', tries: 0, check: 'idle' }, pendingMoments: [{}, {}] as never, screen: 'delpend' }));
    const r = await h.mount(<DelPendScreen />);
    const tile = hostsById(r.root, 'delpend-uninstall')[0];
    const inside = texts(tile);
    expect(inside).toContain(he('delpend.momentsN', { n: 2 }));
    expect(inside).toContain(he('delpend.uninstall'));
    expect(inside.indexOf(he('delpend.momentsN', { n: 2 }))).toBeLessThan(inside.indexOf(he('delpend.uninstall')));
    expect(texts(r.root).split(he('delpend.momentsN', { n: 2 })).length).toBe(2);
  });

  it('deletion sent but not confirmed: "check again" asks the server; the account stays locked', async () => {
    const h = await accountMount();
    h.account.deletionCompletes = false;
    h.signIn(GOOGLE);
    h.lock.can = 'ok';
    await h.s().refreshDeviceLock();
    expect(await h.s().deleteAccount()).toBe('sent');
    expect(h.s().screen).toBe('delpend');
    const r = await h.mount(<DelPendScreen />);
    expect(texts(r.root)).toContain(he('delpend.locked'));
    await press(r.root, he('delpend.check'));
    await flushAll();
    expect(h.s().screen).toBe('delpend');
  });
});
