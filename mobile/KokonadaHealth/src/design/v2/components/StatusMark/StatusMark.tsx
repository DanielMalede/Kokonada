// StatusMark (F10 group E): the notice glyph the chrome shares. The banner's and ErrorState's (P1 §3), the invalid line's
// (P1 A.1 item 8), the sign-in-incomplete line's (A.1 item 2) and the AI line's (P10 §1 item 2).
//
//   · kind is a required closed union (the designer's ruling 2): B1 has one kind, notice, so B3 adds its variants (P9's
//     health status, the outcome lines) without touching a call site. Any other kind fails closed: a development build
//     throws, so the gap is seen at once, and a release build draws nothing, since the mark is decorative and the words
//     beside it carry the state (R8; #334's RA-3).
//   · B3's kinds (done, off, unavailable; PR-F10-B3) are check-circle, circle and circle-dash on info's ring, so a status
//     changes shape and never moves the words beside it.
//   · The notice kind is the info glyph of the icon set (DT-10) at an icon.* size, in a text ink: text.secondary by default, text.primary on
//     the invalid line. Never a state colour (R8): the words beside it carry the state.
//   · Decorative: hidden from TalkBack and from touch.
//   · Given the line beside it (a ui.* role and script), it is top-aligned to that line's first line by the type token and
//     the window's font scale, as InlineNotice's glyph is (actionLayout.ts glyphOffset).
//   · It mirrors with the page: it sits at the start of the row its caller lays out.

import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { Icon, type IconName, type IconSize } from '../Icon/Icon.tsx';
import { glyphOffset } from '../InlineNotice/actionLayout.ts';
import type { TextScript, TypeRole } from '../Text/Text.tsx';

/**
 * The status a mark's shape carries (the designer's ruling 2; G8-4's four variants). B1's notice is the info glyph; B3
 * adds, on the same r 9 ring (P5 §0.10 DT-10; P6 §5, P9 §1): done (check-circle, P6's "Connected"), off (circle, an empty
 * status) and unavailable (circle-dash, P6's YouTube and Garmin unconfigured). Which state maps to which kind is the page's.
 */
export type StatusMarkKind = 'notice' | 'done' | 'off' | 'unavailable';
const GLYPH: Readonly<Record<StatusMarkKind, IconName>> = { notice: 'info', done: 'check-circle', off: 'circle', unavailable: 'circle-dash' };

export interface StatusMarkProps {
  readonly kind: StatusMarkKind;
  readonly size: IconSize;
  readonly tone?: 'primary' | 'secondary';
  /** The words beside it, to align the glyph to their first line. */
  readonly line?: { readonly role: TypeRole; readonly script: TextScript };
  readonly testID?: string;
}

export function StatusMark({ kind, size, tone = 'secondary', line, testID = 'statusMark' }: StatusMarkProps) {
  // The hooks run first, so a kind that changes between renders never changes the hook order.
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const glyph = Object.prototype.hasOwnProperty.call(GLYPH, kind) ? GLYPH[kind] : undefined;
  if (glyph === undefined) {
    if (__DEV__) throw new Error(`StatusMark: unknown kind ${String(kind)}`);
    return null;
  }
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
      <Icon name={glyph} size={size} tone={tone} testID={`${testID}.icon`} />
    </View>
  );
}
