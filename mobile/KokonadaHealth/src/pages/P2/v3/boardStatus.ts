// The board's status pill and its greeting (prototype session :521-:522, AGE :342, DP :924), as text: the state lane decides
// what the pill is (pillOf) and the time of day (greetingKey, src/state/v3/boardHeader.ts); this turns them into words. The
// reading is a plain line with its age, never drawn on the pebble, and the pill says "רק מצב רוח" without consent (BRIEF ruling 3).
import type { StrKey } from '../../../i18n/v3/t';
import { isolated } from '../../../i18n/v3/format';
import type { DayPart, Pill } from '../../../state/v3/boardHeader';
import type { ReadingAge } from '../../../state/v3/bodyReading';
import type { BodyState } from '../../../net/wire';

type Tr = (key: StrKey, vars?: Record<string, string | number>) => string;

/** `strapName` names a strap's reading; Health Connect names its own. */
export function pillText(pill: Pill, tr: Tr, strapName: string | null): { text: string; dot: boolean } {
  switch (pill.kind) {
    case 'live': return { text: tr('status.live', { bpm: pill.bpm }), dot: true };
    case 'strapSearching': return { text: tr('status.reconnecting'), dot: false };
    case 'strapLost': return { text: tr('status.strapLost', { when: tr(pill.age === 'min' ? 'age.min' : 'age.hours', { n: pill.ageN }) }), dot: false };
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

/** :522 when/ho: the body's title by the reading's age. Live, or an age the board does not know (a body word pushed with no
 *  reading), is "now"; minutes are "a few minutes ago", hours their number (UI-1005). */
export function bodyTitle(tr: Tr, age: ReadingAge | null, ageN: number): string {
  if (age === 'min') return tr('session.title.bodyAge', { when: tr('age.someMin') });
  if (age === 'hours') return tr('session.title.bodyAge', { when: tr('age.hours', { n: ageN }) });
  return tr('session.title.body');
}

/** :522 hs for a returning person with a body reading: the body word, then the part of the day's question. */
export function bodyGreetAsk(tr: Tr, body: BodyState, part: DayPart): string {
  return tr('session.hint.bodyGreet', { body: tr(`body.${body}` as StrKey), ask: tr(`greet.ask.${part}` as StrKey) });
}

export type BoardBanner = { key: StrKey; action: 'retrySave' | 'hcAgain' | 'battery' | null };

/**
 * The board's banner (BNR :929, BNRB :930), online only, in the prototype's order: no room on the phone, Health Connect gone after
 * music out for everyone (device.providerDown, set by the server's PROVIDER_DOWN, UI-1130), the server down; then the app's own
 * note that Android stopped it. Health Connect's "לאשר שוב" only when its banner is the one shown (BNRB :930).
 */
export function boardBanner(s: { online: boolean; saveBlocked: boolean; musicOut: boolean; hcGone: boolean; serverDown: boolean; bgKilled: 'system' | 'crash' | null }): BoardBanner | null {
  if (!s.online) return null;
  if (s.saveBlocked) return { key: 'save.noSpace', action: 'retrySave' };
  if (s.musicOut) return { key: 'banner.musicOut', action: null };
  if (s.hcGone) return { key: 'banner.hcGone', action: 'hcAgain' };
  if (s.serverDown) return { key: 'banner.serverDownSession', action: null };
  if (s.bgKilled) return { key: `banner.cut.${s.bgKilled}` as StrKey, action: s.bgKilled === 'system' ? 'battery' : null };
  return null;
}

/** DP (:924): the greeting's title and its question for the part of the day. */
/** :522 ho: a Google account's name after the greeting, isolated (UI-1144); none, an empty one or an e-mail account: as before. */
export function boardGreeting(tr: Tr, part: DayPart, name: string | null = null): { title: string; ask: string } {
  const who = isolated(name);
  return { title: `${tr(`greet.${part}` as StrKey)}${who ? `, ${who}` : ''}.`, ask: tr(`greet.ask.${part}` as StrKey) };
}

const TWO = 2;
/** A time of day as HH:MM in the phone's own zone; '' for a value that is not a time. */
export function hhmm(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(TWO, '0')}:${String(d.getMinutes()).padStart(TWO, '0')}`;
}

/** The board's "set that ended" line (prototype :522 staleSet): when the set the person just left began, once it has ended. Null while a
 *  set plays or with no ended set. The set's own start comes first; one that has none takes its moment's row. */
export function staleSetAt(s: { set: { phase: string; momentId: string | null; startedAt?: string | null }; lastSetMomentId: string | null; moments: { items: ReadonlyArray<{ momentId: string; createdAt: string }> } }): string | null {
  if (s.set.phase !== 'ended') return null;
  if (s.set.startedAt) return hhmm(s.set.startedAt) || null;
  const id = s.set.momentId ?? s.lastSetMomentId;
  const row = id ? s.moments.items.find((m) => m.momentId === id) : undefined;
  const t = row ? hhmm(row.createdAt) : '';
  return t || null;
}
