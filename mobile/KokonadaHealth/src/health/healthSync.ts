import { getGranted } from './healthConnect';
import { fetchSixMonthHistory, HealthReadBlockedError } from './fetchHistory';
import { toBackendSamples } from './mapToBackend';
import { uploadSamples, UploadRefusedError } from './uploadClient';
import { healthReadAllowed, subscribeHealthReadGate } from './healthReadGate';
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
  /** `since` (ms): only what an earlier upload left. */
  fetch?: (since?: number) => Promise<Parameters<typeof toBackendSamples>[0]>;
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
  /** The current grant's id (MB-789). With it the upload keeps a mark and goes on from it; without it nothing is marked. */
  grant?: () => string | null;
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
/** MB-789: the time up to which the server took an upload that is not finished, and the grant it was sent under. */
export const healthSyncMarkKey = (uid: string): string => `${HEALTH_SYNC_KEY_PREFIX}.${uid}.mark`;
// The device-wide keys before MB-230: they belonged to whichever account synced last.
const LEGACY_KEYS = ['koko-health-last-sync-at', 'koko-health-last-counts'];
const DEFAULT_MIN_INTERVAL_MS = 12 * 60 * 60 * 1000;
// uploadClient's CHUNK and the backend's MAX_BATCH (2000): one chunk here is one POST there.
export const UPLOAD_CHUNK = 2000;

/** A 429 that names no time is waited out for this long; each further one in a row waits longer, and after RETRIES it stops. */
const WAIT_DEFAULT_SEC = 60;
const WAIT_STEP_SEC = 5;
const RETRIES = 5;
/** A set that is being made goes first, but one that never starts does not hold the import for ever. */
const HOLD_MAX_MS = 200_000;
/** Health Connect may file samples under a record that began earlier: the read starts this much before the mark. */
const RECORD_SPAN_MS = 24 * 60 * 60 * 1000;

/** UI-1026: `part`: it stopped with something left. `d30`: it is done; Health Connect gives 30 days back and no more. */
export type ImportState = 'idle' | 'run' | 'part' | 'd30';
type Mark = { g: string; at: number; c?: SyncCounts };
type KV = HealthSyncDeps['kv'];

let importNow: ImportState = 'idle';
const importListeners = new Set<() => void>();
/** Moves when a person signs out or withdraws: what still runs belongs to nobody. */
let era = 0;
let held = false;
let running: { key: string; result: Promise<HealthSyncResult> } | null = null;
/** The waits in progress, looked at again when something changes. */
const waits = new Set<() => void>();
const lookAgain = () => { [...waits].forEach((w) => w()); };

function setImport(next: ImportState): void {
  if (next === importNow) return;
  importNow = next;
  [...importListeners].forEach((l) => { try { l(); } catch { /* listener errors never break sync */ } });
}
export const importState = (): ImportState => importNow;
export function subscribeImport(cb: () => void): () => void {
  importListeners.add(cb);
  return () => { importListeners.delete(cb); };
}

/** A set is being made (true) or has started (false): its requests go before the import's. */
export function holdImport(on: boolean): void {
  held = on;
  lookAgain();
}

/** What an earlier run of the app left for this account, before anything is sent. */
export async function openImport(kv: KV, uid: string): Promise<void> {
  const mine = era;
  try {
    const left = await kv?.getString(healthSyncMarkKey(uid));
    const done = await kv?.getString(healthSyncLastAtKey(uid));
    if (mine === era && importNow === 'idle') setImport(left ? 'part' : done ? 'd30' : 'idle');
  } catch { /* unread: nothing is said */ }
}

/** The person signed out or withdrew: the upload stops at once and its mark goes; after a withdrawal so does its history. */
export function forgetImport(kv: KV, uid: string | null, withdrawn: boolean): void {
  era += 1;
  running = null;
  held = false;
  setImport('idle');
  lookAgain();
  if (!uid) return;
  for (const k of [healthSyncMarkKey(uid), ...(withdrawn ? [healthSyncLastAtKey(uid), healthSyncCountsKey(uid)] : [])]) {
    try { kv?.delete?.(k); } catch { /* the next key is still removed */ }
  }
}

/** Waits up to `ms`, and no longer than `keep` holds: a withdrawal, a sign-out or a started set ends it at once. */
function wait(ms: number, keep: () => boolean): Promise<void> {
  return new Promise((done) => {
    let off = (): void => undefined;
    const end = () => { clearTimeout(timer); waits.delete(look); off(); done(); };
    const look = () => { if (!keep()) end(); };
    const timer = setTimeout(end, ms);
    waits.add(look);
    off = subscribeHealthReadGate(look);
    look();
  });
}

async function readMark(kv: KV, uid: string, grant: string | null): Promise<Mark | null> {
  if (!kv || !grant) return null;
  let mark: Mark | null = null;
  try {
    const m = JSON.parse((await kv.getString(healthSyncMarkKey(uid))) ?? 'null') as Mark | null;
    if (m && m.g === grant && Number.isFinite(m.at) && m.at > 0) mark = m;
  } catch { /* unreadable: from the beginning */ }
  if (!mark) { try { kv.delete?.(healthSyncMarkKey(uid)); } catch { /* it is of no use to anybody */ } }
  return mark;
}

const timeOf = (s: { startDate: string }): number => Date.parse(s.startDate);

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

const importAfter = (r: HealthSyncResult): ImportState => (
  r.synced || r.reason === 'no-data' || r.reason === 'throttled' ? 'd30' : r.reason === 'error' ? 'part' : 'idle');

export async function syncMedicalProfile(deps: HealthSyncDeps = {}): Promise<HealthSyncResult> {
  if (!deps.grant) return syncOnce(deps);
  // MB-789: one upload at a time for an account and its grant: a second start (the app came back to the front) is the first one's.
  const key = `${(deps.getUserId ?? getCurrentUserId)()}/${deps.grant()}`;
  if (running?.key === key) return running.result;
  const mine = { key, result: syncOnce(deps) };
  running = mine;
  const r = await mine.result;
  if (running === mine) {
    running = null;
    setImport(importAfter(r));
  }
  return r;
}

async function syncOnce(deps: HealthSyncDeps): Promise<HealthSyncResult> {
  const now = deps.now ?? Date.now;
  const minInterval = deps.minIntervalMs ?? DEFAULT_MIN_INTERVAL_MS;
  const getUserId = deps.getUserId ?? getCurrentUserId;
  readUserId = getUserId;
  const allowed = deps.allowed ?? ((u: string) => healthReadAllowed(u, 'healthConnect'));
  const uid = getUserId();
  const mine = era;
  const grant = deps.grant?.() ?? null;
  const sameGrant = (): boolean => !deps.grant || deps.grant() === grant;
  const stillAllowed = (): boolean => !!uid && mine === era && getUserId() === uid && sameGrant() && allowed(uid);
  const setFirst = async (): Promise<void> => { if (held) await wait(HOLD_MAX_MS, () => held && stillAllowed()); };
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

    const mark = await readMark(deps.kv, uid, grant);
    if (!mark && minInterval > 0 && deps.kv) {
      const raw = await deps.kv.getString(healthSyncLastAtKey(uid));
      const last = raw ? Number(raw) : NaN;
      if (Number.isFinite(last) && now() - last < minInterval) {
        await rehydrateCounts(deps.kv, uid); // a throttled boot still restores the gauge notes
        return { synced: false, reason: 'throttled' };
      }
    }

    if (!stillAllowed()) return { ...GATED };
    if (deps.grant) setImport('run');
    await setFirst();
    if (!stillAllowed()) return { ...GATED };
    const read = deps.fetch ?? ((since?: number) => fetchSixMonthHistory({ allowed: stillAllowed, since }));
    const history = await (mark ? read(mark.at - RECORD_SPAN_MS) : read());
    if (!stillAllowed()) return { ...GATED };
    let samples = toBackendSamples(history);
    // Oldest first, so that one time says what was sent. A sample with no readable time: no order, and no mark.
    const marks = !!grant && samples.every((s) => Number.isFinite(timeOf(s)));
    if (marks) {
      const timed = samples.map((s) => ({ s, t: timeOf(s) })).sort((a, b) => a.t - b.t);
      // The mark's own moment goes again: another sample may share it, and the server keeps each one once.
      samples = (mark ? timed.filter((x) => x.t >= mark.at) : timed).map((x) => x.s);
    }
    counts = mark?.c ?? countByType(samples);
    const total = counts;
    if (__DEV__) console.log('[koko] healthSync read counts:', JSON.stringify(counts));
    if (samples.length === 0) {
      publishCounts(uid, counts); // all-zero counts still inform the gauges
      return { synced: false, reason: 'no-data', counts };
    }

    const send = deps.upload ?? uploadSamples;
    // A 429 is waited out, then the same batch goes again; null: the person ended it, or it may not be read any more.
    const upload = async (batch: typeof samples): Promise<{ accepted: number; inserted: number } | null> => {
      for (let tries = 0; ; tries += 1) {
        await setFirst();
        if (!stillAllowed()) return null;
        try {
          return await send(batch);
        } catch (e) {
          if (!(e instanceof UploadRefusedError) || e.status !== 429 || tries >= RETRIES) throw e;
          await wait(Math.max(e.retryAfterSec ?? WAIT_DEFAULT_SEC, WAIT_STEP_SEC * 2 ** tries) * 1000, stillAllowed);
        }
      }
    };
    const up = { accepted: 0, inserted: 0 };
    for (let i = 0; i < samples.length; i += UPLOAD_CHUNK) {
      if (!stillAllowed()) return { ...GATED, counts }; // MB-280: no chunk once the gate closed
      const access = i === 0 ? granted : await (deps.granted ?? getGranted)(); // taken away meanwhile: what was read stays here
      if (!Array.isArray(access) || access.length === 0) return { synced: false, reason: 'no-permission', counts };
      const batch = samples.slice(i, i + UPLOAD_CHUNK);
      const part = await upload(batch);
      if (!part) return { ...GATED, counts };
      if (marks && stillAllowed()) {
        deps.kv?.set(healthSyncMarkKey(uid), JSON.stringify({ g: grant, at: timeOf(batch[batch.length - 1]), c: total } as Mark));
      }
      up.accepted += part.accepted ?? 0;
      up.inserted += part.inserted ?? 0;
    }
    if (!stillAllowed()) return { ...GATED, counts };
    if (__DEV__) console.log(`[koko] healthSync uploaded accepted=${up.accepted} inserted=${up.inserted}`);
    deps.kv?.set(healthSyncLastAtKey(uid), String(now()));
    if (marks) deps.kv?.delete?.(healthSyncMarkKey(uid));
    deps.kv?.set(healthSyncCountsKey(uid), JSON.stringify(counts));
    publishCounts(uid, counts);
    return { synced: true, accepted: up.accepted, inserted: up.inserted, counts };
  } catch (e: any) {
    if (e instanceof HealthReadBlockedError) return { ...GATED };
    // The server holds no current consent (withdrawn elsewhere): there is nothing left to go on with.
    if (deps.grant && e instanceof UploadRefusedError && e.status === 403) return { ...GATED, ...(counts ? { counts } : {}) };
    // Un-swallow (#90): the caller gets the failure. The log gets a closed word, in a debug build only: an error's text
    // is not bounded, and a count says how much heart data the person has (MB-634). The counts (if we got as far
    // as reading them) distinguish "read fine, upload broke" from "watch shared nothing".
    const error = e?.message ? String(e.message) : String(e);
    if (__DEV__) console.warn('[koko] healthSync FAILED:', counts ? 'upload_failed' : 'read_failed');
    if (counts && getUserId() === uid) publishCounts(uid, counts); // let Pulse annotate what the watch actually shared
    return counts ? { synced: false, reason: 'error', error, counts } : { synced: false, reason: 'error', error };
  }
}
