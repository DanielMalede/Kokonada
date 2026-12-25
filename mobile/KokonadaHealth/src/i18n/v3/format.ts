// W-10: values that go into a sentence. A date is a day and a time, no seconds and no comma; a name, a model, an address or a city is
// isolated (LRI .. PDI) so its brackets, its full stop and its digits stay in their own order inside a right-to-left line.
import { bidiIsolate } from '../../design/pg/type/typeScale';
import type { Lang } from './t';

/** A name, a phone model, an e-mail address or a city, as it goes into a sentence. Nothing: nothing. */
export const isolated = (value: string | null | undefined): string => (value && value.trim() ? bidiIsolate(value.trim()) : '');

const locale = (lang: Lang) => (lang === 'he' ? 'he-IL' : 'en-GB');
const DAY = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;
const TIME = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;

/** "25.12.2026 21:10" (Hebrew) or "25/12/2026 21:10" (English), isolated; '' when the value is not a date. */
export function whenText(at: string | number | Date, lang: Lang): string {
  const d = new Date(at);
  if (!at || Number.isNaN(d.getTime())) return '';
  return bidiIsolate(`${d.toLocaleDateString(locale(lang), DAY)} ${d.toLocaleTimeString(locale(lang), TIME)}`);
}

/** Today as the lock screen shows it: the weekday, the day and the month, in the app's language ("יום חמישי, 10 בדצמבר"). W-13: not a fixed example. */
export const todayText = (lang: Lang, now: Date = new Date()): string => now.toLocaleDateString(locale(lang), { weekday: 'long', day: 'numeric', month: 'long' });

/** The day alone, isolated; '' when the value is not a date. */
export function dayText(at: string | number | Date, lang: Lang): string {
  const d = new Date(at);
  if (!at || Number.isNaN(d.getTime())) return '';
  return bidiIsolate(d.toLocaleDateString(locale(lang), DAY));
}
