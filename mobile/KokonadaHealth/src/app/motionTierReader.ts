// The motion tier outside React (P12's splash hide reads it at the hide call, before any screen has mounted a
// useMotionPolicy): the same two OS signals and the same rule (resolveMotionTier). A setting the platform has not
// answered counts as on; a change event is newer than a read still in flight, so a late read is then ignored.

import type { MotionPorts, SignalSource } from '../design/v2/motion/ports.ts';
import { resolveMotionTier, type MotionTier } from '../design/v2/motion/useMotionPolicy.ts';

export interface MotionTierReader {
  tier(): MotionTier;
  dispose(): void;
}

function track(source: SignalSource) {
  let value: boolean | null = null;
  let changed = false;
  const off = source.subscribe((v) => {
    changed = true;
    value = v;
  });
  source.read().then(
    (v) => { if (!changed) value = v; },
    () => undefined, // a refused read keeps the setting unanswered: the cautious tier
  );
  return { value: () => value, off };
}

export function createMotionTierReader(ports: MotionPorts): MotionTierReader {
  const reduce = track(ports.reduceMotion);
  const power = track(ports.powerSave);
  return {
    tier: () => resolveMotionTier({ reduceMotion: reduce.value(), powerSave: power.value() }),
    dispose: () => {
      reduce.off();
      power.off();
    },
  };
}
