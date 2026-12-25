// The erase token of a session that was there when the app started (http.md H-45). A sign-in brings its own (accountPort.ts);
// here the phone asks for one only while the outbox holds none or the one it holds ends soon. The server gives it to a phone
// it bound at a sign-in and that signs a fresh nonce for it (SEC-BP-4), so a phone that cannot sign does not ask; one signed in
// before that answers 409 and gets none until the person signs in again.
// Only the token's end is read here, never the token.

import * as Outbox from '../native/outbox';
import { accountApi } from '../auth/accountApi';
import { installationProof } from '../auth/installationProof';
import { thisPhone } from './thisPhone';

/** Half of the token's 30 days (backend/app/services/auth/params.js), so a phone opened twice a month always holds one. */
const RENEW_BEFORE_MS = 15 * 24 * 3_600_000;

export type EraseTokenDeps = {
  supported(): boolean;
  heldUntil(accountId: string): Promise<string | null>;
  refresh(accountId: string): Promise<unknown>;
  now(): number;
};

async function askSigned(accountId: string): Promise<unknown> {
  const installation = await installationProof(thisPhone, { purpose: 'erase_token', account: `user:${accountId}` });
  return installation && accountApi.refreshEraseToken({ installation });
}

const production: EraseTokenDeps = {
  supported: Outbox.isSupported, heldUntil: Outbox.eraseTokenExpiry, refresh: askSigned, now: Date.now,
};

/** One question at a time: a second token replaces the first at the server, so two that cross could keep the dead one here. */
type Asking = { accountId: string; d: EraseTokenDeps; p: Promise<void> };
let asking: Asking | null = null;

export function keepEraseToken(accountId: string, d: EraseTokenDeps = production): Promise<void> {
  if (asking && asking.accountId === accountId && asking.d === d) return asking.p;
  const mine: Asking = { accountId, d, p: ask(accountId, d).finally(() => { if (asking === mine) asking = null; }) };
  asking = mine;
  return mine.p;
}

async function ask(accountId: string, d: EraseTokenDeps): Promise<void> {
  if (!d.supported()) return;
  try {
    const until = await d.heldUntil(accountId);
    if (until !== null && Date.parse(until) - d.now() > RENEW_BEFORE_MS) return;
    await d.refresh(accountId);
  } catch { /* the next start asks again */ }
}
