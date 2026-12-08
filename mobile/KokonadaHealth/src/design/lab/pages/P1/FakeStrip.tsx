// The lab's strip stand-in (P1 spec §2): a reserved place of row.twoLine, tagged, never a media component.
import React from 'react';
import { ReservedSlot } from '../../../v2/components/ReservedSlot/ReservedSlot.tsx';
import { BASE } from '../../../v2/tokens/tokens.generated.ts';
import type { StripPlacement } from '../../../../app/ports/shell.ts';

export function FakeStrip({ placement }: { readonly placement: StripPlacement }) {
  return <ReservedSlot kind="reservedPlace" id={`strip.${placement}`} tag="RESERVED · not final" minHeight={BASE.row.twoLine} />;
}
