// MB-625: the strap's readings as the phone measured them, for the v3 sender (src/app/hrSend.ts). The lane's feed
// (bleHeartRate through biometricsWiring) publishes each reading here only while the lane keeps it active; nothing is
// kept: a listener that is not there when a reading comes never sees it. No heart rate is logged here.

/** One strap notification: its bpm, the wall-clock time it was measured, and when the strap's current link began. */
export type StrapSample = { bpm: number; at: number; linkedAt: number };

const listeners = new Set<(s: StrapSample) => void>();

export function publishStrapSample(s: StrapSample): void {
  for (const l of [...listeners]) {
    try { l(s); } catch { /* one listener never stops the rest */ }
  }
}

export function subscribeStrapSamples(cb: (s: StrapSample) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
