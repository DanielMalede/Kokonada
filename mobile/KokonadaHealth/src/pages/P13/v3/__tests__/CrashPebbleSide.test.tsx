// The plain pebble's highlight is the light from the upper left in both languages, as the living pebble's is.
import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '../../../../app/ui/__tests__/__fixtures__/rt';
import { CrashScreen } from '../CrashScreen';

const style = (n: any) => (StyleSheet.flatten(n.props.style) ?? {}) as Record<string, any>;

it.each(['he', 'en'] as const)('%s: the highlight is in the left half of the plain pebble', async (lang) => {
  const r = await render(<CrashScreen theme="night" lang={lang} code="K-7F3A" onReopen={() => undefined} frame={{ width: 390, height: 844 }} />);
  const pebble = r.root.findAll((n: any) => n.props.testID === 'crash-pebble' && typeof n.type === 'string')[0];
  const light: any = pebble.children[0];
  expect(style(light).left + style(light).width / 2).toBeLessThan(style(pebble).width / 2);
  expect(style(pebble).direction).toBe('ltr');
});
