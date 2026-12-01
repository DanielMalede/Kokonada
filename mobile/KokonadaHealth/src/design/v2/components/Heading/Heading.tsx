// Heading (F10 group C): a page's or a section's title. The header role, so TalkBack moves heading by heading (P1 §6);
// ui.display (the age title, P1 A.1 item 3; the wordmark, P11 S.1) or ui.title, at the direction's weight, in text.primary.
//
//   · Never capped or scaled (Text's rules): at font 2.0 it wraps, keeping its alignment (L7).
//   · focusOnMount moves TalkBack's focus to it once, when it mounts (the blocked title, ErrorState's title, P1 §6); a
//     re-render never moves it again.
//   · Its words are the caller's.

import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Text as RNText } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textAlignStyles, textStyle, type TextAlign, type TextScript } from '../Text/Text.tsx';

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
  useEffect(() => {
    if (!focus.current || node.current === null) return;
    AccessibilityInfo.sendAccessibilityEvent(node.current as never, 'focus');
  }, []);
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
