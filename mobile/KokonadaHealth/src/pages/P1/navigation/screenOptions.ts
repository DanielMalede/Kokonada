// The root stack's options (B1 P1 charter §5 "Options"): no header, the ground colour, no animation at
// the still tier (reduced motion), otherwise a fade. Modals present as a fade too, never a slide that the
// still tier would have to cut.

import type { MotionTier } from '../../../design/v2/motion/useMotionPolicy.ts';

export interface StackOptions {
  readonly headerShown: false;
  readonly animation: 'none' | 'fade';
  readonly contentStyle: { readonly backgroundColor: string };
}

export function stackOptions(tier: MotionTier, ground: string): StackOptions {
  return { headerShown: false, animation: tier === 'still' ? 'none' : 'fade', contentStyle: { backgroundColor: ground } };
}
