// Android's back, the prototype's BACK (:985-:994): what the app does when it handles the press. One case per row, next to
// androidBack.test.ts, which says when the phone leaves instead. The last block presses the real stack of listeners.
import React from 'react';
import { BackHandler } from 'react-native';
import { t } from '../../../i18n/v3/t';
import { act, press as pressButton, fallen, render, texts, type Node } from '../../../app/ui/__tests__/__fixtures__/rt';
import { accountHarness, FakeLocal } from '../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeDevice } from '../../../state/v3/__tests__/__fixtures__/fakeDevice';
import { FakeServer } from '../../../state/v3/__tests__/__fixtures__/fakeServer';
import { AppProvider } from '../../../app/AppContext';
import { PebbleRoot } from '../PebbleRoot';

const tick = async (n = 4) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const signedIn = async (o: Parameters<typeof accountHarness>[0] = {}) => {
  const h = await accountHarness({ local: new FakeLocal(), device: new FakeDevice(), signedIn: true, ...o });
  await tick();
  return h;
};

describe('the store\'s half of the table', () => {
  it(':985 the notification question and Android\'s own: "no", and nothing is asked of the phone', async () => {
    for (const kind of ['ntfask', 'ntfsys'] as const) {
      const h = await signedIn();
      h.s().openSheet({ kind, after: 'bg' });
      h.s().back();
      expect([h.s().sheet, h.s().toast?.key, h.s().device.notif.denied]).toEqual([null, 'bgi.toastYes', false]);
    }
  });
  it(':985 the offers with the screen off: "no", said and kept', async () => {
    const h = await signedIn();
    await h.s().setPrefs({ bgOffers: true });
    h.s().openSheet({ kind: 'bgintro' });
    h.s().back(); await tick();
    expect([h.s().sheet, h.s().toast?.key, h.s().device.prefs.bgOffers]).toEqual([null, 'bgi.toastNo', false]);
  });
  it(':985 the phone\'s confirmation: closed, and what it was for goes with it', async () => {
    const h = await signedIn();
    h.s().go('you');
    h.s().openSheet({ kind: 'bio', for: 'lockon' });
    h.s().back();
    expect([h.s().sheet, h.s().screen, h.s().appLock.on]).toEqual([null, 'you', false]);
  });
  it(':986 a deletion under way, over a sheet: a word, and nothing changes', async () => {
    const h = await signedIn();
    h.s().openSheet({ kind: 'del' });
    h.store.setState({ deletion: { ...h.s().deletion, phase: 'busy' } });
    h.s().back();
    expect([h.s().sheet, h.s().toast?.key]).toEqual([{ kind: 'del' }, 'saving.wait']);
  });
  // UI-1104: the export sheet says "you can close" (L679) and the store finishes the file with the sheet closed (it says so in a toast,
  // exp.readyLater), so Android's back closes it like the cross does; the prototype's :986 "wait" answer for it would contradict that line.
  it('an export under way: back closes the sheet and the export goes on', async () => {
    const e = await signedIn();
    e.s().openSheet({ kind: 'exp' });
    e.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null } });
    e.s().back();
    expect([e.s().sheet, e.s().toast?.key, e.s().exportView.phase]).toEqual([null, undefined, 'busy']);
  });
  it(':987 a consent being saved: a word, and the screen stays; once it was answered back works again', async () => {
    const h = await signedIn();
    h.s().openConsent('you');
    let answer: (g: string | null) => void = () => undefined;
    h.svc.grantConsent = () => new Promise((r) => { answer = r; });
    const giving = h.s().giveConsent();
    await tick();
    h.s().back();
    expect([h.s().screen, h.s().toast?.key]).toEqual(['consent', 'saving.wait']);
    answer(null);
    await giving;
    h.s().back();
    expect(h.s().screen).toBe('you');
  });
  it(':987 an email form on its way to the server: a word, and the form stays', async () => {
    const h = await accountHarness({ local: new FakeLocal(), emailAccounts: true });
    h.store.setState({ screen: 'email' });
    const login = h.s().emailLogin('a@example.com', 'some long password');
    h.s().back();
    expect([h.s().screen, h.s().toast?.key]).toEqual(['email', 'saving.wait']);
    await login;
    h.s().back();
    expect(h.s().screen).toBe('signin');
  });
  it(':988 consent not given: back to where it was asked, and said; a consent that is held says nothing', async () => {
    const h = await signedIn();
    h.s().openConsent('you');
    h.s().back(true);
    expect([h.s().screen, h.s().toast?.key]).toEqual(['you', 'consent.notSaved']);
    const no = await signedIn();
    no.s().openConsent('you');
    no.s().back(); // the screen's own "no" (A.consentNo) says nothing
    expect([no.s().screen, no.s().toast]).toEqual(['you', null]);
    const srv = new FakeServer(); srv.consent.grantId = 'g0';
    const held = await signedIn({ srv });
    held.s().openConsent('you');
    held.s().back(true);
    expect([held.s().screen, held.s().toast]).toEqual(['you', null]);
  });
  it(':990 onboarding: one step back at a time, and it is not finished by it', async () => {
    const h = await signedIn();
    h.store.setState({ screen: 'onb', onbStep: 2 });
    h.s().back();
    expect([h.s().screen, h.s().onbStep]).toEqual(['onb', 1]);
    h.s().back();
    expect([h.s().screen, h.s().onbStep]).toEqual(['onb', 0]);
    h.s().back();
    expect([h.s().screen, h.s().onbStep]).toEqual(['onb', 0]);
  });
  it(':991 "ואיך עכשיו?": it is cancelled as its own button does', async () => {
    const h = await signedIn();
    h.s().go('session');
    h.s().tapPlate({ x: 0.4, y: -0.2 });
    await h.s().makeSet(); await tick();
    await h.s().endSet('user_stopped');
    h.s().startAfter();
    h.s().tapPlate({ x: 0.1, y: 0.1 });
    h.s().back();
    expect([h.s().afterMode, h.s().screen, h.s().toast?.key]).toEqual([false, 'playing', 'toast.afterCancelled']);
    expect(h.s().taps).toEqual([expect.objectContaining({ x: 0.4, y: -0.2 })]);
  });
});

describe('the press itself, through every listener on the screen', () => {
  type Handler = () => boolean | null | undefined;
  let handlers: Handler[] = [];
  beforeEach(() => {
    handlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, f: Handler) => {
      handlers.push(f);
      return { remove: () => { handlers = handlers.filter((x) => x !== f); } };
    }) as never);
  });
  afterEach(() => jest.restoreAllMocks());
  const press = async () => { let handled = false; await act(() => { handled = [...handlers].reverse().some((f) => f() === true); }); return handled; };
  const at = async (change: (h: Awaited<ReturnType<typeof signedIn>>) => void, o: Parameters<typeof signedIn>[0] = {}, drawn?: (root: Node) => void) => {
    const h = await signedIn(o);
    const r = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
    drawn?.(r.root);
    await act(() => change(h));
    return h;
  };

  it('the consent screen is left for where it was opened from', async () => {
    const h = await at((x) => x.s().openConsent('you'));
    expect(await press()).toBe(true);
    expect([h.s().screen, h.s().toast?.key]).toEqual(['you', 'consent.notSaved']);
  });
  it('the withdrawal question goes back to the consent it was asked on', async () => {
    const srv = new FakeServer(); srv.consent.grantId = 'g0';
    let root: Node | undefined;
    const h = await at((x) => x.s().openConsent('you'), { srv }, (r) => { root = r; });
    await pressButton(root!, t('wd.go', 'he'));
    expect(texts(root!)).toContain(t('wd.title', 'he'));
    expect(await press()).toBe(true);
    await fallen();
    expect(texts(root!)).not.toContain(t('wd.title', 'he'));
    expect([h.s().screen, h.s().grantId]).toEqual(['consent', 'g0']);
  });
  it('the birth year steps back to the month, the month closes', async () => {
    // Drawn once, on the age check, with four years to choose from: the whole list is some ninety chips, drawn for nothing here.
    const h = await signedIn();
    h.store.setState({ screen: 'age', session: null, ageBounds: () => ({ min: 1988, max: 1991 }) });
    const { root } = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
    const field = root.findAll((n) => n.props.testID === 'age-year' && typeof n.props.onPress === 'function')[0];
    await act(() => field.props.onPress());
    const shown = (id: string) => root.findAll((n) => n.props.testID === id).length > 0;
    expect(shown('age-y-1990')).toBe(true);
    expect(await press()).toBe(true);
    expect([shown('age-y-1990'), shown('age-m-1')]).toEqual([false, true]);
    expect(await press()).toBe(true);
    expect(shown('age-m-1')).toBe(false);
    expect(h.s().screen).toBe('age');
  });
  it('the changed terms and the remote withdrawal let the phone leave, and stay open', async () => {
    for (const kind of ['termschg', 'remotewd'] as const) {
      const h = await at((x) => { x.s().go('session'); x.store.setState({ sheet: { kind } }); });
      expect(await press()).toBe(false);
      expect(h.s().sheet).toEqual({ kind });
    }
  });
  it('an expired sign-in keeps the press: nothing closes', async () => {
    const h = await at((x) => { x.s().go('session'); x.store.setState({ sheet: { kind: 'expired' } }); });
    expect(await press()).toBe(true);
    expect(h.s().sheet).toEqual({ kind: 'expired' });
  });
  it('the offers with the screen off are answered "no"', async () => {
    const h = await at((x) => { x.s().go('notif'); x.s().openSheet({ kind: 'bgintro' }); });
    expect(await press()).toBe(true);
    await act(() => tick());
    expect([h.s().sheet, h.s().toast?.key]).toEqual([null, 'bgi.toastNo']);
  });
  it('an export under way: the press closes the sheet, which the sheet itself says it may do', async () => {
    const h = await at((x) => { x.s().go('you'); x.s().openSheet({ kind: 'exp' }); x.store.setState({ exportView: { phase: 'busy', handle: null, sizeLabel: null } }); });
    expect(await press()).toBe(true);
    expect([h.s().sheet, h.s().toast?.key, h.s().exportView.phase]).toEqual([null, undefined, 'busy']);
  });
});
