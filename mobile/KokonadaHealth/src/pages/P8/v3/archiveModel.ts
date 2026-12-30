// P8 archive: the pure parts of the screen, so they can be pinned without a renderer. Day groups ("היום", "אתמול", a
// weekday, then a date; prototype L577 `lastDay`), the clock time of a row (HH:MM, left to right), the seven days of the
// week view (L572, each the average of that day's points; an empty day is a dashed circle), and the "first week" test
// that swaps the week view's summary for "עוד אין שבוע שלם." (L571 `few`).
import type { Tap } from '../../../net/wire';

const pad = (n: number) => String(n).padStart(2, '0');
const DAY_MS = 24 * 60 * 60 * 1000;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** HH:MM on the phone's clock, or on the clock of `tz` (an IANA zone) when one is given. */
export function timeOf(iso: string, tz?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (!tz) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  try {
    return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).format(d);
  } catch {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

/** The zone a moment is read on (L576, L642): its own when it was made on another clock than the phone's; undefined (no note) with none. */
export const clockZoneOf = (momentTz: string | null | undefined, phoneTz: string | null): string | undefined => (momentTz && phoneTz && momentTz !== phoneTz ? momentTz : undefined);
/** The name of the zone's city for "שעון הבית (ירושלים)": Jerusalem in Hebrew, otherwise the zone's own city name. */
export function homeCity(tz: string, lang: 'he' | 'en'): string {
  if (lang === 'he' && tz === 'Asia/Jerusalem') return 'ירושלים';
  return (tz.split('/').pop() ?? tz).replace(/_/g, ' ');
}

/** The first word of a row's sub line: with heart rate used the row says so (L329), otherwise only the points. */
export const subKeyOf = (hrUsed: boolean | undefined): 'archive.sub.tapsHr' | 'archive.sub.taps' => (hrUsed ? 'archive.sub.tapsHr' : 'archive.sub.taps');

/** 0 = today, 1 = yesterday, ... by calendar day on the phone's clock. */
export function daysAgo(iso: string, now: Date): number {
  const d = new Date(iso);
  return Math.round((dayStart(now) - dayStart(d)) / DAY_MS);
}

export type DayGroup<T> = { key: string; ago: number; date: Date; items: T[] };

/** The first `n` rows of the list, in their day groups: what a list's first frame holds (T-4). */
export function firstRows<T>(groups: readonly DayGroup<T>[], n: number): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  let left = n;
  for (const g of groups) {
    if (left <= 0) break;
    out.push(g.items.length <= left ? g : { ...g, items: g.items.slice(0, left) });
    left -= g.items.length;
  }
  return out;
}

/** Consecutive items of the same calendar day share a group; the order of `items` (newest first) is kept. */
export function groupByDay<T extends { createdAt: string }>(items: readonly T[], now: Date): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const it of items) {
    const d = new Date(it.createdAt);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(it);
    else groups.push({ key, ago: daysAgo(it.createdAt, now), date: d, items: [it] });
  }
  return groups;
}

export function avgTap(taps: readonly Tap[]): Tap | null {
  if (!taps.length) return null;
  return { x: taps.reduce((s, t) => s + t.x, 0) / taps.length, y: taps.reduce((s, t) => s + t.y, 0) / taps.length };
}

export type WeekDay = { date: Date; isToday: boolean; taps: Tap[]; avg: Tap | null };

/** The last seven days, oldest first, today last. */
export function weekDays<T extends { createdAt: string; taps: readonly Tap[] }>(items: readonly T[], now: Date): WeekDay[] {
  const days: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const taps = items.filter((m) => daysAgo(m.createdAt, now) === i).flatMap((m) => [...m.taps]);
    days.push({ date, isToday: i === 0, taps, avg: avgTap(taps) });
  }
  return days;
}

/** Points of the last seven days (the map under the week). */
export function weekPoints<T extends { createdAt: string; taps: readonly Tap[] }>(items: readonly T[], now: Date): Tap[] {
  return items.filter((m) => { const a = daysAgo(m.createdAt, now); return a >= 0 && a <= 6; }).flatMap((m) => [...m.taps]);
}

/** Fewer than seven days since the oldest moment: the first week. */
export function isFirstWeek(items: readonly { createdAt: string }[], now: Date): boolean {
  if (!items.length) return false;
  const oldest = Math.max(...items.map((m) => daysAgo(m.createdAt, now)));
  return oldest < 6;
}

/** Sets (not notes) played in the last seven days. */
export function weekSetCount<T extends { createdAt: string; kind: string }>(items: readonly T[], now: Date): number {
  return items.filter((m) => m.kind === 'set' && daysAgo(m.createdAt, now) >= 0 && daysAgo(m.createdAt, now) <= 6).length;
}

/** What the map of the week says (prototype L573): with fewer than three points, how many there are; with three or more, which side
 *  of the pleasant axis most of the points are on, and whether their mean is above the middle of the energy axis. The words claim a
 *  count ("most of your points were pleasant"), so more than half decides; only with no majority does the mean (the prototype's
 *  test) decide. A reading of the person's own marks only, never a measurement. */
export type WeekSummary = { kind: 'few'; n: number } | { kind: 'some'; pleasant: boolean; energetic: boolean; n: number };
export function weekSummary(points: readonly Tap[]): WeekSummary {
  const n = points.length;
  if (n < 3) return { kind: 'few', n };
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const up = points.filter((p) => p.x > 0).length;
  const down = points.filter((p) => p.x < 0).length;
  return { kind: 'some', pleasant: up * 2 > n || (down * 2 <= n && mx > 0), energetic: my > 0, n };
}
