// Text (F10 group C): a UI word on a v2 page, in a ui.* role and the script the caller names (LEDGER §5.4), in a text
// token ink.
//
//   · Heebo only, each weight in its own bundled file (typeface/faces.ts). ui.title and ui.display take the direction's
//     weight; every other role its own, and the nav role its active weight when asked (NavItem).
//   · Never capped, scaled down, ellipsised or transformed: it takes no numberOfLines, adjustsFontSizeToFit,
//     maxFontSizeMultiplier or ellipsizeMode, and draws the caller's string as given (R6, QA-013; P1 A.5, the hashed text).
//     The font scale grows it, and its box with it.
//   · At the start of the page's direction (React Native lays 'left' at the start under RTL), or centred. No side named.
//   · Plain text: no role and no live region (the page's Announcer speaks). Selectable when asked, with the selection token
//     as its highlight (UI-336).
//   · Its words are the caller's, resolved through its copy port. Text holds none.

import React from 'react';
import { StyleSheet, Text as RNText, type TextStyle } from 'react-native';
import { useTokens, type Tokens } from '../../tokens/useTokens.ts';
import { fontFace } from '../../typeface/faces.ts';

/** The ui.* type roles. */
export type TypeRole = keyof Tokens['base']['type']['ui'];
/** The scripts the type is set for: the keys of every ui.* role (LEDGER §5.4). */
export type TextScript = keyof Tokens['base']['type']['ui']['body'];
/** The text inks: the keys of color.<face>.text. */
export type TextTone = keyof Tokens['color']['text'];
/** The nav role's active weight (weightActive), or the role's own. */
export type TextWeight = 'regular' | 'active';
export type TextAlign = 'start' | 'center';

/** The style of `role` in `script` and `tone`: the face's file, size, line height, tracking and ink, all from the tokens. */
export function textStyle(
  tokens: Pick<Tokens, 'base' | 'direction' | 'color'>,
  role: TypeRole,
  script: TextScript,
  tone: TextTone,
  weight: TextWeight = 'regular',
): TextStyle {
  const t = tokens.base.type.ui[role][script];
  const own = role === 'title' || role === 'display' ? tokens.direction.type.ui[role].weight : (t as { readonly weight: number }).weight;
  const active = (t as { readonly weightActive?: number }).weightActive;
  const w = weight === 'active' && active !== undefined ? active : own;
  return {
    ...fontFace(tokens.base.type.face.ui, w),
    fontSize: t.size,
    lineHeight: t.lineHeight,
    letterSpacing: t.tracking * t.size,
    color: tokens.color.text[tone].hex,
  };
}

export interface TextProps {
  /** The words, resolved by the caller. Drawn as given. */
  readonly children: string;
  readonly role: TypeRole;
  readonly script: TextScript;
  readonly tone?: TextTone;
  readonly align?: TextAlign;
  readonly weight?: TextWeight;
  /** The words can be selected and copied (an address, the controller line). */
  readonly selectable?: boolean;
  readonly testID?: string;
}

export function Text({ children, role, script, tone = 'primary', align = 'start', weight, selectable, testID = 'text' }: TextProps) {
  const tokens = useTokens();
  return (
    <RNText
      testID={testID}
      selectable={selectable}
      selectionColor={selectable ? tokens.color.selection.hex : undefined}
      style={[align === 'center' ? styles.center : styles.start, textStyle(tokens, role, script, tone, weight)]}
    >
      {children}
    </RNText>
  );
}

export const textAlignStyles = StyleSheet.create({
  // React Native lays 'left' at the paragraph's start, the right under RTL (as the Well's hint).
  start: { textAlign: 'left' },
  center: { textAlign: 'center' },
});
const styles = textAlignStyles;
