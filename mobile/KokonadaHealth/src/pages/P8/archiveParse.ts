// P8's row parse (charter §4 "A bad row fails alone", RA-114; spec §3 "Rows"). Every row the archive port hands
// the page is untrusted: the port is an allowlist of five fields (RA-144), but their values are whatever the
// server sent. A malformed row never throws:
//   · no usable id (a non-empty string): the row is dropped, since the feed de-duplicates by id;
//   · a time that is not a valid instant gives a row with no time; a future time becomes now;
//   · taps count only as 1–3 points, each with finite x and y in [−1, 1]; anything else gives a row with no points;
//   · `live` is "from heart rate", erased or not (DEC-194 item 56), and never carries points;
//   · `manual` is "from your points" only with real points; otherwise the row has no source to begin from.
// Pure, with the clock passed in.

import type { PlatePoint } from '../../design/v2/components/Plate/geometry.ts';

/** How the moment began, as the row says it: from the person's points, from heart rate, or neither. */
export type ArchiveRowSource = 'points' | 'heartRate' | 'none';

/** One row as the page draws it. Built only from the port's allowlisted fields. */
export interface ArchiveRowView {
  readonly id: string;
  /** Epoch ms, or null when the server's time could not be read. */
  readonly at: number | null;
  readonly source: ArchiveRowSource;
  /** 0–3 points; empty unless `source` is 'points'. */
  readonly taps: readonly PlatePoint[];
}

const MAX_TAPS = 3;

const isRecord = (v: unknown): v is { readonly [key: string]: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isCoordinate = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= -1 && v <= 1;

function readTime(raw: unknown, now: number): number | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;
  const t = new Date(raw).getTime();
  if (!Number.isFinite(t)) return null;
  return t > now ? now : t;
}

function readTaps(raw: unknown): PlatePoint[] {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_TAPS) return [];
  const out: PlatePoint[] = [];
  for (const entry of raw) {
    if (!isRecord(entry) || !isCoordinate(entry.x) || !isCoordinate(entry.y)) return [];
    out.push({ x: entry.x, y: entry.y });
  }
  return out;
}

/** The row the page draws, or null when the wire row has no usable id. Never throws. */
export function parseArchiveRow(raw: unknown, now: number): ArchiveRowView | null {
  if (!isRecord(raw)) return null;
  const id = raw.id;
  if (typeof id !== 'string' || id === '') return null;
  const at = readTime(raw.createdAt, now);
  if (raw.source === 'live') return { id, at, source: 'heartRate', taps: [] };
  const taps = raw.source === 'manual' ? readTaps(raw.taps) : [];
  return { id, at, source: taps.length > 0 ? 'points' : 'none', taps };
}

/** Two rows that draw the same: the feed keeps the old object for such a row (QA-151). */
export function sameRow(a: ArchiveRowView, b: ArchiveRowView): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.at !== b.at || a.source !== b.source || a.taps.length !== b.taps.length) return false;
  return a.taps.every((t, i) => t.x === b.taps[i].x && t.y === b.taps[i].y);
}
