// P11 sign-in, the age check and the dead end. Real store over the stateful fake account: the screens render from what
// the store holds, never from a stubbed result.
import React from 'react';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { button, press, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { GOOGLE_WORDS } from '../../../../app/ui/GoogleButton';
import { SignInScreen } from '../SignInScreen';
import { AgeScreen } from '../AgeScreen';
import { BlockedScreen } from '../BlockedScreen';

const he = (k: StrKey, v?: Record<string, string | number>) => t(k, 'he', v);

describe('P11 sign-in', () => {
  it('Google is the one primary; the email buttons are not drawn while email accounts are off', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    // Google's own image is the button (assets/brand/google): its words are on the image, and its accessible name is those words (UI-1138).
    expect(byTestId(r.root, 'primary')[0].props.accessibilityLabel).toBe(GOOGLE_WORDS);
    expect(r.root.findAll((n) => n.props.testID === 'google-image').length).toBeGreaterThan(0);
    expect(texts(r.root)).not.toContain(he('si.email.signup'));
    expect(texts(r.root)).not.toContain(he('si.email.login'));
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
  });

  it('with the flag on the two email buttons are drawn and the terms box is asked for first', async () => {
    const h = await accountMount({ emailAccounts: true });
    const r = await h.mount(<SignInScreen />);
    await press(r.root, he('si.email.signup'));
    expect(texts(r.root)).toContain(he('si.terms.nagSignup'));
    expect(h.s().screen).not.toBe('email');
    await press(r.root, he('si.terms.check'));
    await press(r.root, he('si.email.signup'));
    expect(h.s().screen).toBe('email');
  });

  it('Google without the terms box: a nag, and the account is never asked', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    await press(r.root, GOOGLE_WORDS);
    expect(texts(r.root)).toContain(he('si.terms.nagLogin'));
    expect(h.account.calls).not.toContain('google');
    expect(h.s().session).toBeNull();
  });

  it('Google with the terms box: the session is stored and the app moves on', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    await press(r.root, he('si.terms.check'));
    await press(r.root, GOOGLE_WORDS);
    await flushAll();
    expect(h.s().session?.email).toBe('g@example.com');
    expect(h.s().screen).not.toBe('signin');
  });

  it('a cancelled Google picker is a calm line, not an error state, and the person can try again', async () => {
    const h = await accountMount();
    h.account.googleNext = { type: 'cancelled' };
    const r = await h.mount(<SignInScreen />);
    await press(r.root, he('si.terms.check'));
    await press(r.root, GOOGLE_WORDS);
    await flushAll();
    expect(texts(r.root)).toContain(he('si.err.cancel'));
    expect(h.s().session).toBeNull();
    expect(button(r.root, GOOGLE_WORDS).props.disabled).toBeFalsy();
  });

  it('offline: the entry banner is shown and the failure reads as "no connection"', async () => {
    const h = await accountMount();
    h.account.online = false;
    const r = await h.mount(<SignInScreen />);
    await press(r.root, he('si.terms.check'));
    await press(r.root, GOOGLE_WORDS);
    await flushAll();
    expect(texts(r.root)).toContain(he('si.err.offline'));
  });

  it('the terms link opens the terms document and the privacy link the policy', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    await act(() => byTestId(r.root, 'terms-link')[0].props.onPress());
    expect(h.s().screen).toBe('doc');
    expect(h.s().doc.id).toBe('terms');
    h.s().go('signin');
    await press(r.root, he('si.privacy'));
    expect(h.s().doc.id).toBe('privacy');
  });
});

describe('P11 age', () => {
  const pick = async (r: Awaited<ReturnType<Awaited<ReturnType<typeof accountMount>>['mount']>>, month: number, year: number) => {
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    await press(r.root, he(`month.${month}` as StrKey));
    await act(() => byTestId(r.root, 'age-year')[0].props.onPress());
    await press(r.root, String(year));
  };

  it('the continue button stays off until a month, a year and the consent are given', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    expect(button(r.root, he('common.continue')).props.disabled).toBe(true);
    await pick(r, 1, 2000);
    expect(button(r.root, he('common.continue')).props.disabled).toBe(true);
    await press(r.root, he('age.consent'));
    expect(button(r.root, he('common.continue')).props.disabled).toBeFalsy();
  });

  it('an adult goes on to sign-in and the birth date is nowhere in the store', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await pick(r, 3, 1990);
    await press(r.root, he('age.consent'));
    await press(r.root, he('common.continue'));
    expect(h.s().screen).toBe('signin');
    expect(h.s().minor).toBe(false);
    expect(JSON.stringify(h.s())).not.toContain('1990');
  });

  it('16-17 is a minor: the consent line names the month they turn 18 and sign-in shows the parent line', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const y = h.s().ageBounds().max - 16;
    await pick(r, 1, y);
    expect(texts(r.root)).toContain(he('age.consent18'));
    await press(r.root, he('age.consent18'));
    await press(r.root, he('common.continue'));
    expect(h.s().minor).toBe(true);
    const r2 = await h.mount(<SignInScreen />);
    expect(texts(r2.root)).toContain(he('si.terms.parent'));
  });

  it('under 16 goes to the dead end, with no account call and no date kept', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const y = h.s().ageBounds().max - 10;
    await pick(r, 6, y);
    await press(r.root, he('age.consent'));
    await press(r.root, he('common.continue'));
    expect(h.s().screen).toBe('blocked');
    expect(h.account.calls).toEqual([]);
    expect(JSON.stringify(h.s())).not.toContain(String(y));
  });

  it('the dead end says the app is not open for them and offers the exit, never a way round', async () => {
    const h = await accountMount();
    const r = await h.mount(<BlockedScreen />);
    expect(texts(r.root)).toContain(he('blocked.title'));
    // The prototype's one action is the glass cta (L465: `cta gs`), not the ivory primary.
    expect(byTestId(r.root, 'glass')).toHaveLength(1);
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
  });
});

// Prototype L460: after an account has ended the age screen opens with a note above its title ("יצאת מהחשבון…", "החשבון נמחק.",
// "החשבון נמחק ב־[תאריך]…"), and the block starts at 300 instead of 372. The store carries it as `endNote` (requests.md, to state).
describe('P11 age: the note of an account that ended', () => {
  it('says nothing when the store holds no end note', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'age-end-note')).toHaveLength(0);
  });

  it.each([
    [{ kind: 'out' }, he('age.end.out')],
    [{ kind: 'deleted' }, he('age.end.deleted')],
    [{ kind: 'deletedOn', at: '3 בינואר' }, he('age.end.deletedOn', { at: '3 בינואר' })],
  ])('draws %j above the title', async (note, words) => {
    const h = await accountMount();
    h.store.setState({ endNote: note } as never);
    const r = await h.mount(<AgeScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'age-end-note').length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(words);
    const all = texts(r.root);
    expect(all.indexOf(words)).toBeLessThan(all.indexOf(he('age.title')));
  });
});
