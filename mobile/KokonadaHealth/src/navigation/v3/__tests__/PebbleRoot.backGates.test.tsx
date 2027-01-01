// Android's back on the gate screens (designer round 2, N1, P0): the age check, the block, the app lock, the remote end of
// a session, the terms refusal, a pending deletion, the splash and onboarding are never left for the board by the
// hardware back; the phone leaves the app instead. Signed out, sign-in and the email form walk back toward the age check,
// and the store's back never falls back to the board when an account exists and nobody is signed in.
import React from 'react';
import { BackHandler } from 'react-native';
import { act, render } from '../../../app/ui/__tests__/__fixtures__/rt';
import { accountHarness } from '../../../state/v3/__tests__/__fixtures__/accountHarness';
import { AppProvider } from '../../../app/AppContext';
import type { Screen } from '../../../state/v3/appStore';
import { PebbleRoot } from '../PebbleRoot';

type Handler = () => boolean | null | undefined;
let handlers: Handler[] = [];
beforeEach(() => {
  handlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_e: string, h: Handler) => {
    handlers.push(h);
    return { remove: () => { handlers = handlers.filter((x) => x !== h); } };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());
const back = () => { let handled = false; for (const h of [...handlers].reverse()) { if (h()) { handled = true; break; } } return handled; };

async function mountAt(screen: Screen, opts: Parameters<typeof accountHarness>[0] = {}) {
  const h = await accountHarness(opts);
  await act(() => h.store.setState({ screen, sheet: null }));
  await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
  await act(() => h.store.setState({ screen, sheet: null }));
  return h;
}

const GATES: Screen[] = ['splash', 'onb', 'age', 'blocked', 'applock', 'remote', 'termsno', 'delpend'];

describe('Android back on the gate screens (N1)', () => {
  it.each(GATES)('signed out, on "%s": the phone leaves the app and the screen stays, never the board', async (screen) => {
    const h = await mountAt(screen);
    let handled = true;
    await act(() => { handled = back(); });
    expect(handled).toBe(false);
    expect(h.s().screen).toBe(screen);
  });

  it.each(['applock', 'delpend'] as Screen[])('signed in, on "%s": the phone leaves the app, the board is not reached', async (screen) => {
    const h = await mountAt(screen, { signedIn: true });
    let handled = true;
    await act(() => { handled = back(); });
    expect(handled).toBe(false);
    expect(h.s().screen).toBe(screen);
  });

  it('a sheet open on a gate screen is closed first (the back is handled), the screen stays', async () => {
    const h = await mountAt('remote');
    await act(() => h.store.setState({ sheet: { kind: 'why' } }));
    let handled = false;
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    expect(h.s().sheet).toBeNull();
    expect(h.s().screen).toBe('remote');
  });

  it('signed out: the email form goes back to sign-in, sign-in to the age check, never the board', async () => {
    const h = await mountAt('email');
    let handled = false;
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    expect(h.s().screen).toBe('signin');
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    expect(h.s().screen).toBe('age');
    await act(() => { handled = back(); });
    expect(handled).toBe(false);
    expect(h.s().screen).toBe('age');
  });

  it('signed out, a document opened from sign-in: back returns to sign-in, not to "אישי" or the board', async () => {
    const h = await mountAt('signin');
    await act(() => h.s().openDoc('terms'));
    expect(h.s().screen).toBe('doc');
    await act(() => { back(); });
    expect(h.s().screen).toBe('signin');
  });
});

describe('Android back on the sheets that stay (prototype :985)', () => {
  it.each(['termschg', 'remotewd'] as const)('with "%s" open the phone leaves the app, and the sheet stays open', async (kind) => {
    const h = await mountAt('you', { signedIn: true });
    await act(() => h.store.setState({ sheet: { kind } } as never));
    let handled = true;
    await act(() => { handled = back(); });
    expect(handled).toBe(false);
    expect(h.s().sheet?.kind).toBe(kind);
  });
  it('on the board in "ואיך עכשיו?" the back is the app\'s: it cancels (:991)', async () => {
    const h = await mountAt('session', { signedIn: true });
    await act(() => h.store.setState({ afterMode: true } as never));
    let handled = false;
    await act(() => { handled = back(); });
    expect(handled).toBe(true);
    expect(h.s().afterMode).toBe(false);
  });
});

describe('the store\'s back with an account and nobody signed in (N1)', () => {
  it.each(GATES)('from "%s" it never falls back to the board', async (screen) => {
    const h = await accountHarness();
    h.store.setState({ screen, sheet: null });
    h.s().back();
    expect(h.s().screen).not.toBe('session');
  });
});
