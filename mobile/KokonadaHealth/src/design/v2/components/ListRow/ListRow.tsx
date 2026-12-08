// ListRow (F10; P2 spec §2 Options item 2, E-P2-4: the rows of the activity RadioGroup): one row of a list, one target.
//
//   · At least row.min (56), as wide as its column. The caller's leading mark centred in a fixed spacing.9 (40) slot at the
//     start (P5 §0.3 row.leadingSlot; D352-4), so every label with a mark starts at one edge, then spacing.5 (16), then
//     the label in ui.body, text.primary, at flex 1: it wraps beside the mark at every font scale and is never capped. The
//     mark sits on the centre of the label's first line (LineStrut's FirstLineSlot, D352-1), never the block's centre.
//   · With onPress it is pressable, with the caller's role and state (a radio with checked, a button) and the label as its
//     name; without, it is plain. Keyboard or D-pad focus draws the focus ring around the row. It mirrors with the page.
//   · supporting (P5 §0.3, B3's lists): a second line under the label at ui.legal metrics in text.secondary, never capped;
//     the row is then at least row.twoLine (72), and a pressable row's name reads both lines, label first.
//   · trailing (P5 §0.3): the caller's node at the end (a chevron at icon.s, a Toggle, a text Button, an action word),
//     spacing.5 after the text and centred on the row; trailingPlacement 'below' moves it under the text, start-aligned,
//     spacing.3 down (an action longer than 12 characters, or any action at font ≥ 1.3: the page decides).
//   · Without supporting or trailing, the row is the B2 row exactly.
//   · Its words are the caller's. No haptic.

import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityRole, type AccessibilityState } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { FirstLineSlot } from '../LineStrut/LineStrut.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface ListRowProps {
  readonly label: string;
  readonly script: TextScript;
  readonly leading?: ReactNode;
  /** A second line under the label (ui.legal metrics, text.secondary); the row is then at least row.twoLine. */
  readonly supporting?: string;
  /** The caller's node at the end of the row: a chevron, a Toggle, a text Button or an action word. */
  readonly trailing?: ReactNode;
  /** Where the trailing node sits: at the row's end (default) or under the text, start-aligned. */
  readonly trailingPlacement?: 'end' | 'below';
  readonly onPress?: () => void;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityState?: AccessibilityState;
  readonly testID?: string;
}

export function ListRow({
  label,
  script,
  leading,
  supporting,
  trailing,
  trailingPlacement = 'end',
  onPress,
  accessibilityRole,
  accessibilityState,
  testID = 'listRow',
}: ListRowProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const { spacing } = tokens.base;
  const gap = { marginStart: spacing[leading === undefined ? '0' : '5'] };
  const twoLine = supporting !== undefined;
  const below = trailing !== undefined && trailingPlacement === 'below';
  const end = trailing !== undefined && !below;
  const trailingNode = (style: object) => (
    <View testID={`${testID}.trailing`} style={style}>
      {trailing}
    </View>
  );
  const labelNode = (wrapped: boolean) => (
    <Text testID={`${testID}.label`} style={[textAlignStyles.start, wrapped ? null : [styles.label, gap], textStyle(tokens, 'body', script, 'primary')]}>
      {label}
    </Text>
  );
  const text =
    twoLine || below ? (
      <View testID={`${testID}.text`} style={[styles.label, gap]}>
        {labelNode(true)}
        {twoLine && (
          <Text testID={`${testID}.supporting`} style={[textAlignStyles.start, textStyle(tokens, 'legal', script, 'secondary')]}>
            {supporting}
          </Text>
        )}
        {below && trailingNode([styles.below, { marginTop: spacing['3'] }])}
      </View>
    ) : (
      labelNode(false)
    );
  const content = (
    <View testID={`${testID}.row`} style={styles.row}>
      {leading === undefined ? null : (
        <View testID={`${testID}.leading`} style={[styles.leading, { width: spacing['9'] }]}>
          <FirstLineSlot role="body" script={script} testID={`${testID}.leading.firstLine`}>
            {leading}
          </FirstLineSlot>
        </View>
      )}
      {text}
      {end && trailingNode([styles.end, { marginStart: spacing['5'] }])}
    </View>
  );
  const box = [styles.target, { minHeight: twoLine ? tokens.base.row.twoLine : tokens.base.row.min }];
  if (onPress === undefined) {
    return (
      <View testID={testID} style={box}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityState}
      accessibilityLabel={twoLine ? `${label}, ${supporting}` : label}
      style={box}
    >
      {content}
      <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { alignSelf: 'stretch', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  leading: { alignItems: 'center' },
  label: { flex: 1 },
  end: { alignSelf: 'center' },
  below: { alignSelf: 'flex-start' },
});
