import { inkBand, rowLayoutProblems, TITLE_START_PX } from '../reports/rowLayout.mjs';

// RA-4 (#345's /ship audit at beb3b51): the row-layout report, moved into the repository from a scratch script. At bbfca0f
// it was the only check that caught three passed rows whose whole scene lay 128 px high (UI-522). Synthetic frames: a
// ground, and a title band of ink at a given top, on a given side.

const W = 200;
const H = 300;
const DARK = [3, 12, 21];
const LIGHT = [239, 247, 248];
function frame({ ground = DARK, top = 50, x0 = 20, x1 = 90, ink = [200, 200, 200] }: { ground?: number[]; top?: number | null; x0?: number; x1?: number; ink?: number[] } = {}) {
  const rgba = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const isInk = top !== null && y >= top && y < top + 10 && x >= x0 && x <= x1;
    const c = isInk ? ink : ground;
    rgba.set([c[0], c[1], c[2], 255], i);
  }
  return { width: W, height: H, rgba };
}
const f = (id: string, img: ReturnType<typeof frame>, over: Partial<{ face: 'dark' | 'light'; rtl: boolean; group: string }> = {}) =>
  ({ id, face: 'dark' as const, rtl: false, group: 'edgeToEdge 1x', img, ...over });

describe('the row-layout report (RA-4)', () => {
  it('reads the first band of ink: its top, height and extent, and the ground under it', () => {
    expect(inkBand(frame())).toMatchObject({ ground: DARK, top: 50, height: 10, minX: 20, maxX: 90 });
    expect(inkBand(frame({ top: null }))).toMatchObject({ top: null });
  });

  it('holds every frame that matches its set', () => {
    const r = rowLayoutProblems([f('a', frame()), f('b', frame()), f('c', frame({ ground: LIGHT }), { face: 'light' })]);
    expect(r.frames.map((x) => [x.id, x.ok])).toEqual([['a', true], ['b', true], ['c', true]]);
  });

  it('names a frame laid out high (UI-522: the title cut under the status bar) by its title\'s top', () => {
    const r = rowLayoutProblems([f('a', frame()), f('b', frame()), f('shifted', frame({ top: 33 }))]);
    expect(r.frames.find((x) => x.id === 'shifted')!.problems.join()).toMatch(/the title's top 33 px is not 50 px/);
    expect(r.frames.filter((x) => !x.ok).map((x) => x.id)).toEqual(['shifted']);
  });

  it('judges the title\'s top within its own group only (another window or font scale has its own)', () => {
    const r = rowLayoutProblems([f('a', frame()), f('b', frame()), f('fitted', frame({ top: 80 }), { group: 'fitted 1x' }), f('fitted2', frame({ top: 80 }), { group: 'fitted 1x' })]);
    expect(r.frames.every((x) => x.ok)).toBe(true);
  });

  it('names a frame on another face\'s ground (a stale frame of the previous shot)', () => {
    const r = rowLayoutProblems([f('a', frame()), f('b', frame()), f('stale', frame({ ground: LIGHT }))]);
    expect(r.frames.find((x) => x.id === 'stale')!.problems.join()).toMatch(/the ground 239,247,248 is not the dark face's 3,12,21/);
  });

  it('names a title on the wrong side for its direction', () => {
    const rtlOk = frame({ x0: W - 70, x1: W - 20 });
    const r = rowLayoutProblems([
      f('ltr', frame()), f('rtl', rtlOk, { rtl: true }), f('rtlWrong', frame(), { rtl: true }), f('ltrWrong', frame({ x0: TITLE_START_PX + 5, x1: W - 10 })),
    ]);
    expect(r.frames.filter((x) => !x.ok).map((x) => x.id)).toEqual(['rtlWrong', 'ltrWrong']);
  });

  // RA-10 (#345's delta audit at f3b3705): a group's own mode cannot judge it alone. Each group's top is anchored
  // absolutely when an anchor is given (the CLI derives it from schema-3 rows, which insetProblem already held to their
  // window); a group of one frame, or a tie, with no anchor is reported unjudged, never held.
  it('RA-10: a group whose every frame is laid out high is named, never held by its own mode', () => {
    const r = rowLayoutProblems([f('a', frame({ top: 33 })), f('b', frame({ top: 33 }))], { expectedTop: { 'edgeToEdge 1x': 50 } });
    expect(r.frames.map((x) => x.ok)).toEqual([false, false]);
  });
  it('RA-10: a group of one frame is reported unjudged, never held', () => {
    const r = rowLayoutProblems([f('a', frame()), f('alone', frame({ top: 80 }), { group: 'fitted 2x' })]);
    expect(r.frames.find((x) => x.id === 'alone')!.problems.join()).toMatch(/unjudged|one frame/);
  });
  it('RA-10: a tie between two tops is never settled toward the higher (smaller) one', () => {
    const r = rowLayoutProblems([f('high', frame({ top: 33 })), f('right', frame({ top: 50 }))], { expectedTop: { 'edgeToEdge 1x': 50 } });
    expect(r.frames.filter((x) => !x.ok).map((x) => x.id)).toEqual(['high']);
  });
  it('RA-10: a tie with no anchor is unjudged, both frames named', () => {
    const r = rowLayoutProblems([f('high', frame({ top: 33 })), f('right', frame({ top: 50 }))]);
    expect(r.frames.every((x) => !x.ok && /unjudged/.test(x.problems.join()))).toBe(true);
  });
  it('RA-10: the CLI refuses to run without --out, before it reads a frame', () => {
    const { spawnSync } = require('child_process');
    const p = require('path');
    const r = spawnSync(process.execPath, [p.join(__dirname, '../reports/rowLayout.mjs'), p.join(__dirname, 'no-such-folder')], { encoding: 'utf8' });
    expect([r.status, r.stderr]).toEqual([2, expect.stringMatching(/--out/)]);
  });

  it('names a frame with no ink at all', () => {
    const r = rowLayoutProblems([f('a', frame()), f('blank', frame({ top: null }))]);
    expect(r.frames.find((x) => x.id === 'blank')!.problems).toEqual(['the frame has no ink: no title']);
  });
});
