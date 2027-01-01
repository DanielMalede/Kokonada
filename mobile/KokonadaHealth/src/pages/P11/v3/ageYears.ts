// The year list of the age check opens centred on the chosen year, or on 2000 (prototype :1394, :964). Pure, so the arithmetic is
// tested without a layout.
export const YEAR_COLS = 4;
export const YEAR_START = 2000;

/** The index of the year in the list (newest first) nearest to `target`; 0 for an empty list. */
export function nearestYearIndex(years: readonly number[], target: number): number {
  let best = 0;
  years.forEach((y, i) => { if (Math.abs(y - target) < Math.abs(years[best] - target)) best = i; });
  return best;
}

/** Where to scroll so the row that holds the year at `index` stands in the middle of a view `viewH` high (never above the top). */
export function yearScrollOffset(index: number, rowH: number, gap: number, viewH: number, cols = YEAR_COLS): number {
  const row = Math.floor(index / cols);
  return Math.max(0, row * (rowH + gap) - (viewH - rowH) / 2);
}
