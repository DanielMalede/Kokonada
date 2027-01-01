// The ink field's clock: a phase (seconds at speed 1) that the UI thread's frame callback grows by the time that passed
// times the field's speed, in 30 fps steps. Integrating the speed, rather than multiplying the time by it as the prototype
// does, means a change of speed (a new tap, battery saver) bends the rate and never jumps the field.
import { INK_FRAME_MS } from './inkModel';

export type InkPhase = { phase: number; pendingMs: number };

/** The most one step may advance: a stall (the app in the background) must not make the field leap. */
const MAX_STEP_MS = 250;
/** A vsync can land a hair early: two 60 Hz frames are sometimes 33.32 ms, and waiting for a third would make the ink stutter between 30 and 20 a second. */
export const FRAME_SLACK_MS = 2;

export function advanceInkPhase(state: InkPhase, dtMs: number, speed: number): InkPhase {
  'worklet';
  if (speed <= 0) return { phase: state.phase, pendingMs: 0 };
  const pending = state.pendingMs + dtMs;
  if (pending < INK_FRAME_MS - FRAME_SLACK_MS) return { phase: state.phase, pendingMs: pending };
  return { phase: state.phase + (Math.min(pending, MAX_STEP_MS) / 1000) * speed, pendingMs: 0 };
}
