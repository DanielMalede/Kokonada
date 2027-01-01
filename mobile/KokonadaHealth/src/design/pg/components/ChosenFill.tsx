// The fill of a chosen chip, segment or tab: it fades in and out in .2 s (prototype:116, background-color .2s). A colour cannot
// run on the native driver, so the fill is a layer of its own under the label, and its opacity runs.
import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useFollow } from '../motion/anim';
import { usePG } from '../theme/PGProvider';

/** Lay it as the first child of the drawn shape. `borderWidth`: the shape's own, which the fill goes under. */
export function ChosenFill({ on, color, radius, borderWidth = 0, testID }: { on: boolean; color: string; radius: number; borderWidth?: number; testID?: string }) {
  const p = useFollow(on, usePG().motion.rowPressMs);
  return <Animated.View testID={testID} pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: -borderWidth, borderRadius: radius, backgroundColor: color, opacity: p }]} />;
}
