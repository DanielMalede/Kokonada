// ReservedSlot (F10, the legal group; P1 charter §0.3; P10 brief B1-RA-122; DEC-194 items 74 and 75), two kinds:
//
//   · reservedPlace: space kept for a later ruling (DEC-066's consent place). Outside the lab it renders nothing and takes
//     no space, whatever __DEV__ is. In the lab (labMode.tsx, from the lab root's provider only) it draws an inert outline
//     at the caller's height, with the caller's inert content and tag ("RESERVED · not final"): no role, label, action or
//     focus, out of touch and of TalkBack. A reservedPlace that renders nothing does not block navigation (item 74), and
//     reads no token, so it needs no DirectionProvider above it.
//   · heldCopy: an R slot the held branch fills (F3-B). It never collapses: everywhere it holds its budget, lines × the
//     role's line height × the font scale; in the lab the same outline and tag show where it is. A page enters navigation
//     only with the approved text in place of every one (DEC-192 rulings 9 and 12), so in an app build it is never seen.
//   · The outline: a dashed button.keyline keyline in line.control, ink only. reserved.hatch is owed by LB (P1 §8 ledger);
//     until it lands the outline stands for the hatch. The tag is ui.caption in text.tertiary.
//   · Its tag is the caller's lab-only string, never a catalog's; the slot holds no copy.

import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textAlignStyles, textStyle, type TextScript, type TypeRole } from '../Text/Text.tsx';
import { useLabMode } from './labMode.tsx';

interface SlotBase {
  /** The slot's key (a regulated copy key, or the place's name). */
  readonly id: string;
  /** The lab's marker, drawn only in the lab. */
  readonly tag?: string;
  readonly testID?: string;
}
export interface ReservedPlaceProps extends SlotBase {
  readonly kind: 'reservedPlace';
  /** The place's height in the lab (well.consentSlotHeight for the consent place). */
  readonly minHeight?: number;
  /** The lab's inert outlines inside the place (P10: two pill outlines, decline-side first). */
  readonly children?: ReactNode;
}
export interface HeldCopyProps extends SlotBase {
  readonly kind: 'heldCopy';
  /** The type role the approved text will be set in. */
  readonly role: TypeRole;
  readonly script: TextScript;
  /** The budget's line count at 1.0, from the key's row in the spec. */
  readonly lines: number;
}
export type ReservedSlotProps = ReservedPlaceProps | HeldCopyProps;

export function ReservedSlot(props: ReservedSlotProps) {
  const lab = useLabMode();
  // Decided before any token is read: a place that renders nothing needs no direction above it.
  if (props.kind === 'reservedPlace' && !lab) return null;
  return <Slot {...props} lab={lab} />;
}

function Slot(props: ReservedSlotProps & { readonly lab: boolean }) {
  const { lab } = props;
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const id = props.testID ?? `reservedSlot.${props.id}`;
  const minHeight = props.kind === 'heldCopy' ? props.lines * tokens.base.type.ui[props.role][props.script].lineHeight * fontScale : props.minHeight;
  const script: TextScript = props.kind === 'heldCopy' ? props.script : 'latin';
  const outline = lab ? { borderStyle: 'dashed' as const, borderWidth: tokens.direction.button.keyline, borderColor: tokens.color.line.control.hex } : null;
  return (
    <View
      testID={id}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.slot, { minHeight }, outline]}
    >
      {lab && props.tag !== undefined && (
        <Text testID={`${id}.tag`} accessible={false} style={[textAlignStyles.start, textStyle(tokens, 'caption', script, 'tertiary')]}>
          {props.tag}
        </Text>
      )}
      {props.kind === 'reservedPlace' && props.children}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignSelf: 'stretch' },
});
