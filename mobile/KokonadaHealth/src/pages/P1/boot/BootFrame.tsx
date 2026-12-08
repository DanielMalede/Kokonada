// BootFrame (B1 P1 spec §1 `boot`; P1-K B): the boot group's layout is the ground only. While an end
// tears down (`session: 'ending'`), one centred ProgressText `shell.ending` shows after
// feedback.progressDelay and is announced politely once (ProgressText's own delay). The end notice is
// the age page's, never this frame's.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressText } from '../../../design/v2/components/ProgressText/ProgressText.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';
import { useShell } from '../navigation/shellContext.ts';

export function BootFrame({ ending }: { readonly ending: boolean }) {
  const tokens = useTokens();
  const copy = useCopy();
  const { script, tier } = useShell();
  return (
    <View testID="boot.frame" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      {ending && <ProgressText label={copy.text('shell.ending' as never)} script={script} tier={tier} testID="boot.ending" />}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
