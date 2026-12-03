import { readRecords } from 'react-native-health-connect';
import { HISTORY_DAYS } from './config';
import { healthReadAllowed } from './healthReadGate';
import { getCurrentUserId } from '../auth/currentUser';

// C-P6-4, C-P5-7: one of the four Health Connect read starts. The health-read gate is read before the
// first readRecords and before each further page; closed, the fetch stops with HealthReadBlockedError.
export class HealthReadBlockedError extends Error {
  constructor() {
    super('health read not allowed');
    this.name = 'HealthReadBlockedError';
  }
}

export interface FetchHistoryOptions {
  /** The health-read gate (default: healthReadAllowed for the signed-in account, Health Connect kind). */
  allowed?: () => boolean;
}

const defaultAllowed = (): boolean => healthReadAllowed(getCurrentUserId(), 'healthConnect');

export interface HistoryResult {
  heartRate: any[];
  hrv: any[];
  sleep: any[];
  restingHeartRate: any[];
  window: { startTime: string; endTime: string };
}

function historyWindow() {
  const end = new Date();
  const start = new Date(end.getTime() - HISTORY_DAYS * 24 * 60 * 60 * 1000);
  return { startTime: start.toISOString(), endTime: end.toISOString() };
}

// Page through every record of a type in the window. Health Connect returns a
// pageToken when more rows remain; we loop until it's exhausted. Reads older than
// 30 days only succeed if the ReadHealthDataHistory permission was granted.
async function readAll(recordType: string, timeRangeFilter: any, allowed: () => boolean): Promise<any[]> {
  const all: any[] = [];
  let pageToken: string | undefined;
  do {
    if (!allowed()) throw new HealthReadBlockedError();
    const res: any = await readRecords(recordType as any, {
      timeRangeFilter,
      pageSize: 5000,
      ...(pageToken ? { pageToken } : {}),
    });
    all.push(...(res.records ?? []));
    pageToken = res.pageToken;
  } while (pageToken);
  return all;
}

// Explicit Health Connect queries for the medical-profile metrics.
// HeartRate                  -> records[].samples[] { time, beatsPerMinute }
// HeartRateVariabilityRmssd  -> records[]           { time, heartRateVariabilityMillis }
// SleepSession               -> records[]           { startTime, endTime, stages[] { startTime, endTime, stage } }
// RestingHeartRate           -> records[]           { time, beatsPerMinute }
//   (D-4a: the stateVector classifier needs restingHeartRate; permission was already
//   requested and manifest-declared, but the record was never read.)
export async function fetchSixMonthHistory(o: FetchHistoryOptions = {}): Promise<HistoryResult> {
  const allowed = o.allowed ?? defaultAllowed;
  if (!allowed()) throw new HealthReadBlockedError();
  const window = historyWindow();
  const timeRangeFilter = { operator: 'between', ...window };

  const [heartRate, hrv, sleep, restingHeartRate] = await Promise.all([
    readAll('HeartRate', timeRangeFilter, allowed),
    readAll('HeartRateVariabilityRmssd', timeRangeFilter, allowed),
    readAll('SleepSession', timeRangeFilter, allowed),
    readAll('RestingHeartRate', timeRangeFilter, allowed),
  ]);

  return { heartRate, hrv, sleep, restingHeartRate, window };
}
