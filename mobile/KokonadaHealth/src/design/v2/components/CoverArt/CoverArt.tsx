// CoverArt (F10 G8-6; P3 §2 item 3 and "Cover law", P2 spec §8 row 1, P4 §2 item 1; CMP-013, QA-128, compliance X3): the
// art of the item, the one light on P3, someone else's work.
//
//   · A square at the caller's side: P3's cover law (computed once per window by the page), the strip's 48, P4's 64; the
//     cover.* tokens are still planned (UI-454), so the side is the caller's. Its corner is radius.art.phone, or
//     radius.art.large once the window is radius.art.largeMinWidth (600) wide.
//   · Drawn as it is: never tinted, dimmed, transformed or scaled on press, and never faded in. fadeDuration is 0 because
//     Android's Image fades every new source in over 300 ms by default, which would be an animated opacity on the art; a
//     track change swaps it in one frame. Nothing here reaches Animated or Reanimated (b2Closure.test.ts).
//   · Never cropped (CA333-1; CMP-012, Spotify: "Don't crop the artwork in any way"): resizeMode contain, so art that is
//     not square is letterboxed on surface2, the frame's own fill.
//   · 'retrying' and 'none' show the media.note placeholder: the note glyph on surface2 in the same square. No spinner.
//   · With onPress it is an image link (P3: the item page, DEC-193): the link role with the caller's label and hint, and
//     the focus ring as its only press feedback. Without, it is one image node named by the caller; decorative inside a
//     control that carries the name (the strip's row 1, D333-1), it is no TalkBack stop at all: not accessible, its
//     descendants hidden, no label.

import React from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon } from '../Icon/Icon.tsx';

/** The resolved art, or the resolver's state (PlaybackPort's cover, RA-71). */
export type CoverSource = { readonly uri: string } | 'retrying' | 'none';

export interface CoverArtProps {
  readonly cover: CoverSource;
  /** The square's side in dp. */
  readonly side: number;
  /** playing.cover.a11y, or coverRetrying.a11y while it retries; none when decorative. */
  readonly accessibilityLabel?: string;
  /** Inside a control that is named already (the strip's row 1): no TalkBack stop of its own. */
  readonly decorative?: boolean;
  readonly accessibilityHint?: string;
  /** The item page (DEC-193); absent on the strip and in rows, where the row is the control. */
  readonly onPress?: () => void;
  readonly testID?: string;
}

export function CoverArt({ cover, side, accessibilityLabel, accessibilityHint, decorative = false, onPress, testID = 'coverArt' }: CoverArtProps) {
  const tokens = useTokens();
  const { width } = useWindowDimensions();
  const { focused, onFocus, onBlur } = useFocused();
  const art = tokens.base.radius.art;
  const radius = width >= art.largeMinWidth ? art.large : art.phone;
  const frame = (
    <View
      testID={`${testID}.frame`}
      style={[styles.frame, { width: side, height: side, borderRadius: radius, backgroundColor: tokens.color.surface2.hex }]}
    >
      {typeof cover === 'string' ? (
        <Icon name="note" size="m" tone="secondary" testID={`${testID}.placeholder`} />
      ) : (
        <Image testID={`${testID}.image`} source={{ uri: cover.uri }} fadeDuration={0} resizeMode="contain" style={{ width: side, height: side }} />
      )}
    </View>
  );
  if (decorative) {
    return (
      <View testID={testID} accessible={false} importantForAccessibility="no-hide-descendants" style={styles.self}>
        {frame}
      </View>
    );
  }
  if (onPress === undefined) {
    return (
      <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={styles.self}>
        {frame}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={styles.self}
    >
      {frame}
      <FocusRing visible={focused} radius={radius} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  self: { alignSelf: 'flex-start' },
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
