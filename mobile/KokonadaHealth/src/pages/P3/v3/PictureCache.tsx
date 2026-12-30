// F-4: Android decodes a picture the first time it is drawn, so an icon came 2 to 4 frames after its page's text, the play/pause button stood empty for a
// frame and the Spotify logo arrived late. Each is drawn once, unseen and out of the layout, from the app's first screen; the pages then find them decoded.
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { PICTURE_SOURCES } from '../../../design/pg/components/PGGlyph';
import { SPOTIFY_ICONS, SPOTIFY_LOGOS } from './SpotifyMark';

export const CACHED_PICTURES = [...PICTURE_SOURCES, ...SPOTIFY_LOGOS, ...SPOTIFY_ICONS];

export function PictureCache() {
  return (
    <View testID="picture-cache" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.box}>
      {/* A size, however small: Android loads nothing into an image of none. */}
      {CACHED_PICTURES.map((source, i) => <Image key={i} testID="picture-cache.item" source={source} fadeDuration={0} style={styles.item} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', top: 0, start: 0, width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  item: { position: 'absolute', width: 1, height: 1 },
});
