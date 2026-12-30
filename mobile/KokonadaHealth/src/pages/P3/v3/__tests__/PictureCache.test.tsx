// F-4: the icons came 2 to 4 frames after their page's text, the play/pause button stood empty for a frame and the Spotify mark faded in. A picture is
// decoded the first time it is drawn, so each is drawn once, unseen, when the app starts; and none of them fades.
import React from 'react';
import { StyleSheet } from 'react-native';
import { harness, flush } from '../../../../app/ui/__tests__/__fixtures__/harness';
import { PebbleRoot } from '../../../../navigation/v3/PebbleRoot';
import { PictureCache, CACHED_PICTURES } from '../PictureCache';
import { SpotifyLogo } from '../SpotifyMark';
import { GLYPH_NAMES, DIRECTION_NAMES } from '../../../../design/pg/components/PGGlyph';

const items = (root: any) => root.findAll((n: any) => n.props.testID === 'picture-cache.item' && typeof n.type === 'string');
const style = (n: any) => (StyleSheet.flatten(n.props.style) ?? {}) as { width?: number; height?: number; opacity?: number; position?: string };

it('every glyph, every direction line, both logos and both icons are drawn, unseen, with a size the phone will decode them for and no fade', async () => {
  const h = await harness();
  const r = await h.mount(<PictureCache />);
  expect(CACHED_PICTURES).toHaveLength(GLYPH_NAMES.length + DIRECTION_NAMES.length + 4);
  expect(items(r.root)).toHaveLength(CACHED_PICTURES.length);
  for (const n of items(r.root)) {
    expect(n.props.fadeDuration).toBe(0);
    expect(style(n).width).toBeGreaterThan(0);
    expect(style(n).height).toBeGreaterThan(0);
  }
  const box = r.root.findAll((n: any) => n.props.testID === 'picture-cache' && typeof n.type === 'string')[0];
  expect(style(box)).toMatchObject({ position: 'absolute', opacity: 0 });
  expect(box.props.importantForAccessibility).toBe('no-hide-descendants');
  expect(box.props.pointerEvents).toBe('none');
});

it('the app has them from its first screen', async () => {
  const h = await harness();
  const r = await h.mount(<PebbleRoot />);
  await flush();
  expect(items(r.root)).toHaveLength(CACHED_PICTURES.length);
});

it('the Spotify mark comes with its page: no fade', async () => {
  const h = await harness();
  const r = await h.mount(<SpotifyLogo on="dark" />);
  expect(r.root.findAll((n: any) => n.props.testID === 'spotify-logo' && typeof n.type === 'string')[0].props.fadeDuration).toBe(0);
});
