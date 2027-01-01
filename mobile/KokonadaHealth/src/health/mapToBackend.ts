// Pure mappers — Health Connect record shapes → the canonical sample shape the
// backend expects at POST /api/integrations/health/batch:
//   { platform: 'health_connect', samples: [{ type, value, startDate, endDate? }] }
// Heart rate only (DEC-212, R-15): heart_rate and resting_heart_rate. Sleep and HRV are no longer read
// or sent.
//
// No react-native imports here on purpose, so this is unit-testable in plain Jest.

export interface BackendSample {
  type: string;
  value: number;
  startDate: string;
  endDate?: string;
}

/**
 * Garmin Connect's package, as Health Connect reports a record's `metadata.dataOrigin` (DEC-211, R-09).
 * Records from any Garmin package are display-only: never uploaded, never pushed live, never a body word or an
 * offer. The match is Garmin's whole `com.garmin.` namespace (Connect, its betas, any other Garmin app), not this
 * one package (compliance review of #381, C6).
 */
export const GARMIN_CONNECT_PACKAGE = 'com.garmin.android.apps.connectmobile';
export const GARMIN_ORIGIN_PREFIX = 'com.garmin.';

export function isGarminOrigin(record: any): boolean {
  const origin = record?.metadata?.dataOrigin;
  return typeof origin === 'string' && origin.toLowerCase().startsWith(GARMIN_ORIGIN_PREFIX);
}

const notGarmin = (records: any[] | undefined): any[] => (records ?? []).filter((r) => !isGarminOrigin(r));

// HeartRate records hold an array of instantaneous samples.
export function mapHeartRate(records: any[]): BackendSample[] {
  const out: BackendSample[] = [];
  for (const r of records ?? []) {
    for (const s of r.samples ?? []) {
      out.push({ type: 'heart_rate', value: s.beatsPerMinute, startDate: s.time });
    }
  }
  return out;
}

// RestingHeartRate records carry a single bpm value at a time (D-4a). The backend
// normalizer maps 'resting_heart_rate' → MedicalProfile.restingHeartRate, which is the
// input every stateVector classifier rule keys on.
export function mapRestingHeartRate(records: any[]): BackendSample[] {
  return (records ?? []).map((r) => ({
    type: 'resting_heart_rate',
    value: r.beatsPerMinute,
    startDate: r.time,
  }));
}

// Everything the backend ingests: the HR time series and resting HR, of every origin but Garmin Connect
// (R-09), de-noised of non-numeric values. Any other field a caller passes (an old hrv or sleep list) is
// ignored.
export function toBackendSamples(history: { heartRate?: any[]; restingHeartRate?: any[] }): BackendSample[] {
  return [
    ...mapHeartRate(notGarmin(history.heartRate)),
    ...mapRestingHeartRate(notGarmin(history.restingHeartRate)),
  ].filter((s) => Number.isFinite(s.value));
}
