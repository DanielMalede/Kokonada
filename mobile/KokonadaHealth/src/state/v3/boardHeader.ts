// The board's header, from the store's state (prototype L431-L443, L521-L525, L924): the greeting's time of day, the
// status pill, the first-run coach's step and the last set that can be continued. No text here: keys only.
import type { AppState } from './appStore';
import { ageOf, bodyReading, type BodyReading } from './bodyReading';
import { STRAP_LOST_MS } from './healthCards';

/** prototype L924 DP(): 5-12, 12-17, 17-24, and the night. */
export type DayPart = 'morning' | 'noon' | 'evening' | 'night';
export function greetingKey(d: Date): DayPart {
  const h = d.getHours();
  return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'noon' : h >= 17 ? 'evening' : 'night';
}

/** What the line to the server is, ahead of the pill. */
export type Line = 'ok' | 'offline' | 'server';
export const lineOf = (s: Pick<AppState, 'online' | 'serverDown'>): Line => (!s.online ? 'offline' : s.serverDown ? 'server' : 'ok');

/**
 * prototype L521. `strapSearching` stands for "מתחברים שוב לרצועה…"; `strapLost` for "הרצועה התנתקה · קריאה אחרונה …": a paired
 * strap that gave readings and has been silent past STRAP_LOST_MS (the Body screen's "lost" card, healthCards.ts), aged from its
 * last reading (UI-1147). The strap layer reports an association, not the link, so the silence is what tells it.
 */
export type Pill =
  | { kind: 'strapSearching' } | { kind: 'strapLost'; age: 'min' | 'hours'; ageN: number } | { kind: 'live'; bpm: number } | { kind: 'reading'; reading: BodyReading }
  | { kind: 'hcNoAccess' } | { kind: 'noReading' } | { kind: 'moodOnly' };
export function pillOf(s: AppState, nowMs: number): Pill {
  if (!s.grantId || s.withdrawPending) return { kind: 'moodOnly' };
  const d = s.device;
  if (d.strap.state === 'searching') return { kind: 'strapSearching' };
  if (d.strap.name !== null && !d.strapBlocked && d.strapSeenAt !== null && nowMs - d.strapSeenAt > STRAP_LOST_MS) {
    const [age, ageN] = ageOf(nowMs - d.strapSeenAt);
    if (age === 'min' || age === 'hours') return { kind: 'strapLost', age, ageN };
  }
  const r = bodyReading(s, nowMs);
  if (r?.age === 'live' && r.bpm !== null) return { kind: 'live', bpm: r.bpm };
  if (r && r.age !== 'old') return { kind: 'reading', reading: r };
  if (d.hcLost || d.hcDenied) return { kind: 'hcNoAccess' };
  return d.strap.name !== null || d.hcGrant === 'all' || d.hcGrant === 'partial' ? { kind: 'noReading' } : { kind: 'moodOnly' };
}

/** prototype L432 COACH(): only on the board, on the first run, until it was finished or skipped. */
export function coachStep(s: Pick<AppState, 'firstRun' | 'coachDone' | 'coachAck' | 'screen' | 'sheet' | 'taps'>): 1 | 2 | 3 | null {
  if (!s.firstRun || s.coachDone || s.screen !== 'session' || s.sheet) return null;
  if (!s.taps.length) return 1;
  return s.coachAck < 2 ? 2 : 3;
}

/** The set "להמשיך את …" plays again: this run's last one, else the newest set the archive list holds. */
export function lastSetOf(s: Pick<AppState, 'lastSetMomentId' | 'moments'>): string | null {
  return s.lastSetMomentId ?? s.moments.items.find((m) => m.kind === 'set')?.momentId ?? null;
}
