// N-02 Outbox — the queued withdrawal and deletions, sent by WorkManager (docs/contracts/native.md N-02).
// Android: com.kokonadahealth.outbox.OutboxModule ("KokonadaOutbox"). The store is an AES-GCM file under
// noBackupFilesDir with its key in AndroidKeyStore, split per account; the erase token is handed straight to
// it and never held in JS. Without the module, isSupported() is false and nothing is queued; a module that
// rejects falls back to the same answers, never a throw.
//
// The module sends to BACKEND_URL. It learns it once per process, before the first write (`configure`), so the
// worker can send after the JS host is gone.

import type { IsoTime } from '../net/wire';
import { BACKEND_URL } from '../health/config';
import { call, listen, nativeModule } from './nativeModule';
import type { Subscription } from './subscription';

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

type Native = {
  configure(apiBase: string): Promise<void>;
  enqueue(item: OutboxItem): Promise<EnqueueResult>;
  setEraseToken(accountId: string, token: string, expiresAt: IsoTime): Promise<void>;
  list(accountId: string | null): Promise<Array<OutboxItem & { state: OutboxState }>>;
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

export async function list(accountId?: string): Promise<Array<OutboxItem & { state: OutboxState }>> {
  const m = mod();
  if (!m) return [];
  const r = await call(() => m.list(accountId ?? null), []);
  return Array.isArray(r) ? r : [];
}

export function addListener<E extends keyof OutboxEvents>(
  event: E,
  listener: (payload: OutboxEvents[E]) => void,
): Subscription {
  return listen(NAME, event, listener);
}
