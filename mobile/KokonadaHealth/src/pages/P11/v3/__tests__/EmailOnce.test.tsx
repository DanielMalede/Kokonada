// UI-993: two taps on the sign-up button inside one frame send one sign-up; a request that throws says the server failed and the
// form comes back.
import React from 'react';
import { accountMount, act, typeInto } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PrimaryButton } from '../../../../app/ui/primitives';
import { t } from '../../../../i18n/v3/t';
import { clearSignupSecret } from '../../../../state/v3/signupSecret';
import { EmailScreen } from '../EmailScreen';

const MAIL = 'dana@example.com';
const PW = 'a long sentence to recall';

async function signupForm(spy: (h: Awaited<ReturnType<typeof accountMount>>) => jest.SpyInstance) {
  const h = await accountMount({ emailAccounts: true });
  h.s().openEmail({ mode: 'signup' });
  const sp = spy(h);
  const r = await h.mount(<EmailScreen />);
  await typeInto(r.root, t('e.email', 'he'), MAIL);
  await typeInto(r.root, t('e.password', 'he'), PW);
  return { h, r, sp };
}

describe('email: one request per frame', () => {
  beforeEach(() => clearSignupSecret());
  it('two taps in one frame sign up once', async () => {
    const { r, sp } = await signupForm((h) => jest.spyOn(h.s(), 'emailSignup').mockImplementation(() => new Promise<never>(() => undefined)));
    const b = r.root.findAllByType(PrimaryButton)[0];
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(sp).toHaveBeenCalledTimes(1);
  });
  it('a sign-up that throws says the server failed and the button is back', async () => {
    const { r } = await signupForm((h) => jest.spyOn(h.s(), 'emailSignup').mockRejectedValue(new Error('x')));
    await act(async () => { r.root.findAllByType(PrimaryButton)[0].props.onPress(); });
    expect(texts(r.root)).toContain(t('e.err.server', 'he'));
    expect(r.root.findAllByType(PrimaryButton)).toHaveLength(1);
  });
});
