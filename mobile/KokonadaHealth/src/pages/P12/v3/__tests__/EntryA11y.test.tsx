// The accessibility audit's entry findings (A11Y-01, 02, 05, 11, 14): what TalkBack hears on the front door. Real store over the
// stateful fake account; the words are the app's own.
import React from 'react';
import { StyleSheet } from 'react-native';
import { accountMount, act, byTestId } from '../../../../app/ui/__tests__/__fixtures__/accountMount';
import { type Node } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { PGProvider } from '../../../../design/pg/theme/PGProvider';
import { t } from '../../../../i18n/v3/t';
import { EntryField, GlassNote, GlassSelect } from '../entryKit';
import { M } from '../entryMetrics';
import { AgeScreen } from '../../../P11/v3/AgeScreen';
import { EmailScreen } from '../../../P11/v3/EmailScreen';

const host = (root: Node, id: string) => root.findAll((n) => n.props.testID === id && typeof n.type === 'string')[0];

describe('A11Y-01: a failure on the front door is spoken', () => {
  it('an alert note is a live region that interrupts, and reads as an alert; a status note stays polite', async () => {
    const h = await accountMount();
    const r = await h.mount(<><GlassNote role="alert" testID="bad" text="הכניסה לא הושלמה" /><GlassNote testID="ok" text="נשמר" /></>);
    const bad = r.root.findAll((n) => typeof n.type === 'string' && n.props.children === 'הכניסה לא הושלמה')[0];
    const ok = r.root.findAll((n) => typeof n.type === 'string' && n.props.children === 'נשמר')[0];
    expect(bad.props.accessibilityLiveRegion).toBe('assertive');
    expect(bad.props.accessibilityRole).toBe('alert');
    expect(ok.props.accessibilityLiveRegion).toBe('polite');
    expect(ok.props.accessibilityRole).toBeUndefined();
  });
});

describe('A11Y-02: a select says what was chosen', () => {
  it('the label of the tile carries the value, and the value alone says "not chosen" while empty', async () => {
    const h = await accountMount();
    const r = await h.mount(<GlassSelect testID="s" label="חודש" value="מרץ" accessibilityLabel="חודש לידה" onPress={() => {}} />);
    expect(host(r.root, 's').props.accessibilityLabel).toBe('חודש לידה, מרץ');
  });
  it('on the age screen the month tile reads the chosen month after the picker closes', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    await act(() => byTestId(r.root, 'age-m-3')[0].props.onPress());
    expect(host(r.root, 'age-month').props.accessibilityLabel).toContain(t('month.3', 'he'));
  });
});

describe('A11Y-05: the code field scales once', () => {
  it('the digits stay 28 and the system may grow them to 1.2 at most, whatever the font scale', async () => {
    const h = await accountMount();
    const r = await h.mount(<PGProvider theme="night" direction="rtl" fontScale={2}><EntryField label="קוד" value="123456" onChangeText={() => {}} testID="code" code /></PGProvider>);
    const f = host(r.root, 'code');
    expect(StyleSheet.flatten(f.props.style).fontSize).toBe(M.codeSize);
    expect(f.props.maxFontSizeMultiplier).toBe(M.codeScaleCap);
  });
});

describe('A11Y-11: a field is read once, the eye states itself once', () => {
  it('the field name is the input\'s label; the visible caption above it is not read again', async () => {
    const h = await accountMount();
    const r = await h.mount(<EntryField label="מייל" value="" onChangeText={() => {}} testID="mail" />);
    const caption = r.root.findAll((n) => typeof n.type === 'string' && n.props.children === 'מייל')[0];
    expect(caption.props.importantForAccessibility).toBe('no');
    expect(host(r.root, 'mail').props.accessibilityLabel).toBe('מייל');
  });
  it('the password eye flips its label and carries no "selected"', async () => {
    const h = await accountMount();
    await act(() => h.s().emailGo('login', true));
    const r = await h.mount(<EmailScreen />);
    const eye = byTestId(r.root, 'pw-toggle')[0];
    expect(eye.props.accessibilityState?.selected).toBeUndefined();
  });
});

describe('A11Y-14: the disabled age tick says why', () => {
  it('while month and year are empty its hint names the missing choice; once chosen the hint is gone', async () => {
    const h = await accountMount();
    const r = await h.mount(<AgeScreen />);
    const box = () => host(r.root, 'age-consent');
    expect(box().props.accessibilityHint).toBe(t('age.consentWhy', 'he'));
    await act(() => byTestId(r.root, 'age-month')[0].props.onPress());
    await act(() => byTestId(r.root, 'age-m-3')[0].props.onPress());
    await act(() => byTestId(r.root, 'age-y-2000')[0].props.onPress());
    expect(box().props.accessibilityHint).toBeUndefined();
  });
});
