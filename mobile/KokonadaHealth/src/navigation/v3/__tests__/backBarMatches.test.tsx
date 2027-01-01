// The page's own back bar and Android's back lead to the same place, the one the prototype's bar names (BACK :985-:994 presses the bar when
// there is one). Both sides are read from the real pages: the bar is pressed on one phone, the phone's key on another.
import React from 'react';
import { BackHandler } from 'react-native';
import * as fs from 'fs';
import * as path from 'path';
import { act, render, type Node } from '../../../app/ui/__tests__/__fixtures__/rt';
import { typeInto } from '../../../app/ui/__tests__/__fixtures__/accountMount';
import { press as pressButton } from '../../../app/ui/__tests__/__fixtures__/rt';
import { accountHarness, FakeLocal } from '../../../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeDevice } from '../../../state/v3/__tests__/__fixtures__/fakeDevice';
import { AppProvider } from '../../../app/AppContext';
import { t } from '../../../i18n/v3/t';
import { PebbleRoot } from '../PebbleRoot';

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

const flush = async () => { for (let i = 0; i < 6; i += 1) await act(() => new Promise((r) => setTimeout(() => r(undefined), 0))); };
type H = Awaited<ReturnType<typeof accountHarness>>;
type Way = (h: H, root: Node) => void | Promise<void>;
const go = (...to: Array<Parameters<ReturnType<H['s']>['go']>[0]>): Way => async (h) => { for (const x of to) { await act(() => { h.s().go(x); }); await flush(); } };

async function at(way: Way, signedIn: boolean) {
  handlers = [];
  const h = await accountHarness({ local: new FakeLocal(), device: new FakeDevice(), signedIn, emailAccounts: true });
  h.store.setState({ firstRun: false });
  const r = await render(<AppProvider store={h.store}><PebbleRoot /></AppProvider>);
  await act(() => { h.store.setState({ screen: signedIn ? 'session' : 'signin', sheet: null }); });
  await way(h, r.root); await flush();
  return { h, r };
}
const bars = (root: Node) => root.findAll((n) => /^(receipt-)?back$/.test(String(n.props.testID ?? '')) && typeof n.props.onPress === 'function');
/** Where the page is after a press: the screen, and on the email form its title (its steps are pages of their own). */
const where = (h: H, root: Node) => {
  const title = h.s().screen === 'email' ? root.findAll((n) => n.props.testID === 'email-title')[0]?.props.children : null;
  return title ? `email: ${title}` : h.s().screen;
};
async function byBar(way: Way, signedIn: boolean) {
  const { h, r } = await at(way, signedIn);
  const b = bars(r.root);
  expect(b.length).toBeGreaterThan(0);
  await act(() => b[0].props.onPress()); await flush();
  const out = where(h, r.root);
  await act(() => r.unmount());
  return out;
}
async function byKey(way: Way, signedIn: boolean) {
  const { h, r } = await at(way, signedIn);
  let handled = false;
  await act(() => { handled = [...handlers].reverse().some((f) => f() === true); }); await flush();
  expect(handled).toBe(true);
  const out = where(h, r.root);
  await act(() => r.unmount());
  return out;
}

const he = (k: Parameters<typeof t>[0]) => t(k, 'he');
const email = (e: Parameters<ReturnType<H['s']>['openEmail']>[0]): Way => async (h) => { await act(() => { h.s().openEmail(e); }); };
const signupCode: Way = async (h, root) => {
  await act(() => { h.s().openEmail({ mode: 'signup' }); });
  await typeInto(root, he('e.email'), 'dana@example.com');
  await typeInto(root, he('e.password'), 'a long sentence to recall');
  await pressButton(root, he('e.signup.go')); await flush();
};
/** The page before the store's first read is done: its tiles stand under its bar. */
const loading = (page: 'music' | 'vault'): Way => async (h, root) => {
  h.svc.plan.get = () => new Promise(() => undefined); // the root starts the store again; its server is slow
  await act(() => { h.store.setState({ ready: false, online: true, nextPlan: null, grantId: null, withdrawPending: null, wdHeld: null }); }); // before it opens
  await go('you', page)(h, root);
  expect(root.findAll((n) => n.props.testID === `${page}-loading`).length).toBeGreaterThan(0);
};
const receipt = (from: 'playing' | 'archive'): Way => async (h) => { await act(async () => { await h.s().openReceipt('m1', from); }); };

/** page, how it is reached, where its bar leads, the prototype's line. */
const PAGES: Array<[string, Way, string, string, boolean?]> = [
  ['learned', go('you', 'music', 'learned'), 'music', ':1273'],
  ['music', go('you', 'music'), 'you', ':1026'],
  ['music, still loading', loading('music'), 'you', ':919'],
  ['vault, still loading', loading('vault'), 'you', ':919'],
  ['notif', go('you', 'notif'), 'you', ':1148'],
  ['vault', go('you', 'vault'), 'you', ':588'],
  ['lock', go('you', 'lock'), 'you', ':1026'],
  ['about', go('you', 'about'), 'you', ':600'],
  ['doc from about', async (h) => { await go('you', 'about')(h, null as never); await act(() => { h.s().openDoc('a11y'); }); }, 'about', ':623'],
  ['doc from sign-in', async (h) => { await act(() => { h.s().openDoc('privacy'); }); }, 'signin', ':623', false],
  ['you from the board', go('you'), 'session', ':720'],
  ['you from the archive', go('archive', 'you'), 'archive', ':720'],
  ['you from the body page', go('body', 'you'), 'body', ':720'],
  ['you from the body page, after its own pages', go('body', 'you', 'music', 'learned', 'music', 'you'), 'body', ':720'],
  ['you from the receipt', async (h, r) => { await receipt('archive')(h, r); await go('you')(h, r); }, 'receipt', ':720'],
  ['receipt from the archive', receipt('archive'), 'archive', ':1392'],
  ['receipt from the player', receipt('playing'), 'playing', ':542'],
  ['connect', go('connect'), 'session', 'no bar at :505; the app\'s own, from settings'],
  ['email, sign up', email({ mode: 'signup' }), 'signin', ':503', false],
  ['email, log in', email({ mode: 'login' }), 'signin', ':503', false],
  ['email, forgot', email({ mode: 'reset' }), `email: ${he('e.login.title')}`, ':503', false],
  ['email, the code', signupCode, `email: ${he('e.signup.title')}`, ':503', false],
  ['email, a code with the address locked', email({ mode: 'reset', step: 'code', lockEmail: 'a@example.com' }), 'signin', ':503', false],
  ['email, forgot from inside the app', email({ mode: 'reset', lockEmail: 'g@example.com' }), 'session', ':503, MB-779'],
];

it.each(PAGES)('%s: the bar', async (_name, way, to, _line, signedIn = true) => { expect(await byBar(way, signedIn)).toBe(to); });
it.each(PAGES)('%s: Android\'s key', async (_name, way, to, _line, signedIn = true) => { expect(await byKey(way, signedIn)).toBe(to); });

it('every page file that draws a back bar is in the table', () => {
  const root = path.join(__dirname, '../../../pages');
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '__tests__' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.tsx') ? [path.join(d, e.name)] : []));
  const drawn = walk(root).filter((f) => /<BackBar\b/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f, '.tsx')).sort();
  // LockScreens holds "lock". The loading tiles of music and vault have no bar: the page draws its own above them (the "still loading" rows).
  expect(drawn).toEqual(['AboutScreen', 'ConnectScreen', 'DocScreen', 'EmailScreen', 'LearnedScreen', 'LockScreens', 'MusicScreen', 'NotifScreen', 'ReceiptScreen', 'VaultScreen', 'YouScreen']);
});
