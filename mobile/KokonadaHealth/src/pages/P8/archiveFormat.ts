// P8's formatting (spec §2 "Day labels", §5 "Accessibility", §6 time.*; charter §3 "Time"). Pure, with the clock
// and the copy passed in.
//   · Day labels: Today, Yesterday, the weekday within 7 days, then the date (d MMMM), with the year when it is not
//     this year. Days are the device's local calendar days, counted on calendar dates, so a 23 h or 25 h DST day
//     never shifts a label.
//   · The time is H:mm, isolated left to right (LRI … PDI) so its digits never reorder under RTL.
//   · The time.weekday/date/dateYear/clock keys are placeholders in the catalogs (device-probed forms, P5 §0.8); until
//     the COPY BASE's closed formatter lands, the weekday and date come from Intl in the catalog's language, with a
//     numeric fallback when Intl is missing (the Hermes Intl probe is G11e's).

import type { ArchiveRowView } from './archiveParse.ts';

export const LRI = '⁦';
export const PDI = '⁩';

/** The two day words the catalog carries. */
export type DayText = (key: 'time.today' | 'time.yesterday') => string;

/** A row's a11y words, through the copy port. */
export type RowText = (key: string, args?: { readonly [name: string]: string | number }) => string;

const DAY = 86_400_000;

/** The local calendar day of an instant. */
export function dayKey(at: number): string {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Whole calendar days from `at`'s local date to `now`'s, DST-proof (both dates read as UTC midnights). */
function daysBetween(at: number, now: number): number {
  const a = new Date(at);
  const n = new Date(now);
  return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);
}

/** The Intl locale for a catalog language: en is set as d MMMM (en-GB's order). */
const intlLocale = (language: string) => (language.startsWith('he') ? 'he' : 'en-GB');

function intlFormat(at: number, language: string, options: Intl.DateTimeFormatOptions): string | null {
  try {
    if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') return null;
    const out = new Intl.DateTimeFormat(intlLocale(language), options).format(new Date(at));
    return out.trim() === '' ? null : out;
  } catch {
    return null;
  }
}

export function dayLabel(at: number, now: number, language: string, text: DayText): string {
  const days = daysBetween(at, now);
  if (days <= 0) return text('time.today');
  if (days === 1) return text('time.yesterday');
  const d = new Date(at);
  if (days < 7) {
    const weekday = intlFormat(at, language, { weekday: 'long' });
    if (weekday !== null) return weekday;
  }
  const withYear = d.getFullYear() !== new Date(now).getFullYear();
  const date = intlFormat(at, language, withYear ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  if (date !== null) return date;
  return `${LRI}${d.getDate()}/${d.getMonth() + 1}${withYear ? `/${d.getFullYear()}` : ''}${PDI}`;
}

/** H:mm, LTR-isolated. */
export function clockText(at: number): string {
  const d = new Date(at);
  return `${LRI}${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}${PDI}`;
}

export type ListItem =
  | { readonly kind: 'day'; readonly key: string; readonly at: number }
  | { readonly kind: 'row'; readonly key: string; readonly row: ArchiveRowView };

/**
 * The virtualised list's items: a day header before the first row of each local day, the rows in the feed's order.
 * A row with no time stays in the day above it (a first one has no header). Each row object is kept as is.
 */
export function listItems(rows: readonly ArchiveRowView[], _now: number): ListItem[] {
  const out: ListItem[] = [];
  let current: string | null = null;
  for (const row of rows) {
    if (row.at !== null) {
      const key = dayKey(row.at);
      if (key !== current) {
        current = key;
        out.push({ kind: 'day', key: `day:${key}:${row.id}`, at: row.at });
      }
    }
    out.push({ kind: 'row', key: row.id, row });
  }
  return out;
}

/** The row's TalkBack label: "14:32, from your points. Two points" / "14:32, from heart rate. No points to begin from." */
export function rowLabel(row: ArchiveRowView, text: RowText): string {
  const points = row.taps.length > 0 ? text('archive.row.points.a11y', { n: row.taps.length }) : text('archive.row.noStart');
  if (row.source === 'none' || row.at === null) {
    const source = row.source === 'points' ? text('archive.source.points') : row.source === 'heartRate' ? text('archive.source.heartRate') : null;
    const time = row.at === null ? null : clockText(row.at);
    return [time, source, points].filter((part): part is string => part !== null).join(', ');
  }
  const source = row.source === 'points' ? text('archive.source.points') : text('archive.source.heartRate');
  return text('archive.row.a11y', { time: clockText(row.at), source, points });
}
