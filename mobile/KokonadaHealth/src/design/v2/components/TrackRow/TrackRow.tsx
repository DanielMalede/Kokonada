// TrackRow (F10 G8-6; P3 §3 "Up Next sheet" item 3; RA-77, CMP-002): one queued track in Up Next.
//
//   · At least row.twoLine (72) tall. The text area, the title in ui.body and text.primary over the artist in ui.body and
//     text.secondary, both first-strong isolated and never truncated, is one button named by the caller that jumps to
//     the row. The caller's LinkBack sits at the end as its own control, so each row carries its own way to Spotify. No
//     per-row cover (P3 §3).
//   · From font 1.5 the link moves below the text, so neither is squeezed (P3 §3).
//   · inert (disconnected, P3 §3 item 5): the text area is not pressable and carries no button role, so it never offers
//     what it cannot do; the link still works.
//   · Only rows whose URI parses as a Spotify track reach it (RA-77): the page's upNextModel filters them.

import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';
import { FSI, PDI } from '../TrackMeta/TrackMeta.tsx';

/** The font scale from which the link sits under the text (P3 §3). */
const LINK_BELOW_AT = 1.5;

export interface TrackRowProps {
  readonly title: string | null;
  readonly artist: string | null;
  /** track.unknownTitle and track.unknownArtist, resolved by the caller. */
  readonly fallback: { readonly title: string; readonly artist: string };
  readonly script: TextScript;
  /** The row's accessible name, the caller's. */
  readonly accessibilityLabel: string;
  /** Jumps to the row. */
  readonly onPress: () => void;
  /** The row's own LinkBack, the caller's. */
  readonly linkBack: ReactNode;
  /** Disconnected: the text area is not pressable. */
  readonly inert?: boolean;
  readonly testID?: string;
}

const present = (s: string | null, fallback: string) => (s === null || s.trim() === '' ? fallback : s);

export function TrackRow({ title, artist, fallback, script, accessibilityLabel, onPress, linkBack, inert = false, testID = 'trackRow' }: TrackRowProps) {
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const { focused, onFocus, onBlur } = useFocused();
  const below = fontScale >= LINK_BELOW_AT;
  const words = (
    <>
      <Text testID={`${testID}.title`} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'primary')]}>
        {`${FSI}${present(title, fallback.title)}${PDI}`}
      </Text>
      <Text testID={`${testID}.artist`} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'secondary')]}>
        {`${FSI}${present(artist, fallback.artist)}${PDI}`}
      </Text>
    </>
  );
  const textStyleBox = [styles.text, !below && styles.grow];
  return (
    <View testID={testID} style={[styles.root, { minHeight: tokens.base.row.twoLine }]}>
      <View testID={`${testID}.layout`} style={[styles.layout, { flexDirection: below ? 'column' : 'row', alignItems: below ? 'flex-start' : 'center' }]}>
        {inert ? (
          <View testID={`${testID}.text`} style={textStyleBox}>
            {words}
          </View>
        ) : (
          <Pressable
            testID={`${testID}.text`}
            onPress={() => onPress()}
            onFocus={onFocus}
            onBlur={onBlur}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            style={[textStyleBox, { minHeight: tokens.base.target.min }]}
          >
            {words}
            <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
          </Pressable>
        )}
        <View testID={`${testID}.link`} style={below ? undefined : { marginStart: tokens.base.spacing['4'] }}>
          {linkBack}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', justifyContent: 'center' },
  layout: { alignSelf: 'stretch' },
  text: { justifyContent: 'center' },
  grow: { flex: 1 },
});
