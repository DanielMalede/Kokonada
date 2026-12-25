// SA-V2NT-8 (MB-542): the closed lists a free-string store value is admitted against at the point of sending. `activity`
// (the emotion slice) and `contextKey` (a set start, a note moment) are typed `string` / a union in TypeScript only; a
// word typed into the store would otherwise go out as it is. A value not on the list goes out as null.
import type { ContextKey } from './wire';

/** The chips the app offers (src/experience/generate/activities.ts) and the server admits (chipActivities.js). */
export const CONTEXT_KEYS: readonly ContextKey[] = ['resting', 'walking', 'running', 'workout', 'commuting'];

// The shape of an IANA zone name (backend utils/timeZone.js checks that the zone exists).
const ZONE = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/;
/** The time zone sent with a set or a note (MB-602): a zone name, or null for anything else, which is then not sent. */
export function admitTimeZone(value: unknown): string | null {
  return typeof value === 'string' && value.length <= 64 && ZONE.test(value) ? value : null;
}

export function admitContextKey(value: unknown): ContextKey | null {
  return typeof value === 'string' && (CONTEXT_KEYS as readonly string[]).includes(value) ? (value as ContextKey) : null;
}
