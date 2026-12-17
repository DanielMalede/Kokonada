// P5 consent and its withdrawal (DEC-214): a legal surface, never mood-tinted; "לאשר" is the one primary; with a
// grant the screen offers the withdrawal, an erasure dialog with two equal buttons and "אי אפשר לשחזר".
import React from 'react';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { themes } from '../../../../app/theme/pebble';
import { ConsentScreen } from '../ConsentScreen';

describe('P5 consent', () => {
  it('not granted: the sections, one primary "לאשר", and agreeing stores the grant', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    const tx = texts(r.root);
    expect(tx).toContain('לפני שמחברים נתוני גוף');
    for (const s of ['מי אחראי', 'מאיפה', 'מה נקרא', 'מתי', 'למה', 'מי רואה', 'כמה זמן נשמר', 'איך מבטלים']) expect(tx).toContain(s);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, 'לאשר');
    await flush();
    expect(h.s().grantId).toEqual(expect.any(String));
    expect(h.srv.consent.grantId).toBe(h.s().grantId);
  });

  it('never mood-tinted: the pebble stays neutral with taps and body data', async () => {
    const h = await harness({ granted: true });
    h.s().tapPlate({ x: 0.7, y: 0.6 });
    await act(() => h.srv.push('body_state', { v: 3, bodyState: 'active', estimate: true, source: 'ble_strap', sampleAt: null }));
    const r = await h.mount(<ConsentScreen />);
    const peb = r.root.findAll((n) => n.props.testID === 'pebble')[0];
    expect(peb.props.style.backgroundColor).toBe(themes.night.neutral.p);
  });

  it('offline: agreeing says the consent was not saved and nothing is read', async () => {
    const h = await harness();
    h.s().setOnline(false);
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לאשר');
    expect(h.s().grantId).toBeNull();
    expect(texts(r.root)).toContain('ההסכמה לא נשמרה כי אין חיבור. שום דבר לא נקרא ממקורות הגוף.');
  });

  it('granted: the withdrawal dialog — equal buttons, "אי אפשר לשחזר", "להשאיר" keeps it', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לבטל את ההסכמה');
    expect(texts(r.root)).toContain('לבטל את ההסכמה לנתוני בריאות?');
    expect(texts(r.root)).toContain('אי אפשר לשחזר אותם.');
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    await press(r.root, 'להשאיר');
    expect(h.s().grantId).toBe('g0');
    expect(texts(r.root)).not.toContain('לבטל את ההסכמה לנתוני בריאות?');
  });

  it('granted: withdrawing erases on the server and the screen goes back to "not granted"', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לבטל את ההסכמה');
    const go = byTestId(r.root, 'erasure-action').find((b) => b.props.accessibilityLabel === 'לבטל את ההסכמה')!;
    await act(() => go.props.onPress());
    await flush();
    expect(h.srv.consent.grantId).toBeNull();
    expect(h.s().grantId).toBeNull();
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
  });

  it('granted and offline: the dialog says what happens offline', async () => {
    const h = await harness({ granted: true });
    h.s().setOnline(false);
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לבטל את ההסכמה');
    expect(texts(r.root)).toMatch(/אין חיבור כרגע\. הקריאות ממקורות הגוף ייעצרו עכשיו במכשיר/);
  });
});
