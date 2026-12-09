// StateHeadline (P7 spec §2 item 1, §4; new, legal class): "Read as {word}" in ui.display, start-aligned, wrapping,
// then 8 and the meta "{confidence} · {age}" in ui.body, text.secondary. The only display line on the page.
//   · Keyed from `affect` only (the model's word key); never tinted: there is no tint prop.
//   · `body.state.readAs`, the word and the confidence word are R: while held each holds its line as a heldCopy
//     ReservedSlot, so nothing moves when the approved text lands. The header role, one node.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ReservedSlot, Text, type TextScript } from '../../../design/v2/components/index.ts';
import { useTokens } from '../../../design/v2/tokens/useTokens.ts';

export interface StateHeadlineProps {
  /** The resolved "Read as {word}", or null while it is held. */
  readonly readAs: string | null;
  /** The resolved "{confidence} · {age}", or null while the confidence word is held. */
  readonly meta: string | null;
  /** The age alone, drawn after the held confidence word while that word is held. */
  readonly age: string | null;
  readonly script: TextScript;
  /** The lab's marker on a held slot, drawn only in the lab. */
  readonly labTag?: string;
  readonly testID?: string;
}

export function StateHeadline({ readAs, meta, age, script, labTag, testID = 'stateHeadline' }: StateHeadlineProps) {
  const tokens = useTokens();
  return (
    <View testID={testID} accessible accessibilityRole="header" accessibilityLabel={[readAs, meta ?? age].filter(Boolean).join(', ')} style={styles.column}>
      {readAs === null ? (
        <ReservedSlot kind="heldCopy" id="body.state.readAs" role="display" script={script} lines={2} lines2x={4} tag={labTag} testID={`${testID}.held`} />
      ) : (
        <Text role="display" script={script} testID={`${testID}.readAs`}>{readAs}</Text>
      )}
      <View style={[styles.meta, { marginTop: tokens.base.spacing['3'] }]}>
        {meta !== null ? (
          <Text role="body" script={script} tone="secondary" testID={`${testID}.meta`}>{meta}</Text>
        ) : (
          <>
            <ReservedSlot kind="heldCopy" id="body.confidence" role="body" script={script} lines={1} lines2x={2} tag={labTag} testID={`${testID}.confidence.held`} />
            {age === null ? null : <Text role="body" script={script} tone="secondary" testID={`${testID}.age`}>{age}</Text>}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
  meta: { alignSelf: 'stretch' },
});
