// The playing screen's clock (prototype L535: the bar, "0:00" and the track's length). The state keeps Spotify's own position and
// length of the playing track (`playClock`: the numbers as of `at`); between two reports the clock runs by itself, and only
// while the music plays. With no position or length (Spotify did not say) there is no clock to draw: null, never a guess.
export type PlayClock = { positionMs: number | null; durationMs: number | null; at: number };
export type Progress = { elapsedMs: number; durationMs: number; fraction: number };

export function progressOf(clock: PlayClock, playing: boolean, now: number): Progress | null {
  const { positionMs, durationMs, at } = clock;
  if (positionMs === null || durationMs === null || durationMs <= 0) return null;
  const run = playing ? Math.max(0, now - at) : 0;
  const elapsedMs = Math.max(0, Math.min(durationMs, positionMs + run));
  return { elapsedMs, durationMs, fraction: elapsedMs / durationMs };
}

/** m:ss, minutes unpadded (prototype `fmt`: "0:00", "3:34"). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
