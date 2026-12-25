import { getGranted } from './healthConnect';
import { fetchSixMonthHistory, HealthReadBlockedError } from './fetchHistory';
import { toBackendSamples } from './mapToBackend';
import { uploadSamples } from './uploadClient';
import { healthReadAllowed } from './healthReadGate';
import { getCurrentUserId } from '../auth/currentUser';

// D-4a: the Health Connect → MedicalProfile ingestion, re-homed from the orphaned
// ConnectHealthScreen (which was unreachable — nothing navigated to it, so advanced
// biometrics never ingested and Pulse gauges stayed "—"). This module is the single
// sync entry point, called from (a) the Profile "Sync health data" CTA and (b) a
// fail-soft bootstrap kick. Fail-soft everywhere: a missing permission, an empty
// store, or a network error degrades to { synced:false } — never a throw into
// bootstrap or the UI.
//
// C-P5-7, C-P6-4 (PR #340): the health-read gate is read before anything touches Health Connect,
// and again before each upload chunk (MB-280, B3·RA-170): an owed withdrawal, the read switch off,
// or another account signed in stops the sync, and the chunks not yet sent are never sent.

// Per-record-type read counts — the diagnostic that distinguishes "pipeline broken"
// from "the watch never shared this metric" (D-4a v2). Surfaced in the sync alert,
// a debug build's log, and the Pulse gauges' "not shared" notes.
export interface SyncCounts {
  heartRate: number;
  hrv: number;
  sleep: number;
  restingHeartRate: number;
}

export interface HealthSyncResult {
  synced: boolean;
  // 'gated': no signed-in account, the health-read gate closed, or the account changed while the
  // sync ran.
  reason?: 'no-permission' | 'throttled' | 'no-data' | 'error' | 'gated';
  accepted?: number;
  inserted?: number;
  counts?: SyncCounts;
  // The specific failure (HTTP status / message). The old silent catch swallowed this,
  // which is why #90 (Pulse gauges stuck on "—") stayed an undiagnosable mystery — the
  // watch data was read but the upload failed with no trace. Surfaced to the CTA; never logged (MB-634).
  error?: string;
}

// Tiny observable for the last sync's counts so PulseScreen can annotate gauges
// honestly. In-memory + KV-persisted (rehydrated by the bootstrap sync even when
// the sync itself is throttled). MB-230: the counts belong to the account that read
// them and are never shown to another one.
let lastCounts: { uid: string; counts: SyncCounts } | null = null;
let readUserId: () => string | null = getCurrentUserId;
const countListeners = new Set<(c: SyncCounts | null) => void>();
export function getLastSyncCounts(): SyncCounts | null {
  return lastCounts && lastCounts.uid === readUserId() ? lastCounts.counts : null;
}
export function subscribeSyncCounts(cb: (c: SyncCounts | null) => void): () => void {
  countListeners.add(cb);
  return () => { countListeners.delete(cb); };
}
function publishCounts(uid: string, c: SyncCounts | null): void {
  lastCounts = c ? { uid, counts: c } : null;
  countListeners.forEach((cb) => { try { cb(c); } catch { /* listener errors never break sync */ } });
}

function countByType(samples: Array<{ type: string }>): SyncCounts {
  const c: SyncCounts = { heartRate: 0, hrv: 0, sleep: 0, restingHeartRate: 0 };
  for (const s of samples) {
    if (s.type === 'heart_rate') c.heartRate++;
    else if (s.type === 'hrv') c.hrv++;
    else if (s.type === 'resting_heart_rate') c.restingHeartRate++;
    else if (s.type.startsWith('sleep_')) c.sleep++;
  }
  return c;
}

export interface HealthSyncDeps {
  granted?: () => Promise<unknown[]>;
  fetch?: () => Promise<Parameters<typeof toBackendSamples>[0]>;
  /** Uploads one chunk of at most UPLOAD_CHUNK samples. */
  upload?: (samples: ReturnType<typeof toBackendSamples>) => Promise<{ accepted: number; inserted: number }>;
  // Throttle persistence (encrypted KV port, same shape liveModeStore binds). `delete` removes the
  // old device-wide keys (MB-230); without it they are left where they are.
  kv?: {
    getString(key: string): string | null | undefined | Promise<string | null | undefined>;
    set(key: string, value: string): unknown;
    delete?(key: string): unknown;
  } | null;
  /** The signed-in account (default: currentUser). */
  getUserId?: () => string | null;
  /** The health-read gate for this account (default: healthReadAllowed, Health Connect kind). */
  allowed?: (uid: string) => boolean;
  now?: () => number;
  // Skip a sync when the last one is fresher than this (bootstrap path). The manual
  // CTA passes 0 to force. Default 12h — the backend dedupes/aggregates idempotently,
  // so this is battery/network hygiene, not correctness.
  minIntervalMs?: number;
}

// MB-230: the throttle and the counts are the account's own, under a `<prefix>.<uid>.` family that
// profileServices' accountKeyPrefixes removes at an account deletion.
export const HEALTH_SYNC_KEY_PREFIX = 'koko.healthSync';
export const healthSyncLastAtKey = (uid: string): string => `${HEALTH_SYNC_KEY_PREFIX}.${uid}.lastSyncAt`;
export const healthSyncCountsKey = (uid: string): string => `${HEALTH_SYNC_KEY_PREFIX}.${uid}.lastCounts`;
// The device-wide keys before MB-230: they belonged to whichever account synced last.
const LEGACY_KEYS = ['koko-health-last-sync-at', 'koko-health-last-counts'];
const DEFAULT_MIN_INTERVAL_MS = 12 * 60 * 60 * 1000;
// uploadClient's CHUNK and the backend's MAX_BATCH (2000): one chunk here is one POST there.
export const UPLOAD_CHUNK = 2000;

async function rehydrateCounts(kv: HealthSyncDeps['kv'], uid: string): Promise<void> {
  if (!kv || lastCounts?.uid === uid) return;
  try {
    const raw = await kv.getString(healthSyncCountsKey(uid));
    if (raw) publishCounts(uid, JSON.parse(raw));
  } catch { /* corrupt/missing — stay null */ }
}

function dropLegacyKeys(kv: HealthSyncDeps['kv']): void {
  for (const k of LEGACY_KEYS) {
    try { kv?.delete?.(k); } catch { /* best-effort */ }
  }
}

const GATED: HealthSyncResult = { synced: false, reason: 'gated' };

export async function syncMedicalProfile(deps: HealthSyncDeps = {}): Promise<HealthSyncResult> {
  const now = deps.now ?? Date.now;
  const minInterval = deps.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
  const getUserId = deps.getUserId ?? getCurrentUserId;
  readUserId = getUserId;
  const allowed = deps.allowed ?? ((u: string) => healthReadAllowed(u, 'healthConnect'));
  const uid = getUserId();
  const stillAllowed = (): boolean => !!uid && getUserId() === uid && allowed(uid);
  if (!uid || !stillAllowed()) return { ...GATED };
  // Another account's counts are never shown to this one (MB-230).
  if (lastCounts && lastCounts.uid !== uid) publishCounts(uid, null);
  dropLegacyKeys(deps.kv);

  let counts: SyncCounts | undefined; // hoisted so a failed UPLOAD still reports what was READ
  try {
    // Permission gate: never prompt from here — only sync if the user already granted
    // (the CTA runs requestHealthPermissions() first; bootstrap must stay silent).
    const granted = await (deps.granted ?? getGranted)();
    if (!Array.isArray(granted) || granted.length === 0) return { synced: false, reason: 'no-permission' };

    if (minInterval > 0 && deps.kv) {
      const raw = await deps.kv.getString(healthSyncLastAtKey(uid));
      const last = raw ? Number(raw) : NaN;
      if (Number.isFinite(last) && now() - last < minInterval) {
        await rehydrateCounts(deps.kv, uid); // a throttled boot still restores the gauge notes
        return { synced: false, reason: 'throttled' };
      }
    }

    if (!stillAllowed()) return { ...GATED };
    const history = await (deps.fetch ?? (() => fetchSixMonthHistory({ allowed: stillAllowed })))();
    if (!stillAllowed()) return { ...GATED };
    const samples = toBackendSamples(history);
    counts = countByType(samples);
    if (__DEV__) console.log('[koko] healthSync read counts:', JSON.stringify(counts));
    if (samples.length === 0) {
      publishCounts(uid, counts); // all-zero counts still inform the gauges
      return { synced: false, reason: 'no-data', counts };
    }

    const upload = deps.upload ?? uploadSamples;
    const up = { accepted: 0, inserted: 0 };
    for (let i = 0; i < samples.length; i += UPLOAD_CHUNK) {
      if (!stillAllowed()) return { ...GATED, counts }; // MB-280: no chunk once the gate closed
      const part = await upload(samples.slice(i, i + UPLOAD_CHUNK));
      up.accepted += part.accepted ?? 0;
      up.inserted += part.inserted ?? 0;
    }
    if (!stillAllowed()) return { ...GATED, counts };
    if (__DEV__) console.log(`[koko] healthSync uploaded accepted=${up.accepted} inserted=${up.inserted}`);
    deps.kv?.set(healthSyncLastAtKey(uid), String(now()));
    deps.kv?.set(healthSyncCountsKey(uid), JSON.stringify(counts));
    publishCounts(uid, counts);
    return { synced: true, accepted: up.accepted, inserted: up.inserted, counts };
  } catch (e: any) {
    if (e instanceof HealthReadBlockedError) return { ...GATED };
    // Un-swallow (#90): the caller gets the failure. The log gets a closed word, in a debug build only: an error's text
    // is not bounded, and a count says how much heart data the person has (MB-634). The counts (if we got as far
    // as reading them) distinguish "read fine, upload broke" from "watch shared nothing".
    const error = e?.message ? String(e.message) : String(e);
    if (__DEV__) console.warn('[koko] healthSync FAILED:', counts ? 'upload_failed' : 'read_failed');
    if (counts && getUserId() === uid) publishCounts(uid, counts); // let Pulse annotate what the watch actually shared
    return counts ? { synced: false, reason: 'error', error, counts } : { synced: false, reason: 'error', error };
  }
}
