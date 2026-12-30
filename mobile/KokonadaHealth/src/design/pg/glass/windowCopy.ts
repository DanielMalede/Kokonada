// MB-886: the shape of a copy of the window, as the glass takes it. The design system defines it and never reaches the native layer:
// the root hands a copier in (FrostCopyHoldProvider), src/native/frostCopy.ts makes one from Android's module (N-15).

/**
 * How long a layer takes a copy that is late. The layer rises on its solid fill at the 90 ms ceiling (frostFirst.ts) and fades a
 * late picture in, so a copy within this wait still turns it to glass. After it the old walk is taken, but only once the
 * layer stands: during the rise it would put the main thread's long stall back where the copy was meant to take it away.
 */
export const FROST_COPY_WAIT_MS = 500;

/** A box in dp, from measureInWindow. */
export type Box = { x: number; y: number; width: number; height: number };
/** RGBA, one byte a channel, unpremultiplied (Bitmap.getPixels), row by row. */
export type WindowCopy = { cols: number; rows: number; rgba: Uint8Array };
/** The copy at the frost's grid, or null when the phone refused it. */
export type WindowCopier = (box: Box, cols: number, rows: number) => Promise<WindowCopy | null>;
