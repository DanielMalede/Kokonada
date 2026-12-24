// V.hcentry: the screen the app opens on when it is entered from Health Connect (its privacy-rationale intent).
// It explains what would be read (heart rate and resting heart rate, DEC-212), that nothing is read before an
// account, an explicit consent and Health Connect's own permission, and routes to the consent.
import React from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { t } from '../../../../i18n/v3/t';
import { protoY } from '../../../P12/v3/entryKit';
import { M } from '../../../P12/v3/entryMetrics';
import { space } from '../../../../app/theme/pebble';

const he = (k: Parameters<typeof t>[0], v?: Record<string, string | number>) => t(k, 'he', v);

describe('Health Connect entry', () => {
  it('says where you came from, what is read, and that nothing is read before consent', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    const all = texts(r.root);
    expect(all).toContain(he('hcentry.title'));
    expect(all).toContain(he('hcentry.body'));
    expect(all).toContain(he('hcentry.nothing'));
    expect(all).not.toMatch(/HRV|תנודתיות|שינה/);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
  });

  it('"להתחיל" leads to the consent screen; "חזרה" from it returns here', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('hcentry.start'));
    expect(h.s().screen).toBe('consent');
    h.s().back();
    expect(h.s().screen).toBe('hcentry');
  });

  // Prototype A.hcstart (L890/L1077): with the consent given the primary reads "לנתוני בריאות וחשבון" and goes to the vault
  // (health data and account); without it the label is "להתחיל" and the consent opens.
  it('with a consent already given the primary reads "לנתוני בריאות וחשבון" and opens health data and account', async () => {
    const h = await harness({ granted: true });
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    expect(texts(r.root)).toContain(he('hcentry.account'));
    expect(texts(r.root)).not.toContain(he('hcentry.start'));
    await press(r.root, he('hcentry.account'));
    expect(h.s().screen).toBe('vault');
  });

  it('"לא עכשיו" goes to the board', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await press(r.root, he('hcentry.notNow'));
    await flush();
    expect(h.s().screen).toBe('session');
  });

  it('English reads in English', async () => {
    const h = await harness();
    h.s().setLang('en');
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    expect(texts(r.root)).toContain('Kokonada and Health Connect');
  });

  // V.hcentry (prototype L890; he-dark/hcentry.json): the column starts at 300 of 844 and holds the title, the body, the glass
  // tile "nothing is read until ...", the privacy link, the one primary, then "לא עכשיו" as a quiet link.
  it('the prototype layout: the column at 300, the glass tile, the privacy link under it, the primary, then the quiet link', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    const column = r.root.findAll((n) => n.props.testID === 'hcentry-column' && typeof n.type === 'string')[0];
    expect(StyleSheet.flatten(column.props.style)).toMatchObject({ paddingTop: protoY(M.hcentryY, Dimensions.get('window').height), gap: space.s12 });
    expect(r.root.findAll((n) => n.props.testID === 'hcentry-nothing').length).toBeGreaterThan(0);
    const all = texts(r.root);
    const order = [he('hcentry.title'), he('hcentry.body'), he('hcentry.nothing'), he('hcentry.privacy'), he('hcentry.policyLocal'), he('hcentry.start'), he('hcentry.notNow')].map((x) => all.indexOf(x));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    await act(() => byTestId(r.root, 'hcentry-privacy')[0].props.onPress());
    expect(h.s().doc.id).toBe('privacy');
  });

  it('offline: the banner says the internet is needed (prototype L693, entry screens)', async () => {
    const h = await harness();
    h.s().go('hcentry');
    const r = await h.mount(<PebbleRoot />);
    await act(() => h.s().setOnline(false));
    expect(texts(r.root)).toContain(he('banner.entryOffline'));
  });
});
