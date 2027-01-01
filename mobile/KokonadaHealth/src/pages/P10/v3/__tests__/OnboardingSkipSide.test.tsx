// "דילוג" stands on the physical left in both languages (prototype L455 `top:48px;left:22px`).
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { OnboardingScreen } from '../OnboardingScreen';

const style = (n: any) => (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, any>;

it.each(['he', 'en'] as const)('%s: the skip is 22 from the left, in a layer that takes no touch of its own', async (lang) => {
  const h = await harness();
  h.s().setLang(lang);
  h.s().go('onb');
  const r = await h.mount(<OnboardingScreen />);
  const skip = r.root.findAll((n: any) => n.props.testID === 'onb-skip' && typeof n.type === 'string')[0];
  expect(style(skip)).toMatchObject({ position: 'absolute', left: 22 });
  let layer: any = skip.parent;
  while (layer && !(layer.props.style && style(layer).direction)) layer = layer.parent;
  expect(layer ? style(layer).direction : undefined).toBe('ltr');
  expect(layer.props.pointerEvents).toBe('box-none');
});
