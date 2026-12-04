// RA-3 (#348 at 70785ed, PR348_resilience_ship_70785ed; UI-550): a plan whose id names a device class (-a30, -a34, -a36,
// -n320, -ls) is refused on a device of another class, before any shot, so no capture files the wrong picture under the
// right name. `wm size` gives the display's natural size whatever its rotation, so landscape is the rotation the display
// reports (dumpsys display); an orientation plan is refused when no rotation was read (RA-7).
import * as capture from '../../scripts/lab/capture.mjs';

type Facts = { width: number; height: number; density: number; sdk: number | null; rotation?: number | null };
const fn = (capture as Record<string, unknown>).deviceClassProblem as ((planId: string, facts: Facts) => string | null) | undefined;
const PIXEL6_35: Facts = { width: 1080, height: 2400, density: 420, sdk: 35 };

describe('shadow: the plan device class (RA-3, UI-550)', () => {
  it('the harness exports deviceClassProblem', () => {
    expect(typeof fn).toBe('function');
  });
  it.each([
    ['f10-b3-a30', PIXEL6_35, /API 30/],
    ['f10-b3-a34', PIXEL6_35, /API 34/],
    ['f10-b3-a36', PIXEL6_35, /API 36/],
    ['f10-b3-a36', { ...PIXEL6_35, sdk: null }, /API 36.*unreadable/],
    ['f10-b3-n320', { ...PIXEL6_35, rotation: 0 }, /320 dp/],
    ['f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35, rotation: 1 }, /320 dp/],
    ['f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35, rotation: null }, /rotation is unreadable/],
    ['f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35 }, /rotation is unreadable/],
    ['f10-b3-ls', { ...PIXEL6_35, rotation: 0 }, /landscape/],
    ['f10-b3-ls', { width: 2400, height: 1080, density: 420, sdk: 35, rotation: null }, /rotation is unreadable/],
    ['f10-b3-ls', PIXEL6_35, /rotation is unreadable/],
  ] as const)('%s refuses a device of another class', (planId, facts, why) => {
    expect(fn!(planId, facts)).toMatch(why);
  });
  it.each([
    ['f10-b3-a30', { ...PIXEL6_35, sdk: 30 }],
    ['f10-b3-a34', { ...PIXEL6_35, sdk: 34 }],
    ['f10-b3-a36', { ...PIXEL6_35, sdk: 36 }],
    ['f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35, rotation: 0 }],
    ['f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35, rotation: 2 }],
    ['f10-b3-ls', { width: 2400, height: 1080, density: 420, sdk: 35, rotation: 0 }],
    ['f10-b3-ls', { ...PIXEL6_35, rotation: 1 }],
    ['f10-b3-ls', { ...PIXEL6_35, rotation: 3 }],
    ['f10-b3', PIXEL6_35],
    ['f10-b2', PIXEL6_35],
    ['smoke', { ...PIXEL6_35, sdk: null }],
  ] as const)('%s accepts its own class', (planId, facts) => {
    expect(fn!(planId, facts)).toBeNull();
  });
});
