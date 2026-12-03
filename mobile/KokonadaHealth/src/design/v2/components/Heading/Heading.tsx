// Heading (F10 group C): a page's or a section's title. The header role, so TalkBack moves heading by heading (P1 §6);
// ui.display (the age title, P1 A.1 item 3; the wordmark, P11 S.1) or ui.title, at the direction's weight, in text.primary.
//
//   · Never capped or scaled (Text's rules): at font 2.0 it wraps, keeping its alignment (L7).
//   · focusOnMount moves TalkBack's focus to it once, when it mounts (the blocked title, ErrorState's title, P1 §6); a
//     re-render never moves it again. Inside a Sheet it waits for the Sheet's window to be shown (FocusGate, RA-12).
//   · Its words are the caller's.

import React, { useContext, useEffect, useRef } from 'react';
import { AccessibilityInfo, Text as RNText } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textAlignStyles, textStyle, type TextAlign, type TextScript } from '../Text/Text.tsx';
import { FocusGate } from './focusGate.ts';

export type HeadingLevel = 'display' | 'title';

export interface HeadingProps {
  readonly children: string;
  readonly script: TextScript;
  readonly level?: HeadingLevel;
  readonly align?: TextAlign;
  /** Move TalkBack's focus here once, at mount. */
  readonly focusOnMount?: boolean;
  readonly testID?: string;
}

export function Heading({ children, script, level = 'title', align = 'start', focusOnMount = false, testID = 'heading' }: HeadingProps) {
  const tokens = useTokens();
  const node = useRef<React.ComponentRef<typeof RNText>>(null);
  const focus = useRef(focusOnMount);
  const open = useContext(FocusGate);
  useEffect(() => {
    if (!focus.current || !open || node.current === null) return;
    focus.current = false;
    AccessibilityInfo.sendAccessibilityEvent(node.current as never, 'focus');
  }, [open]);
  return (
    <RNText
      ref={node}
      testID={testID}
      accessibilityRole="header"
      style={[align === 'center' ? textAlignStyles.center : textAlignStyles.start, textStyle(tokens, level, script, 'primary')]}
    >
      {children}
    </RNText>
  );
}
