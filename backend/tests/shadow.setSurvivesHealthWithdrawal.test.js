'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-1 (#379): a health-consent withdrawal erases the health cache, never the playing set, the pending set or the
// idempotency records (DEC-214 drops only the src:'hr' shifts). An account erasure still purges all of them.
jest.mock('../app/config/redis', () => {
  const { fakeRedis } = jest.requireActual('./helpers/setTrackHarness');
  const fake = fakeRedis();
  return { getRedis: () => fake, connectRedis: async () => {}, createConnection: jest.fn(), __fake: fake };
});
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { __fake: redis } = require('../app/config/redis');
const { eraseSessionHealth } = require('../app/services/privacy/sessionHealthErasure');
const { purgeUserKeys } = require('../app/utils/userRedisPurge');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_shadow_set_withdrawal'); });
afterAll(async () => stop());

const SET = '64b0000000000000000000ab';
const PENDING = '64b0000000000000000000ac';
async function seed(uid) {
  const playing = JSON.stringify({ userId: uid, status: 'playing', trackIndex: 2, lineShift: 0, pendingShifts: [], playback: 'playing', setLenMin: 40 });
  await redis.set(`set:live:${uid}:${SET}`, playing, 'EX', 3600);
  await redis.set(`set:pending:${uid}:${PENDING}`, '{}', 'EX', 900);
  await redis.set(`idem:${uid}:steer_set:${SET}:r1`, '{"ok":true,"appliesFrom":"next","shift":-1}', 'EX', 3600);
  await redis.set(`bio:affect:${uid}`, 'cipher', 'EX', 3600);
}

test('a withdrawal purge leaves the playing set, the pending set and the idempotency records', async () => {
  const { userId } = await makeUser();
  await seed(userId);
  await eraseSessionHealth(userId, { heartRateBefore: new Date(), targetsBefore: new Date() }, { purgeRedis: true });
  expect(redis.__value(`bio:affect:${userId}`)).toBeNull(); // the health cache still goes
  expect(redis.__value(`set:live:${userId}:${SET}`)).not.toBeNull();
  expect(redis.__value(`set:pending:${userId}:${PENDING}`)).not.toBeNull();
  expect(redis.__value(`idem:${userId}:steer_set:${SET}:r1`)).not.toBeNull();
});

test('control: the account erasure purge removes all three set namespaces', async () => {
  const { userId } = await makeUser();
  await seed(userId);
  await purgeUserKeys(userId);
  expect(redis.__keys().filter((k) => k.includes(userId))).toEqual([]);
});
