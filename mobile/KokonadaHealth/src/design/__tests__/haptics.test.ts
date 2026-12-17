import fs from 'fs';
import path from 'path';
import { fireHaptic } from '../haptics';

const HAPTIC_MOD = 'react-native-haptic-feedback';

// DEC-218 / R-06: no vibration anywhere. `fireHaptic` stays as a no-op so the screens that still call it keep compiling and
// running until Track 2 removes the calls; what matters is that nothing reaches the device. The old tests proved the call
// reached the native trigger; these prove the opposite, with the native stub from jest.setup.js watching.
describe('fireHaptic is a no-op shim (R-06, T-07)', () => {
  const nativeTrigger = () => (jest.requireMock(HAPTIC_MOD) as { trigger: jest.Mock }).trigger;
  beforeEach(() => { nativeTrigger().mockClear(); });

  it.each(['selection', 'commit', 'success', 'error', 'warning', 'anything'])('%s: nothing reaches the native trigger', (key) => {
    fireHaptic(key as never);
    expect(nativeTrigger()).not.toHaveBeenCalled();
  });

  it('never throws, and returns nothing', () => {
    expect(() => fireHaptic('selection')).not.toThrow();
    expect(fireHaptic('selection')).toBeUndefined();
  });

  it('does not even load the haptic library', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../haptics.ts'), 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/react-native-haptic-feedback|Vibration|require\(/);
  });
});
