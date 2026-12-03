// ListRow (F10; P2 spec §2 Options item 2, E-P2-4: the rows of the activity RadioGroup): one row of a list, one target.
//
//   · At least row.min (56), as wide as its column. The caller's leading mark at the start, spacing 4 (12), then the
//     label in ui.body, text.primary, at flex 1: it wraps beside the mark at every font scale and is never capped.
//   · With onPress it is pressable, with the caller's role and state (a radio with checked, a button) and the label as its
//     name; without, it is plain. Keyboard or D-pad focus draws the focus ring around the row. It mirrors with the page.
//   · Its words are the caller's. No haptic.

import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityRole, type AccessibilityState } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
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
      {leading === undefined ? null : <View testID={`${testID}.leading`}>{leading}</View>}
      <Text testID={`${testID}.label`} style={[textAlignStyles.start, styles.label, { marginStart: tokens.base.spacing[leading === undefined ? '0' : '4'] }, textStyle(tokens, 'body', script, 'primary')]}>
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
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1 },
});
