// A deletion is finished only when the server said so: by the receipt's state or by S-17 on the socket. Until then the
// phone waits on delpend, after an app kill too. A Google account confirms first and the server decides about the code.
import { accountHarness, FakeLocal } from './__fixtures__/accountHarness';
import { deletionKey } from '../accountKeys';

const tick = async () => { for (let i = 0; i < 6; i += 1) await new Promise((r) => setTimeout(r, 0)); };
const newPhone = (clock: number) => ({ id: 'u1', kind: 'google' as const, email: 'g@example.com', newPhoneUntil: new Date(clock + 3_600_000).toISOString() });

it('S-17 of the person\'s own deletion, before the answer: the account is said deleted, never "deleted elsewhere"', async () => {
  const h = await accountHarness({ signedIn: true });
  h.lock.can = 'ok';
  let answer: () => void = () => undefined;
  const real = h.account.deleteAccount.bind(h.account);
  h.account.deleteAccount = async (p) => { const r = await real(p); await new Promise<void>((res) => { answer = res; }); return r; };
  const going = h.s().deleteAccount();
  await tick();
  expect([h.s().deletion.phase, h.s().session?.id]).toEqual(['busy', 'u1']);
  h.s().endedRemotely('account_deleted');
  await tick();
  expect([h.s().screen, h.s().remote, h.s().endNote]).toEqual(['age', null, { kind: 'deleted' }]);
  answer();
  expect(await going).toBe('done');
  expect(h.outbox.forgotten).toEqual(['u1']);
});

it('an account deleted from elsewhere still says so', async () => {
  const h = await accountHarness({ signedIn: true });
  h.s().endedRemotely('account_deleted');
  expect([h.s().screen, h.s().remote]).toEqual(['remote', { kind: 'deleted' }]);
});

it('the app was killed while the server was still deleting: it opens on the waiting screen, asks, and only then says done', async () => {
  const local = new FakeLocal();
  const h = await accountHarness({ signedIn: true, local });
  h.lock.can = 'ok';
  h.account.deletionCompletes = false;
  expect(await h.s().deleteAccount()).toBe('sent');
  expect(local.disk.has(deletionKey('u1'))).toBe(true);

  const again = await accountHarness({ signedIn: true, local, boot: false });
  again.account.deletion = h.account.deletion;
  await again.s().boot();
  again.s().go('onb'); // the splash ends
  await tick();
  expect([again.s().screen, again.s().deletion.phase, again.s().session?.id]).toEqual(['delpend', 'sent', 'u1']);
  again.s().sessionExpired(); // the server refuses the session of an account it is deleting
  expect(again.s().sheet).toBeNull();
  h.account.deletion!.state = 'done';
  await again.s().checkDeletion();
  expect([again.s().screen, again.s().session, local.disk.has(deletionKey('u1')), again.s().endNote?.kind]).toEqual(['age', null, false, 'deletedOn']);
  again.s().clearEndNote();
  expect(again.s().endNote).toBeNull();
});

it('a Google account on a new phone confirms first; a server that wants no code deletes without one', async () => {
  const h = await accountHarness();
  h.signIn(newPhone(h.account.clock));
  h.lock.can = 'ok';
  expect(await h.s().deleteAccount()).toBe('stepup');
  expect([h.lock.asked.length, h.s().sheet?.kind]).toEqual([1, 'stepup']);
  h.s().cancelStepUp();
  // The server cannot send a mail: it asks for no code (backend stepUp.needed), and the phone does not invent one.
  const real = h.account.deleteAccount.bind(h.account);
  h.account.deleteAccount = async (p) => { h.account.current = { ...h.account.current!, newPhoneUntil: null }; return real(p); };
  expect(await h.s().deleteAccount()).toBe('done');
});

it('a code the server asks for on a phone that is not new is asked for, and one confirmation is enough', async () => {
  const h = await accountHarness({ signedIn: true });
  h.lock.can = 'ok';
  const real = h.account.deleteAccount.bind(h.account);
  h.account.deleteAccount = async (p) => (p.stepUpToken ? real(p) : { ok: false, code: 'STEPUP_REQUIRED' });
  h.s().openSheet({ kind: 'del' });
  expect(await h.s().deleteAccount()).toBe('stepup');
  await h.s().sendStepUpCode();
  expect(await h.s().verifyStepUp(h.account.lastStepUpCode('delete'))).toEqual({ ok: true });
  await tick();
  expect([h.lock.asked.length, h.account.deletion?.state, h.s().screen]).toEqual([1, 'done', 'age']);
});

it('leaving Google\'s window deletes nothing and says nothing failed', async () => {
  const h = await accountHarness({ signedIn: true });
  h.account.deleteAccount = async () => ({ ok: false, code: 'CANCELLED' });
  expect(await h.s().deleteAccount({ reauth: true })).toBe('cancelled');
  expect([h.s().deletion.phase, h.s().session?.id]).toEqual(['idle', 'u1']);
});
