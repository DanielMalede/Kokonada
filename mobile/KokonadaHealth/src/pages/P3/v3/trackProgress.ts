// The playing screen's clock. The player port reports the time to the end of the track and only when something changes
// (start, pause, a boundary), never every second, and it never reports the track's length. So the length is the longest
// time to the end this screen was told for the track (the first report of a track is its start), and between reports the
// clock runs by itself, and only while the music plays. It is an estimate of the listening position, not a measurement
// (a track resumed mid-way when the app opened has a shorter length than it has).
export type PlayerSnapshot = { index: number; playing: boolean; msToTrackEnd: number };
export type Progress = { elapsedMs: number; durationMs: number; fraction: number };

export function createTrackProgress() {
  let index = -1;
  let durationMs = 0;
  let remainingMs = 0;
  let playing = false;
  let at = 0;
  return {
    update(s: PlayerSnapshot, now: number) {
      if (s.index !== index) { index = s.index; durationMs = 0; }
      durationMs = Math.max(durationMs, s.msToTrackEnd);
      remainingMs = s.msToTrackEnd;
      playing = s.playing;
      at = now;
    },
    read(now: number): Progress {
      if (index < 0 || durationMs <= 0) return { elapsedMs: 0, durationMs: 0, fraction: 0 };
      const left = Math.max(0, remainingMs - (playing ? Math.max(0, now - at) : 0));
      const elapsedMs = Math.max(0, Math.min(durationMs, durationMs - left));
      return { elapsedMs, durationMs, fraction: elapsedMs / durationMs };
    },
  };
}

/** m:ss, minutes unpadded (prototype `fmt`: "0:00", "3:34"). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
