// A short word over the screen (.toast :84): glass, 14 on 1.4, as wide as its words and never wider than the screen less 40. It
// pops in .3 s and leaves in .24, takes no touch, and is read politely. The caller says where it stands and how long.
import React, { useEffect } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { GlassPanel } from '../glass/GlassPanel';
import { FrostGateContext, usePopOnFrost } from '../glass/frostFirst';
import { popStyle, run } from '../motion/anim';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';

export function Toast({ text, place, testID = 'toast', leaving = false, onGone }: { text: string; /** Its time is up: it goes, and then calls `onGone`. */ leaving?: boolean; onGone?: () => void; place: { top: number } | { bottom: number }; testID?: string }) {
  const { motion } = usePG();
  const { p, gate, forget } = usePopOnFrost(motion.toastPopMs);
  useEffect(() => {
    if (!leaving) return;
    forget();
    run(p, 0, motion.leaveMs, undefined, 0, (finished) => { if (finished) onGone?.(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it leaves once
  }, [leaving]);
  return (
    <Animated.View pointerEvents="none" style={[styles.place, place, popStyle(p, motion.popFrom)]}>
      <FrostGateContext.Provider value={gate}>
        <GlassPanel usage="dialogs" dimmed={false} radius={PEBBLE.radius.toast} testID={`${testID}-panel`} style={styles.panel}>
          <View testID={testID} accessibilityLiveRegion={leaving ? 'none' : 'polite'} importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}><PGText step="label" style={styles.text}>{text}</PGText></View>
        </GlassPanel>
      </FrostGateContext.Provider>
    </Animated.View>
  );
}

/** 20 from each side of the window, and 11 by 20 inside (.toast :85). */
const SIDE_DP = 20;
const PAD_Y_DP = 11;
const styles = StyleSheet.create({
  place: { position: 'absolute', left: SIDE_DP, right: SIDE_DP, alignItems: 'center' },
  panel: { paddingVertical: PAD_Y_DP, paddingHorizontal: SIDE_DP },
  text: { lineHeight: 14 * 1.4, textAlign: 'center' },
});
