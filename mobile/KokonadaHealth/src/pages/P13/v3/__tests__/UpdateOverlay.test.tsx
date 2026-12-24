// UI-820: the update screen with its trigger. A real store with a real `update`; the overlay draws UpdateScreen from it and
// nothing when there is no update or the Kokonada lock is up. Pressing the buttons does what the store does.
import React from 'react';
import { accountHarness, FakeLocal } from '../../../../state/v3/__tests__/__fixtures__/accountHarness';
import { createAppStore, type AppStore } from '../../../../state/v3/appStore';
import { updateShown, type UpdateNeed, type VersionPort } from '../../../../state/v3/updateSlice';
import { AppProvider } from '../../../../app/AppContext';
import { act, button, press, render, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { UpdateOverlay } from '../UpdateOverlay';

const FRAME = { width: 390, height: 844 };
const NEED: UpdateNeed = { need: '1.1.0', have: '1.0' };

async function mount(opts: { update?: UpdateNeed | null; lang?: 'he' | 'en'; lockOn?: boolean } = {}) {
  const h = await accountHarness({ signedIn: true, boot: false, local: new FakeLocal() });
  const opens: number[] = [];
  const version: VersionPort = {
    remembered: () => opts.update ?? null,
    check: () => new Promise(() => undefined),
    openListing: async () => { opens.push(1); return true; },
  };
  const store: AppStore = createAppStore({ ...h.svc, version });
  if (opts.lang) store.getState().setLang(opts.lang);
  const r = await render(<AppProvider store={store}><UpdateOverlay frame={FRAME} /></AppProvider>);
  return { h, store, r, opens };
}

describe('UpdateOverlay', () => {
  it('draws nothing while no update is needed', async () => {
    const m = await mount({ update: null });
    expect(texts(m.r.root)).toBe('');
    expect(m.r.toJSON()).toBeNull();
    m.store.getState().dispose();
  });

  it('draws the update screen with the two versions when the store says an update is needed', async () => {
    const m = await mount({ update: NEED });
    const all = texts(m.r.root);
    expect(all).toContain(t('update.title', 'he'));
    expect(all).toContain('\u20661.0\u2069');
    expect(all).toContain('\u20661.1.0\u2069');
    expect(all).not.toContain(t('update.pendingDelete', 'he'));
    expect(all).not.toContain(t('update.pendingWithdrawal', 'he'));
    m.store.getState().dispose();
  });

  it('says it in English when the person chose English', async () => {
    const m = await mount({ update: NEED, lang: 'en' });
    expect(texts(m.r.root)).toContain('Kokonada needs an update.');
    m.store.getState().dispose();
  });

  it('appears when the server later says so, and goes when it no longer does', async () => {
    const m = await mount({ update: null });
    expect(m.r.toJSON()).toBeNull();
    await act(() => m.store.setState({ update: NEED }));
    expect(texts(m.r.root)).toContain(t('update.title', 'he'));
    await act(() => m.store.setState({ update: null }));
    expect(m.r.toJSON()).toBeNull();
    m.store.getState().dispose();
  });

  it('is under the Kokonada lock: nothing is drawn while the lock is up', async () => {
    const m = await mount({ update: NEED });
    expect(updateShown(m.store.getState())).toBe(true);
    await act(() => m.store.setState({ locked: true }));
    expect(m.r.toJSON()).toBeNull();
    expect(updateShown(m.store.getState())).toBe(false);
    await act(() => m.store.setState({ locked: false }));
    expect(texts(m.r.root)).toContain(t('update.title', 'he'));
    expect(updateShown(m.store.getState())).toBe(true);
    m.store.getState().dispose();
  });

  it('a waiting deletion adds its line; a waiting withdrawal adds its own; neither adds nothing', async () => {
    const m = await mount({ update: NEED });
    await act(() => m.store.setState((s) => ({ deletion: { ...s.deletion, phase: 'queued' } })));
    let all = texts(m.r.root);
    expect(all).toContain(t('update.pendingDelete', 'he'));
    expect(all).not.toContain(t('update.pendingWithdrawal', 'he'));
    await act(() => m.store.setState({ withdrawPending: 'g0' }));
    all = texts(m.r.root);
    expect(all).toContain(t('update.pendingDelete', 'he'));
    expect(all).toContain(t('update.pendingWithdrawal', 'he'));
    await act(() => m.store.setState((s) => ({ deletion: { ...s.deletion, phase: 'idle' }, withdrawPending: null })));
    all = texts(m.r.root);
    expect(all).not.toContain(t('update.pendingDelete', 'he'));
    expect(all).not.toContain(t('update.pendingWithdrawal', 'he'));
    m.store.getState().dispose();
  });

  it('what the native outbox holds counts too (a deletion queued before this start)', async () => {
    const m = await mount({ update: NEED });
    await act(() => m.store.setState({ outboxOwes: { deletion: true, withdrawal: true } }));
    const all = texts(m.r.root);
    expect(all).toContain(t('update.pendingDelete', 'he'));
    expect(all).toContain(t('update.pendingWithdrawal', 'he'));
    m.store.getState().dispose();
  });

  it('the primary button opens Google Play once', async () => {
    const m = await mount({ update: NEED });
    await press(m.r.root, t('update.go', 'he'));
    expect(m.opens).toHaveLength(1);
    m.store.getState().dispose();
  });

  it('the support link opens the support sheet and leaves the screen up', async () => {
    const m = await mount({ update: NEED });
    await act(() => button(m.r.root, t('update.support', 'he')).props.onPress());
    expect(m.store.getState().sheet).toEqual({ kind: 'support' });
    expect(m.store.getState().update).toEqual(NEED);
    expect(texts(m.r.root)).toContain(t('update.title', 'he'));
    m.store.getState().dispose();
  });
});
