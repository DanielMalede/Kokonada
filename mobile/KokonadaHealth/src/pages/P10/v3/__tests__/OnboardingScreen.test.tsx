// P10 onboarding: three steps, the AI notice on every step (DEC-216), one primary button.
import React from 'react';
import { ScrollView, Text } from 'react-native';
import { press, texts, byTestId } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { OnboardingScreen } from '../OnboardingScreen';

const AI = 'שירות AI מציע את השירים לפי מה שסימנת. הוא עלול לטעות.';

describe('P10 onboarding', () => {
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
    const scrolls = r.root.findAllByType(ScrollView);
    expect(scrolls).toHaveLength(1);
    expect(scrolls[0].findAllByType(Text).some((t) => ([] as unknown[]).concat(t.props.children).join('') === AI)).toBe(true);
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
});
