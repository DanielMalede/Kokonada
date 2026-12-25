// Every motion of the ink against the prototype's own arithmetic at given times (docs/build-plan/prototype.html, by line).
import { BLOOM_LIFE_S, GENESIS_S, MAX_FRAME_S, bloomAt, dueFrame, genesisAt, releaseGenesis, samePlace, stepPlace, type Place } from '../liveMotion';

const SESSION: Place = { x: 195, y: 400, r: 124, ink: 1 };
const BODY: Place = { x: 195, y: 212, r: 64, ink: 0.85 };

describe('the glide between screens (prototype step :390-391)', () => {
  it('closes 1 - exp(-5t) of the way, whatever the frame length, and arrives exactly', () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 30]) {
      let p = SESSION;
      const at: Record<string, Place> = {};
      for (let i = 1; i * dt <= 3 + 1e-9; i++) { p = stepPlace(p, BODY, dt); at[(i * dt).toFixed(3)] = p; }
      const left = Math.exp(-5 * 0.2);
      expect(at['0.200'].y).toBeCloseTo(212 + 188 * left, 6);
      expect(at['0.200'].r).toBeCloseTo(64 + 60 * left, 6);
      expect(at['0.200'].ink).toBeCloseTo(0.85 + 0.15 * left, 6);
      expect(p).toEqual(BODY);
      expect(samePlace(p, BODY)).toBe(true);
    }
  });
  // The pebble's radius and y under each frame of the prototype's filmstrips (proto-ref/motion 08, 08b, 08c).
  const PLAYING: Place = { x: 195, y: 300, r: 0, ink: 1 };
  const SPLASH: Place = { x: 195, y: 422, r: 80, ink: 1 };
  const ONBOARDING: Place = { x: 195, y: 300, r: 104, ink: 1 };
  it.each([
    ['board to playing', SESSION, PLAYING, [[0.1, 75.21, 360.65], [0.2, 45.62, 336.79], [0.3, 27.67, 322.31], [0.6, 6.17, 304.98], [0.9, 1.38, 301.11], [1.4, 0.11, 300.09]]],
    ['board to body', SESSION, BODY, [[0.1, 100.39, 326.03], [0.2, 86.07, 281.16], [0.3, 77.39, 253.95], [0.6, 66.99, 221.36], [0.9, 64.67, 214.09], [1.4, 64.05, 212.17]]],
    ['splash to onboarding', SPLASH, ONBOARDING, [[0.1, 89.44, 374], [0.2, 95.17, 344.88], [0.3, 98.64, 327.22], [0.6, 102.81, 306.07], [0.9, 103.73, 301.36], [1.4, 103.98, 300.11]]],
  ] as const)('%s, frame by frame', (_name, from, to, frames) => {
    for (const [t, r, y] of frames) {
      let p: Place = from;
      for (let i = 0; i < Math.round(t * 60); i++) p = stepPlace(p, to, 1 / 60);
      expect(Math.abs(p.r - r)).toBeLessThan(0.06);
      expect(Math.abs(p.y - y)).toBeLessThan(0.1);
    }
  });
  it('is quickest at once and never overshoots', () => {
    const one = SESSION.y - stepPlace(SESSION, BODY, 1 / 60).y;
    let p = SESSION;
    for (let i = 0; i < 200; i++) { const n = stepPlace(p, BODY, 1 / 60); expect(p.y - n.y).toBeLessThanOrEqual(one + 1e-9); expect(n.y).toBeGreaterThanOrEqual(212); p = n; }
  });
});

describe('the tap bloom (prototype bloomDraw :284)', () => {
  it.each([0, 0.4, 0.8, 1.5, 3, 4.7, 6])('at %s s', (age) => {
    const q = age / 6;
    const b = bloomAt(age);
    expect(b?.r).toBeCloseTo(60 + (1 - Math.pow(1 - q, 2)) * 520, 9);
    expect(b?.strength).toBeCloseTo(Math.sin(Math.PI * q) * (age < 0.8 ? age / 0.8 : 1), 9);
  });
  it('is 60 to 580 dp over 6 s and nothing before or after', () => {
    expect(bloomAt(0)?.r).toBe(60);
    expect(bloomAt(BLOOM_LIFE_S)?.r).toBe(580);
    expect(bloomAt(-0.01)).toBeNull();
    expect(bloomAt(6.01)).toBeNull();
  });
});

describe('the genesis (prototype:405)', () => {
  it.each([0, 0.66, 1.9, 3.8, 9])('at %s s', (age) => {
    const ph = Math.min(1, age / 3.8);
    const e = 1 - Math.pow(1 - ph, 3);
    const g = genesisAt(age);
    expect(g.grow).toBeCloseTo(1 + 0.1 * e, 9);
    expect(g.glow).toBeCloseTo(1 + 0.8 * Math.sin(Math.PI * ph), 9);
    expect(g.ringOut).toBeCloseTo(16 + e * 190, 9);
    expect(g.ringAlpha).toBeCloseTo(0.4 * (1 - ph), 9);
  });
  it('ends 10% larger, its glow back, its ring gone', () => {
    const g = genesisAt(GENESIS_S);
    expect(g.grow).toBeCloseTo(1.1, 9);
    expect(g.glow).toBeCloseTo(1, 9);
    expect(g.ringAlpha).toBe(0);
  });
  it('settles back when the genesis is over, without a jump', () => {
    let g = genesisAt(2);
    const first = releaseGenesis(g, 1 / 60);
    expect(g.grow - first.grow).toBeLessThan(0.01);
    for (let i = 0; i < 180; i++) g = releaseGenesis(g, 1 / 60);
    expect(g).toEqual({ grow: 1, glow: 1, ringOut: 0, ringAlpha: 0 });
  });
});

describe('how often a frame is drawn', () => {
  const drawn = (hz: number, hot: boolean, saver = false) => {
    let pending = 0;
    let n = 0;
    for (let i = 0; i < hz; i++) { pending += 1000 / hz - 0.004; if (dueFrame(pending, hot, saver)) { n += 1; pending = 0; } }
    return n;
  };
  it('30 a second at rest on 60, 90 and 120 Hz, with the display\'s clock a hair fast', () => {
    for (const hz of [60, 90, 120]) expect(drawn(hz, false)).toBe(30);
  });
  it('in battery saver 15 a second at rest, and no fewer than ever while something travels (UI-1068)', () => {
    for (const hz of [60, 90, 120]) expect(drawn(hz, false, true)).toBe(15);
    expect(drawn(60, true, true)).toBe(60);
  });
  it('60 a second and more while something travels', () => {
    expect(drawn(60, true)).toBe(60);
    expect(drawn(90, true)).toBe(90);
    expect(drawn(120, true)).toBe(60);
  });
  it('a stall steps at most 50 ms (prototype loop :1398)', () => expect(MAX_FRAME_S).toBe(0.05));
});
