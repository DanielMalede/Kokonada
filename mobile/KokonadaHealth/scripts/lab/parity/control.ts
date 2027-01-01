// The walk's line to the PC: the driver (parity-walk.mjs) listens on the PC's loopback and `adb reverse` brings that port to
// the phone's own loopback. The phone only asks. With no driver the first ask is refused at once and the app starts as usual.
import type { Look } from './Stage';

export const CONTROL = 'http://127.0.0.1:8099';
export type Command =
  | ({ seq: number; cmd: 'show'; id: string; settleMs: number; /** A motion's id: "fire" makes its move (it is filmed). */ then?: string } & Look)
  | { seq: number; cmd: 'fire' }
  | { seq: number; cmd: 'wait' }
  | { seq: number; cmd: 'leave' };
export type Report = { seq: number; id?: string; ok: boolean; error?: string; press?: string[]; fontScale?: number };

export interface Control {
  /** The next order, or null when no driver answers. */ next(after: number): Promise<Command | null>;
  report(r: Report): Promise<void>;
}

const within = async <T,>(p: Promise<T>, ms: number): Promise<T | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((r) => { timer = setTimeout(() => r(null), ms); });
  try { return await Promise.race([p, late]); } finally { clearTimeout(timer); }
};

/** `waitMs`: how long an order may take to come (the driver answers "wait" before that). */
export function pcControl(fetchFn: typeof fetch = fetch, waitMs = 30_000): Control {
  return {
    async next(after) {
      try {
        const r = await within(fetchFn(`${CONTROL}/next?after=${after}`), waitMs);
        return r && r.ok ? ((await r.json()) as Command) : null;
      } catch { return null; }
    },
    async report(r) { try { await fetchFn(`${CONTROL}/report`, { method: 'POST', body: JSON.stringify(r) }); } catch { /* the driver is gone; the next ask ends the walk */ } },
  };
}

/** Whether a driver is there now. Asked before the app is mounted, so it is quick either way. */
export async function driverIsThere(fetchFn: typeof fetch = fetch, ms = 700): Promise<boolean> {
  try { const r = await within(fetchFn(`${CONTROL}/hello`), ms); return !!r?.ok; } catch { return false; }
}
