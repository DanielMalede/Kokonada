// The few colours of the pebble, its lens and the night vignette that the prototype draws and the token contract does not
// carry yet (prototype:301, 303-309, 412-418). They live here, in one place, each with the line that says where it comes
// from, until they are moved into design-tokens/pebble.tokens.json (TASKS row UI-701).
/* eslint-disable kokonada/no-color-literals -- the prototype's own pebble, lens and vignette colours (prototype:301-309, 412-418), not yet in the token contract: UI-701 */
export const PEBBLE_WHITE = '#FFFFFF';
/** The contact shadow under the lens: a pale blue at night (prototype:304), a slate by day. */
export const LENS_SHADOW_NIGHT = '#C8DEF0';
export const LENS_SHADOW_DAY = '#7896B4';
/** The lens's rim by day: the ground ink at 16% (prototype:308); at night it is white. */
export const LENS_RIM_DAY = '#0E1B25';
/** The night vignette's black (prototype:301). */
export const VIGNETTE_BLACK = '#000000';
/* eslint-enable kokonada/no-color-literals */
