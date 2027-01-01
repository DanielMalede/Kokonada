// MB-805: an account action whose request, or whose keeping of the answer, throws never leaves its busy phase on, and never keeps
// a one-use token that was already handed to the server.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';

const boom = (): never => { throw new Error('gone'); };
const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
async function known(opts: { emailAccounts?: boolean } = {}) {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: 'uA', local, ...opts });
  h.lock.can = 'ok';
  return { h, local };
}
async function onCodeSheet() {
  const h = await accountHarness({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3600_000).toISOString() });
  h.s().openSheet({ kind: 'pwchg' });
  await h.s().changePassword(h.account.password, 'a brand new sentence');
  await tick();
  return h;
}

describe('the export', () => {
  it.each([['at once', () => boom()], ['later', async () => boom()]] as const)('the request throws %s: failed, and it can be tried again', async (_l, how) => {
    const { h } = await known();
    const real = h.account.exportData.bind(h.account);
    h.account.exportData = how;
    expect([await h.s().exportAll(), h.s().exportView.phase]).toEqual(['failed', 'failed']);
    h.account.exportData = real;
    expect([await h.s().exportAll(), h.s().exportView.phase]).toEqual(['ready', 'ready']);
  });

  it('the copy is made and the phone cannot write down that it waits: it is ready all the same', async () => {
    const { h, local } = await known();
    local.setItem = boom;
    expect([await h.s().exportAll(), h.s().exportView.phase]).toEqual(['ready', 'ready']);
  });
});

describe('the deletion', () => {
  it('the server accepted it and the receipt cannot be kept: it goes on to the end, never "nothing was deleted"', async () => {
    const { h, local } = await known();
    local.setItem = boom;
    expect(await h.s().deleteAccount()).toBe('done');
    expect([h.s().screen, h.s().deletion.phase]).toEqual(['age', 'idle']);
  });

  it('one that waits: "try now" with a store that cannot be written still ends', async () => {
    const { h, local } = await known();
    h.s().setOnline(false);
    expect(await h.s().deleteAccount()).toBe('queued');
    h.s().setOnline(true);
    local.setItem = boom;
    h.account.deleteAccount = async () => ({ ok: false, code: 'NETWORK' });
    expect([await h.s().retryDeletion(), h.s().deletion.phase]).toEqual(['failed', 'queued']);
  });
});

describe('the mailed code', () => {
  it('sending it throws: said as the server not answering', async () => {
    const h = await onCodeSheet();
    h.account.stepUpCode = async () => boom();
    await h.s().sendStepUpCode();
    expect(h.s().stepUp).toMatchObject({ sendErr: 'server', busy: false });
  });

  it('checking it throws: the button is back, and nobody is told of wrong tries they did not make', async () => {
    const h = await onCodeSheet();
    h.account.stepUpVerify = async () => boom();
    expect(await h.s().verifyStepUp('123456')).toMatchObject({ ok: false });
    expect(h.s().stepUp).toMatchObject({ busy: false, sendErr: 'server', err: null });
  });

  it('the line drops while it is checked: said as offline', async () => {
    const h = await onCodeSheet();
    h.account.online = false;
    await h.s().verifyStepUp('123456');
    expect(h.s().stepUp).toMatchObject({ busy: false, sendErr: 'offline', err: null });
  });
});

describe('the password and the address', () => {
  it.each(['changePassword', 'requestEmailChange'] as const)('%s throws: failed, and the used code is not kept', async (call) => {
    const { h } = await known({ emailAccounts: true });
    h.signIn({ id: 'uA', kind: 'email', email: 'me@example.com', newPhoneUntil: null });
    h.store.setState({ stepUpToken: 'used' });
    h.account[call] = async () => boom();
    const out = call === 'changePassword' ? h.s().changePassword('current', 'a brand new sentence') : h.s().requestEmailChange('current', 'new@example.com');
    expect([await out, h.s().stepUpToken]).toEqual(['failed', null]);
  });

  it('the code of the new address: failed, not a rejection', async () => {
    const { h } = await known({ emailAccounts: true });
    h.account.confirmEmailChange = async () => boom();
    expect(await h.s().confirmEmailChange('123456')).toBe('failed');
  });
});
