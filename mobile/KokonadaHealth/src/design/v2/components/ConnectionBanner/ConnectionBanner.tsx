// ConnectionBanner (F10 group E; P1 §2 notice slot, §3 down / reconnecting / backOnline, §6): the connection's notice on
// connect and main.
//
//   · In the notice slot's flow, as wide as the column, at least row.min (56) tall. Ink only (DSN-020): notice.surface in a
//     notice.border keyline at notice.radius, padded by notice.padding, as InlineNotice. Never a state colour, the alert
//     role or a live region: the page's Announcer speaks each transition, politely, within the page's limits (P1 §6).
//   · down: the notice glyph (StatusMark, icon.s, text.secondary) at the start, aligned to the first line; notice.iconGap;
//     the title (ui.body, text.primary) and the body (ui.body, text.secondary) at flex 1; then "Try again", a text Button
//     of at least target.min at the end. One banner for every cause (P1-N A).
//   · reconnecting: ProgressText at the start (its own 400 ms delay and fade), no glyph and no action.
//   · backOnline: the caller's words, no action.
//   · It mirrors with the page: in RTL the glyph is on the right and the action on the left (P1 §3).
//   · Presentational only: which state shows, the hold, the 5 s announcement cap and the storm cap are the page's
//     (system/connectionDisplay.ts). Every word is the caller's.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { Button } from '../Button/Button.tsx';
import { ProgressText } from '../ProgressText/ProgressText.tsx';
import { StatusMark } from '../StatusMark/StatusMark.tsx';
import { Text, type TextScript } from '../Text/Text.tsx';

interface BannerBase {
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID?: string;
}
/** down (shell.unreachable.title, shell.offline.body, shell.offline.retry). */
export interface BannerDown extends BannerBase {
  readonly state: 'down';
  readonly title: string;
  readonly body: string;
  readonly retry: { readonly label: string; readonly onPress: () => void };
}
/** reconnecting (shell.reconnecting) or backOnline (shell.backOnline). */
export interface BannerWords extends BannerBase {
  readonly state: 'reconnecting' | 'backOnline';
  readonly label: string;
}
export type ConnectionBannerProps = BannerDown | BannerWords;

export function ConnectionBanner(props: ConnectionBannerProps) {
  const tokens = useTokens();
  const { script, tier, testID = 'connectionBanner' } = props;
  const notice = tokens.direction.notice;
  return (
    <View
      testID={testID}
      style={[
        styles.box,
        {
          minHeight: tokens.base.row.min,
          backgroundColor: tokens.color.notice.surface.hex,
          borderColor: tokens.color.notice.border.hex,
          borderWidth: notice.border,
          borderRadius: notice.radius,
          paddingHorizontal: notice.padding.horizontal,
          paddingVertical: notice.padding.vertical,
        },
      ]}
    >
      {props.state === 'reconnecting' ? (
        <ProgressText label={props.label} script={script} tier={tier} align="start" testID={`${testID}.progress`} />
      ) : (
        <View testID={`${testID}.row`} style={styles.row}>
          {props.state === 'down' && <StatusMark size="s" line={{ role: 'body', script }} testID={`${testID}.glyph`} />}
          <View style={[styles.column, props.state === 'down' ? { marginStart: notice.iconGap } : null]}>
            <Text role="body" script={script} testID={`${testID}.title`}>
              {props.state === 'down' ? props.title : props.label}
            </Text>
            {props.state === 'down' && (
              <Text role="body" script={script} tone="secondary" testID={`${testID}.body`}>
                {props.body}
              </Text>
            )}
          </View>
          {props.state === 'down' && (
            <View style={[styles.action, { marginStart: tokens.base.spacing['3'] }]}>
              <Button variant="text" label={props.retry.label} onPress={props.retry.onPress} script={script} tier={tier} testID={`${testID}.retry`} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
  action: { alignSelf: 'center' },
});
