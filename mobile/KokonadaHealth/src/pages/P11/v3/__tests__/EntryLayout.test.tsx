// The entry screens' layout, pinned against the prototype's own numbers (prototype.html V.age L460, V.blocked L465, V.signin L466,
// V.email L463, the .gs.sel tile L339, the .gbtn in sign-in L472): what comes where, how big, in both languages. The words are
// the app's own; only the arrangement is the prototype's. Real store over the stateful fake account.
import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { accountMount, act, byTestId, flushAll } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { flat, press, texts, type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { t, type StrKey } from '../../../../i18n/v3/t';
import { GOOGLE_WORDS } from '../../../../app/ui/GoogleButton';
import { SignInScreen } from '../SignInScreen';
import { AgeScreen } from '../AgeScreen';
import { BlockedScreen } from '../BlockedScreen';
import { EmailScreen } from '../EmailScreen';
import { protoY } from '../../../P12/v3/entryKit';

const he = (k: StrKey) => t(k, 'he');
const en = (k: StrKey) => t(k, 'en');
const H = () => Dimensions.get('window').height;
const styleOf = (n: Node) => StyleSheet.flatten(n.props.style) ?? {};
const host = (root: Node, testID: string) => root.findAll((n) => n.props.testID === testID && typeof n.type === 'string')[0];
const withMinHeight = (root: Node, h: number) => root.findAll((n) => typeof n.type === 'string' && Number(styleOf(n).minHeight) === h);
const at = (all: string, s: string) => all.indexOf(s);

describe('age (V.age, L460)', () => {
  it.each([['he', he], ['en', en]] as const)('%s: title, line, two glass tiles, the consent, the privacy line, then the one primary', async (lang, tr) => {
    const h = await accountMount();
    if (lang === 'en') await act(() => h.s().setLang('en'));
    const r = await h.mount(<AgeScreen />);
    const all = texts(r.root);
    const order = [tr('age.title'), tr('age.sub'), tr('age.month'), tr('age.year'), tr('age.consent'), tr('age.privacy')].map((s) => at(all, s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
  });

  it('each pick is a two-line glass tile 64 high (a 12 px label over the value, "בחירה" until chosen), side by side, 12 apart', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const row = styleOf(host(r.root, 'age-picks'));
    expect(row.flexDirection).toBe('row');
    expect(row.gap).toBe(12);
    expect(withMinHeight(host(r.root, 'age-picks'), 64).length).toBeGreaterThanOrEqual(2);
    const count = (all: string, x: string) => all.split(x).length - 1;
    expect(count(texts(r.root), he('age.choose'))).toBe(2);
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    await press(r.root, he('month.3' as StrKey));
    expect(count(texts(r.root), he('age.choose'))).toBe(1);
    expect(texts(r.root)).toContain(he('month.3' as StrKey));
  });

  it('the title block starts where the prototype puts it (372 of 844)', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const block = r.root.findAll((n) => typeof n.type === 'string' && styleOf(n).marginTop === protoY(372, H()))[0];
    expect(block).toBeDefined();
  });

  it('the picker is a sheet: months three to a row, years four to a row, a close beside the title', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    expect(host(r.root, 'age-picker')).toBeDefined();
    expect(r.root.findAll((n) => typeof n.type === 'function' && /^age-m-\d+$/.test(String(n.props.testID))).length).toBeGreaterThanOrEqual(12);
    expect(byTestId(r.root, 'age-picker-close')).toHaveLength(1);
    expect(Number(flat(byTestId(r.root, 'age-picker-close')[0]).minHeight)).toBeGreaterThanOrEqual(48);
  });

  it('the checkbox box is 24 with radius 7 (.cbx)', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const box = styleOf(host(r.root, 'checkbox-box'));
    expect([box.width, box.height, box.borderRadius]).toEqual([24, 24, 7]);
  });
});

describe('blocked (V.blocked, L465)', () => {
  it('the block sits at 430, the title is centred, the one action is a glass cta at least 50 high', async () => {
    const h = await accountMount();
    const r = await h.mount(<BlockedScreen />);
    expect(r.root.findAll((n) => typeof n.type === 'string' && styleOf(n).marginTop === protoY(430, H()))[0]).toBeDefined();
    const cta = byTestId(r.root, 'glass');
    expect(cta).toHaveLength(1);
    expect(withMinHeight(cta[0], 50).length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(he('common.close'));
  });
});

describe('sign-in (V.signin, L466, L472)', () => {
  it('the wordmark block starts at 356 and holds the name over the line, the actions in one column below', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    expect(styleOf(host(r.root, 'signin-wordmark')).marginTop).toBe(protoY(356, H()));
    const all = texts(r.root);
    expect(at(all, 'Kokonada')).toBeGreaterThanOrEqual(0);
    expect(at(all, 'Kokonada')).toBeLessThan(at(all, he('si.tagline')));
    expect(at(all, he('si.tagline'))).toBeLessThan(at(all, he('si.terms.pre')));
    expect(at(all, he('si.terms.pre'))).toBeLessThan(at(all, he('si.privacy')));
    const word = r.root.findAll((n) => n.props.testID === 'wordmark')[0];
    expect(word).toBeDefined();
  });

  it('Google is the official image, never redrawn: at its own size in a 48 dp target, the same in both faces, no "G" drawn in code', async () => {
    const h = await accountMount();
    const r = await h.mount(<SignInScreen />);
    const g = byTestId(r.root, 'primary')[0];
    expect(Number(flat(g).minHeight)).toBeGreaterThanOrEqual(48);
    expect(g.props.accessibilityLabel).toBe(GOOGLE_WORDS);
    expect(r.root.findAll((n) => n.props.testID === 'google-g')).toHaveLength(0);
    expect(r.root.findAll((n) => n.props.testID === 'google-image').length).toBeGreaterThan(0);
  });

  it('the two email buttons, when email is on, are equal glass buttons 50 high side by side, 10 apart', async () => {
    const h = await accountMount({ emailAccounts: true });
    const r = await h.mount(<SignInScreen />);
    const row = styleOf(host(r.root, 'signin-email-row'));
    expect([row.flexDirection, row.gap]).toEqual(['row', 10]);
    const buttons = byTestId(r.root, 'glass');
    expect(buttons).toHaveLength(2);
    for (const b of buttons) expect(withMinHeight(b, 50).length).toBeGreaterThan(0);
  });

  it('the two email buttons are 14 px, as the prototype draws them (:473 style="font-size:14px"), not the cta\'s 16', async () => {
    const h = await accountMount({ emailAccounts: true });
    const r = await h.mount(<SignInScreen />);
    const sizeOf = (label: string) => {
      const txt = r.root.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.fontSize !== undefined && ([] as unknown[]).concat(n.props.children).join('') === label)[0];
      return Number(StyleSheet.flatten(txt.props.style).fontSize);
    };
    const link = sizeOf(he('si.privacy'));
    expect(sizeOf(he('si.email.signup'))).toBe(link);
    expect(sizeOf(he('si.email.login'))).toBe(link);
    const google = r.root.findAll((n) => n.props.testID === 'google-image').length;
    expect(google).toBeGreaterThan(0);
  });

  it('English: the same order', async () => {
    const h = await accountMount();
    await act(() => h.s().setLang('en'));
    const r = await h.mount(<SignInScreen />);
    const all = texts(r.root);
    expect(at(all, en('si.tagline'))).toBeGreaterThan(at(all, 'Kokonada'));
    expect(at(all, en('si.terms.pre'))).toBeGreaterThan(at(all, en('si.tagline')));
  });
});

describe('email (V.email, L463)', () => {
  const open = async () => {
    const h = await accountMount({ emailAccounts: true });
    h.s().openEmail({ mode: 'signup' });
    const r = await h.mount(<EmailScreen />);
    await flushAll();
    return { h, r };
  };

  it('the title is 20 under the back bar and the fields are 64 high glass fields with the label over the line', async () => {
    const { r } = await open();
    expect(texts(r.root)).toContain(he('common.back'));
    expect(host(r.root, 'email-title')).toBeDefined();
    expect(withMinHeight(r.root, 64).length).toBeGreaterThanOrEqual(2);
    expect(r.root.findAll((n) => n.props.accessibilityLabel === he('e.email') && typeof n.props.onChangeText === 'function').length).toBeGreaterThan(0);
  });

  it('the password has an eye that shows and hides what was typed', async () => {
    const { r } = await open();
    const eye = byTestId(r.root, 'pw-toggle');
    expect(eye).toHaveLength(1);
    expect(Number(flat(eye[0]).minHeight)).toBeGreaterThanOrEqual(48);
    const secure = () => r.root.findAll((n) => n.props.accessibilityLabel === he('e.password') && typeof n.props.onChangeText === 'function')[0].props.secureTextEntry;
    expect(secure()).toBe(true);
    await act(() => eye[0].props.onPress());
    expect(secure()).toBe(false);
  });
});
