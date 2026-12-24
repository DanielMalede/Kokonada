// The entry screens against the real store: what the age check says after an account ended (sign-out, a deletion made here, a
// deletion the server finished while the app was closed) and what the consent sheet says of an older wording. Each case runs
// the store's own flow over the stateful fakes and mounts the screen on what the store then holds (prototype L460, L516).
import React from 'react';
import { accountMount, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { accountHarness, FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../../../../state/v3/__tests__/__fixtures__/fakeServer';
import { act, byTestId, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { StyleSheet } from 'react-native';
import { BannerContext } from '../../../../app/ui/surfaceScreen';
import { OFFLINE_SHIFT } from '../entryKit';
import { AgeScreen } from '../../../P11/v3/AgeScreen';
import { ConsentScreen } from '../../../P5/v3/ConsentScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const noteOf = (root: { findAll: (f: (n: any) => boolean) => unknown[] }) => root.findAll((n) => n.props.testID === 'age-end-note');

describe('the age check after an account ended (prototype L460)', () => {
  it('sign out: "יצאת מהחשבון…", and moving on clears it', async () => {
    const h = await accountMount({ signedIn: true });
    h.s().go('session');
    await h.s().signOut();
    expect(h.s().endNote).toEqual({ kind: 'out' });
    const r = await h.mount(<AgeScreen />);
    expect(noteOf(r.root).length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(he('age.end.out'));
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    await press(r.root, he('month.1'));
    await act(() => byTestId(r.root, 'age-year')[0].props.onPress());
    await press(r.root, '2000');
    await press(r.root, he('age.consent'));
    await press(r.root, he('common.continue'));
    expect(h.s().endNote).toBeNull();
  });

  it('an account deleted here: "החשבון נמחק."', async () => {
    const h = await accountMount({ signedIn: true });
    h.lock.can = 'ok';
    expect(await h.s().deleteAccount()).toBe('done');
    await tick();
    expect(h.s().endNote).toEqual({ kind: 'deleted' });
    const r = await h.mount(<AgeScreen />);
    expect(texts(r.root)).toContain(he('age.end.deleted'));
  });

  it('an account the server finished deleting while the app was closed: "החשבון נמחק ב-[date]…"', async () => {
    const local = new FakeLocal();
    const h = await accountHarness({ signedIn: true, local });
    h.lock.can = 'ok';
    h.account.deletionCompletes = false;
    expect(await h.s().deleteAccount()).toBe('sent');
    const again = await accountMount({ signedIn: true, local, boot: false });
    again.account.deletion = h.account.deletion;
    await again.s().boot();
    again.s().go('onb');
    await tick();
    h.account.deletion!.state = 'done';
    await again.s().checkDeletion();
    const note = again.s().endNote;
    expect(note?.kind).toBe('deletedOn');
    const r = await again.mount(<AgeScreen />);
    expect(texts(r.root)).toContain(he('age.end.deletedOn', { at: (note as { at: string }).at }));
  });

  it('no end note, no line', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    expect(noteOf(r.root)).toHaveLength(0);
  });
});

describe('the consent sheet and an older wording (prototype L516)', () => {
  it('a consent of an older wording shows the note; a new consent clears it', async () => {
    const srv = new FakeServer();
    srv.consent = { grantId: 'g0', stale: true };
    const h = await accountMount({ signedIn: true, srv });
    expect(h.s().consentOutdated).toBe(true);
    const r = await h.mount(<ConsentScreen />);
    expect(texts(r.root)).toContain(he('consent.updated'));
    h.svc.grantConsent = async () => { srv.consent = { grantId: 'g1' }; return 'g1'; };
    await press(r.root, he('consent.yes'));
    await flushAll();
    expect(h.s().consentOutdated).toBe(false);
    expect(r.root.findAll((n) => n.props.testID === 'consent-updated')).toHaveLength(0);
  });

  it('a current or absent consent shows no note', async () => {
    const h = await accountMount({ signedIn: true });
    const r = await h.mount(<ConsentScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'consent-updated')).toHaveLength(0);
  });
});

describe('the root offline bar and the entry screens (prototype :693, .isoff)', () => {
  it('a screen draws no bar of its own and moves its content down by 52 while the root bar is up', async () => {
    const h = await accountMount();
    const top = async (up: boolean) => {
      const r = await h.mount(<BannerContext.Provider value={up}><AgeScreen /></BannerContext.Provider>);
      expect(r.root.findAll((n) => n.props.testID === 'entry-offline-banner')).toHaveLength(0);
      const block = r.root.findAll((n) => n.props.testID === 'age-title-block' && typeof n.type === 'string')[0];
      return Number(StyleSheet.flatten(block.props.style).marginTop);
    };
    expect((await top(true)) - (await top(false))).toBe(OFFLINE_SHIFT);
  });
});
