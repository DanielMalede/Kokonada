// N-02 Outbox — the queued withdrawal and deletions, sent by WorkManager (docs/contracts/native.md N-02).
// Seam SM-6: the JS fallback. isSupported() is false; nothing is queued, and the erase token is never held in
// JS. Track 5 wires the Kotlin OutboxModule (package `outbox`) behind these signatures.

import type { IsoTime } from '../net/wire';
import { inertSubscription, type Subscription } from './subscription';

/** `id` is the Idempotency-Key. */
export type OutboxItem =
  | { kind: 'consent_withdraw'; id: string; accountId: string; grantId: string; clientAt: IsoTime; deviceId: string }
  | { kind: 'moment_delete'; id: string; accountId: string; momentId: string; forget: boolean; clientAt: IsoTime; deviceId: string }
  | { kind: 'account_delete'; id: string; accountId: string; clientAt: IsoTime; deviceId: string };

export type OutboxState = 'queued' | 'sending' | 'needs_sign_in';
export type EnqueueResult = { queued: true } | { queued: false; reason: 'not_allowed' };

export type OutboxEvents = {
  outboxSent: { id: string; kind: OutboxItem['kind']; result: 'done' | 'not_found' | 'needs_sign_in' };
};

export function isSupported(): boolean {
  return false;
}

export async function enqueue(_item: OutboxItem): Promise<EnqueueResult> {
  return { queued: false, reason: 'not_allowed' };
}

export async function setEraseToken(_accountId: string, _token: string, _expiresAt: IsoTime): Promise<void> {}

export async function list(_accountId?: string): Promise<Array<OutboxItem & { state: OutboxState }>> {
  return [];
}

export function addListener<E extends keyof OutboxEvents>(
  _event: E,
  _listener: (payload: OutboxEvents[E]) => void,
): Subscription {
  return inertSubscription();
}
