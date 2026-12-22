import { readRecords } from 'react-native-health-connect';
import { HISTORY_DAYS } from './config';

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
// pageToken when more rows remain; we loop until it's exhausted. The window is 30 days,
// what Health Connect grants without the history permission.
async function readAll(recordType: string, timeRangeFilter: any): Promise<any[]> {
  const all: any[] = [];
  let pageToken: string | undefined;
  do {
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

// Explicit Health Connect queries: heart rate only (DEC-212, R-15), as in the live tree.
// HeartRate         -> records[].samples[] { time, beatsPerMinute }
// RestingHeartRate  -> records[]           { time, beatsPerMinute }
// hrv and sleep stay in the result, always empty: sleep and HRV are no longer read.
export async function fetchSixMonthHistory(): Promise<HistoryResult> {
  const window = historyWindow();
  const timeRangeFilter = { operator: 'between', ...window };

  const [heartRate, restingHeartRate] = await Promise.all([
    readAll('HeartRate', timeRangeFilter),
    readAll('RestingHeartRate', timeRangeFilter),
  ]);

  return { heartRate, hrv: [], sleep: [], restingHeartRate, window };
}
