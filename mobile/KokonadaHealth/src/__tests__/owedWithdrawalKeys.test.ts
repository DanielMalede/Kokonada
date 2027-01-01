// SP-9 (MB-753): the v3 store kept the withdrawal it owes under a key the health-read gate did not look at, so that part of
// the gate never closed. Every key that says "this account owes a withdrawal" is found in the source here, and the gate has to
// know each one; and the real store and the real gate are run on one disk.
import fs from 'fs';
import path from 'path';
import { configureHealthReadGate, healthReadAllowed, owedWithdrawKey, subscribeHealthReadGate } from '../health/healthReadGate';
import { owedKey } from '../state/v3/accountKeys';
import { accountHarness, FakeLocal } from '../state/v3/__tests__/__fixtures__/accountHarness';
import { FakeServer } from '../state/v3/__tests__/__fixtures__/fakeServer';

const SRC = path.join(__dirname, '..');
const tick = async (n = 8) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setTimeout(r, 0)); };
afterEach(() => configureHealthReadGate({ kv: null }));

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/** Builds a key and speaks of a withdrawal, but does not say one is owed. */
const NOT_A_DEBT = [
  'withdrawInfoKey', // how the sending went; it outlives the debt (the note "it finished on ...")
  'OWED_LEFT_KEY', // which outbox item the sign-in screen may promise (MB-854); the debt itself stays under owedKey, which closes the gate
];
const DEBTS: Record<string, (uid: string) => string> = { owedKey, owedWithdrawKey };

describe('the keys of an owed withdrawal', () => {
  it('every one in the source is listed here', () => {
    const found = sources(SRC).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/\b(?:const|function)\s+(\w*(?:owed|withdraw)\w*Key)\b/gi)].map((m) => m[1]));
    expect([...new Set(found)].sort()).toEqual([...Object.keys(DEBTS), ...NOT_A_DEBT].sort());
  });

  it.each(Object.entries(DEBTS))('%s closes the gate for its account and no other, whatever it holds', (_name, key) => {
    for (const value of ['g1', '', '{']) {
      configureHealthReadGate({ kv: { getString: (k) => (k === key('uA') ? value : null) } });
      expect([healthReadAllowed('uA'), healthReadAllowed('uA', 'other'), healthReadAllowed('uB')]).toEqual([false, false, true]);
    }
  });
});

describe('the v3 store and the gate on one disk', () => {
  it('a withdrawal made offline closes the gate at once and in the next run, until the server took it', async () => {
    const local = new FakeLocal();
    configureHealthReadGate({ kv: { getString: (k) => local.getItem(k) } });
    const srv = new FakeServer();
    srv.consent.grantId = 'gA';
    const h = await accountHarness({ srv, local, signedIn: 'uA' });
    expect(healthReadAllowed('uA')).toBe(true);
    const told: boolean[] = [];
    const un = subscribeHealthReadGate(() => told.push(healthReadAllowed('uA')));
    srv.online = false; h.s().setOnline(false);
    expect(await h.s().withdrawConsent()).toBe('pending');
    expect(told).toEqual([false]); // a reader that is running hears of it, and finds the gate closed
    h.s().dispose();

    // Opened again: the server still says "granted" and refuses the withdrawal for now.
    srv.online = true;
    srv.withdrawFails = { status: 503, code: 'UNAVAILABLE' };
    const next = await accountHarness({ srv, local, signedIn: 'uA' });
    await tick();
    expect([srv.consent.grantId, healthReadAllowed('uA')]).toEqual(['gA', false]);
    srv.withdrawFails = null;
    await next.s().flushPending();
    expect([srv.consent.grantId, healthReadAllowed('uA')]).toEqual([null, true]);
    expect(told.at(-1)).toBe(true);
    un();
    next.s().dispose();
  });
});
