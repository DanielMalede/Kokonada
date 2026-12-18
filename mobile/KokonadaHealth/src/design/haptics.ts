import type { HapticKey } from './tokens';

// DEC-218, R-06: the app never vibrates. This used to fire a curated haptic through react-native-haptic-feedback; it is now
// a no-op shim, kept only so the screens that still call it compile and run until Track 2 removes the calls. It loads no
// library and touches no vibrator (haptics.test.ts watches the native stub). Nothing new should call it.
export function fireHaptic(_key: HapticKey): void {
  // intentionally empty
}
