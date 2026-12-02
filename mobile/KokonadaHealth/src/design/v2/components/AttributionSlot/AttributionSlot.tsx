// AttributionSlot (F10 G8-6; P3 §2 item 7, P2 spec §8 row 2, P4 §2 item 1; compliance X2, X5, CA-B2-05): Spotify's Full
// Logo beside the content it credits. It is the only component that draws a Spotify logo.
//
//   · The face picks the file: white on the dark face, black on the light one. The files are the composition root's Metro
//     assets (src/design/v2 imports nothing outside itself); manifest.ts holds their hashes, sizes and visible bounds, and
//     a source whose own size is not the manifest's is refused, so a square icon or a cropped mark never fits.
//   · .s (the strip, Up Next's now-playing row) draws the file icon.s (20) tall, .m (P3, P4) icon.m (24); the visible mark
//     is never under 70 dp wide, and the clear space on every side is half the icon's visible height (attributionGeometry),
//     held as this slot's own padding so nothing the caller lays out can enter it.
//   · In dp: the font scale never changes it. Never tinted, dimmed, transformed or mirrored, in RTL too (the row mirrors its
//     position, the caller's), and never faded in: fadeDuration 0, since Android's Image fades a new source over 300 ms.
//   · One image node named by the caller's label ("Spotify", locked; P3 §5). It is never a button; the LinkBack beside it
//     is the link.

import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { attributionGeometry, SPOTIFY_LOGO, type AttributionSize } from './manifest.ts';

export type { AttributionSize } from './manifest.ts';

/** The two manifest files, one per face. */
export interface AttributionLogos {
  readonly dark: ImageSourcePropType;
  readonly light: ImageSourcePropType;
}

export interface AttributionSlotProps {
  readonly size: AttributionSize;
  readonly logos: AttributionLogos;
  /** The image's accessible name, the caller's ("Spotify"). */
  readonly label: string;
  readonly testID?: string;
}

function checkSource(source: ImageSourcePropType, face: 'dark' | 'light') {
  const resolved = Image.resolveAssetSource(source);
  const want = SPOTIFY_LOGO.files[face].size;
  if (resolved === null || resolved === undefined || resolved.width !== want.width || resolved.height !== want.height) {
    throw new Error(`the attribution logo is not the manifest's ${SPOTIFY_LOGO.files[face].file}: pass that asset itself`);
  }
}

export function AttributionSlot({ size, logos, label, testID = 'attribution' }: AttributionSlotProps) {
  const tokens = useTokens();
  const source = logos[tokens.face];
  checkSource(source, tokens.face);
  const g = attributionGeometry(size, tokens.base.icon);
  return (
    <View
      testID={testID}
      style={[styles.slot, { paddingTop: g.padding.top, paddingBottom: g.padding.bottom, paddingLeft: g.padding.left, paddingRight: g.padding.right }]}
    >
      <Image
        testID={`${testID}.logo`}
        source={source}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        fadeDuration={0}
        resizeMode="stretch"
        style={{ width: g.logo.width, height: g.logo.height }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignSelf: 'flex-start' },
});
