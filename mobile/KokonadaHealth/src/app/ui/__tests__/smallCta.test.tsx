// The button inside a card (prototype L577, L604, L608, L1028: height 48, 14 px words): one shared part, whoever draws it.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { GlassButton, UiProvider } from '../primitives';
import { GlassCta } from '../../../pages/P9/v3/kit';
import { SecondaryButton } from '../../../design/pg/components/Buttons';
import { byTestId, flat, render } from './__fixtures__/rt';

const noop = () => undefined;
async function drawn(el: React.ReactElement) {
  const { root } = await render(<UiProvider theme="night" lang="he">{el}</UiProvider>);
  const face = flat(root.findAll((n) => n.props.testID === 'b.visual' && typeof n.type === 'string')[0]);
  const words = StyleSheet.flatten(root.findAllByType(Text)[0].props.style);
  return { root, look: { height: face.minHeight, side: face.paddingHorizontal, size: words.fontSize }, stretch: flat(byTestId(root, 'b')[0]).alignSelf };
}

it('is 48 high with words of 14, as wide as its card, and "אישי" draws the same one', async () => {
  const shared = await drawn(<GlassButton size="small" testID="b" label="לנסות שוב" onPress={noop} />);
  expect(shared.look).toMatchObject({ height: 48, size: 14 });
  expect(shared.stretch).toBe('stretch');
  const you = await drawn(<GlassCta small testID="b" label="לנסות שוב" onPress={noop} />);
  expect(you.look).toEqual(shared.look);
  expect(you.root.findAllByType(SecondaryButton)).toHaveLength(1);
});
