// ReservedSlot (F10, the legal group; P1 charter §0.3; P10 brief B1-RA-122; DEC-194 items 74 and 75), two kinds:
//
//   · reservedPlace: space kept for a later ruling (DEC-066's consent place). Outside the lab it renders nothing and takes
//     no space, whatever __DEV__ is. In the lab (labMode.tsx, from the lab root's provider only) it draws an inert outline
//     at the caller's height, with the caller's inert content and tag ("RESERVED · not final"): no role, label, action or
//     focus, out of touch and of TalkBack. A reservedPlace that renders nothing does not block navigation (item 74), and
//     reads no token, so it needs no DirectionProvider above it.
//   · heldCopy: an R slot the held branch fills (F3-B). It never collapses: everywhere it holds its budget, the line count
//     at the font scale, each line of the role as the platform lays it out (a strut of that many lines, D352-1: never
//     token × font scale, which Android 14 and later do not draw). The count runs from lines at 1.0 to lines2x at 2.0,
//     ceil(lines + (lines2x − lines)·(s − 1)), and is lines2x from 2.0 up and lines below 1.0 (the designer's UI-433: words
//     at 2.0 wrap to more lines than lines × 2.0 holds). In the lab the same outline and tag show where it is. A page enters navigation
//     only with the approved text in place of every one (DEC-192 rulings 9 and 12), so in an app build it is never seen.
//   · The outline: a dashed button.keyline keyline in line.control, ink only. reserved.hatch is owed by LB (P1 §8 ledger);
//     until it lands the outline stands for the hatch. The tag is ui.caption in text.tertiary.
//   · Its tag is the caller's lab-only string, never a catalog's; the slot holds no copy.

import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { LineStrut, type StrutRole } from '../LineStrut/LineStrut.tsx';
import { Text as DraftText, textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';
import { VoiceText } from '../VoiceText/VoiceText.tsx';
import { useHeldText } from './heldText.tsx';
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
  /** The type role the approved text will be set in: a ui role, or the voice ('voice' = voice.m, 'voice.l'). */
  readonly role: StrutRole;
  readonly script: TextScript;
  /** The budget's line count at 1.0, from the key's row in the spec. */
  readonly lines: number;
  /** The budget's line count at 2.0, from the same row (UI-433). */
  readonly lines2x: number;
}
export type ReservedSlotProps = ReservedPlaceProps | HeldCopyProps;

/** Below this, a product of decimals is float noise, never a line: (10 − 0)·0.3 is 3.0000000000000004 in binary. */
const NOISE = 1e-9;

/** The held budget's line count at font scale s: lines at 1.0 (and below), lines2x at 2.0 and above, rounded up between. */
function heldLines(lines: number, lines2x: number, scale: number): number {
  if (lines2x < lines) throw new Error(`ReservedSlot: lines2x ${lines2x} is below lines ${lines}`);
  if (scale <= 1) return lines;
  if (scale >= 2) return lines2x;
  return Math.ceil(lines + (lines2x - lines) * (scale - 1) - NOISE);
}

export function ReservedSlot(props: ReservedSlotProps) {
  const lab = useLabMode();
  const heldText = useHeldText();
  // Decided before any token is read: a place that renders nothing needs no direction above it.
  if (props.kind === 'reservedPlace' && !lab) return null;
  // TEST BUILD ONLY (heldText.tsx): the draft overlay's words for this key, when a provider is mounted.
  const words = props.kind === 'heldCopy' ? heldText(props.id) : null;
  if (props.kind === 'heldCopy' && words !== null && words.trim() !== '') {
    const testID = props.testID ?? `reservedSlot.${props.id}`;
    return props.role === 'voice' || props.role === 'voice.l' ? (
      <VoiceText script={props.script} size={props.role === 'voice.l' ? 'l' : 'm'} align="start" testID={testID}>{words}</VoiceText>
    ) : (
      <DraftText role={props.role} script={props.script} testID={testID}>{words}</DraftText>
    );
  }
  return <Slot {...props} lab={lab} />;
}

function Slot(props: ReservedSlotProps & { readonly lab: boolean }) {
  const { lab } = props;
  const tokens = useTokens();
  const { fontScale } = useWindowDimensions();
  const id = props.testID ?? `reservedSlot.${props.id}`;
  // the font scale picks how many lines are held (UI-433); their height is the platform's (D352-1)
  const held = props.kind === 'heldCopy' ? heldLines(props.lines, props.lines2x, fontScale) : null;
  const minHeight = props.kind === 'heldCopy' ? undefined : props.minHeight;
  const script: TextScript = props.kind === 'heldCopy' ? props.script : 'latin';
  const outline = lab ? { borderStyle: 'dashed' as const, borderWidth: tokens.direction.button.keyline, borderColor: tokens.color.line.control.hex } : null;
  return (
    <View
      testID={id}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.slot, held === null ? null : styles.held, minHeight === undefined ? null : { minHeight }, outline]}
    >
      {props.kind === 'heldCopy' && held !== null && <LineStrut role={props.role} script={props.script} lines={held} testID={`${id}.strut`} />}
      {lab && props.tag !== undefined && (
        <Text testID={`${id}.tag`} accessible={false} style={[textAlignStyles.start, styles.tag, textStyle(tokens, 'caption', script, 'tertiary')]}>
          {props.tag}
        </Text>
      )}
      {props.kind === 'reservedPlace' && props.children}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignSelf: 'stretch' },
  held: { flexDirection: 'row', alignItems: 'flex-start' },
  tag: { flex: 1 },
});
