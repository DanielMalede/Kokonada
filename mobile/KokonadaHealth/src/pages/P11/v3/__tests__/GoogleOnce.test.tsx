// UI-987: two taps on Google's button inside one frame open one account picker; a sign-in that throws says so and the button
// stops being busy.
import React from 'react';
import { accountMount, act } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t } from '../../../../i18n/v3/t';
import { SignInScreen } from '../SignInScreen';

const google = (root: any) => root.findAll((n: any) => n.props.testID === 'primary' && typeof n.props.accessibilityState === 'object' && typeof n.type !== 'string')[0];

describe('Google sign-in: one at a time', () => {
  it('two taps in one frame ask once', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    await press(r.root, t('si.terms.check', 'he'));
    const sign = jest.spyOn(h.s(), 'signInGoogle').mockImplementation(() => new Promise<never>(() => undefined));
    const b = google(r.root);
    await act(async () => { b.props.onPress(); b.props.onPress(); });
    expect(sign).toHaveBeenCalledTimes(1);
  });
  it('a sign-in that throws tells the person and the button is not busy', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    await press(r.root, t('si.terms.check', 'he'));
    jest.spyOn(h.s(), 'signInGoogle').mockRejectedValue(new Error('x'));
    await act(async () => { google(r.root).props.onPress(); });
    expect(texts(r.root)).toContain(t('si.err.generic', 'he'));
    expect(google(r.root).props.accessibilityState.busy).toBe(false);
  });
});
