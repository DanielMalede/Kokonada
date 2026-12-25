// MB-724: the set's service now keeps JS timers running with the screen off (MB-720), so a Health Connect poll can
// fire in the background. The app asks for no background read (docs/adr/0022 §7, the Play declaration): every read
// waits for the app to be on screen.
const mockState = { current: 'active' };
jest.mock('react-native', () => ({ Platform: { OS: 'android', Version: 34 }, AppState: { get currentState() { return mockState.current; } } }));
jest.mock('react-native-health-connect', () => ({ initialize: jest.fn(async () => true), readRecords: jest.fn() }));

import { FALLBACK_INTERVAL_MS, readLatestHealthConnectSample, startRestFallback } from '../restFallback';

const hc = require('react-native-health-connect') as { readRecords: jest.Mock; initialize: jest.Mock };

beforeEach(() => {
  jest.useFakeTimers();
  mockState.current = 'active';
  hc.initialize.mockClear();
  hc.readRecords.mockReset();
  hc.readRecords.mockImplementation(async () => ({ records: [{ samples: [{ time: new Date().toISOString(), beatsPerMinute: 70 }] }] }));
});
afterEach(() => jest.useRealTimers());

it('in the background nothing is read; back on screen it reads again', async () => {
  mockState.current = 'background';
  await expect(readLatestHealthConnectSample(new Date(), () => true)).resolves.toBeNull();
  expect(hc.initialize).not.toHaveBeenCalled();
  expect(hc.readRecords).not.toHaveBeenCalled();
  mockState.current = 'active';
  await expect(readLatestHealthConnectSample(new Date(), () => true)).resolves.toMatchObject({ bpm: 70 });
});

it('the fallback\'s ticks with the screen off read and push nothing', async () => {
  const push = jest.fn(async () => ({ ok: true, status: 202, rateLimited: false }));
  mockState.current = 'background';
  const ctrl = startRestFallback({ canSend: () => true, push }, {}, { allowed: () => true, subscribe: () => () => undefined });
  await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS * 3);
  expect(hc.readRecords).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
  mockState.current = 'active';
  await jest.advanceTimersByTimeAsync(FALLBACK_INTERVAL_MS);
  expect(push).toHaveBeenCalledTimes(1);
  ctrl.stop();
});
