// LineStrut and FirstLineSlot (D352-1, the designer's G8 round 1 of #352; #345's UI-538 and the ConnectionBanner balance):
// a line's height comes from the platform, never from token.lineHeight × fontScale. Android 14 and later scale text
// non-linearly (at 2.0 ui.title's line is about 37 dp, not 56), and React Native hands the type token's line height to
// the same converter, so only a Text laid out by the platform knows how tall its line is.
//
//   · LineStrut: an invisible Text of `lines` zero-width lines in a role's own style (face, size, line height). In the
//     flow it takes exactly those lines' height; a reserve (a held budget, a two-line title) is a strut beside the words.
//     onLineHeight reports the line it was laid out at (its height ÷ its lines), for a rule that needs the number.
//   · FirstLineSlot: a row of the one-line strut and a glyph, both centred, so the glyph sits on the centre of the first
//     line of the words beside it at any scale. A glyph taller than the line sets the row's height and starts at its top.
//   · A strut's role is a ui type role, or the voice ('voice' is voice.m, 'voice.l' the direction's large voice), laid
//     out in the voice face exactly as VoiceText sets it (a held voice line, ReservedSlot).
//   · Both are out of TalkBack, touch and selection, and draw nothing.

import React, { type ReactNode, useCallback } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text as RNText, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textStyle, type TextScript, type TypeRole } from '../Text/Text.tsx';
import { voiceStyle } from '../VoiceText/VoiceText.tsx';

/** A strut's role: a ui type role, or the voice at voice.m ('voice') or voice.l ('voice.l'). */
export type StrutRole = TypeRole | 'voice' | 'voice.l';

/** One strut line: a zero-width space, so the line has the role's height and no width. */
export const STRUT_CHAR = '\u200B';

export interface LineStrutProps {
  readonly role: StrutRole;
  readonly script: TextScript;
  /** How many lines it holds (a whole number from 1). */
  readonly lines?: number;
  /** The height of one line as the platform laid the strut out. */
  readonly onLineHeight?: (lineHeight: number) => void;
  /** Laid out over its parent, taking no room (a strut read only for its number). */
  readonly overlay?: boolean;
  readonly testID?: string;
}

export function LineStrut({ role, script, lines = 1, onLineHeight, overlay = false, testID = 'lineStrut' }: LineStrutProps) {
  const tokens = useTokens();
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      if (onLineHeight !== undefined) onLineHeight(e.nativeEvent.layout.height / lines);
    },
    [onLineHeight, lines],
  );
  if (!Number.isInteger(lines) || lines < 1) throw new Error(`LineStrut: lines must be a whole number from 1, not ${String(lines)}`);
  return (
    <RNText
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      selectable={false}
      pointerEvents="none"
      onLayout={onLineHeight === undefined ? undefined : onLayout}
      style={[
        role === 'voice' ? voiceStyle(tokens, 'm', script, 'primary') : role === 'voice.l' ? voiceStyle(tokens, 'l', script, 'primary') : textStyle(tokens, role, script, 'primary'),
        styles.hidden,
        overlay ? styles.overlay : null,
      ]}
    >
      {Array.from({ length: lines }, () => STRUT_CHAR).join('\n')}
    </RNText>
  );
}

export interface FirstLineSlotProps {
  /** The role and script of the words whose first line the child sits on. */
  readonly role: TypeRole;
  readonly script: TextScript;
  readonly children: ReactNode;
  readonly testID?: string;
}

export function FirstLineSlot({ role, script, children, testID = 'firstLineSlot' }: FirstLineSlotProps) {
  return (
    <View testID={testID} style={styles.slot} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LineStrut role={role} script={script} testID={`${testID}.strut`} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  overlay: { position: 'absolute' },
  slot: { flexDirection: 'row', alignItems: 'center' },
});
