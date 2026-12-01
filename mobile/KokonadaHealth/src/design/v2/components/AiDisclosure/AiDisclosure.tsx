// AiDisclosure (F10 group F, the legal group; P10 §1 item 2 and charter §3; P11 S.1 item 1): the AI line, one shared
// constant for P10's top and P11's first layer (items 38 and 77).
//
//   · It renders the held key legal.aiDisclosure.short and never types its words. It asks the caller's copy lookup for that
//     one key; the approved sentence enters with the held branch, locked to the consent version, and never through this
//     file or legalCopy.ts (QA-080).
//   · While the key is held (the lookup answers null, undefined, or only white space), it is a heldCopy ReservedSlot at the
//     key's budget: 4 lines in Latin and 5 in Hebrew at 1.0, 8 and 9 at 2.0 (P10 §6; UI-433), so it never collapses and
//     the plate never moves when the sentence lands (P10 charter §3).
//   · The info glyph (StatusMark, icon.xs 16, text.secondary) at the start, aligned to the first line; 8; then the words in
//     ui.legal, text.secondary, at flex 1. In RTL the glyph sits on the right and the words align right (P10 §2).
//   · No state input, no tint (R3), never a live region or an alert (the designer's SHIP checklist), never capped (QA-013).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { ReservedSlot } from '../ReservedSlot/ReservedSlot.tsx';
import { StatusMark } from '../StatusMark/StatusMark.tsx';
import { Text, type TextScript } from '../Text/Text.tsx';

/** The one key this line renders (P10 §6, P11 §C): the shared AI constant. */
export const AI_DISCLOSURE_KEY = 'legal.aiDisclosure.short';
export type AiDisclosureKey = typeof AI_DISCLOSURE_KEY;

/** The key's budget at 1.0, in lines of ui.legal (P10 §6: 4 EN, 5 HE). */
export const AI_DISCLOSURE_LINES: Readonly<Record<TextScript, number>> = { latin: 4, hebrew: 5 };
/** The key's budget at 2.0, in lines of ui.legal (P10 §6: 8 EN, 9 HE; UI-433). */
export const AI_DISCLOSURE_LINES_2X: Readonly<Record<TextScript, number>> = { latin: 8, hebrew: 9 };

export interface AiDisclosureProps {
  /** The caller's copy lookup for the held key: the approved sentence, or null while it is held. */
  readonly copy: (key: AiDisclosureKey) => string | null;
  readonly script: TextScript;
  /** The lab's marker on the held slot ("RESERVED · not final"), drawn only in the lab. */
  readonly labTag?: string;
  readonly testID?: string;
}

export function AiDisclosure({ copy, script, labTag, testID = 'aiDisclosure' }: AiDisclosureProps) {
  const tokens = useTokens();
  const words = copy(AI_DISCLOSURE_KEY);
  return (
    <View testID={testID} style={styles.row}>
      <StatusMark kind="notice" size="xs" line={{ role: 'legal', script }} testID={`${testID}.glyph`} />
      <View testID={`${testID}.column`} style={[styles.column, { marginStart: tokens.base.spacing['3'] }]}>
        {words == null || words.trim() === '' ? (
          <ReservedSlot kind="heldCopy" id={AI_DISCLOSURE_KEY} role="legal" script={script} lines={AI_DISCLOSURE_LINES[script]} lines2x={AI_DISCLOSURE_LINES_2X[script]} tag={labTag} testID={`${testID}.held`} />
        ) : (
          <Text role="legal" script={script} tone="secondary" testID={`${testID}.text`}>
            {words}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch' },
  column: { flex: 1 },
});
