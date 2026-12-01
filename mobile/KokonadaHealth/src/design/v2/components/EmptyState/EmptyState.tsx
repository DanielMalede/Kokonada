// EmptyState (F10; P3 §3 foreign, notInstalled, needsSignIn, noProvider, nothing playing; P7 §3 no source): a page's honest
// "nothing here", with at most one way on.
//
//   · An optional title in ui.title, text.primary, with the header role; spacing 3 (8); the body in ui.body,
//     text.secondary. Both centred, never capped. Every word is the caller's.
//   · Then spacing 7 (24) and one of: the caller's action, a Button (secondary unless the caller asks another variant:
//     P3's end of set draws `playing.more` in ink); or the caller's reserved place (P7's action is a reservedPlace in B2:
//     an inert outline in the lab, nothing in app builds); or nothing.
//   · No glyph or illustration, no live region, no alert: the page's Announcer speaks if anything must be spoken.

import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { Button, type ButtonVariant } from '../Button/Button.tsx';
import { textStyle, type TextScript } from '../Text/Text.tsx';

export interface EmptyAction {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
}

export interface EmptyStateProps {
  readonly title?: string;
  readonly body: string;
  readonly script: TextScript;
  /** The motion tier, for the action's press. */
  readonly tier: MotionTier;
  readonly action?: EmptyAction;
  /** A reserved place in the action's position (a ReservedSlot reservedPlace); ignored when there is an action. */
  readonly reserved?: ReactNode;
  readonly testID?: string;
}

export function EmptyState({ title, body, script, tier, action, reserved, testID = 'emptyState' }: EmptyStateProps) {
  const tokens = useTokens();
  const way = action !== undefined ? (
    <Button label={action.label} variant={action.variant ?? 'secondary'} script={script} onPress={action.onPress} tier={tier} testID={`${testID}.button`} />
  ) : (
    reserved
  );
  return (
    <View testID={testID} style={styles.column}>
      {title === undefined ? null : (
        <Text testID={`${testID}.title`} accessibilityRole="header" style={[textStyle(tokens, 'title', script, 'primary'), styles.centre]}>
          {title}
        </Text>
      )}
      <Text testID={`${testID}.body`} style={[textStyle(tokens, 'body', script, 'secondary'), styles.centre, { marginTop: tokens.base.spacing[title === undefined ? '0' : '3'] }]}>
        {body}
      </Text>
      {way === undefined || way === null ? null : (
        <View testID={`${testID}.action`} style={[styles.action, { marginTop: tokens.base.spacing['7'] }]}>
          {way}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch', alignItems: 'stretch' },
  centre: { textAlign: 'center' },
  action: { alignSelf: 'stretch', alignItems: 'center' },
});
