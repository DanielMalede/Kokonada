// MB-777, MB-778, MB-779, MB-782: what an account action answered is never lost: not after the mailed code, not on the screen of a
// deletion that waits, not when the person themselves cancelled the phone's confirmation. The real store over the stateful fakes.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

const DAY = 24 * 3600_000;
const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
type H = Awaited<ReturnType<typeof accountHarness>>;

/** A phone that signed in today: every sensitive action needs the mailed code. */
async function newPhone(kind: 'email' | 'google' = 'email', local = new FakeLocal()) {
  const h = await accountHarness({ emailAccounts: true, local });
  h.signIn({ id: 'u1', kind, email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + DAY).toISOString() });
  return h;
}
const enterCode = async (h: H, action: 'delete' | 'password' | 'email') => { await tick(); return h.s().verifyStepUp(h.account.lastStepUpCode(action)); };

describe('after the mailed code (MB-777)', () => {
  it.each(['google', 'email'] as const)('a deletion the server failed is kept as failed (%s), and the dialog opened again starts clean', async (kind) => {
    const h = await newPhone(kind);
    h.lock.can = 'ok';
    const real = h.account.deleteAccount.bind(h.account);
    h.account.deleteAccount = async (p) => (p.stepUpToken ? { ok: false, code: 'HTTP_500' } : real(p));
    h.s().openSheet({ kind: 'del' });
    expect(await h.s().deleteAccount()).toBe('stepup');
    expect(await enterCode(h, 'delete')).toEqual({ ok: true });
    expect([h.s().sheet, h.s().deletion.phase, h.s().resumed]).toEqual([{ kind: 'del' }, 'failed', { action: 'delete', outcome: 'failed' }]);
    h.s().closeSheet();
    h.s().openSheet({ kind: 'del' });
    expect([h.s().deletion.phase, h.s().resumed]).toEqual(['idle', null]);
  });

  it('the line dropped between the code and the deletion: failed too, and nothing was sent', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'del' });
    await h.s().deleteAccount();
    await tick();
    const real = h.account.stepUpVerify.bind(h.account);
    h.account.stepUpVerify = async (a, c) => { const r = await real(a, c); h.s().setOnline(false); return r; };
    await h.s().verifyStepUp(h.account.lastStepUpCode('delete'));
    expect([h.s().deletion.phase, h.account.calls.includes('deleteAccount')]).toEqual(['failed', false]);
  });

  it('one that worked leaves nothing that says failed', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'del' });
    await h.s().deleteAccount();
    await enterCode(h, 'delete');
    expect([h.s().screen, h.s().deletion.phase]).toEqual(['age', 'idle']);
  });

  it('changing the address: the answer "sent" is there for the sheet to go on to the code', async () => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'emchg' });
    expect(await h.s().requestEmailChange(h.account.password, 'new@example.com')).toBe('stepup');
    await enterCode(h, 'email');
    expect([h.s().sheet, h.s().resumed]).toEqual([{ kind: 'emchg' }, { action: 'email', outcome: 'sent' }]);
  });

  it.each([['not the password', 'a brand new sentence', 'wrong'], ['', 'me is in this sentence', 'weak']] as const)('changing the password: %s, %s is said as "%s"', async (cur, next, said) => {
    const h = await newPhone();
    h.s().openSheet({ kind: 'pwchg' });
    expect(await h.s().changePassword(cur || h.account.password, next)).toBe('stepup');
    await enterCode(h, 'password');
    expect(h.s().resumed).toEqual({ action: 'password', outcome: said });
  });

  it('an action that throws is a failed one, never an unhandled rejection', async () => {
    const h = await newPhone();
    h.s().requestStepUp('password', { kind: 'pwchg' }, async () => { throw new Error('gone'); });
    expect(await enterCode(h, 'password')).toEqual({ ok: true });
    expect(h.s().resumed).toEqual({ action: 'password', outcome: 'failed' });
  });
});

describe('"try now" on a deletion that waits (MB-778)', () => {
  async function queued(local = new FakeLocal()) {
    const h = await accountHarness({ signedIn: 'uA', local });
    h.lock.can = 'ok';
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('queued');
    return { h, local, since: h.s().deletion.since };
  }

  it('each request the server did not carry out counts, answers "failed" and is remembered by the next start', async () => {
    const { h, local, since } = await queued();
    h.s().setOnline(true);
    h.account.deleteAccount = async () => ({ ok: false, code: 'HTTP_503' });
    expect([await h.s().retryDeletion(), h.s().deletion.tries]).toEqual(['failed', 1]);
    expect([await h.s().retryDeletion(), h.s().deletion.tries, h.s().deletion.since, h.s().deletion.phase]).toEqual(['failed', 2, since, 'queued']);
    const again = await accountHarness({ signedIn: 'uA', local });
    await tick();
    expect([again.s().deletion.phase, again.s().deletion.tries, again.s().deletion.since]).toEqual(['queued', 2, since]);
  });

  it('with no connection nothing was sent: "queued" again, and the count stays', async () => {
    const { h } = await queued();
    h.s().setOnline(true);
    h.account.deleteAccount = async () => ({ ok: false, code: 'NETWORK' });
    await h.s().retryDeletion();
    h.s().setOnline(false);
    expect([await h.s().retryDeletion(), h.s().deletion.tries]).toEqual(['queued', 1]);
  });

  it('a try the person cancelled is not one', async () => {
    const { h } = await queued();
    h.s().setOnline(true);
    h.lock.answer = 'cancel';
    expect([await h.s().retryDeletion(), h.s().deletion.tries, h.s().toast?.key]).toEqual(['cancelled', 0, 'del.notConfirmed']);
  });
});

describe('a confirmation the person cancelled is said (MB-782, prototype L909, L970)', () => {
  it.each([true, false])('the phone\'s prompt for the deletion (online: %s): nothing deleted, the dialog stays', async (online) => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    h.lock.answer = 'cancel';
    h.s().setOnline(online);
    h.s().openSheet({ kind: 'del' });
    expect(await h.s().deleteAccount()).toBe('cancelled');
    expect([h.s().toast?.key, h.s().sheet, h.s().deletion.phase, h.outbox.items]).toEqual(['del.notConfirmed', { kind: 'del' }, 'idle', []]);
  });

  it('Google\'s window closed', async () => {
    const h = await accountHarness({ signedIn: true });
    h.account.deleteAccount = async () => ({ ok: false, code: 'CANCELLED' });
    await h.s().deleteAccount({ reauth: true });
    expect(h.s().toast?.key).toBe('del.notConfirmed');
  });

  it('the export', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    h.lock.answer = 'cancel';
    h.s().openSheet({ kind: 'exp' });
    expect(await h.s().exportAll()).toBe('cancelled');
    expect([h.s().toast?.key, h.account.exportsMade]).toEqual(['exp.notConfirmed', 0]);
  });

  it('a confirmation that failed is not called a cancel', async () => {
    const h = await accountHarness({ signedIn: true });
    h.lock.can = 'ok';
    h.lock.answer = 'error';
    expect(await h.s().deleteAccount()).toBe('failed');
    expect(h.s().toast?.key).not.toBe('del.notConfirmed');
  });
});

describe('back from the e-mail screen (MB-779)', () => {
  it('while signed in it is the board; with nobody signed in, the sign-in screen', async () => {
    const h = await newPhone();
    h.s().openEmail({ mode: 'reset' });
    h.s().emailBack();
    expect([h.s().screen, h.s().session?.id]).toEqual(['session', 'u1']);
    const out = await accountHarness({ emailAccounts: true });
    out.s().openEmail({ mode: 'reset' });
    out.s().emailBack();
    expect(out.s().screen).toBe('signin');
  });
});
