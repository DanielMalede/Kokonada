/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

const mockReadRecords = jest.fn();
jest.mock('react-native-health-connect', () => ({ readRecords: (...a: unknown[]) => mockReadRecords(...a) }));

import { fetchSixMonthHistory } from '../fetchHistory';

// R-13 (DEC-212, ADR-0022 §7): Health Connect history is 30 days in BOTH health trees. Thirty days is
// what Health Connect grants without READ_HEALTH_DATA_HISTORY, so the window and the dropped permission
// move together. Each file is read as text: the legacy tree under mobile/src has no jest project of its
// own, and a constant drifting in either copy would ask for history the app no longer has permission for.
const MOBILE = path.resolve(__dirname, '../../../..');
const TREES = [
  'KokonadaHealth/src/health/config.ts',
  'src/health/config.ts',
];

const declared = (file: string): number[] => {
  const src = fs.readFileSync(path.join(MOBILE, file), 'utf8');
  return [...src.matchAll(/^export const HISTORY_DAYS\s*=\s*(\d+)\s*;/gm)].map((m) => Number(m[1]));
};

describe('HISTORY_DAYS is 30 in both health trees (R-13)', () => {
  it.each(TREES)('%s declares HISTORY_DAYS = 30, exactly once', (file) => {
    expect(declared(file)).toEqual([30]);
  });

  it('every read of the live history asks for the 30 days that end now, on every page', async () => {
    mockReadRecords.mockImplementation(async (_type: string, o: { pageToken?: string }) => (o.pageToken ? { records: [] } : { records: [], pageToken: 'p2' }));
    const before = Date.now();
    await fetchSixMonthHistory({ allowed: () => true });
    const after = Date.now();
    expect(mockReadRecords).toHaveBeenCalledTimes(4);
    for (const [, o] of mockReadRecords.mock.calls) {
      const end = Date.parse(o.timeRangeFilter.endTime);
      expect(end).toBeGreaterThanOrEqual(before);
      expect(end).toBeLessThanOrEqual(after);
      expect(end - Date.parse(o.timeRangeFilter.startTime)).toBe(30 * 86_400_000);
    }
  });
});
