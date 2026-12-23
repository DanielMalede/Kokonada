// The list of what an action does (.cq :147-153): 14 on 1.5, a dot before each line, the line that cannot be undone in the full
// ink at 600. In two columns at 13 (.cq2 :159) until the text is large.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { rgbaString } from '../color/colour';
import { usePG } from '../theme/PGProvider';
import { PGText } from './PGText';
import { WEIGHT_MEDIUM, WEIGHT_STRONG } from './metrics';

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
const styles = StyleSheet.create({
  list: { gap: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 5 },
  half: { width: '50%', paddingEnd: 10 },
  head: { fontSize: 12.5, lineHeight: 12.5 * 1.45, letterSpacing: 12.5 * 0.03, marginTop: 2, marginBottom: -4, textAlign: 'left' },
  ruled: { borderTopWidth: 1, paddingTop: 10, marginTop: 2 },
  item: { paddingStart: 16 },
  dot: { position: 'absolute', start: 2, width: DOT_DP, height: DOT_DP, borderRadius: DOT_DP / 2 },
});
