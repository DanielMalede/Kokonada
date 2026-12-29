// SP-27, MB-1004: what the root tells the glass. Held while the lock is up, the lock screen is shown or the app is covered; the key
// changes whenever the lock state or the account does, so a toast of that moment pictures the screen the old way.
import { frostHoldOf } from '../frostCopyPolicy';

const open = { locked: false, applock: false, covered: false, signedIn: true };

describe('frostHoldOf', () => {
  it('holds the copy while locked, on the lock screen, or covered', () => {
    expect(frostHoldOf(open).held).toBe(false);
    expect(frostHoldOf({ ...open, locked: true }).held).toBe(true);
    expect(frostHoldOf({ ...open, applock: true }).held).toBe(true);
    expect(frostHoldOf({ ...open, covered: true }).held).toBe(true);
  });
  it('a new key when the lock state or the account changes, the same key otherwise', () => {
    const k = frostHoldOf(open).stateKey;
    expect(frostHoldOf({ ...open }).stateKey).toBe(k);
    expect(frostHoldOf({ ...open, locked: true }).stateKey).not.toBe(k);
    expect(frostHoldOf({ ...open, signedIn: false }).stateKey).not.toBe(k);
  });
});
