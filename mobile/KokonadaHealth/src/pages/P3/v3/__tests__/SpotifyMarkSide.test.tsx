// F-1: the prototype puts the Spotify mark at the cover card's right (L536 `right:22px`), in Hebrew too. A right-to-left layout on Android mirrors `left`
// and `right` unless the node they are in runs left to right, so what is checked is the side the phone draws, not the word in the style.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PlayingScreen } from '../PlayingScreen';

const style = (n: any) => (StyleSheet.flatten(n.props.style) ?? {}) as { direction?: string; position?: string; left?: number; right?: number; top?: number };

it.each(['he', 'en'] as const)('%s: the mark stands at the right of the cover card, 12 from its top and 22 in', async (lang) => {
  const h = await harness({ granted: true });
  h.s().setLang(lang);
  await h.toPlaying();
  const r = await h.mount(<PlayingScreen />);
  const logo = r.root.findAll((n: any) => n.props.testID === 'spotify-logo' && typeof n.type === 'string')[0];
  let holder: any = logo;
  while (holder && style(holder).position !== 'absolute') holder = holder.parent;
  expect(style(holder)).toMatchObject({ top: 12, right: 22 });
  // The direction the phone lays the holder's `right` out in: the nearest one set above it.
  let up: any = holder.parent;
  while (up && !style(up).direction) up = up.parent;
  expect(up ? style(up).direction : undefined).toBe('ltr');
});
