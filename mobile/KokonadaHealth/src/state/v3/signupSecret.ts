// The password typed at signup, held in memory only until the code is verified (http.md H-31 sends it with the
// code; security review #382, SEC-382-2, BE-494). It is never a navigation parameter, never in the store's state,
// never persisted (no MMKV, no Keychain, no file) and never logged. It is cleared on verify success, on back, and
// when the verify screen unmounts.
let held: string | null = null;

export function holdSignupSecret(password: string): void { held = password; }
export function peekSignupSecret(): string | null { return held; }
export function clearSignupSecret(): void { held = null; }
