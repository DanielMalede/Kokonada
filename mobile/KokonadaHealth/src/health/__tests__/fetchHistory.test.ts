// C-P6-4, C-P5-7: the history fetch is one of the four Health Connect read starts. The gate is read before
// the first readRecords and before every further page, so a switch-off or an owed marker stops it mid-way.
const mockReadRecords = jest.fn();
jest.mock('react-native-health-connect', () => ({ readRecords: (...a: unknown[]) => mockReadRecords(...a) }));

import { fetchSixMonthHistory, HealthReadBlockedError } from '../fetchHistory';

beforeEach(() => {
  mockReadRecords.mockReset();
  mockReadRecords.mockImplementation(async () => ({ records: [{ time: 't' }] }));
});

describe('fetchSixMonthHistory · the read gate (C-P6-4)', () => {
  it('reads the two heart-rate record types while the gate is open (DEC-212: no sleep, no HRV)', async () => {
    const h = await fetchSixMonthHistory({ allowed: () => true });
    expect(mockReadRecords.mock.calls.map((c) => c[0]).sort()).toEqual(
      ['HeartRate', 'RestingHeartRate'],
    );
    expect(h.heartRate).toHaveLength(1);
  });

  it('gate closed: 0 readRecords, and a typed refusal', async () => {
    await expect(fetchSixMonthHistory({ allowed: () => false })).rejects.toBeInstanceOf(HealthReadBlockedError);
    expect(mockReadRecords).not.toHaveBeenCalled();
  });

  it('the gate closing between pages stops before the next page', async () => {
    let open = true;
    let heartPages = 0;
    mockReadRecords.mockImplementation(async (type: string) => {
      if (type === 'HeartRate') {
        heartPages += 1;
        open = false;
        return heartPages === 1 ? { records: [{}], pageToken: 'next' } : { records: [{}] };
      }
      return { records: [] };
    });
    await expect(fetchSixMonthHistory({ allowed: () => open })).rejects.toBeInstanceOf(HealthReadBlockedError);
    expect(mockReadRecords.mock.calls.filter((c) => c[0] === 'HeartRate')).toHaveLength(1);
  });

  it('the default gate is the real one: no account bound means no read', async () => {
    await expect(fetchSixMonthHistory()).rejects.toBeInstanceOf(HealthReadBlockedError);
    expect(mockReadRecords).not.toHaveBeenCalled();
  });
});

// MB-789: an upload that goes on from its mark reads only what is left.
describe('fetchSixMonthHistory · since', () => {
  const start = () => Date.parse(mockReadRecords.mock.calls[0][1].timeRangeFilter.startTime);
  const DAY = 24 * 3_600_000;

  it('starts at the given time, and never further back than 30 days', async () => {
    const since = Date.now() - 3 * DAY;
    await fetchSixMonthHistory({ allowed: () => true, since });
    expect(start()).toBe(since);
    mockReadRecords.mockClear();
    await fetchSixMonthHistory({ allowed: () => true, since: Date.now() - 90 * DAY });
    expect(Math.abs(start() - (Date.now() - 30 * DAY))).toBeLessThan(60_000);
  });
});
