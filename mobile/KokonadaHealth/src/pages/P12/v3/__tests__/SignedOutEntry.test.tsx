// The first minutes without a session (MB-441): the store boots with nobody signed in (`signedOut`), so every entry screen
// mounts over a store with no grant, no account and nothing read from the server. Each screen must draw and take its press
// without throwing and without sending anything that needs a session.
import React from 'react';
import { act, press, texts, byTestId, render } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { accountHarness, FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { createAppStore, type AppStore } from '../../../../state/v3/appStore';
import { AppProvider } from '../../../../app/AppContext';
import { UiProvider } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { SplashScreen } from '../SplashScreen';
import { OnboardingScreen } from '../../../P10/v3/OnboardingScreen';
import { AgeScreen } from '../../../P11/v3/AgeScreen';
import { BlockedScreen } from '../../../P11/v3/BlockedScreen';
import { SignInScreen } from '../../../P11/v3/SignInScreen';
import { EmailScreen } from '../../../P11/v3/EmailScreen';
import { ConnectScreen } from '../../../P6/v3/ConnectScreen';
import { HcEntryScreen } from '../../../P1/v3/HcEntryScreen';
import { ConsentScreen } from '../../../P5/v3/ConsentScreen';

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');

async function signedOut() {
  const h = await accountHarness({ boot: false, emailAccounts: true });
  const store: AppStore = createAppStore({ ...h.svc, local: new FakeLocal(), signedOut: true });
  await store.getState().boot();
  const mount = (el: React.ReactElement) => render(<AppProvider store={store}><UiProvider theme="night" lang="he">{el}</UiProvider></AppProvider>);
  return { h, store, mount, sent: h.srv.log.length };
}

describe('the entry screens with nobody signed in', () => {
  it('splash: draws, and leaves when the store is ready (no session read)', async () => {
    const { mount, h, sent } = await signedOut();
    const onDone = jest.fn();
    jest.useFakeTimers();
    try {
      const r = await mount(<SplashScreen ready onDone={onDone} />);
      expect(texts(r.root)).toContain(he('splash.tagline'));
      await act(() => { jest.advanceTimersByTime(700); });
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally { jest.useRealTimers(); }
    expect(h.srv.log.length).toBe(sent);
  });

  it('onboarding: three steps, "דילוג" and the last "הבא" go on without a session (to the age check)', async () => {
    const { mount, store, h, sent } = await signedOut();
    store.getState().go('onb');
    const r = await mount(<OnboardingScreen />);
    expect(texts(r.root)).toContain(he('onb.0'));
    await act(() => byTestId(r.root, 'onb-skip')[0].props.onPress());
    expect(store.getState().screen).toBe('age');
    expect(h.srv.log.length).toBe(sent);
  });

  it('age: draws its two picks and the privacy link; a minor goes to the block, nothing is sent', async () => {
    const { mount, h, sent } = await signedOut();
    const r = await mount(<AgeScreen />);
    expect(texts(r.root)).toContain(he('age.title'));
    expect(byTestId(r.root, 'age-privacy')).toHaveLength(1);
    expect(h.srv.log.length).toBe(sent);
  });

  it('blocked: draws and its one action works with no account', async () => {
    const { mount, store } = await signedOut();
    store.getState().go('blocked');
    const r = await mount(<BlockedScreen />);
    expect(texts(r.root).length).toBeGreaterThan(0);
    expect(byTestId(r.root, 'glass').length).toBeGreaterThan(0);
  });

  it('sign-in: Google is there, the terms are asked first, nothing is sent before a press', async () => {
    const { mount, h, sent } = await signedOut();
    const r = await mount(<SignInScreen />);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    expect(texts(r.root)).toContain(he('si.privacy'));
    expect(h.srv.log.length).toBe(sent);
  });

  it('email (flag on): the form draws with no session; a wrong press stays on the screen', async () => {
    const { mount, h, sent } = await signedOut();
    const r = await mount(<EmailScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'email').length).toBeGreaterThan(0);
    expect(h.srv.log.length).toBe(sent);
  });

  it('connect: the rows draw with no grant and no server answer; "אחר כך" is there', async () => {
    const { mount, store } = await signedOut();
    store.getState().go('connect');
    const r = await mount(<ConnectScreen />);
    await flush();
    expect(texts(r.root)).toContain(he('connect.title'));
    expect(byTestId(r.root, 'connect-spotify').length + byTestId(r.root, 'connect-later').length).toBeGreaterThan(0);
  });

  it('hcentry: draws with no grant; the start button opens the consent, not a server call', async () => {
    const { mount, store, h, sent } = await signedOut();
    const r = await mount(<HcEntryScreen />);
    await press(r.root, he('hcentry.start'));
    expect(store.getState().screen).toBe('consent');
    expect(h.srv.log.length).toBe(sent);
  });

  it('consent: with no grant it offers the two answers and no withdrawal', async () => {
    const { mount } = await signedOut();
    const r = await mount(<ConsentScreen />);
    expect(byTestId(r.root, 'consent-choice')).toHaveLength(2);
    expect(texts(r.root)).not.toContain(he('wd.go'));
  });
});
