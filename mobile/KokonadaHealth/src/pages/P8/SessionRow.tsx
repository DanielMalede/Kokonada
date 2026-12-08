// SessionRow (P8 spec §2 "SessionRow", §5; charter §3, P8-D B; F10 group H, its G8 at P8). One past moment:
//   · min 72 (row.twoLine), 12 vertical padding, no dividers;
//   · leading: the MomentMark of the row's own points (40), then 16;
//   · line 1 the time (ui.body, text.primary, LTR-isolated by the caller); line 2 the source (ui.legal, text.secondary);
//   · a row that can begin again is one single-flight button (the page latches it) with the row's label and hint and a
//     trailing chevron (icon.s, text.secondary) that points to the end; any other row is plain text with its label.
//   · No state word, no tint, no haptic. Memoised: a row re-renders only when its own props change (QA-151).

import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../design/v2/components/Icon/Icon.tsx';
import { MomentMark } from '../../design/v2/components/MomentMark/MomentMark.tsx';
import { Text, type TextScript } from '../../design/v2/components/Text/Text.tsx';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import type { ArchiveRowView } from './archiveParse.ts';

export interface SessionRowProps {
  readonly row: ArchiveRowView;
  /** The time line, LTR-isolated, or null when the row has no readable time. */
  readonly time: string | null;
  /** The source line, or null for none. */
  readonly source: string | null;
  readonly label: string;
  /** archive.row.begin.hint, for a row that can begin again. */
  readonly hint: string;
  readonly script: TextScript;
  /** Present only when the row can begin again. */
  readonly onBegin?: (row: ArchiveRowView) => void;
  readonly testID?: string;
}

function SessionRowView({ row, time, source, label, hint, script, onBegin, testID = 'sessionRow' }: SessionRowProps) {
  const tokens = useTokens();
  const actionable = onBegin !== undefined && row.taps.length > 0;
  const body = (
    <View testID={`${testID}.body`} style={[styles.body, { minHeight: tokens.base.row.twoLine, paddingVertical: tokens.base.spacing['4'] }]}>
      <MomentMark points={row.taps} testID={`${testID}.mark`} />
      <View style={[styles.lines, { marginStart: tokens.base.spacing['5'] }]}>
        {time === null ? null : <Text testID={`${testID}.time`} role="body" script={script} tone="primary">{time}</Text>}
        {source === null ? null : <Text testID={`${testID}.source`} role="legal" script={script} tone="secondary">{source}</Text>}
      </View>
      {actionable ? (
        <View testID={`${testID}.chevron`} style={styles.chevron}>
          <Icon name="back" size="s" tone="secondary" />
        </View>
      ) : null}
    </View>
  );
  if (actionable) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        onPress={() => onBegin(row)}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View testID={testID} accessible accessibilityLabel={label}>
      {body}
    </View>
  );
}

export const SessionRow = memo(SessionRowView);

const styles = StyleSheet.create({
  body: { flexDirection: 'row', alignItems: 'center' },
  lines: { flex: 1 },
  // The set has no forward chevron (DT-10): the back chevron, turned to point to the end. It mirrors under RTL with
  // the back glyph's own mirroring, so it always points to the end.
  chevron: { transform: [{ scaleX: -1 }] },
});
