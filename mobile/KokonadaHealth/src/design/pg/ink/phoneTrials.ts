// Two looks of the prototype that cost the GPU something, built and switched off until they are measured on the phone. To try
// one, change its line here to true and nothing else; keep it only if the picture is better and the frame time holds.

/**
 * UI-775 (prototype:401): the prototype's 6 px blur of the field, done on the 82 by 178 cells before they are drawn up, so no
 * edge of a cell can show as a facet. Without it the field is within 7 levels of the prototype round a pebble, but up to 33 off
 * where it turns about its centre on a screen with no pebble; with it, within 1. It adds a small blur to each new frame of the
 * field (30 a second), whatever the size of the screen.
 */
export const FIELD_BLUR: boolean = false;

/**
 * MG-185 (prototype:305): what shows through the clear lens is blurred by 1.5 dp, in one layer of its own at the prototype's
 * strength. It adds one offscreen layer the size of the lens and a two-pass blur, only while the pebble has no colour.
 */
export const LENS_BLUR: boolean = false;
