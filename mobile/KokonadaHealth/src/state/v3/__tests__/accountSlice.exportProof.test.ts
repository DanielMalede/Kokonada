// SP-10 (MB-594): the export that waits on the phone is health data, so saving or sharing it asks who is holding the phone
// when the last proof is older than five minutes or was given in an earlier run of the app.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { EXPORT_PROOF_MS } from '../accountSlice';

const MIN = 60_000;
const EMAIL = { id: 'u1', kind: 'email' as const, email: 'me@example.com', newPhoneUntil: null };
type H = Awaited<ReturnType<typeof accountHarness>>;
/** Time passes on both of the phone's clocks. */
const pass = (h: H, ms: number) => { h.account.clock += ms; h.lock.clock += ms; };

async function made(lock: H['lock']['can'] = 'ok', email = false) {
  const h = await accountHarness({ signedIn: true, emailAccounts: true, local: new FakeLocal() });
  if (email) h.signIn(EMAIL);
  h.lock.can = lock;
  h.s().openSheet({ kind: 'exp' });
  if (lock === 'ok') expect(await h.s().exportAll()).toBe('ready');
  else {
    expect(await h.s().exportAll()).toBe('reauth_needed');
    h.s().openSheet({ kind: 'expauth', then: 'export' });
    expect(await h.s().exportAll(email ? { password: h.account.password } : { reauth: true })).toBe('ready');
  }
  h.lock.asked = [];
  h.account.calls = [];
  return h;
}
const went = (h: H) => [h.phone.exportSaved.length, h.phone.exportShared.length];
const out = { save: (h: H) => h.s().saveExport(), share: (h: H) => h.s().shareExport() };

describe.each(['save', 'share'] as const)('%s', (how) => {
  const one = how === 'save' ? [1, 0] : [0, 1];

  it('right after the file was made asks nothing more', async () => {
    const h = await made();
    pass(h, EXPORT_PROOF_MS - 1);
    expect(await out[how](h)).toBe('ok');
    expect([h.lock.asked, went(h)]).toEqual([[], one]);
  });

  it('five minutes later the phone asks once, and that answer holds for the next five', async () => {
    const h = await made();
    pass(h, EXPORT_PROOF_MS);
    expect(await out[how](h)).toBe('ok');
    expect(h.lock.asked).toEqual([expect.objectContaining({ title: 'אישור ייצוא נתוני בריאות' })]);
    expect(went(h)).toEqual(one);
    pass(h, 4 * MIN);
    expect(await h.s().shareExport()).toBe('ok');
    expect(h.lock.asked).toHaveLength(1);
  });

  it('a cancel does nothing and the file still waits', async () => {
    const h = await made();
    pass(h, 10 * MIN);
    h.lock.answer = 'cancel';
    const before = h.s().toast;
    expect(await out[how](h)).toBe('cancelled');
    expect([went(h), h.s().exportView.phase, h.s().sheet, h.s().toast]).toEqual([[0, 0], 'ready', { kind: 'exp' }, before]);
    h.lock.answer = 'ok';
    expect(await out[how](h)).toBe('ok');
    expect(h.lock.asked).toHaveLength(2);
  });

  it('a confirmation that failed is said, and the file still waits', async () => {
    const h = await made();
    pass(h, 10 * MIN);
    h.lock.answer = 'error';
    expect(await out[how](h)).toBe('cancelled');
    expect([went(h), h.s().exportView.phase, h.s().toast?.key]).toEqual([[0, 0], 'ready', 'bio.failed']);
  });

  it('on a phone with no screen lock the password dialog opens; a wrong password sends nothing, the right one goes on', async () => {
    const h = await made('none_enrolled', true);
    pass(h, 10 * MIN);
    expect(await out[how](h)).toBe('cancelled');
    expect([went(h), h.s().sheet]).toEqual([[0, 0], { kind: 'expauth', then: 'export' }]);
    expect(await h.s().exportAll({ password: 'not it at all' })).toBe('wrong_password');
    expect([went(h), h.s().sheet?.kind, h.s().exportView.phase]).toEqual([[0, 0], 'expauth', 'ready']);
    expect(await h.s().exportAll({ password: h.account.password })).toBe('ready');
    expect([went(h), h.account.exportsMade]).toEqual([one, 1]); // the waiting file, not a new one
    expect(h.s().sheet).toEqual(how === 'save' ? null : { kind: 'exp' });
    expect(await h.s().shareExport()).toBe('ok');
  });
});

it('a clock that was set back does not make an old proof new', async () => {
  const h = await made();
  h.lock.clock += 60 * MIN;
  h.account.clock -= 10 * MIN;
  await h.s().shareExport();
  expect(h.lock.asked).toHaveLength(1);

  // The wall clock alone was put back to the minute of the proof: the phone's running clock still says an hour.
  const same = await made();
  same.lock.clock += 60 * MIN;
  await same.s().shareExport();
  expect(same.lock.asked).toHaveLength(1);
});

it('a Google account on a phone with no screen lock is asked in Google\'s window; a cancel or another account shares nothing', async () => {
  const h = await made('none_enrolled');
  pass(h, 10 * MIN);
  expect(await h.s().shareExport()).toBe('cancelled');
  h.account.googleConfirm = 'CANCELLED';
  expect(await h.s().exportAll({ reauth: true })).toBe('cancelled');
  h.account.googleConfirm = 'WRONG_ACCOUNT';
  expect(await h.s().exportAll({ reauth: true })).toBe('cancelled');
  expect([went(h), h.s().toast?.key, h.s().exportView.phase]).toEqual([[0, 0], 'bio.failed', 'ready']);
  h.account.googleConfirm = 'ok';
  expect(await h.s().exportAll({ reauth: true })).toBe('ready');
  expect([went(h), h.account.exportsMade]).toEqual([[0, 1], 1]);
});

it('with no screen lock and no connection it says so, and the file still waits', async () => {
  const h = await made('none_enrolled', true);
  pass(h, 10 * MIN);
  h.s().setOnline(false);
  expect(await h.s().saveExport()).toBe('cancelled');
  expect([h.s().toast?.key, h.s().sheet, h.s().exportView.phase]).toEqual(['notme.offline', { kind: 'exp' }, 'ready']);
  // The connection drops while the dialog is open.
  h.s().setOnline(true);
  await h.s().saveExport();
  h.s().setOnline(false);
  expect(await h.s().exportAll({ password: h.account.password })).toBe('cancelled');
  expect([went(h), h.s().exportView.phase]).toEqual([[0, 0], 'ready']);
});

it('a dialog that was closed is not remembered: the next export is a new one', async () => {
  const h = await made('none_enrolled', true);
  pass(h, 10 * MIN);
  await h.s().shareExport();
  h.s().closeSheet();
  expect(await h.s().exportAll()).toBe('reauth_needed'); // "a copy of my data", from another row
  h.s().openSheet({ kind: 'expauth', then: 'export' });
  expect(await h.s().exportAll({ password: h.account.password })).toBe('ready');
  expect([went(h), h.account.exportsMade]).toEqual([[0, 0], 2]);
});

it('the person who is signed out while the phone asks sends nothing', async () => {
  const h = await made();
  pass(h, 10 * MIN);
  h.lock.whileAsking = () => { h.s().endedRemotely('signed_out_everywhere'); };
  expect(await h.s().shareExport()).toBe('cancelled');
  expect([went(h), h.s().exportView.phase]).toEqual([[0, 0], 'idle']);
});

it('a file whose 24 hours end while the phone asks is gone', async () => {
  const h = await made();
  pass(h, 24 * 60 * MIN - 1);
  h.lock.whileAsking = () => { h.account.clock += 1; };
  expect(await h.s().shareExport()).toBe('gone');
  expect([went(h), h.s().exportView.phase]).toEqual([[0, 0], 'idle']);
});

it('what the phone answers after the dialog is said, since the sheet that would say it was not open', async () => {
  const h = await made('none_enrolled', true);
  pass(h, 10 * MIN);
  await h.s().saveExport();
  h.phone.exportAnswer = 'failed';
  expect(await h.s().exportAll({ password: h.account.password })).toBe('ready');
  expect([h.s().toast?.key, h.s().sheet, h.s().exportView.phase]).toEqual(['exp.saveFailed', { kind: 'exp' }, 'ready']);
});
