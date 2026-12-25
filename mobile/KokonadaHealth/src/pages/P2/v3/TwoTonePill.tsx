// The board's glass pill with two tones (prototype :530 the context pill, :1259 PLANP): a quiet part in the second tone, then the
// chosen value in the first (UI-1002). The same glass and size as the secondary pill; one label for TalkBack.
import React from 'react';
import { StyleSheet } from 'react-native';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { PILL, VISUAL_PAD_Y, WEIGHT_MEDIUM } from '../../../design/pg/components/metrics';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';

/** .pill gap 6 (:51). */
const PILL_GAP_DP = 6;

export function TwoTonePill({ quiet, strong, accessibilityLabel, onPress, testID }: {
  quiet: string; /** The chosen value, in the first tone. */ strong?: string;
  accessibilityLabel?: string; onPress: () => void; testID: string;
}) {
  const name = accessibilityLabel ?? [quiet, strong].filter(Boolean).join(' ');
  return (
    <Pressable48 testID={testID} onPress={onPress} accessibilityLabel={name} glassRadius={PILL} visualTestID={`${testID}.visual`} visualStyle={styles.pill}>
      <PGText step="label" tone={2} weight={WEIGHT_MEDIUM}>{quiet}</PGText>
      {strong ? <PGText step="label" tone={1} weight={WEIGHT_MEDIUM}>{strong}</PGText> : null}
    </Pressable48>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: PEBBLE.components.secondaryButton.visualHeightDp, paddingVertical: VISUAL_PAD_Y, flexDirection: 'row', gap: PILL_GAP_DP, alignItems: 'center', justifyContent: 'center', paddingHorizontal: PEBBLE.spacing.chip.padXDp, borderRadius: PILL },
});
