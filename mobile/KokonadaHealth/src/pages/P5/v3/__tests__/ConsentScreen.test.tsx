// P5 consent and its withdrawal (DEC-214): a legal surface, never mood-tinted; "לאשר" and "לא, תודה" are two equal buttons
// in one row (designer review of #378, must-fix 5: R-04's equal prominence for a consent choice); with a
// grant the screen offers the withdrawal, an erasure dialog with two equal buttons and "אי אפשר לשחזר".
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { act, press, texts, byTestId, fallen } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { ConsentScreen } from '../ConsentScreen';
import { t } from '../../../../i18n/v3/t';
import { M } from '../../../P12/v3/entryMetrics';
import { isNeutralScreen } from '../../../../design/pg/surface/screens';
import { surfaceScreenOf } from '../../../../navigation/v3/surface';

describe('P5 consent', () => {
  it('not granted: the sections, "לאשר" and "לא, תודה" equal, and agreeing stores the grant', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    const tx = texts(r.root);
    expect(tx).toContain('לפני שמחברים נתוני גוף');
    for (const s of ['מי אחראי', 'מאיפה', 'מה נקרא', 'מתי', 'למה', 'מי רואה', 'כמה זמן נשמר', 'איך מבטלים']) expect(tx).toContain(s);
    // The prototype puts the refusal first (L515: consentNo, consentYes): 'לא, תודה' then 'לאשר', two equal glass buttons.
    expect(byTestId(r.root, 'primary')).toHaveLength(0);
    const choices = byTestId(r.root, 'consent-choice');
    expect(choices.map((c) => c.props.accessibilityLabel)).toEqual(['לא, תודה', 'לאשר']);
    const look = (c: any) => JSON.stringify(StyleSheet.flatten(c.props.style));
    expect(look(choices[0])).toBe(look(choices[1]));
    const row = r.root.findAll((n) => n.props.testID === 'consent-choices' && typeof n.type === 'string')[0];
    expect(StyleSheet.flatten(row.props.style).flexDirection).toBe('row');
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
    // no pebble on consent (SCN.consent radius 0); its surface is neutral whatever the taps and the body say
    expect(r.root.findAll((n) => n.props.testID === 'pebble' || n.props.testID === 'pebble-space')).toHaveLength(0);
    expect(isNeutralScreen(surfaceScreenOf('consent'))).toBe(true);
  });

  it('offline: agreeing says the consent was not saved and nothing is read', async () => {
    const h = await harness();
    h.s().setOnline(false);
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לאשר');
    expect(h.s().grantId).toBeNull();
    expect(texts(r.root)).toContain('ההסכמה לא נשמרה כי אין חיבור. שום דבר לא נקרא ממקורות הגוף.');
  });

  it('a save that failed: one note holds the words and its two buttons, "לא עכשיו" and "לנסות שוב" (prototype L518)', async () => {
    const h = await harness();
    h.s().setOnline(false);
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לאשר');
    const note = r.root.findAll((n) => n.props.testID === 'consent-note' && typeof n.type === 'string')[0];
    expect(texts(note)).toContain('ההסכמה לא נשמרה כי אין חיבור. שום דבר לא נקרא ממקורות הגוף.');
    expect(texts(note)).toContain('לא עכשיו');
    expect(texts(note)).toContain('לנסות שוב');
    expect(byTestId(r.root, 'consent-choice')).toHaveLength(0);
    h.s().setOnline(true);
    await press(r.root, 'לנסות שוב');
    await flush();
    expect(h.s().grantId).toEqual(expect.any(String));
  });

  it('the shield, the title and the lead stay; only the short tile and the sections scroll (prototype :516-517)', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    const inScroll = (id: string) => r.root.findAllByType(ScrollView).some((sv) => sv.findAll((n) => n.props.testID === id).length > 0);
    expect(r.root.findAll((n) => n.props.testID === 'consent-shield').length).toBeGreaterThan(0);
    expect(inScroll('consent-shield')).toBe(false);
    expect(inScroll('consent-head')).toBe(false);
    expect(inScroll('consent-section')).toBe(true);
    expect(inScroll('consent-short')).toBe(true);
    expect(texts(r.root)).toContain('לפני שמחברים נתוני גוף');
  });

  it('a minor sees the line that asks a parent or a trusted adult (SC-consent-37); an adult does not', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    expect(byTestId(r.root, 'consent-minor-ask')).toHaveLength(0);
    expect(texts(r.root)).not.toContain('אם משהו לא ברור, אפשר לשאול הורה או מבוגר שסומכים עליו לפני שמאשרים.');
    await act(() => h.store.setState({ minor: true } as never));
    expect(texts(r.root)).toContain('אם משהו לא ברור, אפשר לשאול הורה או מבוגר שסומכים עליו לפני שמאשרים.');
  });

  it('granted: the withdrawal dialog — equal buttons, "אי אפשר לשחזר", "להשאיר" keeps it', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לבטל את ההסכמה');
    expect(texts(r.root)).toContain('לבטל את ההסכמה לנתוני בריאות?');
    expect(texts(r.root)).toContain('אי אפשר לשחזר אותם.');
    expect(byTestId(r.root, 'erasure-action')).toHaveLength(2);
    await press(r.root, 'להשאיר');
    await fallen();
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
    expect(byTestId(r.root, 'consent-choice').map((c) => c.props.accessibilityLabel)).toEqual(['לא, תודה', 'לאשר']);
  });

  it('granted and offline: the dialog says what happens offline', async () => {
    const h = await harness({ granted: true });
    h.s().setOnline(false);
    const r = await h.mount(<ConsentScreen />);
    await press(r.root, 'לבטל את ההסכמה');
    expect(texts(r.root)).toMatch(/אין חיבור כרגע\. הקריאות ממקורות הגוף ייעצרו עכשיו במכשיר/);
  });

  it('saving says so once: one ellipsis, never two', async () => {
    const h = await harness();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const give = h.s().giveConsent;
    h.store.setState({ giveConsent: async () => { await gate; return give(); } } as never);
    const r = await h.mount(<ConsentScreen />);
    await act(() => { void byTestId(r.root, 'consent-choice').find((c) => c.props.accessibilityLabel === 'לאשר')!.props.onPress(); });
    expect(texts(r.root)).toContain('שומרים את ההסכמה שלך…');
    expect(texts(r.root)).not.toContain('……');
    await act(async () => { release(); await flush(); });
  });

  it('the withdrawal dialog hides the consent text behind it from TalkBack, and stays reachable itself', async () => {
    const h = await harness({ granted: true });
    const r = await h.mount(<ConsentScreen />);
    const behind = () => r.root.findAll((n) => n.props.testID === 'consent-behind' && typeof n.type === 'string')[0];
    expect(behind().props.importantForAccessibility).not.toBe('no-hide-descendants');
    await press(r.root, 'לבטל את ההסכמה');
    expect(behind().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(behind().props.accessibilityElementsHidden).toBe(true);
    // The dialog is the sheet's sibling: no ancestor of it, up to the screen, is hidden from TalkBack.
    const action = byTestId(r.root, 'erasure-action')[0];
    expect(behind().findAll((n) => n === action)).toHaveLength(0);
    for (let n: any = action; n; n = n.parent) {
      expect(n.props?.importantForAccessibility).not.toBe('no-hide-descendants');
      expect(n.props?.accessibilityElementsHidden).not.toBe(true);
    }
  });

  // V.consent (prototype L515, he-dark/consent.json): a glass sheet over the entry screen with a shield at its top, the title, the
  // 14 px lead, the short version in a glass tile, the sections each under a hairline, the two equal answers and the privacy link.
  it('the prototype layout: a sheet with a shield, the short tile, eight hairlined sections, a privacy link under the answers', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'consent-sheet').length).toBeGreaterThan(0);
    expect(r.root.findAll((n) => n.props.testID === 'consent-shield').length).toBeGreaterThan(0);
    expect(r.root.findAll((n) => n.props.testID === 'consent-short').length).toBeGreaterThan(0);
    const sections = r.root.findAll((n) => n.props.testID === 'consent-section' && typeof n.type === 'string');
    expect(sections).toHaveLength(8);
    for (const sec of sections) expect(StyleSheet.flatten(sec.props.style)).toMatchObject({ borderTopWidth: expect.any(Number), paddingTop: M.sectionTop });
    const all = texts(r.root);
    expect(all.lastIndexOf('מדיניות הפרטיות')).toBeGreaterThan(all.indexOf('איך מבטלים'));
    expect(byTestId(r.root, 'consent-privacy')).toHaveLength(1);
    for (const c of byTestId(r.root, 'consent-choice')) expect(Number(StyleSheet.flatten(c.props.style).minHeight)).toBeGreaterThanOrEqual(50);
  });

  it('offline: the root draws the bar (prototype L693), the screen draws none of its own and its words are untouched', async () => {
    const h = await harness();
    await act(() => h.s().setOnline(false));
    const r = await h.mount(<ConsentScreen />);
    expect(texts(r.root)).not.toContain(t('banner.entryOffline', 'he'));
    expect(r.root.findAll((n) => n.props.testID === 'entry-offline-banner')).toHaveLength(0);
    expect(texts(r.root)).toContain('מי אחראי');
  });
});

// Prototype L516: a consent of an older wording gets a note at the head ("נוסח ההסכמה עודכן…"); L518: the refusal reads "לא, תודה".
// The store has no `consentOutdated` yet (requests.md, pages-entry to state), so the screen reads it as an optional field.
describe('P5 consent: the updated-wording note', () => {
  it('says nothing while the store does not say the wording is outdated', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'consent-updated')).toHaveLength(0);
  });

  it('draws the note, in the words of the prototype without what the owner dropped, when it is', async () => {
    const h = await harness();
    h.store.setState({ consentOutdated: true } as never);
    const r = await h.mount(<ConsentScreen />);
    expect(r.root.findAll((n) => n.props.testID === 'consent-updated').length).toBeGreaterThan(0);
    expect(texts(r.root)).toContain(t('consent.updated', 'he'));
    expect(t('consent.updated', 'he')).toContain('צריך לאשר שוב');
  });

  it('the sections say what the owner ruled on 22 Dec: no HRV, sleep or history; learning 90 days for all; heart rate of a session 30', async () => {
    const h = await harness();
    const r = await h.mount(<ConsentScreen />);
    const all = texts(r.root);
    expect(all).toContain(t('consent.s.what.body', 'he'));
    const what = t('consent.s.what.body', 'he');
    expect(what).toContain('לא תנודתיות הדופק');
    expect(what).toContain('לא שינה');
    const keep = t('consent.s.keep.body', 'he');
    expect(keep).toContain('מה שהכוונון למד: 90 יום מהרגע שממנו נלמד, לכולם');
    expect(keep).toContain('דופק מהסשן: 30 יום');
    expect(keep).not.toContain('365');
    expect(keep).not.toContain('16 או 17');
    expect(t('consent.short', 'he')).not.toContain('HRV');
  });
});
