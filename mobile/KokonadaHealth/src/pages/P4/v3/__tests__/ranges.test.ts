// The prototype's RVALS formula (L1249), checked against its own render: one point 0.7 below the middle, "60–76 BPM", "עד 31%".
import { rangesOf } from '../ranges';

describe('rangesOf', () => {
  it('the reference render: a calm, low-energy set asks 60-76 BPM, a ceiling of 31% and a high priority for acoustic instruments', () => {
    const r = rangesOf(-0.7);
    expect(r.tempo).toMatchObject({ lo: 60, hi: 76 });
    expect(r.cap).toBe(31);
    expect(r.acoustic).toBe('high');
  });
  it('no point: the default energy, -0.3', () => {
    expect(rangesOf(null)).toEqual(rangesOf(-0.3));
  });
  it('a lively set: a higher tempo, a higher ceiling, no preference for acoustic instruments', () => {
    const r = rangesOf(0.8);
    expect(r.tempo.lo).toBeGreaterThan(80);
    expect(r.cap).toBe(83);
    expect(r.acoustic).toBe('none');
  });
  it('is clamped to the scale and to 20..90 for the ceiling', () => {
    expect(rangesOf(5).cap).toBe(90);
    expect(rangesOf(-5).cap).toBe(20);
  });
  it('the bar fill is the range on the 40..140 scale', () => {
    const r = rangesOf(-0.7);
    expect([r.tempo.fillFrom, r.tempo.fillTo]).toEqual([13, 23]);
  });
});
