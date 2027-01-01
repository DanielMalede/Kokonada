// MB-810: what the e-mail screens say to answers that are about nothing the person typed, and what they let go of.
import React from 'react';
import { accountMount, flushAll, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { EmailScreen } from '../EmailScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);
const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';
const Blank = () => null;
const valueOf = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.props.onChangeText === 'function')[0].props.value;

async function codeStep() {
  const h = await accountMount({ emailAccounts: true });
  h.s().openEmail({ mode: 'signup' });
  const r = await h.mount(<EmailScreen />);
  await typeInto(r.root, he('e.email'), MAIL);
  await typeInto(r.root, he('e.password'), PW);
  await press(r.root, he('e.signup.go'));
  await flushAll();
  return { h, r };
}

it.each([['SERVER', 'e.err.server'], ['UNAVAILABLE', 'e.err.server'], ['NETWORK', 'e.err.offline'], ['RATE_LIMITED', 'e.err.limit']] as const)('a code the server did not judge (%s) is not called dead: it stays, and can be checked again', async (code, said) => {
  const { h, r } = await codeStep();
  const real = h.account.verify.bind(h.account);
  h.account.verify = async () => ({ ok: false, code });
  await typeInto(r.root, he('e.code.label'), h.account.lastCode(MAIL));
  await flushAll();
  expect(texts(r.root)).toContain(he(said));
  expect(texts(r.root)).not.toContain(he('e.code.stale'));
  h.account.verify = real;
  await press(r.root, he('e.code.check'));
  await flushAll();
  expect(h.s().session?.email).toBe(MAIL);
});

it('the form lets go of the password once the code is on its way', async () => {
  const { r } = await codeStep();
  await press(r.root, he('e.fixMail'));
  expect([valueOf(r.root, 'email-field'), valueOf(r.root, 'pw-field')]).toEqual([MAIL, '']);
});

it('a new password that comes too late: the form for a new code, which says why', async () => {
  const h = await accountMount({ emailAccounts: true });
  h.account.users.set(MAIL, { password: PW, verified: true, code: null, sends: 0, failedLogins: 0 });
  h.s().openEmail({ mode: 'reset' });
  const r = await h.mount(<EmailScreen />);
  await typeInto(r.root, he('e.email'), MAIL);
  await press(r.root, he('e.reset.send'));
  await flushAll();
  await typeInto(r.root, he('e.code.label'), h.account.lastCode(MAIL));
  await flushAll();
  h.account.resetConfirm = async () => ({ ok: false, code: 'UNAUTHENTICATED' });
  await typeInto(r.root, he('e.newpw.title'), 'another long sentence here');
  await press(r.root, he('e.newpw.save'));
  await flushAll();
  expect(texts(r.root)).toContain(he('e.code.expired'));
  expect(texts(r.root)).toContain(he('e.reset.send'));
});

describe('the sheets of a signed-in account', () => {
  const inside = async (kind: 'pwchg' | 'emchg') => {
    const h = await accountMount({ emailAccounts: true });
    h.signIn({ id: 'u1', kind: 'email', email: MAIL, newPhoneUntil: null });
    h.s().openSheet({ kind });
    return { h, r: await h.mount(<Blank />) };
  };

  it('"forgot" resets this account\'s password and no other', async () => {
    const { h, r } = await inside('pwchg');
    await press(r.root, he('pwchg.forgot'));
    expect(h.s().emailEntry).toMatchObject({ mode: 'reset', lockEmail: MAIL });
  });

  it.each([['CODE_LOCKED', 'e.code.locked'], ['CODE_EXPIRED', 'e.code.expired'], ['SERVER', 'e.err.server']] as const)('the code of the new address, %s: said as it is, not as a wrong code', async (code, said) => {
    const { h, r } = await inside('emchg');
    await typeInto(r.root, he('emchg.curPw'), h.account.password);
    await typeInto(r.root, he('emchg.new'), 'new@example.com');
    await press(r.root, he('emchg.send'));
    await flushAll();
    h.account.confirmEmailChange = async () => ({ ok: false, code });
    await typeInto(r.root, he('emchg.code'), '123456');
    await press(r.root, he('emchg.go'));
    await flushAll();
    expect(texts(r.root)).toContain(he(said));
    expect(texts(r.root)).not.toContain(he('emchg.err.code'));
    await press(r.root, he('emchg.fix'));
    expect(valueOf(r.root, 'em-current')).toBe(''); // the password did its part
  });
});
