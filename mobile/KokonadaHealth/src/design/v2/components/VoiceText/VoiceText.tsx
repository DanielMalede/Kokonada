// VoiceText (F10 group C): the voice, set in type.face.voice (Bellefair, its one bundled file) at a voice role, never
// below type.voice.minSize (the designer's inventory: "VoiceText (≥24 only)").
//
//   · voice.m is the base's (P10 §1 item 3, the step line; P11 S.1, the tagline); voice.l is the direction's.
//   · Centred by default (both callers centre it), or at the start. In text.primary unless asked.
//   · Never capped, scaled down or ellipsised (P10 §5, QA-013): at font 2.0 it wraps and its box grows.
//   · Plain text: no role and no live region. Its words are the caller's; the U+05F4 guard on them is the page's (CMP-122).

import React from 'react';
import { Text as RNText, type TextStyle } from 'react-native';
import { useTokens, type Tokens } from '../../tokens/useTokens.ts';
import { BUNDLED_FACES, fontFace } from '../../typeface/faces.ts';
import { textAlignStyles, type TextAlign, type TextScript, type TextTone } from '../Text/Text.tsx';

export type VoiceSize = 'm' | 'l';

/** The style of the voice at `size` in `script` and `tone`, all from the tokens. */
export function voiceStyle(tokens: Pick<Tokens, 'base' | 'direction' | 'color'>, size: VoiceSize, script: TextScript, tone: TextTone): TextStyle {
  const t = size === 'm' ? tokens.base.type.voice.m[script] : tokens.direction.type.voice.l[script];
  const family = tokens.base.type.face.voice;
  const face = BUNDLED_FACES.find((f) => f.family === family);
  if (face === undefined) throw new Error(`no bundled font file draws the voice face ${family}`);
  return {
    ...fontFace(family, face.weight),
    fontSize: Math.max(t.size, tokens.base.type.voice.minSize),
    lineHeight: t.lineHeight,
    letterSpacing: t.tracking * t.size,
    color: tokens.color.text[tone].hex,
  };
}

export interface VoiceTextProps {
  readonly children: string;
  readonly script: TextScript;
  readonly size?: VoiceSize;
  readonly align?: TextAlign;
  readonly tone?: TextTone;
  readonly testID?: string;
}

export function VoiceText({ children, script, size = 'm', align = 'center', tone = 'primary', testID = 'voiceText' }: VoiceTextProps) {
  const tokens = useTokens();
  return (
    <RNText testID={testID} style={[align === 'center' ? textAlignStyles.center : textAlignStyles.start, voiceStyle(tokens, size, script, tone)]}>
      {children}
    </RNText>
  );
}
