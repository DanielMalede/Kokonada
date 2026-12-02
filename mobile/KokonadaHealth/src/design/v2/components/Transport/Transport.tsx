// Transport (F10 G8-6; P3 §2 item 13, §4, §5; compliance X4, RA-104, RA-89, E-P3-4): previous, play or pause, next.
//
//   · previous (target.min, 48), spacing 7 (24), play/pause on a spacing 11 (64) ink disc (text.primary, its glyph in
//     text.onInk), 24, next (48), centred. Laid LTR in every direction and its glyphs never mirrored (P3 §4).
//   · isPlaying is the caller's, from the command's result (RA-89): it swaps the glyph and the label at once, nothing else.
//   · A restricted control (PlayerRestrictions, E-P3-4: next from skip-next, previous from skip-prev, toggle only where the
//     pinned SDK exposes it) keeps its slot, so nothing moves, at opacity 0, and is out of touch, of TalkBack and of
//     keyboard focus by what Android reads: pointerEvents none and importantForAccessibility no-hide-descendants on its
//     slot, focusable false and accessible false on the control; accessibilityElementsHidden is iOS's twin. Its press does
//     nothing.
//   · While any control is restricted, the caller's playing.restricted.body sits spacing 3 (8) under the row, centred, in
//     the meta role (ui.caption until ui.meta exists, UI-454) and text.secondary, so the person is told why.
//   · A press scales each control to cta.pressScale over motion.press and back, and not at all at the still tier (the
//     designer's D333-2), as Button does. Keyboard or D-pad focus draws the focus ring.

import React, { useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon, type IconName } from '../Icon/Icon.tsx';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface TransportRestrictions {
  readonly previous: boolean;
  readonly next: boolean;
  readonly toggle: boolean;
}

export interface TransportLabels {
  readonly previous: string;
  readonly next: string;
  readonly play: string;
  readonly pause: string;
}

export interface TransportProps {
  readonly isPlaying: boolean;
  readonly restrictions: TransportRestrictions;
  readonly labels: TransportLabels;
  /** playing.restricted.body, resolved by the caller; shown only while a control is restricted. */
  readonly restrictedNote: string | null;
  readonly script: TextScript;
  /** The motion tier (useMotionPolicy): the still tier is reduced motion, with no press scale. */
  readonly tier: MotionTier;
  readonly onPrevious: () => void;
  readonly onToggle: () => void;
  readonly onNext: () => void;
  readonly testID?: string;
}

interface ControlProps {
  readonly id: string;
  readonly glyph: IconName;
  readonly label: string;
  readonly restricted: boolean;
  readonly disc: boolean;
  readonly tier: MotionTier;
  readonly onPress: () => void;
}

function Control({ id, glyph, label, restricted, disc, tier, onPress }: ControlProps) {
  const tokens = useTokens();
  const { base, direction } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const side = disc ? base.spacing['11'] : base.target.min;
  const [scale] = useState(() => new Animated.Value(1));
  const press = (toValue: number) => {
    if (tier === 'still' || restricted) return;
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration: base.motion.press.duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        testID={id}
        onPress={() => {
          if (!restricted) onPress();
        }}
        onPressIn={() => press(direction.cta.pressScale)}
        onPressOut={() => press(1)}
        onFocus={onFocus}
        onBlur={onBlur}
        focusable={!restricted}
        accessible={!restricted}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.control, { width: side, height: side, borderRadius: side / 2 }, disc && { backgroundColor: tokens.color.text.primary.hex }]}
      >
        <Icon name={glyph} size="m" tone={disc ? 'onInk' : 'primary'} testID={`${id}.glyph`} />
        <FocusRing visible={focused && !restricted} radius={side / 2} testID={`${id}.focusRing`} />
      </Pressable>
    </Animated.View>
  );
}

export function Transport({ isPlaying, restrictions, labels, restrictedNote, script, tier, onPrevious, onToggle, onNext, testID = 'transport' }: TransportProps) {
  const tokens = useTokens();
  const gap = tokens.base.spacing['7'];
  const slot = (restricted: boolean) =>
    restricted
      ? { pointerEvents: 'none' as const, importantForAccessibility: 'no-hide-descendants' as const, accessibilityElementsHidden: true, style: styles.hidden }
      : { pointerEvents: 'auto' as const, importantForAccessibility: 'auto' as const, accessibilityElementsHidden: false, style: undefined };
  const anyRestricted = restrictions.previous || restrictions.next || restrictions.toggle;
  const prev = slot(restrictions.previous);
  const tog = slot(restrictions.toggle);
  const next = slot(restrictions.next);
  return (
    <View testID={testID} style={styles.root}>
      <View testID={`${testID}.row`} style={styles.row}>
        <View testID={`${testID}.previousSlot`} {...prev}>
          <Control id={`${testID}.previous`} glyph="previous" label={labels.previous} restricted={restrictions.previous} disc={false} tier={tier} onPress={onPrevious} />
        </View>
        <View testID={`${testID}.toggleSlot`} {...tog} style={[tog.style, { marginLeft: gap, marginRight: gap }]}>
          <Control id={`${testID}.toggle`} glyph={isPlaying ? 'pause' : 'play'} label={isPlaying ? labels.pause : labels.play} restricted={restrictions.toggle} disc tier={tier} onPress={onToggle} />
        </View>
        <View testID={`${testID}.nextSlot`} {...next}>
          <Control id={`${testID}.next`} glyph="next" label={labels.next} restricted={restrictions.next} disc={false} tier={tier} onPress={onNext} />
        </View>
      </View>
      {anyRestricted && restrictedNote !== null ? (
        <Text testID={`${testID}.restricted`} style={[textStyle(tokens, 'caption', script, 'secondary'), styles.note, { marginTop: tokens.base.spacing['3'] }]}>
          {restrictedNote}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', direction: 'ltr', justifyContent: 'center', alignItems: 'center' },
  control: { alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  note: { textAlign: 'center' },
});
