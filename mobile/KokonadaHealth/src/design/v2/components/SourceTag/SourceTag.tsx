// SourceTag (F10 G8-6; P3 §2 item 9; RB2-P3-3): one line of meta text that names the provider's state, provider.beta.
//
//   · The meta role: ui.caption, since the type tokens have no ui.meta yet (UI-454), in text.secondary, at the start of the
//     page's direction. Never capped; at font 2.0 it wraps.
//   · The words are the caller's (a G5 sentence); the tag types none. It never infers the provider: the page renders it
//     only on the Spotify adapter's view, never on the no-provider adapter's (provider 'none').
//   · Plain text: no role and no live region.

import React from 'react';
import { Text } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { textAlignStyles, textStyle, type TextScript } from '../Text/Text.tsx';

export interface SourceTagProps {
  /** provider.beta, resolved by the caller. */
  readonly label: string;
  readonly script: TextScript;
  readonly testID?: string;
}

export function SourceTag({ label, script, testID = 'sourceTag' }: SourceTagProps) {
  const tokens = useTokens();
  return (
    <Text testID={testID} style={[textAlignStyles.start, textStyle(tokens, 'caption', script, 'secondary')]}>
      {label}
    </Text>
  );
}
