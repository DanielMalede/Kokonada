// One line of words in which a contact address is never split by a wrap (test build, B1 designer: privacy@kokonada.com
// broke before ".com" at 2.0 and in RTL). React Native has no no-break span, so each address is an inline View: the line
// wraps before it, never inside it. The words are drawn verbatim (A.5: no truncation, no transform); the line keeps one
// accessible name, since a screen reader reads an inline view's words apart from the text around them.
//
// Legal surface: plain ink, no motion, no tint.

import React from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { textStyle, type TextScript, type TextTone, type TypeRole } from '../../../design/v2/components/Text/Text.tsx';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';

/** An e-mail address; a trailing full stop is the sentence's, not the address's. */
const ADDRESS = /[A-Za-z0-9._%+-]*[A-Za-z0-9_%+-]@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

export interface TextSegment {
  readonly text: string;
  readonly address: boolean;
}

export function splitAddresses(text: string): TextSegment[] {
  const out: TextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(ADDRESS)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), address: false });
    out.push({ text: m[0], address: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), address: false });
  return out;
}

export interface NoBreakTextProps {
  readonly text: string;
  readonly role: TypeRole;
  readonly script: TextScript;
  readonly tone?: TextTone;
  readonly selectable?: boolean;
  readonly testID?: string;
}

export function NoBreakText({ text, role, script, tone = 'primary', selectable, testID = 'text' }: NoBreakTextProps) {
  const tokens = useTokens();
  const style = [styles.start, textStyle(tokens, role, script, tone)];
  const segments = splitAddresses(text);
  const hasAddress = segments.some((s) => s.address);
  if (!hasAddress) {
    return (
      <RNText testID={testID} selectable={selectable} selectionColor={selectable ? tokens.color.selection.hex : undefined} style={style}>
        {text}
      </RNText>
    );
  }
  return (
    <RNText testID={testID} accessibilityLabel={text} style={style}>
      {segments.map((s, i) => s.address ? (
        <View key={i} testID={`${testID}.address`}>
          <RNText testID={`${testID}.address.text`} selectable={selectable} selectionColor={selectable ? tokens.color.selection.hex : undefined} style={style}>
            {s.text}
          </RNText>
        </View>
      ) : s.text)}
    </RNText>
  );
}

const styles = StyleSheet.create({ start: { textAlign: 'left' } });
