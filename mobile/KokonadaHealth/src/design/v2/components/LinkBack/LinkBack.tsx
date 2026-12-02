// LinkBack (F10 G8-6; P3 §3 "LinkBack", P2 spec §8 row 2, P4 §2 item 1; DEC-193, MB-070): the way to the exact item in
// Spotify, beside the attribution.
//
//   · ui.label (500) in text.primary, underlined, with the link-out glyph trailing it (icon.xs, spacing 2 after the label);
//     the row is a target of at least target.min each way. Never capped; at font 2.0 it grows.
//   · The label is the caller's locked one (OPEN SPOTIFY, GET SPOTIFY FREE), never translated: it is drawn LTR-isolated so
//     a Hebrew page never reorders it, and the accessible name is the bare label.
//   · It renders only after the install probe: the caller passes null until the probe answers (and while it re-probes on
//     foreground), and then nothing is drawn, so the wrong label never flashes (MB-070).
//   · Presentational: the caller's handler opens spotify:track:<id> or the store listing; this opens nothing and holds no
//     address (b2Closure.test.ts). Keyboard or D-pad focus draws the focus ring. It mirrors with the page.

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { LRI, PDI } from '../LegalReader/legalDocument.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface LinkBackProps {
  /** The locked label, or null until the install probe answers. */
  readonly label: string | null;
  readonly script: TextScript;
  readonly onPress: () => void;
  /** The caller's hint (linkBack.hint.app, linkBack.hint.store). */
  readonly accessibilityHint?: string;
  readonly testID?: string;
}

export function LinkBack({ label, script, onPress, accessibilityHint, testID = 'linkBack' }: LinkBackProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  if (label === null) return null;
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={[styles.target, { minHeight: tokens.base.target.min, minWidth: tokens.base.target.min }]}
    >
      <View testID={`${testID}.row`} style={styles.row}>
        <Text testID={`${testID}.label`} style={[textStyle(tokens, 'label', script, 'primary'), styles.underline]}>
          {`${LRI}${label}${PDI}`}
        </Text>
        <View style={{ marginStart: tokens.base.spacing['2'] }}>
          <Icon name="link-out" size="xs" tone="primary" testID={`${testID}.glyph`} />
        </View>
      </View>
      <FocusRing visible={focused} radius={tokens.direction.radius.xs} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { alignSelf: 'flex-start', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  underline: { textDecorationLine: 'underline' },
});
