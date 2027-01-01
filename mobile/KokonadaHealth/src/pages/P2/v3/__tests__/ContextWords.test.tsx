// The context sheet's own words (prototype SH.context :637, DEC-215): with the health-data consent, a field of up to 500
// characters that the store keeps on this phone only, encrypted, and never sends; without it, a tile that says why the field is
// closed and opens the consent. The words are the store's (ownWords, setOwnWords); the sheet only shows and hands them back.
import React from 'react';
import { TextInput } from 'react-native';
import { act, texts } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ContextSheet } from '../BoardSheets';

const input = (root: any) => root.findAllByType(TextInput).filter((n: any) => n.props.testID === 'context-words');

describe('with the consent: the field of one\'s own words', () => {
  it('500 characters at most, the prototype\'s label, hint and line, and the count', async () => {
    const h = await harness({ granted: true });
    expect(h.s().grantId).toBeTruthy();
    h.s().setOwnWords('אחרי יום ארוך');
    h.s().openSheet({ kind: 'context' } as never);
    const r = await h.mount(<ContextSheet />);
    const f = input(r.root);
    expect(f).toHaveLength(1);
    expect(f[0].props).toMatchObject({ maxLength: 500, multiline: true, accessibilityLabel: 'במילים שלך', placeholder: 'למשל: אחרי יום ארוך', value: 'אחרי יום ארוך' });
    const all = texts(r.root);
    expect(all).toContain('נשמר רק בטלפון הזה, מוצפן, 30 יום. לא עולה לשרת ולא משנה את המוזיקה.');
    expect(all).toContain('13/500');
  });
  it('typing goes to the store, and the count follows', async () => {
    const h = await harness({ granted: true });
    h.s().openSheet({ kind: 'context' } as never);
    const r = await h.mount(<ContextSheet />);
    await act(() => input(r.root)[0].props.onChangeText('ים'));
    expect(h.s().ownWords.read()).toBe('ים');
    expect(input(r.root)[0].props.value).toBe('ים');
    expect(texts(r.root)).toContain('2/500');
  });
});

describe('without the consent: no field, the tile that opens the consent', () => {
  it('says why, and "לקריאה ולאישור" opens the consent from the board', async () => {
    const h = await harness();
    expect(h.s().grantId).toBeFalsy();
    h.s().openSheet({ kind: 'context' } as never);
    const r = await h.mount(<ContextSheet />);
    expect(input(r.root)).toHaveLength(0);
    expect(texts(r.root)).toContain('כתיבה במילים שלך נפתחת אחרי ההסכמה לנתוני בריאות, כי מילים יכולות לספר על הבריאות.');
    const link = r.root.findAll((n: any) => n.props.accessibilityLabel === 'לקריאה ולאישור' && typeof n.props.onPress === 'function');
    expect(link.length).toBeGreaterThan(0);
    await act(() => link[0].props.onPress());
    expect({ screen: h.s().screen, from: h.s().consentFrom }).toEqual({ screen: 'consent', from: 'session' });
  });
});
