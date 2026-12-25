// The parity walk's clock: the prototype's own day and hour (its status bar says 14:20 on Thursday, 10 December), so ages,
// greetings and dates read the same on both sides. Only `Date` is replaced, only while the walk is on, and it still ticks.

/** The prototype's now, in the phone's own time zone. */
export const PROTOTYPE_NOW = new Date(2026, 11, 10, 14, 20, 0).getTime();

const Real = globalThis.Date;
let from = 0;
const now = () => PROTOTYPE_NOW + (Real.now() - from);

/** Sets the clock back to 14:20:00 (each state starts there). */
export function resetClock(): void { from = Real.now(); }

/** Replaces `Date` until the returned function is called. */
export function installClock(): () => void {
  resetClock();
  function WalkDate(this: unknown, ...a: unknown[]) {
    const d = a.length ? new (Real as unknown as new (...x: unknown[]) => Date)(...a) : new Real(now());
    return this instanceof WalkDate ? d : d.toString();
  }
  WalkDate.prototype = Real.prototype;
  Object.assign(WalkDate, { now, parse: Real.parse, UTC: Real.UTC });
  globalThis.Date = WalkDate as unknown as DateConstructor;
  return () => { globalThis.Date = Real; };
}
