// The field's clock is a phase that grows by the real time that passed times the field's speed, in 30 fps steps, and it runs
// from the frame callback on the UI thread (no React state). The step is plain arithmetic, so a stepped clock tests it.
import { INK_FRAME_MS } from '../inkModel';
import { advanceInkPhase, type InkPhase } from '../inkPhase';

const start: InkPhase = { phase: 0, pendingMs: 0 };
const run = (frames: number, dtMs: number, speed: number) => {
  let s = start;
  for (let i = 0; i < frames; i++) s = advanceInkPhase(s, dtMs, speed);
  return s;
};

describe('the field phase', () => {
  it('grows by seconds times speed: one second at speed 1.3 is 1.3', () => {
    expect(run(60, 1000 / 60, 1.3).phase).toBeCloseTo(1.3, 1);
  });

  it('moves in steps of the 30 fps frame, not on every 60 fps frame', () => {
    const one = advanceInkPhase(start, 16, 1);
    expect(one.phase).toBe(0);
    expect(one.pendingMs).toBe(16);
    const two = advanceInkPhase(one, 18, 1);
    expect(two.phase).toBeCloseTo(0.034, 6);
    expect(two.pendingMs).toBe(0);
    expect(INK_FRAME_MS).toBeCloseTo(33.33, 1);
  });

  it('keeps 30 steps a second when the display clock runs a hair fast (60 Hz frames of 16.66 ms)', () => {
    let s = start;
    let steps = 0;
    for (let i = 0; i < 60; i++) { const n = advanceInkPhase(s, 16.66, 1); if (n.phase !== s.phase) steps += 1; s = n; }
    expect(steps).toBe(30);
  });

  it('does not move at speed 0 (frozen), and remembers nothing from the frames it skipped', () => {
    const s = run(120, 16, 0);
    expect(s.phase).toBe(0);
    expect(s.pendingMs).toBe(0);
  });

  it('a speed that changes bends the rate and does not jump the phase', () => {
    const slow = run(30, 33.4, 0.8);
    const after = advanceInkPhase(slow, 33.4, 1.3);
    expect(after.phase - slow.phase).toBeCloseTo(0.0334 * 1.3, 6);
    expect(after.phase).toBeGreaterThan(slow.phase);
  });

  it('a long stall (a backgrounded app) advances by at most a quarter second, so the ink does not leap', () => {
    const s = advanceInkPhase(start, 60_000, 1);
    expect(s.phase).toBeLessThanOrEqual(0.25 + 1e-9);
  });
});
