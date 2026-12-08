// The effective Live mode (B2 P2 charter §2 C-P2-3; R2, RA-96; r3, E-P2-1, E-P2-3, item 124). Pure. It is what
// the wire must carry on every live_mode packet and what the composition root hands the health lane as its push
// demand (lane.setPushDemand); the stored preference is kept apart and never sent as such.
//
//   stored ∧ foreground ∧ availability==='ready' ∧ lane open (armed) ∧ grant current ∧ ¬owedWithdrawal
//
// ¬owedWithdrawal is named on its own (E-P2-3): HealthStatePort keeps grant and owedWithdrawal as two fields.

import type { HealthGrant, LaneVerdict } from '../ports/healthState.ts';
import type { PlaybackAvailability } from '../ports/playback.ts';

export interface EffectiveLiveInputs {
  readonly stored: boolean;
  readonly foreground: boolean;
  readonly availability: PlaybackAvailability;
  readonly verdict: LaneVerdict;
  readonly grant: HealthGrant;
  readonly owedWithdrawal: boolean;
}

export function effectiveLiveMode(i: EffectiveLiveInputs): boolean {
  return i.stored === true
    && i.foreground === true
    && i.availability === 'ready'
    && i.verdict === 'open'
    && i.grant === 'current'
    && i.owedWithdrawal === false;
}
