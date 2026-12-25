// UI-980: "דילוג" stands at the prototype's 44 from the top, and never under a taller status bar or a cutout (8 under it), so
// it can always be pressed.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { SystemInsetsContext } from '../../../../design/v2/insets/systemInsets';
import { OnboardingScreen } from '../OnboardingScreen';

const skipTop = async (top: number) => {
  const h = await harness();
  h.s().go('onb');
  const r = await h.mount(<SystemInsetsContext.Provider value={{ top, bottom: 48, start: 0, end: 0, keyboard: 0 }}><OnboardingScreen /></SystemInsetsContext.Provider>);
  const skip = r.root.findAll((n: any) => n.props.testID === 'onb-skip' && typeof n.type === 'string')[0];
  return StyleSheet.flatten(skip.props.style).top;
};

describe('the skip button and the status bar', () => {
  it('44 from the top under a short status bar', async () => {
    expect(await skipTop(24)).toBe(44);
  });
  it('8 under a status bar taller than 36 (a 48 dp cutout)', async () => {
    expect(await skipTop(48)).toBe(56);
  });
});
