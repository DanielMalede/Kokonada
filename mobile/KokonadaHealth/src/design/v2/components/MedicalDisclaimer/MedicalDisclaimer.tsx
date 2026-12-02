// MedicalDisclaimer (F10, the legal group; P4 §2 item 5, P7 §2 item 5; REG-005, REG-079, REG-082): the two lines that say
// Kokonada is not medical and that a person should consult a professional.
//
//   · It renders the held keys legal.medical.disclaimer, then legal.medical.consult, spacing 3 (8) apart, and never types
//     their words (T11): it asks the caller's copy lookup for each key. The approved text enters with the held branch,
//     never through this file or legalCopy.ts (QA-080), like AiDisclosure.
//   · Each line in ui.legal, text.secondary, never capped or truncated, at 2.0 too.
//   · While a key is held (the lookup answers null, undefined, or only white space), its line is a heldCopy ReservedSlot
//     at that key's budget, so the page never moves when the text lands. The budgets are provisional (UI-455): the specs
//     name the keys but no budget yet.
//   · Plain text: no role, no live region, no alert. Ink only.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { ReservedSlot } from '../ReservedSlot/ReservedSlot.tsx';
import { Text, type TextScript } from '../Text/Text.tsx';

export const MEDICAL_DISCLAIMER_KEY = 'legal.medical.disclaimer';
export const MEDICAL_CONSULT_KEY = 'legal.medical.consult';
export type MedicalKey = typeof MEDICAL_DISCLAIMER_KEY | typeof MEDICAL_CONSULT_KEY;

/** Each key's provisional budget at 1.0, in lines of ui.legal (UI-455). */
export const MEDICAL_LINES: Readonly<Record<MedicalKey, Readonly<Record<TextScript, number>>>> = {
  [MEDICAL_DISCLAIMER_KEY]: { latin: 3, hebrew: 4 },
  [MEDICAL_CONSULT_KEY]: { latin: 2, hebrew: 3 },
};

export interface MedicalDisclaimerProps {
  /** The caller's copy lookup for the held keys: the approved sentence, or null while it is held. */
  readonly copy: (key: MedicalKey) => string | null;
  readonly script: TextScript;
  /** The lab's marker on a held slot, drawn only in the lab. */
  readonly labTag?: string;
  readonly testID?: string;
}

export function MedicalDisclaimer({ copy, script, labTag, testID = 'medical' }: MedicalDisclaimerProps) {
  const tokens = useTokens();
  const line = (key: MedicalKey, name: string) => {
    const words = copy(key);
    return words == null || words.trim() === '' ? (
      <ReservedSlot kind="heldCopy" id={key} role="legal" script={script} lines={MEDICAL_LINES[key][script]} tag={labTag} testID={`${testID}.${name}.held`} />
    ) : (
      <Text role="legal" script={script} tone="secondary" testID={`${testID}.${name}`}>
        {words}
      </Text>
    );
  };
  return (
    <View testID={testID} style={styles.column}>
      {line(MEDICAL_DISCLAIMER_KEY, 'disclaimer')}
      <View testID={`${testID}.consultBox`} style={{ marginTop: tokens.base.spacing['3'] }}>
        {line(MEDICAL_CONSULT_KEY, 'consult')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignSelf: 'stretch' },
});
