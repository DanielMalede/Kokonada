// TrackMeta (F10 G8-6; P3 §2 item 5, P2 spec §8 row 1, P4 §2 item 1; CMP-014, RA-88, DEC-193): a track's title and artist.
//
//   · full (P3, P4): the title in ui.title, text.primary, in a box never shorter than two of its lines as the platform
//     lays them out (a two-line strut beside it, D352-1: the two-line reserve, so a short title never lifts what sits under it), in full: never truncated or scaled down.
//     spacing 2 (4), then the artist in ui.body, text.secondary, in full. With onTitlePress the title is a link to the
//     item page (the caller's handler and hint, DEC-193), in a row of at least target.min; the artist stays plain.
//   · strip (P2's strip row 1, DSN-037 exception E1): the title over the second line, both ui.body, the title primary and
//     the second line secondary, each one line with a tail ellipsis: the full strings are in the strip's accessible
//     label and on P3. The strip's state lines (strip.paused, strip.disconnected, …) arrive as the second line.
//   · Both strings are first-strong isolated (FSI … PDI): a Hebrew title on a Latin page, or the reverse, never reorders
//     what is around it. A missing or blank string shows the caller's track.unknownTitle / .unknownArtist (RA-88).
//   · The words are the caller's; it types none.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { LineStrut } from '../LineStrut/LineStrut.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

/** First Strong Isolate and Pop Directional Isolate (Unicode 6.3). */
export const FSI = '⁨';
export const PDI = '⁩';

export type TrackMetaVariant = 'full' | 'strip';

export interface TrackMetaProps {
  readonly title: string | null;
  /** The artist, or on the strip the state's line. */
  readonly artist: string | null;
  /** track.unknownTitle and track.unknownArtist, resolved by the caller. */
  readonly fallback: { readonly title: string; readonly artist: string };
  readonly script: TextScript;
  readonly variant: TrackMetaVariant;
  /** full only: the title opens the item page. */
  readonly onTitlePress?: () => void;
  readonly titleHint?: string;
  readonly testID?: string;
}

const present = (s: string | null, fallback: string) => (s === null || s.trim() === '' ? fallback : s);

export function TrackMeta({ title, artist, fallback, script, variant, onTitlePress, titleHint, testID = 'trackMeta' }: TrackMetaProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const shownTitle = present(title, fallback.title);
  const shownArtist = present(artist, fallback.artist);

  if (variant === 'strip') {
    return (
      <View testID={testID} style={styles.column}>
        <Text testID={`${testID}.title`} numberOfLines={1} ellipsizeMode="tail" style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'primary')]}>
          {`${FSI}${shownTitle}${PDI}`}
        </Text>
        <Text testID={`${testID}.artist`} numberOfLines={1} ellipsizeMode="tail" style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'secondary')]}>
          {`${FSI}${shownArtist}${PDI}`}
        </Text>
      </View>
    );
  }

  // D352-1: the two-line reserve is two ui.title lines as the platform lays them out (a strut beside the title), never
  // 2 × token × font scale, which over-reserves by about a line at 2.0 on Android 14 and later.
  const titleText = (
    <View testID={`${testID}.titleLine`} style={styles.titleLine}>
      <LineStrut role="title" script={script} lines={2} testID={`${testID}.titleLine.strut`} />
      <Text testID={`${testID}.title`} style={[textAlignStyles.start, textStyle(tokens, 'title', script, 'primary'), styles.titleText]}>
        {`${FSI}${shownTitle}${PDI}`}
      </Text>
    </View>
  );
  return (
    <View testID={testID} style={styles.column}>
      {onTitlePress === undefined ? (
        titleText
      ) : (
        <Pressable
          testID={`${testID}.titleLink`}
          onPress={() => onTitlePress()}
          onFocus={onFocus}
          onBlur={onBlur}
          accessibilityRole="link"
          accessibilityLabel={shownTitle}
          accessibilityHint={titleHint}
          style={[styles.link, { minHeight: tokens.base.target.min }]}
        >
          {titleText}
          <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
        </Pressable>
      )}
      <Text testID={`${testID}.artist`} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'secondary'), { marginTop: tokens.base.spacing['2'] }]}>
        {`${FSI}${shownArtist}${PDI}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleLine: { flexDirection: 'row', alignItems: 'flex-start' },
  titleText: { flex: 1 },
  column: { alignSelf: 'stretch' },
  link: { alignSelf: 'stretch', justifyContent: 'center' },
});
