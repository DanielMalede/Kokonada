// "מה ביקשנו מהסט" values (prototype RVALS, L1249): the tempo range, the energy ceiling and the acoustic priority we asked for,
// derived from the energy the set started at (`e`, -1 softer to 1 livelier; the last point's height, else the plan's start).
// They are what was asked of the music, not a measurement of the songs (the card says so).
export type Ranges = {
  tempo: { lo: number; hi: number; fillFrom: number; fillTo: number };
  cap: number;
  acoustic: 'high' | 'mid' | 'none';
};

export function rangesOf(e0: number | null): Ranges {
  const e = e0 === null ? -0.3 : Math.max(-1, Math.min(1, e0));
  const lo = Math.round((78 + 26 * e) / 2) * 2;
  const hi = lo + 16;
  const cap = Math.round(Math.max(20, Math.min(90, 55 + 35 * e)));
  return {
    tempo: { lo, hi, fillFrom: Math.round((lo - 40) / 1.6), fillTo: Math.round((hi - 40) / 1.6) },
    cap,
    acoustic: e < -0.2 ? 'high' : e < 0.4 ? 'mid' : 'none',
  };
}
