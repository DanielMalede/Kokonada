// ListRow (F10; P2 spec §2 Options item 2, E-P2-4: the rows of the activity RadioGroup): one row of a list, one target.
//
//   · At least row.min (56), as wide as its column. The caller's leading mark centred in a fixed spacing.9 (40) slot at the
//     start (P5 §0.3 row.leadingSlot; D352-4), so every label with a mark starts at one edge, then spacing.5 (16), then
//     the label in ui.body, text.primary, at flex 1: it wraps beside the mark at every font scale and is never capped. The
//     mark sits on the centre of the label's first line (LineStrut's FirstLineSlot, D352-1), never the block's centre.
//   · With onPress it is pressable, with the caller's role and state (a radio with checked, a button) and the label as its
//     name; without, it is plain. Keyboard or D-pad focus draws the focus ring around the row. It mirrors with the page.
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
  readonly onPress?: () => void;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityState?: AccessibilityState;
  readonly testID?: string;
}

export function ListRow({ label, script, leading, onPress, accessibilityRole, accessibilityState, testID = 'listRow' }: ListRowProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const content = (
    <View testID={`${testID}.row`} style={styles.row}>
      {leading === undefined ? null : (
        <View testID={`${testID}.leading`} style={[styles.leading, { width: tokens.base.spacing['9'] }]}>
          <FirstLineSlot role="body" script={script} testID={`${testID}.leading.firstLine`}>
            {leading}
          </FirstLineSlot>
        </View>
      )}
      <Text testID={`${testID}.label`} style={[textAlignStyles.start, styles.label, { marginStart: tokens.base.spacing[leading === undefined ? '0' : '5'] }, textStyle(tokens, 'body', script, 'primary')]}>
        {label}
      </Text>
    </View>
  );
  const box = [styles.target, { minHeight: tokens.base.row.min }];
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
      accessibilityLabel={label}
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
});
