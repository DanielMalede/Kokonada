// The onboarding port (B1 P10 charter §1 SHARED BASE, §3; PR-SEAMS). Types only.
// (R2, architect G4 P10-2) It carries `haptics: PlateHaptics`, which PlateTouch requires:
// onboardingAdapter.ts wraps the device haptics, the lab injects a recording fake, and the page never
// imports playbackServices.ts. Begin and Skip mark the onboarding seen through the flags port (P10 §3),
// for the record's uid, which the adapter binds (C8: koko.onboarding.<uid>.seen).

import type { PlateHaptics } from '../../design/v2/components/PlateTouch/PlateTouch.tsx';
import type { ShellFlagsPort } from './shell.ts';

export interface OnboardingPort {
  readonly haptics: PlateHaptics;
  /** C8's markSeen: a failed write is the page's "key-value write failure" state (P10 §4). */
  readonly flags: Pick<ShellFlagsPort, 'markOnboardingSeen'>;
}
