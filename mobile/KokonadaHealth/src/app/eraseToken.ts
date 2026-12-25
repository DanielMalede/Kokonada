// The erase token of a session that was there when the app started (http.md H-45). A sign-in brings its own (accountPort.ts);
// here the phone asks for one only while the outbox holds none or the one it holds ends soon. The server gives it to a phone
// it bound at a sign-in; one signed in before that answers 409 and gets none until the person signs in again.
// Only the token's end is read here, never the token.

import * as Outbox from '../native/outbox';
import { accountApi } from '../auth/accountApi';

/** Half of the token's 30 days (backend/app/services/auth/params.js), so a phone opened twice a month always holds one. */
const RENEW_BEFORE_MS = 13 * 24 * 3_600_000;

export type EraseTokenDeps = {
  supported(): boolean;
  heldUntil(accountId: string): Promise<string | null>;
  refresh(): Promise<unknown>;
  now(): number;
};

const production: EraseTokenDeps = {
  supported: Outbox.isSupported, heldUntil: Outbox.eraseTokenExpiry, refresh: accountApi.refreshEraseToken, now: Date.now,
};

export async function keepEraseToken(accountId: string, d: EraseTokenDeps = production): Promise<void> {
  if (!d.supported()) return;
  try {
    const until = await d.heldUntil(accountId);
    if (until !== null && Date.parse(until) - d.now() > RENEW_BEFORE_MS) return;
    await d.refresh();
  } catch { /* the next start asks again */ }
}
