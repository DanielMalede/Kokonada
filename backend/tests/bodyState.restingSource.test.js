'use strict';

// The personal resting heart rate the body word is measured against (OPEN-05). DEC-211: Garmin Connect is
// display only and never feeds the body word or an offer, so a Garmin resting value is never read here, even
// when it is the newest. Real Mongo, real encrypted field.

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const VitalSample = require('../app/models/VitalSample');
const { restingBpmFor, RESTING_LOOKBACK_DAYS } = require('../app/services/offers/restingHr');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_resting_source' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(() => VitalSample.deleteMany({}));

const NOW = Date.parse('2026-12-17T10:00:00.000Z');
const daysAgo = (d) => new Date(NOW - d * 86400_000);
const uid = () => new mongoose.Types.ObjectId();

const vital = (userId, source, value, at) => new VitalSample({
  userId, metric: 'restingHeartRate', source, value, recordedAt: at,
}).save();

test('reads the newest Health Connect resting rate', async () => {
  const u = uid();
  await vital(u, 'health_connect', 58, daysAgo(3));
  await vital(u, 'health_connect', 61, daysAgo(1));
  expect(await restingBpmFor(u, { now: NOW })).toBe(61);
});

test('a newer Garmin value is never read (display only)', async () => {
  const u = uid();
  await vital(u, 'health_connect', 58, daysAgo(5));
  await vital(u, 'garmin', 49, daysAgo(0.5));
  expect(await restingBpmFor(u, { now: NOW })).toBe(58);
});

test('only Garmin, or nothing recent → null (the default stands in)', async () => {
  const u = uid();
  await vital(u, 'garmin', 49, daysAgo(1));
  await vital(u, 'health_connect', 55, daysAgo(RESTING_LOOKBACK_DAYS + 1));
  expect(await restingBpmFor(u, { now: NOW })).toBeNull();
});

test('another user\'s value is never read', async () => {
  const u = uid();
  await vital(uid(), 'health_connect', 70, daysAgo(1));
  expect(await restingBpmFor(u, { now: NOW })).toBeNull();
});
