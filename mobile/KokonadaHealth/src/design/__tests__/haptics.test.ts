import fs from 'fs';
import { Vibration } from 'react-native';
import path from 'path';
import { fireHaptic } from '../haptics';

// DEC-218 / R-06: no vibration anywhere. `fireHaptic` stays as a no-op so the screens that still call it keep compiling and
// running until Track 2 removes the calls; what matters is that nothing reaches the device. The old tests proved the call
// reached the native trigger; these prove the opposite.
describe('fireHaptic is a no-op shim (R-06, T-07)', () => {
  // The haptic library is not a dependency any more (B14), so the old watcher on its native trigger is gone; what is left to
  // prove is that nothing reaches the platform's vibrator.
  let vibrate: jest.SpyInstance;
  beforeEach(() => { vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined); });
  afterEach(() => vibrate.mockRestore());

  it.each(['selection', 'commit', 'success', 'error', 'warning', 'anything'])('%s: the phone does not vibrate', (key) => {
    fireHaptic(key as never);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never throws, and returns nothing', () => {
    expect(() => fireHaptic('selection')).not.toThrow();
    expect(fireHaptic('selection')).toBeUndefined();
  });

  it('does not load a haptic library', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../haptics.ts'), 'utf8').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/react-native-haptic-feedback|Vibration|require\(/);
  });
});
