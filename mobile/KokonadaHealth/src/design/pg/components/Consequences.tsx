// The list of what an action does (.cq :147-153): 14 on 1.5, a dot before each line, the line that cannot be undone in the full
// ink at 600. In two columns at 13 (.cq2 :159) until the text is large.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PGText } from './PGText';
import { BORDER_DP, GAP_DP, SPACE, WEIGHT_MEDIUM, WEIGHT_STRONG } from './metrics';

export type Consequence = { text: string; strong?: boolean; testID?: string; tone?: 1 | 2 };

/** .cqh (:156): what the list under it is ("יימחקו מהחשבון ומהמכשיר"). */
export function ConsequenceHead({ children }: { children: string }) {
  return <PGText step="caption" tone={3} weight={WEIGHT_MEDIUM} accessibilityRole="header" style={styles.head}>{children}</PGText>;
}

export function Consequences({ items, columns = 1, ruled = false }: { items: readonly Consequence[]; columns?: 1 | 2; /** .cqn (:150): a hairline over it, for what is said apart from the list above. */ ruled?: boolean }) {
  const { t, stackPairs } = usePG();
  const two = columns === 2 && !stackPairs;
  const size = two ? 13 : 14;
  const line = size * 1.5;
  return (
    <View style={[two ? styles.grid : styles.list, ruled ? [styles.ruled, { borderTopColor: rgbaString(t.hairline) }] : null]}>
      {items.map((it, i) => (
        <View key={i} accessible accessibilityLabel={it.text} style={[styles.item, two ? styles.half : null]}>
          <View style={[styles.dot, { top: size * 0.62, backgroundColor: rgbaString(t.text[it.strong ? 1 : 3]) }]} />
          <PGText step="label" testID={it.testID} tone={it.strong ? 1 : it.tone ?? 2} weight={it.strong ? WEIGHT_STRONG : undefined} style={{ fontSize: size, lineHeight: line, textAlign: 'left' }}>{it.text}</PGText>
        </View>
      ))}
    </View>
  );
}

const DOT_DP = 5;
/** .cq gap 7 (:147), .cq2 row gap 5 (:159). */
const LIST_GAP_DP = 7;
const GRID_GAP_DP = 5;
/** .cqh 12.5 on 1.45 with .03em (:156). */
const HEAD_SP = 12.5;
const styles = StyleSheet.create({
  list: { gap: LIST_GAP_DP },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: GRID_GAP_DP },
  half: { width: '50%', paddingEnd: GAP_DP },
  head: { fontSize: HEAD_SP, lineHeight: HEAD_SP * 1.45, letterSpacing: HEAD_SP * 0.03, marginTop: SPACE.s2, marginBottom: -SPACE.s4, textAlign: 'left' },
  ruled: { borderTopWidth: BORDER_DP, paddingTop: GAP_DP, marginTop: SPACE.s2 },
  item: { paddingStart: SPACE.s16 },
  dot: { position: 'absolute', start: 2, width: DOT_DP, height: DOT_DP, borderRadius: DOT_DP / 2 },
});
