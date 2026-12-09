// ConnectionBanner (F10 group E; P1 §2 notice slot, §3 down / reconnecting / backOnline, §6): the connection's notice on
// connect and main.
//
//   · In the notice slot's flow, as wide as the column, at least row.min (56) tall. Ink only (DSN-020): notice.surface in a
//     notice.border keyline at notice.radius, padded by notice.padding, as InlineNotice. Never a state colour, the alert
//     role or a live region: the page's Announcer speaks each transition, politely, within the page's limits (P1 §6).
//   · down: InlineNotice's anatomy at every font scale (P1 §3.1 items 1 to 3; the designer's 1b): the notice glyph
//     (StatusMark, icon.s, text.secondary) at the start, aligned to the first line; notice.iconGap; the text column at
//     flex 1, the title (ui.body, text.primary) then the body (ui.body, text.secondary); then spacing.3 and, under the text,
//     an action row with "Try again", a text Button of at least target.min, at its end. Never beside the words: at font 2.0
//     on 320 dp that left Hebrew about 110 dp. One banner for every cause (P1-N A).
//   · reconnecting: ProgressText inline at the start (1k): no delay, no fade and no announcement of its own; the banner's
//     entry fade carries the words and the page's Announcer speaks the transition once. No glyph and no action.
//   · backOnline: the caller's words, no action.
//   · It mirrors with the page: in RTL the glyph is on the right and the action on the left (P1 §3).
//   · Presentational only: which state shows, the hold, the 5 s announcement cap and the storm cap are the page's
//     (system/connectionDisplay.ts). Every word is the caller's.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { Button } from '../Button/Button.tsx';
import { LineStrut } from '../LineStrut/LineStrut.tsx';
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
  // UI-new11: the Try-again target is target.min tall while its label's line is shorter; half the difference is given
  // back under it, so the space below the glyphs matches the padding above. Never more: at font 2.0 the line fills it.
  // RA-9: it is taken from the box's own bottom padding, never by a negative margin on a child, so the 48 dp target stays
  // inside its row, its column and the banner, where Android delivers a touch.
  // D352-1: the label's line is the platform's, read from a ui.label strut laid over the actions (it takes no room), never
  // token × font scale, which Android 14 and later do not draw. Until it is laid out nothing is given back.
  const [labelLine, setLabelLine] = useState<number | null>(null);
  const actionSlack = labelLine === null ? 0 : Math.max(0, tokens.base.target.min - labelLine);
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
          paddingTop: notice.padding.vertical,
          paddingBottom: props.state === 'down' ? Math.max(tokens.base.spacing['0'], notice.padding.vertical - actionSlack / 2) : notice.padding.vertical,
        },
      ]}
    >
      {props.state === 'reconnecting' ? (
        <ProgressText label={props.label} script={script} tier={tier} align="start" inline testID={`${testID}.progress`} />
      ) : (
        <View testID={`${testID}.row`} style={styles.row}>
          {props.state === 'down' && <StatusMark kind="notice" size="s" line={{ role: 'body', script }} testID={`${testID}.glyph`} />}
          <View testID={`${testID}.column`} style={[styles.column, props.state === 'down' ? { marginStart: notice.iconGap } : null]}>
            <Text role="body" script={script} testID={`${testID}.title`}>
              {props.state === 'down' ? props.title : props.label}
            </Text>
            {props.state === 'down' && (
              <Text role="body" script={script} tone="secondary" testID={`${testID}.body`}>
                {props.body}
              </Text>
            )}
            {props.state === 'down' && (
              <View testID={`${testID}.actions`} style={[styles.actions, { marginTop: tokens.base.spacing['3'] }]}>
                <LineStrut role="label" script={script} overlay onLineHeight={setLabelLine} testID={`${testID}.labelLine`} />
                <Button variant="text" label={props.retry.label} onPress={props.retry.onPress} script={script} tier={tier} testID={`${testID}.retry`} />
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
  // The end of the row: the right in LTR, the left under RTL (P1 §3: "the action on the left").
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
