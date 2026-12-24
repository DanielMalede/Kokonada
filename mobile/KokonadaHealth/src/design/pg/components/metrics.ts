// Numbers the components share, each read from the contract rather than typed again.
import { PEBBLE } from '../tokens/pebble.generated';

/** The 1px hairline and glass border: the contract writes it as "1px <colour>" (components.chip.border). */
export const BORDER_DP = parseFloat(PEBBLE.components.chip.border);
/** The spacing scale by value (spacing.scale), and the prototype's usual gap between two things (10). */
const SCALE = PEBBLE.spacing.scale;
export const SPACE = { s0: SCALE[0], s2: SCALE[1], s4: SCALE[2], s8: SCALE[3], s12: SCALE[4], s16: SCALE[5], s20: SCALE[6] } as const;
export const GAP_DP = PEBBLE.spacing.commonGapDp;
/** The wide side padding of a note, a status bar and a plate (.note, .offl, .aib: 14). */
export const NOTE_PAD_X_DP = 14;
/** A serif title on more than one line stands on 1.25, a sentence under it on 1.55. */
export const TITLE_LINE = 1.25;
export const SENTENCE_LINE = 1.55;
export const RING_DP = PEBBLE.components.selectedState.ringWidthDp;
export const PILL = PEBBLE.radius.pill;
export const HIT_DP = PEBBLE.layout.touchTargetMin;
export const CTA_MIN_HEIGHT_DP = PEBBLE.layout.cta.minHeightDp;
export const WEIGHT_STRONG = PEBBLE.typography.extra.weight600;
/** The label step's second weight: the glass pill's 500. */
export const WEIGHT_MEDIUM = PEBBLE.typography.scale.label.weights[1];
/** The glass CTA's height, the primary's twin (.cta 50, :52). */
export const CTA_DP = PEBBLE.components.primaryButton.heightMinDp;
/** A button that is off (.cta[disabled], :53). */
export const OFF_OPACITY = 0.45;
/** Text from which a row, a sheet and a field take the prototype's large layout (.fsL: 130%), and its largest (.fs2: 200%). */
export const LARGE_TEXT = 1.3;
export const HUGE_TEXT = 2;
/** A square corner: the sheet's bottom edge, or its top when it fills the screen. */
export const SQUARE_CORNER = 0;
/** Vertical room inside a control whose height is a minimum: text at 200% grows it instead of clipping (the 8dp step of the spacing scale). */
export const VISUAL_PAD_Y = PEBBLE.spacing.scale[3];

/**
 * How far the tab bar, the toast and a sheet's end rise for the phone's navigation bar. The prototype's frame already ends with
 * the gesture area, so a gesture bar (24dp) lifts nothing; three buttons (48dp) lift by 40 (body.nav3 :190).
 */
export function navLift(insetBottomDp: number): number {
  return insetBottomDp >= NAV_BUTTONS_FROM_DP ? insetBottomDp - NAV_OVERLAP_DP : 0;
}
const NAV_BUTTONS_FROM_DP = 40;
const NAV_OVERLAP_DP = 8;
