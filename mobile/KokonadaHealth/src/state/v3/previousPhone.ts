// The phone that held the account before this one (prototype L609, BE-850), as the server tells it in the account's own details
// (http.md § PublicUser). It is read from those details alone and kept with the session, so it goes with it; never stored.

/** `how`: 'replaced' when the sign-in on this phone signed it out. */
export type PreviousPhone = { model: string; platform: 'android'; signedOutAt: string; how: 'replaced' | 'signed_out' };

/** The server keeps the row this long after the phone was signed out (DEVICE_PURGE_DAYS); an app that stays open drops it too. */
export const PREVIOUS_PHONE_DAYS = 30;
const DAY_MS = 86_400_000;
const MODEL_MAX = 64;
/** Control characters and marks that turn the line around: a phone names itself, so its name is only ever plain text. */
// eslint-disable-next-line no-control-regex
const NOT_TEXT = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

/** The one in an account's details, or null when there is none or it cannot be read. */
export function previousPhoneOf(user: unknown): PreviousPhone | null {
  const p = (user as { previousPhone?: unknown } | null | undefined)?.previousPhone;
  if (p === null || typeof p !== 'object') return null;
  const { model, platform, signedOutAt, how } = p as Record<string, unknown>;
  // The line says "Android"; a platform it does not know is not called that.
  if (typeof model !== 'string' || platform !== 'android' || typeof signedOutAt !== 'string' || Number.isNaN(Date.parse(signedOutAt))) return null;
  const name = model.replace(NOT_TEXT, '').trim().slice(0, MODEL_MAX);
  return name ? { model: name, platform, signedOutAt, how: how === 'replaced' ? 'replaced' : 'signed_out' } : null;
}

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Calendar days since it was signed out, on this phone's clock (0 = today); null once the server no longer keeps it. */
export function phoneAgo(p: PreviousPhone, now: Date): number | null {
  const at = new Date(p.signedOutAt);
  if (now.getTime() - at.getTime() >= PREVIOUS_PHONE_DAYS * DAY_MS) return null;
  return Math.max(0, Math.round((dayStart(now) - dayStart(at)) / DAY_MS));
}
