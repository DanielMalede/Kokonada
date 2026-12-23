import type { ColdPersistence } from './coldPersistence';
import { store } from '../store';
import { resetEmotion } from './emotionSlice';

// Holds the live ColdPersistence instance created at bootstrap so logout can wipe it.
// (bootstrapApp constructs it once the user is known; the Profile teardown needs a
// handle to call wipe().)
let instance: ColdPersistence | null = null;

export function setColdPersistence(cp: ColdPersistence | null): void {
  instance = cp;
}

export function wipeColdPersistence(): void {
  if (instance) {
    instance.wipe();
    instance = null;
    return;
  }
  // SA-V2NT-7 (b), RA-16: no instance means no encrypted store was opened, but the taps and the activity can still be in
  // memory. Sign-out resets them either way, so the next account on the phone never inherits them.
  store.dispatch(resetEmotion());
}
