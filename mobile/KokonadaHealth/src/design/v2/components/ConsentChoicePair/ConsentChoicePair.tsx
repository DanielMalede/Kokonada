// ConsentChoicePair (F10 group F; P5 §2.2, §2.3; DEC-074, ruled by the owner on 2026-12-03 as DEC-194 item 169 (same fill:
// both outlined, Decline first; its DECIDED record follows in the next records PR), QA-138, RA-102, RA-103; DEC-194 items
// 112, 119 and 145): Decline and Agree, with "no" exactly as easy as "yes". A consent surface: it lays out and latches, and decides
// nothing. What a press means (the request, the owed withdrawal, RA-162's and RA-163's handling) is the page's.
//
//   · Decline first, then Agree; in submit_error the page passes Try again in the second slot, with the same geometry.
//   · Identical geometry, type and fill: both take the secondary look (a button.keyline keyline in its colour, no fill, the
//     label in ui.cta, text.primary, centred), at least cta.height, at cta.radius capped at cta.height / 2 (D352-5). There is no primary, nothing is
//     preselected or focused first by the pair, and nothing nudges: neither carries a state the other does not.
//   · Equal height by construction (RA-103): each button lays out both labels in one clipped row at its own width (each
//     cell the row's full width, never shrunk), its own label shown and the other invisible and out of the accessibility
//     tree. The row is as tall as the taller label, so both buttons take one height in the first layout pass, before any
//     paint, never below cta.height, at any font scale and in either orientation. Never capped (R6).
//   · Orientation follows the column's width only, never a measurement, so it never jumps: stacked (Decline above,
//     spacing.3, Agree) below content.maxWidth; side by side (Decline at the start, spacing.3, Agree), each half, at it. A
//     width that is not a number stacks.
//   · Single-flight (RA-102): the first press latches the pair and every later press on either is ignored. The page holds
//     its own latch (latched) while its machine is in flight; when that latch is released after it was held
//     (submit_error's Try again) the pair takes one press again. The pair also takes one press again when the page's
//     offer counter changes (RA-2, RA-12 of #342's audits): the page increments offer when it shows Try again, so a page
//     that holds and releases its latch inside one batch (an offline short-circuit) still gets Try again. Nothing else
//     frees it: a label change (a language switch, a re-resolved key) never does. A page that never latches and never
//     bumps offer leaves the pair spent, which is the terminal state the spec asks for. P5's G7 pins the offer contract.
//     While the page's latch holds TalkBack hears busy; nothing looks different.
//   · A press scales the button to cta.pressScale over motion.press (not at the still tier), as Button. No haptic
//     (haptics.consent is empty in Abyss). Keyboard or D-pad focus draws the focus ring. It mirrors with the page.
//   · Every word is the caller's (T11): the labels and hints come resolved from the page's keys.

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface ConsentChoice {
  readonly label: string;
  readonly onPress: () => void;
  readonly hint?: string;
}

export interface ConsentChoicePairProps {
  /** The way out (consent.decline). */
  readonly decline: ConsentChoice;
  /** Agree (consent.agree), or Try again (consent.retry) in submit_error. */
  readonly agree: ConsentChoice;
  /** The page's column width: side by side at content.maxWidth, stacked below it. */
  readonly columnWidth: number;
  readonly script: TextScript;
  /** The motion tier (useMotionPolicy): the still tier is reduced motion. */
  readonly tier: MotionTier;
  /** The page's latch: held while its machine is in flight or terminal. */
  readonly latched: boolean;
  /** The page's offer counter: incremented each time it offers the pair again (submit_error's Try again). Required
   *  (RA-14), so no page can omit P5's G7 contract. */
  readonly offer: number;
  readonly testID?: string;
}

export function ConsentChoicePair({ decline, agree, columnWidth, script, tier, latched, offer, testID = 'consentPair' }: ConsentChoicePairProps) {
  const { base } = useTokens();
  const side = Number.isFinite(columnWidth) && columnWidth >= base.content.maxWidth;
  // The pair's own latch: set by the first press, before the page has re-rendered, so a second press in the same frame
  // finds it set. Released when the page's latch moves from held to released, or when the page's offer counter changes
  // (RA-2, RA-12: a page that holds and releases its latch in one batch never commits the held render, so its Try again
  // comes with a new offer; a label change alone never releases the pair).
  const spent = useRef(false);
  const held = useRef(latched);
  useEffect(() => {
    if (latched) held.current = true;
    else if (held.current) {
      held.current = false;
      spent.current = false;
    }
  }, [latched]);
  const offered = useRef(offer);
  useEffect(() => {
    if (offer === offered.current) return;
    offered.current = offer;
    spent.current = false;
  }, [offer]);
  const run = (choice: ConsentChoice) => {
    if (latched || spent.current) return;
    spent.current = true;
    choice.onPress();
  };
  const common = { script, tier, busy: latched, side };
  return (
    <View testID={testID} style={[side ? styles.row : styles.column, { gap: base.spacing['3'] }]}>
      <Choice {...common} own={decline} other={agree.label} onPress={() => run(decline)} testID={`${testID}.decline`} />
      <Choice {...common} own={agree} other={decline.label} onPress={() => run(agree)} testID={`${testID}.agree`} />
    </View>
  );
}

interface ChoiceProps {
  readonly own: ConsentChoice;
  /** The other button's label, laid out invisibly so both take the taller height. */
  readonly other: string;
  readonly onPress: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly busy: boolean;
  readonly side: boolean;
  readonly testID: string;
}

function Choice({ own, other, onPress, script, tier, busy, side, testID }: ChoiceProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (toValue: number) => {
    if (tier === 'still') return;
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration: base.motion.press.duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };
  const slot = side ? styles.half : styles.full;
  const label = [styles.centre, textStyle(tokens, 'cta', script, 'primary')];
  // D352-5 (UI-662): cta.radius (a full pill) capped at half of cta.height, so a half that wraps at large text is a
  // rounded rectangle, not a balloon; one line stays a full pill. Both halves share it.
  const radius = Math.min(base.cta.radius, base.cta.height / 2);
  return (
    <Animated.View style={[slot, { transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={() => press(direction.cta.pressScale)}
        onPressOut={() => press(1)}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={own.label}
        accessibilityHint={own.hint}
        accessibilityState={busy ? { busy: true } : undefined}
        style={[
          slot,
          styles.box,
          {
            minHeight: base.cta.height,
            borderRadius: radius,
            borderWidth: direction.button.keyline,
            borderColor: color.button.keyline.hex,
            paddingHorizontal: base.spacing['7'],
            paddingVertical: base.spacing['5'],
          },
        ]}
      >
        <View testID={`${testID}.twins`} style={styles.twins}>
          <View testID={`${testID}.label.cell`} style={styles.cell}>
            <Text testID={`${testID}.label`} style={label}>
              {own.label}
            </Text>
          </View>
          <View testID={`${testID}.twin.cell`} style={[styles.cell, styles.twin]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text testID={`${testID}.twin`} style={label}>
              {other}
            </Text>
          </View>
        </View>
        <FocusRing visible={focused} radius={radius} testID={`${testID}.focusRing`} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  column: { flexDirection: 'column' },
  full: { alignSelf: 'stretch' },
  half: { flexGrow: 1, flexBasis: 0, alignSelf: 'stretch' },
  box: { justifyContent: 'center' },
  twins: { flexDirection: 'row', overflow: 'hidden', alignItems: 'stretch' },
  cell: { width: '100%', flexShrink: 0, justifyContent: 'center' },
  twin: { opacity: 0 },
  centre: { textAlign: 'center' },
});
