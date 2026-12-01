// StatusMark (F10 group E): the notice glyph the chrome shares. The banner's and ErrorState's (P1 §3), the invalid line's
// (P1 A.1 item 8), the sign-in-incomplete line's (A.1 item 2) and the AI line's (P10 §1 item 2).
//
//   · The info glyph of the icon set (DT-10) at an icon.* size, in a text ink: text.secondary by default, text.primary on
//     the invalid line. Never a state colour (R8): the words beside it carry the state.
//   · Decorative: hidden from TalkBack and from touch.
//   · Given the line beside it (a ui.* role and script), it is top-aligned to that line's first line by the type token and
//     the window's font scale, as InlineNotice's glyph is (actionLayout.ts glyphOffset).
//   · It mirrors with the page: it sits at the start of the row its caller lays out.

import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { Icon, type IconSize } from '../Icon/Icon.tsx';
import { glyphOffset } from '../InlineNotice/actionLayout.ts';
import type { TextScript, TypeRole } from '../Text/Text.tsx';

export interface StatusMarkProps {
  readonly size: IconSize;
  readonly tone?: 'primary' | 'secondary';
  /** The words beside it, to align the glyph to their first line. */
  readonly line?: { readonly role: TypeRole; readonly script: TextScript };
  readonly testID?: string;
}

export function StatusMark({ size, tone = 'secondary', line, testID = 'statusMark' }: StatusMarkProps) {
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const side = tokens.base.icon[size];
  const marginTop = line === undefined ? undefined : glyphOffset(tokens.base.type.ui[line.role][line.script].lineHeight, fontScale, side);
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={marginTop === undefined ? undefined : { marginTop }}
    >
      <Icon name="info" size={size} tone={tone} testID={`${testID}.icon`} />
    </View>
  );
}
