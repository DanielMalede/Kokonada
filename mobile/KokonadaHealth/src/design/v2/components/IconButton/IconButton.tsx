// IconButton (F10 group D): one icon of the set centred in a target.min square (P1 §2: the TopBar's back and close; §B.1:
// the reader's Close, icon.m 24 in a 48 target).
//
//   · The button role; its name is the caller's label (legal.reader.close), its hint the caller's true one or none. The
//     icon is decorative and hidden.
//   · The back chevron mirrors in RTL through the icon set (mirrorInRtl); the target never moves.
//   · Keyboard or D-pad focus draws a round focus ring around the target. No haptic (haptics.press is empty in Abyss).

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon, type IconName, type IconSize, type IconTone } from '../Icon/Icon.tsx';

export interface IconButtonProps {
  readonly name: IconName;
  /** The accessible name, resolved by the caller. */
  readonly label: string;
  readonly onPress: () => void;
  readonly hint?: string;
  readonly tone?: IconTone;
  readonly size?: IconSize;
  readonly testID?: string;
}

export function IconButton({ name, label, onPress, hint, tone = 'primary', size = 'm', testID = 'iconButton' }: IconButtonProps) {
  const tokens = useTokens();
  const { focused, onFocus, onBlur } = useFocused();
  const target = tokens.base.target.min;
  return (
    <Pressable
      testID={testID}
      onPress={() => onPress()}
      onFocus={onFocus}
      onBlur={onBlur}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={[styles.target, { width: target, height: target, borderRadius: target / 2 }]}
    >
      <Icon name={name} size={size} tone={tone} testID={`${testID}.icon`} />
      <FocusRing visible={focused} radius={target / 2} testID={`${testID}.focusRing`} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { alignItems: 'center', justifyContent: 'center' },
});
