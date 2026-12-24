// The board's status pill and its greeting (prototype session :521-:522, AGE :342, DP :924), as text: the state lane decides
// what the pill is (pillOf) and the time of day (greetingKey, src/state/v3/boardHeader.ts); this turns them into words. The
// reading is a plain line with its age, never drawn on the pebble, and the pill says "רק מצב רוח" without consent (BRIEF ruling 3).
import type { StrKey } from '../../../i18n/v3/t';
import type { DayPart, Pill } from '../../../state/v3/boardHeader';

type Tr = (key: StrKey, vars?: Record<string, string | number>) => string;

/** `strapName` names a strap's reading; Health Connect names its own. */
export function pillText(pill: Pill, tr: Tr, strapName: string | null): { text: string; dot: boolean } {
  switch (pill.kind) {
    case 'live': return { text: tr('status.live', { bpm: pill.bpm }), dot: true };
    case 'strapSearching': return { text: tr('status.reconnecting'), dot: false };
    case 'hcNoAccess': return { text: tr('bodyScr.hcGone'), dot: false };
    case 'noReading': return { text: tr('status.stale'), dot: false };
    case 'reading': {
      const r = pill.reading;
      const source = r.source === 'ble_strap' && strapName ? strapName : 'Health Connect';
      const age = r.age === 'live' ? tr('age.now') : r.age === 'min' ? tr('age.min', { n: r.ageN }) : r.age === 'hours' ? tr('age.hours', { n: r.ageN }) : null;
      return age === null ? { text: tr('status.stale'), dot: false } : { text: `${source} · ${age}`, dot: false };
    }
    default: return { text: tr('session.moodOnly'), dot: false };
  }
}

/** DP (:924): the greeting's title and its question for the part of the day. */
export function boardGreeting(tr: Tr, part: DayPart): { title: string; ask: string } {
  return { title: `${tr(`greet.${part}` as StrKey)}.`, ask: tr(`greet.ask.${part}` as StrKey) };
}
