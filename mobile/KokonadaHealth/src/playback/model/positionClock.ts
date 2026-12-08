// The position clock (C-P3-3; P3 spec §2 item 11; RA-79, QA-131, RA-118). Pure: the page reads the port's last
// position report and this turns it into what ProgressTrack draws, clamped to [0, duration] and extrapolated only
// while playing. The clock steps at 1 Hz and makes 0 callbacks while it is inactive: P3 blurred, P4's modal over it
// (a blur too), or the app in the background (QA-018).

import type { ClockReading } from './types.ts';

export const CLOCK_STEP_MS = 1000;

export interface PositionReport {
  readonly ms: number;
  readonly durationMs: number;
  readonly positionAt: number;
}

const finite = (n: number): boolean => typeof n === 'number' && Number.isFinite(n);

/** The position to draw at `now` (a monotonic clock, the same one positionAt was stamped on), or null while unknown. */
export function readPosition(position: PositionReport | null, isPlaying: boolean, now: number): ClockReading | null {
  if (position === null) return null;
  const { ms, durationMs, positionAt } = position;
  if (!finite(ms) || !finite(durationMs) || durationMs <= 0 || !finite(positionAt)) return null;
  const elapsed = isPlaying && finite(now) ? Math.max(0, now - positionAt) : 0;
  return { ms: Math.min(Math.max(ms + elapsed, 0), durationMs), durationMs };
}

export interface PositionClockDeps {
  schedule(fn: () => void, ms: number): number;
  cancel(handle: number): void;
  onTick(): void;
}

export interface PositionClock {
  setActive(active: boolean): void;
  dispose(): void;
}

export function createPositionClock(deps: PositionClockDeps): PositionClock {
  let handle: number | null = null;
  let active = false;
  const loop = () => {
    handle = deps.schedule(() => {
      handle = null;
      if (!active) return;
      deps.onTick();
      if (active) loop();
    }, CLOCK_STEP_MS);
  };
  const stop = () => {
    if (handle !== null) deps.cancel(handle);
    handle = null;
  };
  return {
    setActive(next) {
      active = next;
      if (!next) { stop(); return; }
      if (handle === null) loop();
    },
    dispose() {
      active = false;
      stop();
    },
  };
}
