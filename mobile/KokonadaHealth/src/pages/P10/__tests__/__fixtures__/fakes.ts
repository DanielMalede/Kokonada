// P10's plain fake ports (stateful, no stubs): the lifecycle holds a foreground state that notifies on change, the motion
// signals answer a held setting, the flags record each write and answer it as the store would, and the haptics record
// every event. The lab and the page tests use it; the app binds the real adapter (src/app/adapters/onboardingAdapter.ts).

import type { PlateHapticEvent } from '../../../../design/v2/components/PlateTouch/plateTouchModel';
import type { OnboardingPagePorts } from '../../OnboardingPage';

export interface FakeOnboardingPorts extends OnboardingPagePorts {
  /** Every port call that would leave the page, in order (only markOnboardingSeen exists). */
  readonly calls: string[];
  readonly haptics: PlateHapticEvent[];
  setAppActive(active: boolean): void;
}

export function fakeOnboardingPorts(opts: { writeOk?: boolean; reduceMotion?: boolean; powerSave?: boolean } = {}): FakeOnboardingPorts {
  const calls: string[] = [];
  const haptics: PlateHapticEvent[] = [];
  let active = true;
  const listeners = new Set<() => void>();
  const held = (on: boolean) => ({ read: () => Promise.resolve(on), subscribe: () => () => {} });
  return {
    calls,
    haptics,
    setAppActive(v) {
      active = v;
      listeners.forEach((l) => l());
    },
    onboarding: {
      haptics: { fire: (event) => { haptics.push(event); } },
      flags: {
        markOnboardingSeen: () => {
          calls.push('markOnboardingSeen');
          return Promise.resolve(opts.writeOk === false ? { ok: false } : { ok: true });
        },
      },
    },
    motion: { reduceMotion: held(opts.reduceMotion ?? false), powerSave: held(opts.powerSave ?? false) },
    lifecycle: {
      active: () => active,
      subscribe: (fn) => {
        listeners.add(fn);
        return () => { listeners.delete(fn); };
      },
    },
  };
}
