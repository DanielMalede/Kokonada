// RA-7 (#348 at 685ecf1, PR348_resilience_delta_685ecf1): dumpsys display prints mBaseDisplayInfo (rotation always 0) and
// mOverrideDisplayInfo (the real rotation). A rotated phone must read as rotated, and an unreadable rotation must never let
// an orientation plan pass.
import { deviceClassProblem } from '../../scripts/lab/capture.mjs';
import { parseDisplayRotation } from '../../scripts/lab/lib/device.mjs';

const ROTATED = [
  '  mBaseDisplayInfo=DisplayInfo{"Built-in Screen", displayId 0, real 1080 x 2400, rotation 0, state ON}',
  '  mOverrideDisplayInfo=DisplayInfo{"Built-in Screen", displayId 0, real 2400 x 1080, rotation 1, state ON}',
].join('\n');

describe('shadow: the display rotation on a rotated phone (RA-7, UI-530)', () => {
  it('reads the logical display override, not the base that always says 0', () => {
    expect(parseDisplayRotation(ROTATED)).toBe(1);
  });
  it('-n320 refuses a narrow phone whose rotation is unreadable', () => {
    expect(deviceClassProblem('f10-b3-n320', { width: 640, height: 1280, density: 320, sdk: 35, rotation: null })).not.toBeNull();
  });
  it('-ls refuses a phone whose rotation is unreadable', () => {
    expect(deviceClassProblem('f10-b3-ls', { width: 1080, height: 2400, density: 420, sdk: 35, rotation: null })).not.toBeNull();
  });
  it('-ls accepts the rotated phone read through the real parse', () => {
    expect(deviceClassProblem('f10-b3-ls', { width: 1080, height: 2400, density: 420, sdk: 35, rotation: parseDisplayRotation(ROTATED) })).toBeNull();
  });
});
