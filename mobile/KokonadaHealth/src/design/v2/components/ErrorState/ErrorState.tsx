// ErrorState (F10 group E; P1 §3: pageError.tab, pageError.modal, pageError.pushed and rootError; §4; §6): what a page
// shows when it could not draw.
//
//   · It fills the content inside the gutter. The message is centred in the space: the notice glyph (StatusMark, icon.m 24,
//     text.secondary), 16, then the title in ui.title, centred and keeping its alignment as it wraps (L7), a header that
//     takes TalkBack's focus once when it mounts. The actions sit at the bottom: "Try again" (an ink Button) always, then
//     "Close" (a text Button at its own width) on a modal or pushed page, both 56 tall (P1 §6 Targets "error buttons 56";
//     the designer's ruling 4): one rhythm at the bottom, in thumb reach. The TopBar, strip and nav around a tab's error are the shell's.
//   · Catalog copy only (RA-24, QA-121): every word is the caller's, and it takes no error and no message, so an
//     Error.message has no way in.
//   · It fades in over motion.respond, or motion.fadeReduced at the still tier (P1 §4), on the native driver.
//   · Ink only: no state colour, no alert role, no live region. No haptic (P1 §5).

import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { Button } from '../Button/Button.tsx';
import { Heading } from '../Heading/Heading.tsx';
import { StatusMark } from '../StatusMark/StatusMark.tsx';
import type { TextScript } from '../Text/Text.tsx';

export interface ErrorAction {
  /** The caller's catalog label (shell.error.retry, shell.error.close). */
  readonly label: string;
  readonly onPress: () => void;
}

export interface ErrorStateProps {
  /** The caller's catalog title (shell.error.title). */
  readonly title: string;
  readonly retry: ErrorAction;
  /** A modal or pushed page's Close; a tab and the root have none. */
  readonly close?: ErrorAction;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID?: string;
}

export function ErrorState({ title, retry, close, script, tier, testID = 'errorState' }: ErrorStateProps) {
  const tokens = useTokens();
  const { base, direction } = tokens;
  const [opacity] = useState(() => new Animated.Value(0));
  const faded = useRef(false);
  useEffect(() => {
    // The fade runs once, at mount (P1 §4): a later tier change does not replay it.
    if (faded.current) return;
    faded.current = true;
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    Animated.timing(opacity, { toValue: 1, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true }).start();
  }, [tier, base.motion, opacity]);
  return (
    <Animated.View testID={testID} style={[styles.fill, { paddingHorizontal: direction.layout.gutter, paddingBottom: base.spacing['7'], opacity }]}>
      <View testID={`${testID}.message`} style={styles.message}>
        <StatusMark kind="notice" size="m" testID={`${testID}.glyph`} />
        <View testID={`${testID}.titleBox`} style={[styles.stretch, { marginTop: base.spacing['5'] }]}>
          <Heading script={script} level="title" align="center" focusOnMount testID={`${testID}.title`}>
            {title}
          </Heading>
        </View>
      </View>
      <View testID={`${testID}.actions`} style={[styles.stretch, { rowGap: base.spacing['3'] }]}>
        <Button variant="ink" label={retry.label} onPress={retry.onPress} script={script} tier={tier} testID={`${testID}.retry`} />
        {close !== undefined && (
          <View style={styles.centre}>
            <Button variant="text" height="cta" align="center" label={close.label} onPress={close.onPress} script={script} tier={tier} testID={`${testID}.close`} />
          </View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignSelf: 'stretch' },
  message: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
  centre: { alignItems: 'center' },
});
