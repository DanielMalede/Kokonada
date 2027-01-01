// UI-1123 (A11Y-17): a toast stays at least as long as Android's "time to take action" asks
// (AccessibilityInfo.getRecommendedTimeoutMillis), never shorter than its own reading time.
import { toastHoldMs } from '../motion';

describe('toastHoldMs', () => {
  it('the reading time when the phone asks for nothing longer', () => {
    expect(toastHoldMs(4000, 4000)).toBe(4000);
    expect(toastHoldMs(4000, 1000)).toBe(4000);
  });
  it('the phone\'s longer time when it asks for one', () => {
    expect(toastHoldMs(4000, 30000)).toBe(30000);
  });
  it('an answer that is not a number keeps the reading time', () => {
    expect(toastHoldMs(4000, Number.NaN)).toBe(4000);
    expect(toastHoldMs(4000, undefined)).toBe(4000);
  });
});
