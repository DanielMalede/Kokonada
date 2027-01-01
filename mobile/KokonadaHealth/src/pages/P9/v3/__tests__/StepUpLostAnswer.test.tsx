// MB-829: the answer to the mailed code is lost once: the field, its six digits and "confirm" stay under the note, and the same code goes
// through on the next press. Without a code that was sent there is nothing to type, so the note stands alone (prototype L1199).
import React from 'react';
import { accountMount, act, byTestId, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { Field } from '../../../../app/ui/forms';
import { GlassButton, Note } from '../../../../app/ui/primitives';
import { t, type StrKey } from '../../../../i18n/v3/t';

/** The code sheet's confirm button: its words are the act's now, and a sheet under it may use the same ones, so it is found by its own id. */
const confirmCode = (root: any) => act(async () => { byTestId(root, 'stepup-ok')[0].props.onPress(); });

const he = (k: StrKey) => t(k, 'he');

async function onCode() {
  const h = await accountMount({ emailAccounts: true });
  h.signIn({ id: 'u1', kind: 'email', email: 'me@example.com', newPhoneUntil: new Date(h.account.clock + 3_600_000).toISOString() });
  await act(() => { h.s().openSheet({ kind: 'exp' }); h.s().requestStepUp('export', { kind: 'exp' }, async () => 'cancelled'); });
  const r = await h.mount(<></>);
  await flushAll();
  const field = () => r.root.findAllByType(Field).filter((f) => f.props.testID === 'stepup-code');
  const note = () => r.root.findAllByType(Note).some((n) => n.props.testID === 'stepup-send-note');
  return { h, r, field, note };
}

it('a lost answer keeps the field, its digits and "confirm"; the same code is then taken', async () => {
  const { h, r, field, note } = await onCode();
  const code = h.account.lastStepUpCode('export');
  await typeInto(r.root, he('su.code'), code);
  const real = h.account.stepUpVerify.bind(h.account);
  h.account.stepUpVerify = async () => ({ ok: false, code: 'NETWORK' });
  await confirmCode(r.root);
  await flushAll();
  expect([note(), field().length, field()[0]?.props.value]).toEqual([true, 1, code]);
  h.account.stepUpVerify = real;
  await confirmCode(r.root);
  await flushAll();
  expect([h.s().stepUp, h.s().sheet]).toEqual([null, { kind: 'exp' }]);
});

it('a code that was then judged wrong is said by the field alone: the note of the lost answer is gone', async () => {
  const { h, r, note } = await onCode();
  await typeInto(r.root, he('su.code'), '000000');
  const real = h.account.stepUpVerify.bind(h.account);
  h.account.stepUpVerify = async () => ({ ok: false, code: 'NETWORK' });
  await confirmCode(r.root);
  await flushAll();
  h.account.stepUpVerify = real;
  await confirmCode(r.root);
  await flushAll();
  expect([note(), h.s().stepUp?.err !== null, h.s().stepUp?.sendErr]).toEqual([false, true, null]);
});

it('no code was ever sent: the note alone, with no field and no "confirm"', async () => {
  const { h, r, field, note } = await onCode();
  await act(() => { h.store.setState({ stepUp: { ...h.s().stepUp!, sent: false, sendErr: 'offline' } }); });
  expect([note(), field().length, r.root.findAllByType(GlassButton).some((b) => b.props.label === he('su.a.export'))]).toEqual([true, 0, false]);
});
