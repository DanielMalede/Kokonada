// The onboarding port (B1 P10 charter §3; P1 charter §0.5; R2, architect G4 P10-2): the plate's haptics
// over the device's (react-native-haptic-feedback, by each event's token fallback: place and replace an
// EFFECT_TICK, remove a CLOCK_TICK), and Begin/Skip through the shell's flags port for the record's uid
// (C8). P10 never imports playbackServices or the haptics module.

import type { OnboardingPort } from '../ports/onboarding.ts';
import type { ShellFlagsPort } from '../ports/shell.ts';
import type { PlateHapticEvent } from '../../design/v2/components/PlateTouch/plateTouchModel.ts';

const TRIGGER: Record<PlateHapticEvent, string> = { place: 'effectTick', replace: 'effectTick', remove: 'clockTick' };

/** The device's haptic trigger, best effort: an absent module is a silent no-op. */
export function deviceTrigger(type: string): void {
  const mod = require('react-native-haptic-feedback');
  const trigger: ((t: string) => void) | undefined = mod?.trigger ?? mod?.default?.trigger;
  trigger?.(type);
}

export function createOnboardingPort({ flags, trigger = deviceTrigger }: {
  readonly flags: Pick<ShellFlagsPort, 'markOnboardingSeen'>;
  readonly trigger?: (type: string) => void;
}): OnboardingPort {
  return {
    haptics: {
      fire: (event) => {
        try { trigger(TRIGGER[event]); } catch { /* haptics never surface a failure */ }
      },
    },
    flags: { markOnboardingSeen: () => flags.markOnboardingSeen() },
  };
}
