// The ink field's clock: a phase (seconds at speed 1) that the UI thread's frame callback grows by the time that passed
// times the field's speed, in 30 fps steps. Integrating the speed, rather than multiplying the time by it as the prototype
// does, means a change of speed (a new tap, battery saver) bends the rate and never jumps the field.
import { INK_FRAME_MS } from './inkModel';

export type InkPhase = { phase: number; pendingMs: number };

/** The most one step may advance: a stall (the app in the background) must not make the field leap. */
const MAX_STEP_MS = 250;

export function advanceInkPhase(state: InkPhase, dtMs: number, speed: number): InkPhase {
  'worklet';
  if (speed <= 0) return { phase: state.phase, pendingMs: 0 };
  const pending = state.pendingMs + dtMs;
  if (pending < INK_FRAME_MS) return { phase: state.phase, pendingMs: pending };
  return { phase: state.phase + (Math.min(pending, MAX_STEP_MS) / 1000) * speed, pendingMs: 0 };
}
