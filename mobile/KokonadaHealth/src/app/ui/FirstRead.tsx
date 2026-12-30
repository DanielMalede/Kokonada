// What stands in for a page's first read, and what takes its place (T-4). The skeleton is drawn plain, so it comes with the
// page's own entrance; what replaces it plays the prototype's (L87 .enter), and what was held from the start comes with the
// page. Each is a view of its own: Android would keep the loading view's label on a view handed the next one's children.
import React, { useRef } from 'react';
import { View } from 'react-native';
import { EnterView, Entrance } from '../../design/pg/motion/Enter';
import { LINEAR } from '../../design/pg/motion/motion';
import { usePG } from '../../design/pg/theme/PGProvider';
import { layout } from '../theme/pebble';

/** `fades`: for what is placed by measuring it (the pebble's space): it must not rise while it is being measured. */
export function FirstRead({ waiting, skeleton, children, gap = layout.gap, fades = false }: {
  waiting: boolean; skeleton?: React.ReactNode; children: React.ReactNode; gap?: number; fades?: boolean;
}) {
  const { motion } = usePG();
  const waited = useRef(false);
  if (waiting) waited.current = true;
  if (waiting) return skeleton ? <View key="loading" style={{ gap }}>{skeleton}</View> : null;
  const style = { flex: 0, gap };
  if (fades) {
    return <Entrance key="content" joins={!waited.current} durationMs={motion.screenTransition.durationMs} easing={LINEAR} style={style}>{children}</Entrance>;
  }
  return <EnterView key="content" joins={!waited.current} style={style}>{children}</EnterView>;
}
