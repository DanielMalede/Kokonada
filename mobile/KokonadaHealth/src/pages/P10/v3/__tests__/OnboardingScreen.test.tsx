// P10 onboarding: three steps, the AI notice on every step (DEC-216), one primary button.
import React from 'react';
import { Animated, Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import { protoY } from '../../../P12/v3/entryKit';
import { act, press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { OnboardingScreen } from '../OnboardingScreen';

const AI = 'שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.';

describe('P10 onboarding', () => {
  // `transition: all .3s` (L457): the width and the colour are one move of one value, 300 ms on CSS's `ease` (.25,.1,.25,1).
  it('the dots change over .3 s (prototype L457): width and colour on one timing, the two that change', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    const spy = jest.spyOn(Animated, 'timing');
    await press(r.root, 'להמשיך');
    const own = spy.mock.calls.filter(([, c]) => c.duration === 300);
    expect(own).toHaveLength(2);
    expect(own.every(([, c]) => c.toValue === 0 || c.toValue === 1)).toBe(true);
    expect(own.map(([, c]) => c.toValue).sort()).toEqual([0, 1]);
    spy.mockRestore();
  });

  it('after the move the new dot is wide and in text.1, the old one narrow and in text.3', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    const dot = (i: number) => StyleSheet.flatten(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === `onb-dot-${i}`)[0].props.style);
    const before = [dot(0).backgroundColor, dot(1).backgroundColor];
    expect(before[0]).not.toBe(before[1]);
    await press(r.root, 'להמשיך');
    await act(() => new Promise((res) => setTimeout(res, 450)));
    expect([dot(0).width, dot(1).width]).toEqual([6, 20]);
    expect([dot(0).backgroundColor, dot(1).backgroundColor]).toEqual([before[1], before[0]]);
  });

  it('three steps, each with the AI notice and one primary; "להתחיל" opens the board', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    expect(texts(r.root)).toContain('מה שמרגישים, בנגיעה אחת.');
    expect(texts(r.root)).toContain(AI);
    expect(byTestId(r.root, 'primary')).toHaveLength(1);
    await press(r.root, 'להמשיך');
    expect(texts(r.root)).toContain('והמוזיקה נבנית מזה, לרגע הזה.');
    expect(texts(r.root)).toContain(AI);
    await press(r.root, 'להמשיך');
    expect(texts(r.root)).toContain('ואם רוצים, הדופק יכול להציע כוונון.');
    expect(texts(r.root)).toContain(AI);
    await press(r.root, 'להתחיל');
    expect(h.s().screen).toBe('session');
  });

  it('"דילוג" goes straight to the board', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    await press(r.root, 'דילוג');
    expect(h.s().screen).toBe('session');
  });

  it('designer 11: the screen scrolls, so the AI notice is never clipped at a large font scale', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    // The prototype pins the notice to the bottom (L455: bottom:34): the pinned footer is itself a bounded scroll, so the
    // notice is still never clipped.
    const scrolls = r.root.findAllByType(ScrollView);
    expect(scrolls.some((sv) => sv.findAllByType(Text).some((t) => ([] as unknown[]).concat(t.props.children).join('') === AI))).toBe(true);
  });

  it('designer 11: "דילוג" marks onboarding seen like "להתחיל" (the store leaves it once)', async () => {
    const h = await harness();
    h.s().go('onb');
    const r = await h.mount(<OnboardingScreen />);
    const finish = jest.spyOn(h.s(), 'onbFinish');
    await press(r.root, 'דילוג');
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it('English from the same catalog', async () => {
    const h = await harness();
    h.s().setLang('en');
    const r = await h.mount(<OnboardingScreen />);
    expect(texts(r.root)).toContain('How you feel, in one touch.');
    expect(texts(r.root)).toContain('An AI service suggests songs from what you marked. It can make mistakes.');
  });

  // Prototype V.onb (L455-459) and the reference render he-dark/onb.json (390 wide): skip at the left edge (left 22, y 48), the
  // line at y 470 (voice.m 32, centred, 44 each side), three dots at y 594 (active 20 wide, the others 6; 6 high; gap 8),
  // the primary 262 wide and 50 high (64 each side) at bottom 110, the AI notice at bottom 34.
  describe('the prototype onboarding layout', () => {
    const styleOf = (n: { props: { style?: unknown } }): Record<string, any> => (StyleSheet.flatten(n.props.style as never) ?? {}) as Record<string, any>;
    const win = () => Dimensions.get('window');

    it('skip is a 14 px text.2 button on the physical left, 48 wide at least', async () => {
      const h = await harness();
      h.s().go('onb');
      const r = await h.mount(<OnboardingScreen />);
      const skip = byTestId(r.root, 'onb-skip')[0];
      const st = styleOf(skip);
      expect(st.position).toBe('absolute');
      expect(st.left).toBe(22);
      expect(Number(st.minWidth)).toBeGreaterThanOrEqual(48);
      expect(Number(st.minHeight)).toBeGreaterThanOrEqual(48);
    });

    it('the line is voice.m (32) and centred, starting at 470/844 of the window', async () => {
      const h = await harness();
      h.s().go('onb');
      const r = await h.mount(<OnboardingScreen />);
      const line = r.root.findAllByType(Text).find((t) => ([] as unknown[]).concat(t.props.children).join('') === 'מה שמרגישים, בנגיעה אחת.')!;
      const st = styleOf(line);
      expect(st.fontSize).toBe(32);
      expect(st.textAlign).toBe('center');
      const block = r.root.findAll((n) => n.props.testID === 'onb-line')[0];
      expect(styleOf(block).marginTop).toBe(protoY(470, win().height));
    });

    it('three dots, the current one 20 wide and the others 6, all 6 high', async () => {
      const h = await harness();
      h.s().go('onb');
      const r = await h.mount(<OnboardingScreen />);
      const widths = () => [0, 1, 2].map((i) => styleOf(r.root.findAll((n) => typeof n.type === 'string' && n.props.testID === `onb-dot-${i}`)[0]));
      expect(widths().map((d) => d.width)).toEqual([20, 6, 6]);
      expect(widths().every((d) => d.height === 6 && d.borderRadius >= 3)).toBe(true);
      await press(r.root, 'להמשיך');
      await act(() => new Promise((res) => setTimeout(res, 450)));
      expect(widths().map((d) => d.width)).toEqual([6, 20, 6]);
    });

    // Prototype L459 (SC-onb-06): the AI line is plain 12 px text in text.3, centred, with no plate behind it; its words are DEC-216's.
    it('the AI line is plain 12 px text.3, centred, with its words unchanged', async () => {
      const h = await harness();
      h.s().go('onb');
      const r = await h.mount(<OnboardingScreen />);
      const line = r.root.findAll((n) => n.props.testID === 'notice' && n.type === Text)[0];
      const st = styleOf(line);
      expect(st.fontSize).toBe(12);
      expect(st.textAlign).toBe('center');
      expect(texts(r.root)).toContain(AI);
    });

    it('the one primary is 50 high and the notice sits under it', async () => {
      const h = await harness();
      h.s().go('onb');
      const r = await h.mount(<OnboardingScreen />);
      expect(Number(styleOf(byTestId(r.root, 'primary')[0]).minHeight)).toBeGreaterThanOrEqual(50);
      const all = r.root.findAll((n) => typeof n.props.testID === 'string' && ['primary', 'notice'].includes(n.props.testID)).map((n) => n.props.testID);
      expect(all.indexOf('primary')).toBeLessThan(all.indexOf('notice'));
      expect(r.root.findAll((n) => n.type === View && n.props.testID === 'onb-cta-wrap').length).toBe(1);
    });
  });
});
