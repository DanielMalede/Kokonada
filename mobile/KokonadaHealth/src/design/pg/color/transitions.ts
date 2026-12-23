// Palette transitions (T-22): every colour change is an exponential approach, x += (target - x) * (1 - exp(-dt / tau)).
// The time constants are the contract's: neutral to colour 1.1 s, colour to neutral on a legal screen 0.3 s, mood to
// mood 3 s to reach 90% (tau = 3000 / ln 10).
import { PEBBLE } from '../tokens/pebble.generated';

const { neutralToColour, colourToNeutralLegal, moodToMood, bodyToMood } = PEBBLE.color.mood.transitions;

export type TransitionKind = 'neutralToColour' | 'colourToNeutralLegal' | 'moodToMood' | 'bodyToMood';

/** Time constants in ms. */
export const PALETTE_TRANSITIONS: Readonly<Record<TransitionKind, number>> = {
  neutralToColour: neutralToColour.timeConstantMs,
  colourToNeutralLegal: colourToNeutralLegal.timeConstantMs,
  moodToMood: moodToMood.to90PercentMs / Math.log(10),
  bodyToMood: bodyToMood.timeConstantMs,
};

/** One exponential step of `dtMs` toward `target`. */
export function stepToward(current: number, target: number, dtMs: number, timeConstantMs: number): number {
  return current + (target - current) * (1 - Math.exp(-dtMs / timeConstantMs));
}

/** How long, stepping frame by frame, a 0 to 1 transition of `kind` takes to reach `fraction`. */
export function simulateTransition(kind: TransitionKind, fraction: number, frameMs: number): number {
  let x = 0;
  let t = 0;
  while (x < fraction && t < 60_000) {
    x = stepToward(x, 1, frameMs, PALETTE_TRANSITIONS[kind]);
    t += frameMs;
  }
  return t;
}
