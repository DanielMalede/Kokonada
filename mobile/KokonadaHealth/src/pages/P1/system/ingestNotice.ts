// The notice slot's precedence (B1 P1 spec §2 "Notice slot", RA-168): one notice at a time, in this
// order: the connection banner, the link notice, the policy notice, the readings notice. A waiting one
// shows when the slot frees. Pure.

import type { BannerState } from './connectionDisplay.ts';

export type SlotNotice = 'banner' | 'link' | 'policy' | 'readings' | null;

export interface SlotInputs {
  readonly banner: BannerState;
  readonly link: boolean;
  /** The policy notice is drawn on a tab root only (offTabs: it waits), never over the reader. */
  readonly policy: boolean;
  readonly readings: boolean;
}

export function slotNotice({ banner, link, policy, readings }: SlotInputs): SlotNotice {
  if (banner !== 'hidden') return 'banner';
  if (link) return 'link';
  if (policy) return 'policy';
  if (readings) return 'readings';
  return null;
}
