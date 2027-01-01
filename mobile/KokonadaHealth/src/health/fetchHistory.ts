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
  /** Read from here on (ms), never further back than the 30 days (MB-789: what an earlier upload left). */
  since?: number;
}

const defaultAllowed = (): boolean => healthReadAllowed(getCurrentUserId(), 'healthConnect');

export interface HistoryResult {
  heartRate: any[];
  hrv: any[];
  sleep: any[];
  restingHeartRate: any[];
  window: { startTime: string; endTime: string };
}

function historyWindow(since = 0) {
  const end = new Date();
  const start = new Date(Math.min(end.getTime(), Math.max(since, end.getTime() - HISTORY_DAYS * 24 * 60 * 60 * 1000)));
  return { startTime: start.toISOString(), endTime: end.toISOString() };
}

// Page through every record of a type in the window. Health Connect returns a
// pageToken when more rows remain; we loop until it's exhausted. The window is 30 days,
// what Health Connect grants without the history permission (DEC-212).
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

// Explicit Health Connect queries: heart rate only (DEC-212, R-15).
// HeartRate         -> records[].samples[] { time, beatsPerMinute }
// RestingHeartRate  -> records[]           { time, beatsPerMinute }
//   (D-4a: the stateVector classifier needs restingHeartRate; OPEN-11 keeps it.)
// hrv and sleep stay in the result for the callers' counts, always empty: they are no longer read.
// The name is historical: the window is HISTORY_DAYS, 30 days.
export async function fetchSixMonthHistory(o: FetchHistoryOptions = {}): Promise<HistoryResult> {
  const allowed = o.allowed ?? defaultAllowed;
  if (!allowed()) throw new HealthReadBlockedError();
  const window = historyWindow(o.since);
  const timeRangeFilter = { operator: 'between', ...window };

  const [heartRate, restingHeartRate] = await Promise.all([
    readAll('HeartRate', timeRangeFilter, allowed),
    readAll('RestingHeartRate', timeRangeFilter, allowed),
  ]);

  return { heartRate, hrv: [], sleep: [], restingHeartRate, window };
}
