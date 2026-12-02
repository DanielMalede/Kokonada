// MarkChip (F10 group G; P6 §3 "MarkChip", CMP-074): a provider's mark in a 40 dp chip, the row's leading slot (the
// Health Connect logo on P6's rows).
//
//   · 40 dp (spacing.9, the row's leading slot), radius.s. The mark is contained inside spacing.3 of padding, never
//     cropped or stretched, and never faded in (fadeDuration 0: Android's Image fades a new source in by default).
//   · Dark face: the mark on a white chip, never on navy and never on the field (CMP-074). Light face: the mark on the
//     light ground, the chip transparent.
//   · The white: the Abyss tokens carry no white on the dark face, so the chip reads the light face's surface1
//     (#FFFFFF), the one white the direction defines, until a chip token of its own lands (UI-514).
//   · The mark comes only from the caller, out of the asset manifest: the chip names no file and no provider.
//   · Hidden from TalkBack and from touch: the row's words name the provider. It never mirrors.

import React from 'react';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { DIRECTIONS } from '../../tokens/tokens.generated.ts';
import { useTokens } from '../../tokens/useTokens.ts';

export interface MarkChipProps {
  /** The mark, from the asset manifest (the caller's). */
  readonly source: ImageSourcePropType;
  readonly testID?: string;
}

export function MarkChip({ source, testID = 'markChip' }: MarkChipProps) {
  const { id, face, base, direction } = useTokens();
  const side = base.spacing['9'];
  const pad = base.spacing['3'];
  const chip = face === 'dark' ? DIRECTIONS[id].color.light.surface1.hex : 'transparent';
  return (
    <View
      testID={testID}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.chip, { width: side, height: side, borderRadius: direction.radius.s, backgroundColor: chip }]}
    >
      <Image testID={`${testID}.mark`} source={source} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: side - 2 * pad, height: side - 2 * pad }} />
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignItems: 'center', justifyContent: 'center' },
});
