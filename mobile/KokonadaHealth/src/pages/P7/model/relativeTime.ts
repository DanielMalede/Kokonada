// P7's age words (E2E #90): a reading's age as the largest unit that keeps the number small, and the night as a date.
// Page-local on purpose; a later wave lifts it to a shared place. Pure: no clock of its own, no copy, no React.
//   · minutes under an hour, hours under 48, days under 30, then the date the reading is from.
//   · the night is a calendar day (the server sends a UTC-midnight timestamp or a plain date), so it is read and drawn
//     in UTC: the local zone must never move the day.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Past this many days an age is shown as the date. */
export const AGE_DAYS_LIMIT = 30;

export type RelativeUnit = 'minutes' | 'hours' | 'days' | 'date';

export type RelativeAge =
  | { readonly unit: 'minutes' | 'hours' | 'days'; readonly count: number }
  | { readonly unit: 'date'; readonly at: number };

/** `ageMs` (>= 0) at `now` as a unit and a count, or, past the limit, the day it is from. */
export function relativeAge(ageMs: number, now: number): RelativeAge {
  const ms = Math.max(0, ageMs);
  if (ms < HOUR) return { unit: 'minutes', count: Math.floor(ms / MINUTE) };
  if (ms < 48 * HOUR) return { unit: 'hours', count: Math.floor(ms / HOUR) };
  if (ms < AGE_DAYS_LIMIT * DAY) return { unit: 'days', count: Math.floor(ms / DAY) };
  return { unit: 'date', at: now - ms };
}

/** The copy key of a family ("body.age") for a unit: minutes keep the family's own key. */
export function relativeKey(family: string, unit: RelativeUnit): string {
  return unit === 'minutes' ? family : `${family}.${unit}`;
}

/** The UTC midnight (epoch ms) of the calendar day an ISO timestamp or `YYYY-MM-DD` names; null when it names none. */
export function nightDay(iso: string | null | undefined): number | null {
  if (typeof iso !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(iso);
  if (m === null) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) ? t : null;
}

/** True only when the night is today's or yesterday's, by the phone's calendar: then, and only then, it is "last night". */
export function isLastNight(day: number | null, now: number): boolean {
  if (day === null || !Number.isFinite(now)) return false;
  const d = new Date(now);
  const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((today - day) / DAY);
  return diff === 0 || diff === 1;
}

/** A calendar day (UTC midnight) as a date in the locale; falls back to `YYYY-MM-DD` when the engine has no Intl. */
export function formatDay(day: number, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(day));
  } catch {
    return new Date(day).toISOString().slice(0, 10);
  }
}

/** An instant (epoch ms) as a date in the locale and the phone's own zone. */
export function formatInstant(at: number, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(at));
  } catch {
    return new Date(at).toISOString().slice(0, 10);
  }
}
