// MB-886: the screen behind a sheet, a dialog or a toast, from Android's own copy of this app's window (N-15, "KokonadaFrost").
// PixelCopy reads the window's last frame on the GPU, scales it to the frost's grid (one cell is 4 dp) and hands back that small
// picture off the main thread, so nothing walks and redraws the view tree there (makeImageFromView took 60 to 300 ms of it on the
// owner's phone). The pixels stay in memory: an int array over the bridge, never a file and never base64; the module keeps nothing.
// Null when the module refuses, and no copier at all without the module, so the glass pictures the screen as it did before. The wait
// is the layer's (FrostLayer): it covers the measurement too, and a copy that is late is not a refusal (RA-A32, RA-A37).
import { call, nativeModule } from './nativeModule';

type Native = { copyWindow(x: number, y: number, width: number, height: number, cols: number, rows: number): Promise<unknown> };

/**
 * How long a layer takes a copy that is late. The layer rises on its solid fill at the 90 ms ceiling (frostFirst.ts) and fades a
 * late picture in, so a copy within this wait still turns it to glass; after it, the solid fill stays. A late copy never starts the
 * old walk, which would put the main thread's long stall back where the copy was meant to take it away.
 */
export const FROST_COPY_WAIT_MS = 500;

export type Box = { x: number; y: number; width: number; height: number };
/** RGBA, one byte a channel, unpremultiplied (Bitmap.getPixels), row by row. */
export type WindowCopy = { cols: number; rows: number; rgba: Uint8Array };
export type WindowCopier = (box: Box, cols: number, rows: number) => Promise<WindowCopy | null>;

const BYTE = 0xff;
const sane = (n: number) => Number.isFinite(n);

function bytesOf(v: unknown, cells: number): Uint8Array | null {
  if (!Array.isArray(v) || v.length !== cells) return null;
  const out = new Uint8Array(cells * 4);
  for (let i = 0; i < cells; i += 1) {
    const p = v[i];
    if (typeof p !== 'number' || !Number.isInteger(p)) return null;
    /* eslint-disable no-bitwise -- an ARGB int is four bytes; this splits them */
    out[i * 4] = (p >>> 16) & BYTE;
    out[i * 4 + 1] = (p >>> 8) & BYTE;
    out[i * 4 + 2] = p & BYTE;
    out[i * 4 + 3] = (p >>> 24) & BYTE;
    /* eslint-enable no-bitwise */
  }
  return out;
}

/** Null without the module: the caller pictures the screen at once, as before. */
export function windowCopier(): WindowCopier | null {
  const m = nativeModule<Native>('KokonadaFrost');
  if (!m) return null;
  return async (box, cols, rows) => {
    if (![box.x, box.y, box.width, box.height].every(sane) || box.width <= 0 || box.height <= 0) return null;
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) return null;
    const v = await call<unknown>(() => m.copyWindow(box.x, box.y, box.width, box.height, cols, rows), null);
    const rgba = bytesOf(v, cols * rows);
    return rgba ? { cols, rows, rgba } : null;
  };
}
