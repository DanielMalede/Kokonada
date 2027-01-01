// MB-788 (http.md H-69, H-70; prototype L910-911, L1184-1185, L1212-1217): an email account adds Google as a second way in and takes it
// off. The real store over the stateful fake server's rules: a refusal is said on the sheet and changes nothing, a new phone unlocks
// and then takes the mailed code of that one action, and the action goes on by itself after it.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

const DAY = 24 * 3600_000;
const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };

async function onPhone(o: { fresh?: boolean; linked?: boolean; sheet?: 'glinkacct' | 'gunlink' } = {}) {
  const h = await accountHarness({ emailAccounts: true, local: new FakeLocal() });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: o.fresh ? new Date(h.account.clock + DAY).toISOString() : null, googleLinked: !!o.linked });
  if (o.linked) h.account.googleOwners.set('g-1', 'u1');
  const kind = o.sheet ?? (o.linked ? 'gunlink' : 'glinkacct');
  h.s().openSheet({ kind });
  return h;
}

describe('adding Google', () => {
  it('the account says it is linked, the sheet closes and the toast says both ways work', async () => {
    const h = await onPhone();
    const going = h.s().linkGoogle();
    expect(h.s().googleLink).toEqual({ busy: true, err: null });
    expect(await going).toBe('ok');
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key, h.s().googleLink.busy]).toEqual([true, null, 'glink.done', false]);
    h.s().refreshSession();
    expect(h.s().session?.googleLinked).toBe(true);
  });

  it.each([
    ['other', { sub: 'g-1', email: 'else@example.com', verified: true }],
    ['taken', { sub: 'g-taken', email: 'me@example.com', verified: true }],
    ['unverified', { sub: 'g-1', email: 'me@example.com', verified: false }],
    ['cancelled', null],
  ] as const)('%s: the sheet stays and says why, and nothing is linked', async (said, picked) => {
    const h = await onPhone();
    h.account.googleOwners.set('g-taken', 'u2');
    h.account.googlePicked = picked;
    expect(await h.s().linkGoogle()).toBe(said);
    expect([h.s().googleLink, h.s().sheet, h.s().session?.googleLinked]).toEqual([{ busy: false, err: said }, { kind: 'glinkacct' }, false]);
    h.s().openSheet({ kind: 'glinkacct' });
    expect(h.s().googleLink.err).toBeNull(); // L791
  });

  it('Google that did not answer, and a phone that cannot sign, are something on our side', async () => {
    const h = await onPhone();
    h.account.googlePicked = 'failed';
    expect([await h.s().linkGoogle(), h.s().googleLink.err]).toEqual(['failed', 'server']);
    h.account.linkGoogle = async () => ({ ok: false, code: 'CANNOT_SIGN' });
    expect([await h.s().linkGoogle(), h.s().googleLink.err]).toEqual(['failed', 'server']);
    h.account.linkGoogle = async () => { throw new Error('gone'); };
    expect([await h.s().linkGoogle(), h.s().googleLink]).toEqual(['failed', { busy: false, err: 'server' }]);
  });

  it('with no connection Google\'s window is not opened; a line that drops on the way says the same', async () => {
    const h = await onPhone();
    h.s().setOnline(false);
    expect([await h.s().linkGoogle(), h.s().googleLink.err, h.account.windows]).toEqual(['offline', 'offline', 0]);
    h.s().setOnline(true);
    h.account.online = false;
    expect([await h.s().linkGoogle(), h.s().googleLink.err]).toEqual(['offline', 'offline']);
  });

  it('two presses open one window', async () => {
    const h = await onPhone();
    const first = h.s().linkGoogle();
    expect(await h.s().linkGoogle()).toBe('busy');
    await first;
    expect(h.account.windows).toBe(1);
  });

  it('closed while it ran: a link that was made is told, a refusal is not', async () => {
    const h = await onPhone();
    const going = h.s().linkGoogle();
    h.s().closeSheet();
    await going;
    expect([h.s().toast?.key, h.s().session?.googleLinked, h.s().sheet]).toEqual(['glink.done', true, null]);
    const no = await onPhone();
    no.account.googlePicked = null;
    const stopped = no.s().linkGoogle();
    no.s().closeSheet();
    await stopped;
    expect([no.s().toast, no.s().googleLink]).toEqual([null, { busy: false, err: null }]);
  });

  it('Google\'s window is not leaving the app: the Kokonada lock does not close over it', async () => {
    const h = await onPhone();
    h.lock.can = 'ok';
    await h.s().toggleAppLock();
    h.s().setLockAfter('now');
    expect(h.s().appLock.on).toBe(true);
    h.s().openSheet({ kind: 'glinkacct' });
    const real = h.account.linkGoogle.bind(h.account);
    h.account.linkGoogle = async (p) => { h.fg.leave(); h.fg.back(); return real(p); };
    await h.s().linkGoogle();
    expect(h.s().locked).toBe(false);
  });
});

describe('on a new phone (L1212-1217)', () => {
  it('the phone\'s unlock, then the code, then it goes on by itself', async () => {
    const h = await onPhone({ fresh: true });
    h.lock.can = 'ok';
    expect(await h.s().linkGoogle()).toBe('stepup');
    expect([h.lock.asked.length, h.account.windows, h.s().sheet]).toEqual([1, 0, { kind: 'stepup', back: { kind: 'glinkacct' } }]);
    await tick();
    expect(await h.s().verifyStepUp(h.account.lastStepUpCode('google_link'))).toEqual({ ok: true });
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key, h.s().stepUpToken]).toEqual([true, null, 'glink.done', null]);
    expect(h.lock.asked).toHaveLength(1);
  });

  it.each(['cancel', 'error'] as const)('an unlock that ends in "%s" sends no code and says nothing changed', async (answer) => {
    const h = await onPhone({ fresh: true });
    h.lock.can = 'ok';
    h.lock.answer = answer;
    expect(await h.s().linkGoogle()).toBe('cancelled');
    expect([h.s().toast?.key, h.s().sheet, h.account.calls.includes('stepUpCode')]).toEqual(['su.nothing', { kind: 'glinkacct' }, false]);
  });

  it('a phone with no screen lock goes straight to the code', async () => {
    const h = await onPhone({ fresh: true });
    h.lock.can = 'no_device_lock';
    expect(await h.s().linkGoogle()).toBe('stepup');
  });

  it('a window closed after the code: the next press asks for no second code', async () => {
    const h = await onPhone({ fresh: true });
    await h.s().linkGoogle();
    await tick();
    h.account.googlePicked = null;
    await h.s().verifyStepUp(h.account.lastStepUpCode('google_link'));
    expect([h.s().googleLink.err, h.s().sheet, h.s().stepUpToken]).toEqual(['cancelled', { kind: 'glinkacct' }, null]);
    h.account.googlePicked = { sub: 'g-1', email: 'me@example.com', verified: true };
    expect(await h.s().linkGoogle()).toBe('ok');
    expect(h.account.calls.filter((c) => c === 'stepUpCode')).toHaveLength(1);
  });

  it('a refusal after the code spent it: the next press asks for a new one', async () => {
    const h = await onPhone({ fresh: true });
    await h.s().linkGoogle();
    await tick();
    h.account.googlePicked = { sub: 'g-1', email: 'else@example.com', verified: true };
    await h.s().verifyStepUp(h.account.lastStepUpCode('google_link'));
    expect(h.s().googleLink.err).toBe('other');
    expect(await h.s().linkGoogle()).toBe('stepup');
  });

  it('a phone the server calls new though this one does not know it asks for the code', async () => {
    const h = await onPhone();
    h.account.current = { ...h.account.current!, newPhoneUntil: new Date(h.account.clock + DAY).toISOString() };
    expect(await h.s().linkGoogle()).toBe('stepup');
    expect(h.s().sheet).toEqual({ kind: 'stepup', back: { kind: 'glinkacct' } });
  });
});

describe('taking Google off', () => {
  it('the account says so, the dialog closes and the toast says it', async () => {
    const h = await onPhone({ linked: true });
    expect(await h.s().unlinkGoogle()).toBe('ok');
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key, h.account.googleOwners.size]).toEqual([false, null, 'gunlink.done', 0]);
  });

  it.each([['the phone is offline', true], ['the server does not answer', false]])('%s: the dialog closes, still linked, and it says so', async (_n, phoneOff) => {
    const h = await onPhone({ linked: true });
    if (phoneOff) h.s().setOnline(false); else h.account.online = false;
    expect(await h.s().unlinkGoogle()).toBe('offline');
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key, h.s().googleLink.busy]).toEqual([true, null, 'gunlink.offline', false]);
  });

  // SEC-BP-18: the answer is a new session, so the server refuses a session that is bound to no phone, as at H-42.
  it('a session of no phone: still linked, and the person is told to sign in again', async () => {
    const h = await onPhone({ linked: true });
    h.account.unlinkGoogle = async () => ({ ok: false, code: 'CONFLICT' });
    expect(await h.s().unlinkGoogle()).toBe('failed');
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key]).toEqual([true, null, 'expired.title']);
  });

  it('on a new phone it takes its own code, and goes on by itself', async () => {
    const h = await onPhone({ linked: true, fresh: true });
    h.lock.can = 'ok';
    expect(await h.s().unlinkGoogle()).toBe('stepup');
    await tick();
    await h.s().verifyStepUp(h.account.lastStepUpCode('google_unlink'));
    expect([h.s().session?.googleLinked, h.s().sheet, h.s().toast?.key]).toEqual([false, null, 'gunlink.done']);
  });
});

it('a Google account, or email accounts that are off, link nothing and ask nothing', async () => {
  const h = await accountHarness({ emailAccounts: true, signedIn: true });
  expect([await h.s().linkGoogle(), await h.s().unlinkGoogle(), h.account.windows]).toEqual(['failed', 'failed', 0]);
  const off = await accountHarness({});
  off.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
  expect([await off.s().linkGoogle(), await off.s().unlinkGoogle(), off.account.windows]).toEqual(['failed', 'failed', 0]);
});
