// The Kokonada lock's rules (prototype L1023, L1041, L1067-L1076; native.md N-04): the setting on this phone and when
// a return to the app locks it. Fail closed: a setting that cannot be read counts as on, a clock that went backwards
// counts as time passed, and only the phone's own confirmation opens it.
import type { LocalStore } from './appStore';

export type LockAfter = 'now' | '1' | '5';
/** `gone`: it was turned off because the phone's own screen lock was removed. */
export type AppLockView = { on: boolean; after: LockAfter; gone: boolean };

export const APP_LOCK_KEY = 'pebble.applock.v1';
export const LOCK_DELAY_MS: Record<LockAfter, number> = { now: 0, '1': 60_000, '5': 300_000 };
/** The way to Spotify, Health Connect or an Android permission does not lock (prototype L1023), but not for longer than this. */
export const TRIP_MAX_MS = 5 * 60_000;
/** An app we sent the person to opens within this; a later exit is their own. */
export const TRIP_START_MS = 10_000;

const isAfter = (v: unknown): v is LockAfter => v === 'now' || v === '1' || v === '5';

export function readAppLock(local: LocalStore | undefined): AppLockView {
  const raw = local?.getItem(APP_LOCK_KEY) ?? null;
  if (raw === null) return { on: false, after: 'now', gone: false };
  try {
    const v = JSON.parse(raw) as Partial<AppLockView> | null;
    if (v && typeof v.on === 'boolean') return { on: v.on, after: isAfter(v.after) ? v.after : 'now', gone: v.gone === true && !v.on };
  } catch { /* fail closed below */ }
  return { on: true, after: 'now', gone: false };
}
export const writeAppLock = (local: LocalStore | undefined, v: AppLockView): boolean => !!local && local.setItem(APP_LOCK_KEY, JSON.stringify(v));

export class LockTimer {
  private leftAt: number | null = null;
  private trip = false;
  private open = 0;
  private marked: number | null = null;
  constructor(private readonly clock: () => number) {}

  /** A system screen the app itself opened (a permission, a confirmation, Spotify's approval) while `run` is out. */
  async during<T>(run: () => Promise<T>): Promise<T> {
    this.open += 1;
    try { return await run(); } finally { this.open -= 1; }
  }
  /** The same, for a trip whose call was already made by the caller. */
  travel<T>(going: Promise<T>): Promise<T> { return this.during(() => going); }
  /** The app is about to open another app and will not hear when that ends. */
  mark(): void { this.marked = this.clock(); }

  /** The app left the screen; true: lock at once, so nothing shows on the way back. */
  left(after: LockAfter): boolean {
    const t = this.clock();
    this.trip = this.open > 0 || (this.marked !== null && t >= this.marked && t - this.marked < TRIP_START_MS);
    this.marked = null;
    this.leftAt = t;
    return !this.trip && after === 'now';
  }
  /** The app is back; true: lock. */
  back(after: LockAfter): boolean {
    if (this.leftAt === null) return false;
    const away = this.clock() - this.leftAt;
    const limit = this.trip ? Math.max(TRIP_MAX_MS, LOCK_DELAY_MS[after]) : LOCK_DELAY_MS[after];
    this.leftAt = null;
    this.trip = false;
    return !(away >= 0 && away < limit);
  }
}
