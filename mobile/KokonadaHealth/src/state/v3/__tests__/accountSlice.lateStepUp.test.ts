// RA-A15: the answer of an identity check that was cancelled keeps no one-use token and moves no sheet.
import { accountHarness } from './__fixtures__/accountHarness';

async function checking() {
  const h = await accountHarness({ signedIn: true });
  let resumed = 0;
  h.s().requestStepUp('export', { kind: 'exp' }, async () => { resumed += 1; });
  await new Promise((r) => setTimeout(r, 0));
  const real = h.account.stepUpVerify.bind(h.account);
  let answer!: () => void;
  h.account.stepUpVerify = async (a, code) => { const r = await real(a, code); await new Promise<void>((d) => { answer = d; }); return r; };
  const out = h.s().verifyStepUp(h.account.lastStepUpCode('export'));
  await new Promise((r) => setTimeout(r, 0));
  return { h, out, answer: () => answer(), resumed: () => resumed };
}

it('cancelled, another sheet opened, then the answer: no token, the sheet stays, nothing resumes', async () => {
  const k = await checking();
  k.h.s().cancelStepUp();
  k.h.s().openSheet({ kind: 'support' });
  k.answer();
  expect(await k.out).toMatchObject({ ok: false });
  expect([k.h.s().stepUpToken, k.h.s().stepUp, k.h.s().sheet, k.resumed()]).toEqual([null, null, { kind: 'support' }, 0]);
});

it('cancelled and asked again for something else: the old answer does not pass the new check', async () => {
  const k = await checking();
  k.h.s().cancelStepUp();
  k.h.s().requestStepUp('delete', { kind: 'del' }, async () => undefined);
  k.answer();
  expect(await k.out).toMatchObject({ ok: false });
  expect([k.h.s().stepUpToken, k.h.s().stepUp?.action, k.h.s().sheet]).toEqual([null, 'delete', { kind: 'stepup', back: { kind: 'del' } }]);
});

it('not cancelled: it goes on as before', async () => {
  const k = await checking();
  k.answer();
  expect(await k.out).toEqual({ ok: true });
  expect([k.h.s().sheet, k.resumed()]).toEqual([{ kind: 'exp' }, 1]);
});
