'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-908 (RA-324): a write to the account's playlist that never ends (a hung token refresh, a hung read) holds the writes after
// it for a bounded time only.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
const User = require('../app/models/User');
const live = require('../app/services/set/liveStore');
const tailPlaylist = require('../app/services/set/tailPlaylist');

beforeEach(() => { jest.useFakeTimers(); live._resetMemory(); tailPlaylist._reset(); });
afterEach(() => { tailPlaylist._reset(); jest.restoreAllMocks(); jest.useRealTimers(); });
const never = () => new Promise(() => {});

test('a turn that never ends holds the next write for a bounded time only', async () => {
  tailPlaylist.inTurn('u1', never);
  const next = jest.fn(async () => 'written');
  tailPlaylist.inTurn('u1', next);
  await jest.advanceTimersByTimeAsync(9000);
  expect(next).not.toHaveBeenCalled(); // the order still holds
  await jest.advanceTimersByTimeAsync(2000);
  expect(next).toHaveBeenCalledTimes(1);
});

test('the one after that still waits for the write before it, not for the hung one alone', async () => {
  tailPlaylist.inTurn('u1', never);
  const log = [];
  tailPlaylist.inTurn('u1', async () => { log.push('second'); await new Promise((r) => setTimeout(r, 5000)); log.push('second landed'); });
  tailPlaylist.inTurn('u1', async () => { log.push('third'); });
  await jest.advanceTimersByTimeAsync(16000);
  expect(log).toEqual(['second', 'second landed', 'third']);
});

test('a rewrite that hangs does not swallow the presses after it', async () => {
  const find = jest.spyOn(User, 'findById').mockImplementation(never);
  tailPlaylist.schedule('u1', 'set');
  await jest.advanceTimersByTimeAsync(0);
  tailPlaylist.schedule('u1', 'set');
  expect(find).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(11000);
  expect(find).toHaveBeenCalledTimes(2);
});
