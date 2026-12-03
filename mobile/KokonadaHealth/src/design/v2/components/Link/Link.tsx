// Link (F10 group C): an underlined line of ui.body in text.primary with the link role, in a row of at least target.min
// each way (P1 A.1 item 6, A.4 item 5, §3.1; P11 S.1 item 3).
//
//   · Presentational: the caller's handler opens what it opens (ShellPorts.links.openLegalDoc, or the bare contact
//     constant), with nothing appended; the link itself opens nothing and holds no address (controlsClosure.test.ts).
//   · Its hint is the caller's true one (legal.reader.hint; PRIVACY_POLICY_HINT on the policy notice), or none.
//   · Never capped or scaled down; at font 2.0 the label wraps and the row grows. Its target is its label's width.
//   · Keyboard or D-pad focus draws the focus ring. It mirrors with the page.
//   · The label is its own memoised element (UI-new1): focus re-renders the Link to draw the ring, and on React Native
//     0.88 (Fabric, Android) a re-rendered label was redrawn without its underline and, in a row shrink-wrapped to its
//     width, with its last word wrapped into a clipped line. Focus never re-renders it now.

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface LinkProps {
  readonly label: string;
  readonly script: TextScript;
  readonly onPress: () => void;
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

export function Link({ label, script, onPress, accessibilityHint, testID = 'link' }: LinkProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="link"
      accessibilityHint={accessibilityHint}
      style={[styles.row, { minHeight: tokens.base.target.min, minWidth: tokens.base.target.min }]}
    >
      <LinkLabel label={label} script={script} testID={`${testID}.label`} />
      <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const LinkLabel = React.memo(function LinkLabelText({ label, script, testID }: { readonly label: string; readonly script: TextScript; readonly testID: string }) {
  const tokens = useTokens();
  return (
    <Text testID={testID} style={[textAlignStyles.start, textStyle(tokens, 'body', script, 'primary'), styles.underline]}>
      {label}
    </Text>
  );
});

const styles = StyleSheet.create({
  row: { alignSelf: 'flex-start', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
