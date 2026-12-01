import { apiGet, type ApiResult } from '../../net/apiClient';
import type { BodyError } from '../../app/ports/body';

// Typed client for GET /api/pulse/state (A11). Mirrors the backend PulseStateDTO —
// the owner's decrypted physiological snapshot for the Pulse screen. Never throws;
// delegates auth + 401-refresh to apiClient.
//
// C-P7-2 (B2 P7 charter §2): the answer is parsed, never cast. `affect` and `morning` are typed exactly as
// pulseController.js's toAffectDTO and toMorningDTO build them. The parse fails closed (QA-147): a body
// without the three legacy blocks is malformed, and each field the server sent wrong is honest-empty.
// Only the keys below are carried; an inherited or `__proto__` key is never read (RA-80).

export interface PulseStateVector { status: string | null; confidence: number | null; computedAt: string | null; }
export interface PulseVitals { hrv: number | null; bodyBattery: number | null; dailyReadiness: number | null; restingHeartRate: number | null; }
export interface PulseSleepNight { deep: number | null; light: number | null; rem: number | null; date: string | null; }
export interface PulseSleep { lastNight: PulseSleepNight; updatedAt: string | null; }

/** The coarse affect (toAffectDTO): the taxonomy's domain and band, never the state id. */
export interface PulseAffect { domain: string | null; band: string | null; confidence: number | null; computedAt: string | null; }

/** affectEngine.BAND_LABELS plus the server's `n/a` (no claim). Anything else is `n/a`. */
export type PulseBucket = 'min' | 'low' | 'mid' | 'high' | 'peak' | 'n/a';
export interface PulseDrift { flagged: boolean; direction: 'up' | 'down' | null; referenceDays: number; }

/** The latest consolidated morning (toMorningDTO): buckets, confidences and counts, never a magnitude. */
export interface PulseMorning {
  date: string | null;
  readinessBucket: PulseBucket;
  readinessConfidence: number | null;
  sleepDebt: { bucket: PulseBucket; nights: number; confidence: number | null };
  cosinor: { confidence: number | null; source: 'fit' | 'prior' | null };
  drift: { rhr: PulseDrift; hrv: PulseDrift };
  v: number | null;
}

export interface PulseState {
  stateVector: PulseStateVector;
  vitals: PulseVitals;
  sleep: PulseSleep;
  lastAnalyzed: string | null;
  sampleCount: number;
  /** Null when the server sent none (its S11 kill switch) or sent it malformed. */
  affect: PulseAffect | null;
  morning: PulseMorning | null;
  /** (C-P7-1's fact) True only for the literal `true`. */
  garminLinked: boolean;
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o: Obj, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const ownObj = (o: Obj, k: string): Obj | null => { const v = own(o, k); return isObj(v) ? v : null; };
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const unit = (v: unknown): number | null => { const n = num(v); return n !== null && n >= 0 && n <= 1 ? n : null; };
const count = (v: unknown): number => { const n = num(v); return n === null ? 0 : Math.max(0, Math.trunc(n)); };
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

const BUCKETS: ReadonlySet<string> = new Set(['min', 'low', 'mid', 'high', 'peak', 'n/a']);
const bucket = (v: unknown): PulseBucket => (typeof v === 'string' && BUCKETS.has(v) ? (v as PulseBucket) : 'n/a');

function drift(v: unknown): PulseDrift {
  if (!isObj(v)) return { flagged: false, direction: null, referenceDays: 0 };
  const d = own(v, 'direction');
  return { flagged: own(v, 'flagged') === true, direction: d === 'up' || d === 'down' ? d : null, referenceDays: count(own(v, 'referenceDays')) };
}

function affect(v: unknown): PulseAffect | null {
  if (!isObj(v)) return null;
  return { domain: str(own(v, 'domain')), band: str(own(v, 'band')), confidence: unit(own(v, 'confidence')), computedAt: str(own(v, 'computedAt')) };
}

function morning(v: unknown): PulseMorning | null {
  if (!isObj(v)) return null;
  const sd = ownObj(v, 'sleepDebt') ?? {};
  const cos = ownObj(v, 'cosinor') ?? {};
  const dr = ownObj(v, 'drift') ?? {};
  const source = own(cos, 'source');
  return {
    date: str(own(v, 'date')),
    readinessBucket: bucket(own(v, 'readinessBucket')),
    readinessConfidence: unit(own(v, 'readinessConfidence')),
    sleepDebt: { bucket: bucket(own(sd, 'bucket')), nights: count(own(sd, 'nights')), confidence: unit(own(sd, 'confidence')) },
    cosinor: { confidence: unit(own(cos, 'confidence')), source: source === 'fit' || source === 'prior' ? source : null },
    drift: { rhr: drift(own(dr, 'rhr')), hrv: drift(own(dr, 'hrv')) },
    v: num(own(v, 'v')),
  };
}

/** The server's answer as typed state, or null when it is malformed (QA-147). */
export function parsePulseState(raw: unknown): PulseState | null {
  if (!isObj(raw)) return null;
  const sv = ownObj(raw, 'stateVector');
  const vt = ownObj(raw, 'vitals');
  const sl = ownObj(raw, 'sleep');
  const ln = sl ? ownObj(sl, 'lastNight') : null;
  if (!sv || !vt || !sl || !ln) return null;
  // (RA-106, P7-G C) Body Battery only when linked, whatever the payload holds; Readiness never (BE-013).
  const garminLinked = own(raw, 'garminLinked') === true;
  return {
    stateVector: { status: str(own(sv, 'status')), confidence: num(own(sv, 'confidence')), computedAt: str(own(sv, 'computedAt')) },
    vitals: {
      hrv: num(own(vt, 'hrv')),
      bodyBattery: garminLinked ? num(own(vt, 'bodyBattery')) : null,
      dailyReadiness: null,
      restingHeartRate: num(own(vt, 'restingHeartRate')),
    },
    sleep: {
      lastNight: { deep: num(own(ln, 'deep')), light: num(own(ln, 'light')), rem: num(own(ln, 'rem')), date: str(own(ln, 'date')) },
      updatedAt: str(own(sl, 'updatedAt')),
    },
    lastAnalyzed: str(own(raw, 'lastAnalyzed')),
    sampleCount: count(own(raw, 'sampleCount')),
    affect: affect(own(raw, 'affect')),
    morning: morning(own(raw, 'morning')),
    garminLinked,
  };
}

/** The two consent codes requireConsent sends. Only these, exactly, are consent (RA-73). */
export type PulseConsentCode = 'consent_required' | 'consent_stale';

export type PulseReadResult =
  | { kind: 'ok'; data: PulseState }
  | { kind: 'consent'; code: PulseConsentCode }
  | { kind: 'error'; error: BodyError };

/**
 * One answer of GET /api/pulse/state as a state. A non-consent 403 (an HTML, proxy or WAF answer), a 5xx
 * and a kept-session 401 are `server`, never consent (RA-73, RA-114).
 */
export function classifyPulseResponse(res: ApiResult<unknown>): PulseReadResult {
  if (res.ok) {
    const data = parsePulseState(res.data);
    return data ? { kind: 'ok', data } : { kind: 'error', error: 'malformed' };
  }
  if (res.status === 403 && (res.code === 'consent_required' || res.code === 'consent_stale')) return { kind: 'consent', code: res.code };
  if (res.status === 429) return { kind: 'error', error: 'rateLimited' };
  if (res.status === undefined) return { kind: 'error', error: 'network' };
  return { kind: 'error', error: 'server' };
}

export function fetchPulseState(): Promise<ApiResult<unknown>> {
  return apiGet<unknown>('/api/pulse/state');
}
