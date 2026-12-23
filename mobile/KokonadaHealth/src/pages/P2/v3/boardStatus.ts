// The board's status pill and its greeting (prototype session :521-:522, AGE :342, DP :924). Pure: the pill's line from what
// the app knows of the body reading, and the time-of-day greeting of a returning user before a tap. The reading is a plain line
// with its age, never drawn on the pebble, and the pill says "רק מצב רוח" without consent (BRIEF ruling 3).
import type { StrKey } from '../../../i18n/v3/t';

type Tr = (key: StrKey, vars?: Record<string, string | number>) => string;

/** What the app knows of the body reading. `live` comes only from a live reading the state hands over (a strap streaming). */
export type BodyLink =
  | { kind: 'moodOnly' }
  | { kind: 'live'; bpm: number }
  | { kind: 'reconnecting' }
  | { kind: 'noAccess' }
  | { kind: 'source'; source: string; sampleAt: number | null };

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function statusLine(link: BodyLink, tr: Tr, now: number): { text: string; dot: boolean } {
  switch (link.kind) {
    case 'moodOnly': return { text: tr('session.moodOnly'), dot: false };
    case 'live': return { text: tr('status.live', { bpm: link.bpm }), dot: true };
    case 'reconnecting': return { text: tr('status.reconnecting'), dot: false };
    case 'noAccess': return { text: tr('bodyScr.hcGone'), dot: false };
    case 'source': {
      if (link.sampleAt === null || now - link.sampleAt > DAY) return { text: tr('status.stale'), dot: false };
      const ago = Math.max(0, now - link.sampleAt);
      const age = ago < MIN ? tr('age.now') : ago < HOUR ? tr('age.min', { n: Math.floor(ago / MIN) }) : tr('age.hours', { n: Math.floor(ago / HOUR) });
      return { text: `${link.source} · ${age}`, dot: false };
    }
    default: return { text: tr('session.moodOnly'), dot: false };
  }
}

/** DP (:924): 5-12 morning, 12-17 day, 17-24 evening, else night. */
export function boardGreeting(tr: Tr, now: number): { title: string; ask: string } {
  const h = new Date(now).getHours();
  const part = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'noon' : h >= 17 ? 'evening' : 'night';
  return { title: `${tr(`greet.${part}` as StrKey)}.`, ask: tr(`greet.ask.${part}` as StrKey) };
}
