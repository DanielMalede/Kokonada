// Numbers the components share, each read from the contract rather than typed again.
import { PEBBLE } from '../tokens/pebble.generated';

/** The 1px hairline and glass border: the contract writes it as "1px <colour>" (components.chip.border). */
export const BORDER_DP = parseFloat(PEBBLE.components.chip.border);
export const RING_DP = PEBBLE.components.selectedState.ringWidthDp;
export const PILL = PEBBLE.radius.pill;
export const HIT_DP = PEBBLE.layout.touchTargetMin;
export const CTA_MIN_HEIGHT_DP = PEBBLE.layout.cta.minHeightDp;
export const WEIGHT_STRONG = PEBBLE.typography.extra.weight600;
/** The label step's second weight: the glass pill's 500. */
export const WEIGHT_MEDIUM = PEBBLE.typography.scale.label.weights[1];
/** A square corner: the sheet's bottom edge, or its top when it fills the screen. */
export const SQUARE_CORNER = 0;
/** Vertical room inside a control whose height is a minimum: text at 200% grows it instead of clipping (the 8dp step of the spacing scale). */
export const VISUAL_PAD_Y = PEBBLE.spacing.scale[3];
