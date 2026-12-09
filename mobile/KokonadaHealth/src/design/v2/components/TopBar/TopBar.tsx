// TopBar (F10 group A; P1 §2 Top row and TopBar variants, §B.1, §3 font 2.0 and large): the top row of a screen.
//
//   · root (main's tabs): transparent, with no fill, title or hairline. The caller's end slot holds the Avatar, whose disc
//     (avatar.size) sits on the end gutter, so its avatar.target overhangs the disc by half the difference (6).
//   · pushed: a back IconButton at the start (the back chevron mirrors in RTL through the icon set), then the title in
//     ui.title, start-aligned, a header.
//   · modal: the title at the start, on the gutter, and a close IconButton at the end. With no title (absent, empty or
//     blank: a modal whose page carries its own heading) no header node exists at all, so TalkBack never announces an
//     empty header; an inert spacer holds the start and the close stays at the end, the bar its full height.
//   · An IconButton's icon sits on the gutter: its target.min target overhangs the icon.m icon by half the difference.
//   · Every variant is at least topBar.height plus the top inset, which it pads above the row. The title is never capped:
//     at font 2.0 it wraps and the bar grows (P1 §3). The row sits in the content.maxWidth column (P1 §3 large).
//   · hairline: a pushed or modal bar draws a topBar.hairline line in line.control under it (the reader once scrolled,
//     P1 §B.1); none until asked, and never on root.
//   · Every word is the caller's (the title, and the back and close labels, legal.reader.close on the reader).

import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { Heading } from '../Heading/Heading.tsx';
import { IconButton } from '../IconButton/IconButton.tsx';
import type { TextScript } from '../Text/Text.tsx';

interface TopBarAction {
  /** The accessible name, resolved by the caller. */
  readonly label: string;
  readonly onPress: () => void;
}
interface TopBarBase {
  /** The top system inset, measured by the composition root (0 when absent). */
  readonly topInset?: number;
  readonly testID?: string;
}
export interface TopBarRoot extends TopBarBase {
  readonly variant: 'root';
  /** The end slot: the Avatar. */
  readonly end?: ReactNode;
}
export interface TopBarPushed extends TopBarBase {
  readonly variant: 'pushed';
  readonly title: string;
  readonly back: TopBarAction;
  readonly script: TextScript;
  readonly hairline?: boolean;
}
export interface TopBarModal extends TopBarBase {
  readonly variant: 'modal';
  /** Absent, empty or blank: no header at all (the page's own heading names the modal). */
  readonly title?: string;
  readonly close: TopBarAction;
  readonly script: TextScript;
  readonly hairline?: boolean;
}
export type TopBarProps = TopBarRoot | TopBarPushed | TopBarModal;

export function TopBar(props: TopBarProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { topInset = 0, testID = 'topBar' } = props;
  const gutter = direction.layout.gutter;
  const iconInset = gutter - (base.target.min - base.icon.m) / 2;
  const hairline = props.variant !== 'root' && props.hairline === true ? { borderBottomWidth: base.topBar.hairline, borderBottomColor: color.line.control.hex } : null;

  const row =
    props.variant === 'root'
      ? { justifyContent: 'flex-end' as const, paddingEnd: gutter - (base.avatar.target - base.avatar.size) / 2 }
      : props.variant === 'pushed'
        ? { paddingStart: iconInset, paddingEnd: gutter }
        : { paddingStart: gutter, paddingEnd: iconInset };

  const title = (text: string, script: TextScript) => (
    <View testID={`${testID}.titleBox`} style={styles.title}>
      <Heading script={script} level="title" testID={`${testID}.title`}>
        {text}
      </Heading>
    </View>
  );

  return (
    <View testID={testID} style={[styles.bar, { paddingTop: topInset }, hairline]}>
      <View testID={`${testID}.row`} style={[styles.row, { minHeight: base.topBar.height, maxWidth: base.content.maxWidth }, row]}>
        {props.variant === 'root' && props.end}
        {props.variant === 'pushed' && (
          <>
            <IconButton name="back" label={props.back.label} onPress={props.back.onPress} testID={`${testID}.back`} />
            {title(props.title, props.script)}
          </>
        )}
        {props.variant === 'modal' && (
          <>
            {props.title !== undefined && props.title.trim() !== '' ? (
              title(props.title, props.script)
            ) : (
              <View testID={`${testID}.spacer`} style={styles.title} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
            )}
            <IconButton name="close" label={props.close.label} onPress={props.close.onPress} testID={`${testID}.close`} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', width: '100%' },
  title: { flex: 1 },
});
