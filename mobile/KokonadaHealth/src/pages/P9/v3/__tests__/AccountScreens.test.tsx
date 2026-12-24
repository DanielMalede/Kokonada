// P9 account screens: the vault, the privacy documents, about, the two lock surfaces, a remote end and the terms dead
// end. The lock surfaces are always neutral (never mood-tinted); the vault is FLAG_SECURE while shown.
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { Secure } from '../../../../native';
import { VaultScreen } from '../VaultScreen';
import { DocScreen } from '../DocScreen';
import { AboutScreen } from '../AboutScreen';
import { AppLockScreen, LockPreviewScreen } from '../LockScreens';
import { RemoteScreen, TermsNoScreen } from '../RemoteScreens';
import { DelPendScreen } from '../DelPendScreen';
import { isNeutralScreen } from '../../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../../../../navigation/v3/surface';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const hostsById = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string');
const GOOGLE = { id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: null };

describe('P9 vault', () => {
  it('no consent: says so and offers to give it; with a grant: says it is active and offers the withdrawal', async () => {
    const h = await accountMount({ signedIn: true });
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.c.none'));
    expect(texts(r.root)).toContain(he('vault.c.give'));
    await act(() => h.store.setState({ grantId: 'g0' }));
    expect(texts(r.root)).toContain(he('vault.c.active'));
    expect(texts(r.root)).toContain(he('vault.c.withdraw'));
    await press(r.root, he('vault.c.withdraw'));
    expect(h.s().screen).toBe('consent');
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

  it('a new phone shows the 24 h note; the rows open the rights, export, deletion and sign-out sheets', async () => {
    const h = await accountMount();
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

  it('a minor sees the "turns 18" retention row; an adult does not', async () => {
    const h = await accountMount();
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).not.toContain(he('vault.k.turn18'));
    await act(() => h.store.setState({ minor: true }));
    expect(texts(r.root)).toContain(he('vault.k.turn18'));
  });
});

describe('P9 vault, round 3: Health Connect, the strap, the age check, the phone before this one', () => {
  const row = (r: { root: Node }, id: string) => hostsById(r.root, id)[0];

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
    await act(() => h.store.setState({ grantId: null, withdrawPending: '2026-12-01T10:00:00Z' }));
    expect(texts(r.root)).toContain(he('vault.hc.pending'));
  });

  it('the strap row says what it sends and keeps, by its state, and leads to the personal area', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(texts(r.root)).toContain(he('vault.strap.notOn'));
    await act(() => h.store.setState({ device: { ...h.s().device, strap: { name: 'Polar H10', state: 'idle' } } }));
    expect(texts(r.root)).toContain(he('vault.strap.on'));
    await act(() => h.store.setState({ device: { ...h.s().device, strap: { name: 'Polar H10', state: 'lost' as never } } }));
    expect(texts(r.root)).toContain(he('vault.strap.lost'));
    await act(() => h.store.setState({ device: { ...h.s().device, strap: { name: null, state: 'noBluetooth' as never } } }));
    expect(texts(r.root)).toContain(he('vault.strap.noBt'));
    await act(() => h.store.setState({ withdrawPending: '2026-12-01T10:00:00Z' }));
    expect(texts(r.root)).toContain(he('vault.strap.off'));
    await press(r.root, he('connect.strap'));
    expect(h.s().screen).toBe('you');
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
    h.signIn({ ...GOOGLE, newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
    await press(r.root, he('vault.age.withdraw'));
    expect(texts(r.root)).toContain(he('agewd.bodyNewOffline'));
    await press(r.root, he('agewd.go'));
    expect(h.s().sheet).toBeNull();
  });

  it('the phone before this one: its model, why it left and when, once the store has it; not before', async () => {
    const h = await accountMount();
    h.signIn(GOOGLE);
    const r = await h.mount(<VaultScreen />);
    expect(hostsById(r.root, 'vault-prev-phone')).toHaveLength(0);
    const leftAt = new Date(Date.now() - 3 * 86_400_000).toISOString();
    await act(() => h.store.setState({ previousPhone: { model: 'Pixel 6', leftAt } } as never));
    expect(texts(r.root)).toContain(he('vault.phone.prev', { model: 'Pixel 6' }));
    expect(texts(r.root)).toContain(he('vault.phone.prevHow'));
    expect(texts(r.root)).toContain(he('vault.phone.agoN', { n: 3 }));
    expect(row(r, 'vault-prev-phone')).toBeDefined();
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
    h.s().go('applock');
    const r = await h.mount(<AppLockScreen />);
    h.lock.answer = 'cancel';
    await press(r.root, he('applock.open'));
    expect(h.s().screen).toBe('applock');
    expect(h.s().sheet).toBeNull();
    h.lock.answer = 'error';
    await press(r.root, he('applock.open'));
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
