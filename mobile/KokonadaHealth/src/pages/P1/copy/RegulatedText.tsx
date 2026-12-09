// One copy key, drawn: an N key (or an R key the held branch has filled) as its text, an R key still held
// as a ReservedSlot at its spec budget (charter §0.3). The text is drawn verbatim (A.5: no truncation, no
// transform), so a hashed key renders exactly its catalog string.

import React from 'react';
import { ReservedSlot } from '../../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { Text, type TextScript, type TextTone, type TypeRole } from '../../../design/v2/components/Text/Text.tsx';
import { useCopy } from '../../../design/v2/copy/useCopy.ts';
import type { CopyArgs } from '../../../design/v2/copy/CopyPort.ts';
import { NoBreakText } from './NoBreakText.tsx';
import { P1_R_KEYS, type P1RKey } from './keys.ts';

export interface RegulatedTextProps {
  readonly k: P1RKey;
  readonly role: TypeRole;
  readonly script: TextScript;
  readonly tone?: TextTone;
  readonly args?: CopyArgs;
  readonly selectable?: boolean;
  /** A contact address in the words is never split by a wrap (the controller line). */
  readonly noBreakAddresses?: boolean;
  readonly testID?: string;
}

export function RegulatedText({ k, role, script, tone = 'primary', args, selectable, noBreakAddresses, testID }: RegulatedTextProps) {
  const copy = useCopy();
  const result = copy.resolve(k as never, args);
  if (result.kind === 'text') {
    if (noBreakAddresses === true) return <NoBreakText text={result.text} role={role} script={script} tone={tone} selectable={selectable} testID={testID ?? `copy.${k}`} />;
    return <Text role={role} script={script} tone={tone} selectable={selectable} testID={testID ?? `copy.${k}`}>{result.text}</Text>;
  }
  const budget = P1_R_KEYS[k];
  return <ReservedSlot kind="heldCopy" id={k} tag={`${k} · held`} role={role} script={script} lines={budget.lines} lines2x={budget.lines2x} testID={testID ?? `copy.${k}`} />;
}

/** The text of a key when it has one, or '' while it is held (an accessibility hint or a label that waits for M4). */
export function useHeldText(): (k: P1RKey) => string {
  const copy = useCopy();
  return (k) => {
    const result = copy.resolve(k as never);
    return result.kind === 'text' ? result.text : '';
  };
}
