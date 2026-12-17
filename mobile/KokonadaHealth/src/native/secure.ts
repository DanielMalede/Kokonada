// N-03 Secure — window FLAG_SECURE and the recents screenshot (docs/contracts/native.md N-03).
// Seam SM-6: the JS fallback. isSupported() is false; both switches do nothing and never throw. Track 5 wires
// the native module behind these signatures.

export function isSupported(): boolean {
  return false;
}

export function setSecure(_on: boolean): void {}

export function setRecentsHidden(_on: boolean): void {}
