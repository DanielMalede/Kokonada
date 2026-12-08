// P2's voice line (B2 P2 charter §3 "Voice line"; spec §1): it names the latest point in the person's own axis
// words (DEC-139), never a state label, a confidence or an inferred word (ADR-0013). The placement.* family is R
// and not yet enumerated in the catalogs (UI-361): these five keys are this page's provisional names for it, and
// until the serial copy owner words them the voice box resolves nothing and draws nothing.
//
// Axes: y up is more energy, x right is pleasant (the plate's rim words). Inside NEUTRAL_RADIUS it is neutral.

import type { PlatePoint } from '../../../design/v2/components/Plate/geometry.ts';

export type VoiceLineKey =
  | 'placement.energyPleasant'
  | 'placement.energyUnpleasant'
  | 'placement.calmPleasant'
  | 'placement.calmUnpleasant'
  | 'placement.neutral';

export const VOICE_LINE_KEYS: readonly VoiceLineKey[] = [
  'placement.energyPleasant',
  'placement.energyUnpleasant',
  'placement.calmPleasant',
  'placement.calmUnpleasant',
  'placement.neutral',
];

/** Inside this distance from the centre the point is neutral. */
const NEUTRAL_RADIUS = 0.2;

export function voiceLine(taps: readonly PlatePoint[]): VoiceLineKey | null {
  if (taps.length === 0) return null;
  const { x, y } = taps[taps.length - 1];
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) < NEUTRAL_RADIUS) return 'placement.neutral';
  if (y >= 0) return x >= 0 ? 'placement.energyPleasant' : 'placement.energyUnpleasant';
  return x >= 0 ? 'placement.calmPleasant' : 'placement.calmUnpleasant';
}
