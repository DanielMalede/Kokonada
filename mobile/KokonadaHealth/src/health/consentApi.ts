import { apiGet, apiPost, type ApiResult } from '../net/apiClient';
import type { GrantProvenance } from './grantProvenance';

// GDPR Art.9 consent client (audit H-9). The mobile half of the versioned consent record
// whose backend contract lives in backend/app/services/privacy/consent.js. Explicit, informed
// consent — the OS Health Connect read grant is NOT lawful Art.9 consent on its own — so this
// gate is checked (and granted) BEFORE the OS permission sheet is ever shown. Delegates auth +
// 401-refresh-retry to the shared apiClient; never throws (typed ApiResult).

// CROSS-PACKAGE CONTRACT — must stay in lockstep with the backend enum:
//   purpose      ← ConsentRecord.purpose enum ('health_biometric_processing')
//   currentVersion ← services/privacy/consent.js CURRENT_CONSENT_VERSION
export const CONSENT_PURPOSE = 'health_biometric_processing' as const;

// The special-category categories the user is agreeing to. They are exactly what the app asks the phone for and
// reads: the Health Connect permissions in AndroidManifest.xml (READ_HEART_RATE, READ_RESTING_HEART_RATE) and the OS
// request set in permissions.ts. A record that names more than that says something the user was not shown and the app
// does not do (BE-566, MB-415; compliance F4), so the gate in consentApi.test.ts compares this list with the manifest.
// Sleep, heart-rate variability and the 182-day history are not read (DEC-212, R-15); the Garmin-only types
// (SpO2, respiration, Body Battery, Training Readiness) are not read or shown by this app either, so none of them is
// named here. A change to this list is a versioned, reviewed change: it bumps CONSENT_SCREEN_VERSION below and the
// server's CURRENT_CONSENT_VERSION together.
export const HEALTH_CONNECT_DATA_CATEGORIES = [
  'heart_rate',
  'resting_heart_rate',
] as const;

// What grantConsent sends. The one list: the consent sheet names these and the server records these.
export const CONSENT_DATA_CATEGORIES = HEALTH_CONNECT_DATA_CATEGORIES;

// The contract version THIS BUILD's consent copy/CONSENT_DATA_CATEGORIES represent — sent on every grant so the
// server can reject a mismatch (resilience-audit finding). Without this, a server-only CURRENT_CONSENT_VERSION bump
// would let an un-updated app's grant silently record as "current" even though the user was shown the OLD terms.
// Bump this — in lockstep with a real copy/category change here — whenever the backend's CURRENT_CONSENT_VERSION
// bumps; backend/tests/consentVersionLockstep.test.js reads this line and fails if the two differ.
// Version 2 (owner ruling 2026-12-22, one bump with BE-566): the categories above are the two the app reads, and the
// consent wording says so. A grant held at version 1 reads as "the wording was updated" (staleVersion: the store's
// consentOutdated); nothing is erased by the bump alone.
export const CONSENT_SCREEN_VERSION = 2;

// The status the server gate and the client both consume. staleVersion = granted, but at an
// older contract version → the client must re-prompt before the OS health sheet.
export interface ConsentStatus {
  granted: boolean;
  currentVersion: number;
  staleVersion: boolean;
  /** H-24: the current grant's id, or null. */
  grantId?: string | null;
}

// resilience-audit finding: apiClient's `res.json() as T` cast has no runtime shape check. A
// malformed 200 missing `staleVersion` would otherwise evaluate `granted && !undefined === true`
// — a false "current grant" that could open the OS Health Connect sheet. This gate is the ONE
// place a ConsentStatus enters the app, so validate the shape here rather than in every caller;
// an unshaped payload fails closed (ok:false), which the store already treats as submit_error.
function isConsentStatus(v: unknown): v is ConsentStatus {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return typeof s.granted === 'boolean' && typeof s.currentVersion === 'number' && typeof s.staleVersion === 'boolean';
}

function guardShape(res: ApiResult<ConsentStatus>): ApiResult<ConsentStatus> {
  if (res.ok && !isConsentStatus(res.data)) {
    return { ok: false, error: 'malformed_consent_status' };
  }
  return res;
}

// GET /api/consent/status?purpose=health_biometric_processing
export async function fetchConsentStatus(): Promise<ApiResult<ConsentStatus>> {
  const params = new URLSearchParams({ purpose: CONSENT_PURPOSE });
  return guardShape(await apiGet<ConsentStatus>(`/api/consent/status?${params.toString()}`));
}

// POST /api/consent — records a granted consent at the current version. Sends the exact
// dataCategories the ConsentSheet displayed. The 201 echoes the fresh canonical status, so the
// caller confirms the new state in ONE round trip (no follow-up GET needed).
// `provenance` (MB-062, REG-034) is the build and the device's language setting, read on the
// device by the screen offering the grant (grantProvenance()); the server stores both on the record.
// It is spread first, so it can never override the consent fields it travels with.
export async function grantConsent(provenance?: GrantProvenance): Promise<ApiResult<ConsentStatus>> {
  return guardShape(await apiPost<ConsentStatus>('/api/consent', {
    ...provenance,
    purpose: CONSENT_PURPOSE,
    dataCategories: [...CONSENT_DATA_CATEGORIES],
    clientVersion: CONSENT_SCREEN_VERSION,
  }));
}

// POST /api/consent/withdraw — withdraws consent AND (server-side) erases the wearable footprint.
// Echoes the fresh status (granted:false) so the UI reflects the ungranted state immediately.
export async function withdrawConsent(): Promise<ApiResult<ConsentStatus>> {
  return guardShape(await apiPost<ConsentStatus>('/api/consent/withdraw', { purpose: CONSENT_PURPOSE }));
}
