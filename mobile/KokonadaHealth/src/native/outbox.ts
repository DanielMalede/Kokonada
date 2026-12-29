// N-02 Outbox — the queued withdrawal and deletions, sent by WorkManager (docs/contracts/native.md N-02).
// Android: the Kotlin OutboxModule (Android package `outbox`) ("KokonadaOutbox"). The store is an AES-GCM file under
// noBackupFilesDir with its key in AndroidKeyStore, split per account; the erase token is handed straight to
// it and never held in JS. Without the module, isSupported() is false and nothing is queued; a module that
// rejects falls back to the same answers, never a throw.
//
// The module sends to BACKEND_URL. It learns it once per process, before the first write (`configure`), so the
// worker can send after the JS host is gone.
//
// Sign-in state (security review of #381, F1): the erase token outlives a sign-out (spec r19), so the native floor
// for account_delete is a separate signed-in marker. Every sign-in calls setSignedIn(accountId) and every sign-out
// (the user's or remote) calls setSignedIn(null); without it, account_delete is refused natively. Track 2 wires
// these calls into the auth flow.

import type { IsoTime } from '../net/wire';
import { BACKEND_URL } from '../health/config';
import { call, listen, nativeModule } from './nativeModule';
import type { Subscription } from './subscription';

/** `id` is the Idempotency-Key. */
export type OutboxItem =
  | { kind: 'consent_withdraw'; id: string; accountId: string; grantId: string; clientAt: IsoTime; deviceId: string }
  | { kind: 'moment_delete'; id: string; accountId: string; momentId: string; forget: boolean; clientAt: IsoTime; deviceId: string }
  /** `tried`: a request of it may have gone out already, so if it has to be added anew it cannot be cancelled (MB-716). */
  | { kind: 'account_delete'; id: string; accountId: string; clientAt: IsoTime; deviceId: string; tried?: boolean };

export type OutboxState = 'queued' | 'sending' | 'needs_sign_in';
export type EnqueueResult = { queued: true } | { queued: false; reason: 'not_allowed' };

export type OutboxEvents = {
  outboxSent: { id: string; kind: OutboxItem['kind']; result: 'done' | 'not_found' | 'needs_sign_in' };
  /**
   * F2: the account's queue failed to decrypt; it was set aside intact, never overwritten. Re-queue what is still needed.
   * `accountId` is `*` when the accounts index itself failed to decrypt (RA-11): re-queue for every account.
   */
  outboxUnreadable: { accountId: string };
};

type Native = {
  configure(apiBase: string): Promise<void>;
  enqueue(item: OutboxItem): Promise<EnqueueResult>;
  setEraseToken(accountId: string, token: string, expiresAt: IsoTime): Promise<void>;
  eraseTokenExpiry(accountId: string): Promise<string | null>;
  list(accountId: string | null): Promise<Array<OutboxItem & { state: OutboxState }>>;
  setSignedIn(accountId: string | null): Promise<void>;
  forgetAccount(accountId: string): Promise<boolean>;
  cancel(accountId: string, id: string): Promise<boolean>;
  deletionConfirmed(accountId: string, id: string): Promise<boolean>;
  takeUnreadable(): Promise<string[]>;
};

const NAME = 'KokonadaOutbox';
const mod = () => nativeModule<Native>(NAME);
const REFUSED: EnqueueResult = { queued: false, reason: 'not_allowed' };

let configured: Native | null = null;
async function ready(m: Native): Promise<void> {
  if (configured === m) return;
  await m.configure(BACKEND_URL);
  configured = m;
}

export function isSupported(): boolean {
  return mod() !== null;
}

export async function enqueue(item: OutboxItem): Promise<EnqueueResult> {
  const m = mod();
  if (!m) return REFUSED;
  const r = await call(async () => { await ready(m); return m.enqueue(item); }, REFUSED);
  return r?.queued === true ? { queued: true } : REFUSED;
}

export async function setEraseToken(accountId: string, token: string, expiresAt: IsoTime): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await ready(m); await m.setEraseToken(accountId, token, expiresAt); }, undefined);
}

/** When the account's erase token ends, or null while this phone holds none. The token itself never comes back to JS. */
export async function eraseTokenExpiry(accountId: string): Promise<IsoTime | null> {
  const m = mod();
  const until = m ? await call(() => m.eraseTokenExpiry(accountId), null) : null;
  return typeof until === 'string' && until ? until : null;
}

/** One account's queue, or null when it could not be read (no module, a key store that fails for a moment): not the same as empty (MB-860). */
export async function read(accountId: string): Promise<Array<OutboxItem & { state: OutboxState }> | null> {
  const m = mod();
  const r = m ? await call<unknown>(() => m.list(accountId), null) : null;
  return Array.isArray(r) ? r : null;
}

/** One account's queue (F3: without an account, nothing; never every account's items). */
export async function list(accountId?: string): Promise<Array<OutboxItem & { state: OutboxState }>> {
  return accountId ? (await read(accountId)) ?? [] : [];
}

/** F1: the account the app is signed in as; null on every sign-out. account_delete needs it natively. */
export async function setSignedIn(accountId: string | null): Promise<void> {
  const m = mod();
  if (m) await call(async () => { await m.setSignedIn(accountId); }, undefined);
}

/**
 * F6: forget the account's erase token (and its signed-in marker) on this phone. False, with nothing deleted,
 * while anything of the account is still queued (a queued withdrawal keeps its token, spec r19).
 */
export async function forgetAccount(accountId: string): Promise<boolean> {
  const m = mod();
  if (!m) return false;
  return (await call(() => m.forgetAccount(accountId), false)) === true;
}

/** MB-716: takes a queued account deletion back. True only when it still waited and never left the phone; anything else is false. */
export async function cancel(accountId: string, id: string): Promise<boolean> {
  const m = mod();
  return m ? (await call(() => m.cancel(accountId, id), false)) === true : false;
}

/** MB-744: whether the server confirmed this queued deletion, also while the app was closed. Kept until forgetAccount. */
export async function deletionConfirmed(accountId: string, id: string): Promise<boolean> {
  const m = mod();
  return m ? (await call(() => m.deletionConfirmed(accountId, id), false)) === true : false;
}

/**
 * RA-17: the signed-in account's unreadable reports (its id, or `*`; MB-432: another account's stay on the phone until it
 * signs in, and signed out there are none) made while no React instance could hear
 * the live `outboxUnreadable` event, as WorkManager's cold-start worker is often the first reader. Each report is
 * handed over once and then cleared natively. Call it when the app attaches, and after each `outboxUnreadable`
 * event (which does not clear its report); a report seen both ways is harmless, re-queuing is idempotent. [] when
 * the module is missing or rejects.
 */
export async function takeUnreadable(): Promise<string[]> {
  const m = mod();
  if (!m) return [];
  const r = await call(() => m.takeUnreadable(), [] as string[]);
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === 'string') : [];
}

export function addListener<E extends keyof OutboxEvents>(
  event: E,
  listener: (payload: OutboxEvents[E]) => void,
): Subscription {
  return listen(NAME, event, listener);
}
