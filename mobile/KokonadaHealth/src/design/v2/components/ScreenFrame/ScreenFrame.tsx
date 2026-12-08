// ScreenFrame (F10 group B): a v2 page's frame on the plain ground (P1 A, P11 S.1).
//
//   · Edge to edge: the ground token runs under the system bars; the content clears the top inset.
//   · The column: at most content.maxWidth wide, centred on large screens (P1 §3 large), within the layout.gutter.
//   · A fixed footer (the Well) sits in the same column below the content and clears the bottom inset, or the keyboard's
//     inset while it is open, so it rides on the keyboard (F5). Without a footer the content clears the bottom inset.
//   · scroll: the content scrolls, at least the viewport tall (so a page can lay it out as space-between, P11 S.1), with
//     the indicator shown, and taps reach a field while the keyboard is up.
//   · The insets are the page's: the composition root measures them (safe area, and the IME's bottom inset under
//     edge-to-edge), as the reader's are passed in. None given is zero, never a guess.
//   · onScroll and scrollRef (scroll only): the page observes its own ScrollView (a ScrollCue, a TopBar hairline once
//     scrolled) at one event per frame (16 ms), and drives it (to the top, to a field). Without them, nothing changes.
//   · It mirrors with the page: no side is named and no direction set.

import React, { type ReactNode, type Ref } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';

export interface FrameInsets {
  readonly top: number;
  readonly bottom: number;
  /** The keyboard's bottom inset while it is open (0 or absent when closed). */
  readonly keyboard?: number;
}

export interface ScreenFrameProps {
  readonly children: ReactNode;
  readonly insets?: FrameInsets;
  readonly footer?: ReactNode;
  readonly scroll?: boolean;
  /** Each scroll event of the frame's ScrollView, one per frame (scroll only). */
  readonly onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** The frame's ScrollView, for a page that scrolls it (scroll only). */
  readonly scrollRef?: Ref<React.ComponentRef<typeof ScrollView>>;
  readonly testID?: string;
}

/** One scroll event per frame: 1000 ms / 60. */
const SCROLL_THROTTLE_MS = 16;

const NONE: FrameInsets = { top: 0, bottom: 0 };

export function ScreenFrame({ children, insets = NONE, footer, scroll = false, onScroll, scrollRef, testID = 'screenFrame' }: ScreenFrameProps) {
  const tokens = useTokens();
  const column = { maxWidth: tokens.base.content.maxWidth, paddingHorizontal: tokens.direction.layout.gutter };
  const bottom = Math.max(insets.bottom, insets.keyboard ?? 0);
  const content = (
    <View testID={`${testID}.column`} style={[styles.column, scroll ? styles.grow : styles.fill, column, footer === undefined && { paddingBottom: insets.bottom }]}>
      {children}
    </View>
  );
  return (
    <View testID={testID} style={[styles.fill, { backgroundColor: tokens.color.ground.hex, paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          testID={`${testID}.scroll`}
          onScroll={onScroll}
          scrollEventThrottle={onScroll === undefined ? undefined : SCROLL_THROTTLE_MS}
          contentContainerStyle={styles.grow}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
      {footer !== undefined && (
        <View testID={`${testID}.footer`} style={[styles.column, column, { paddingBottom: bottom }]}>
          {footer}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  column: { width: '100%', alignSelf: 'center' },
});
