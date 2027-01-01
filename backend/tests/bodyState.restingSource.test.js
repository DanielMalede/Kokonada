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
const { restingHrDisplay } = require('../app/services/body/restingDisplay');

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

// SEC-BP-1: the resting tile reads only for an account under a current grant (the absent cases are pinned in
// sec.staleGrantHealthReads.integration.test.js), so the tile's cases below read for such an account.
const User = require('../app/models/User');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consentState');
async function grantedUid() {
  const u = uid();
  await User.create({ _id: u, ssoProvider: 'google', ssoId: `sso-${u}`, email: `${u}@example.com` });
  await ConsentRecord.create({ userId: u, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date() });
  return u;
}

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

describe('the resting tile (H-26 restingHr): display only, Garmin Connect named as its source', () => {
  test('the newest of Health Connect and Garmin, with its source on the wire vocabulary', async () => {
    const u = await grantedUid();
    await vital(u, 'health_connect', 58, daysAgo(3));
    await vital(u, 'garmin', 49, daysAgo(1));
    expect(await restingHrDisplay(u, { now: NOW })).toEqual({ bpm: 49, source: 'garmin_connect', at: daysAgo(1).toISOString() });
  });

  test('Health Connect alone', async () => {
    const u = await grantedUid();
    await vital(u, 'health_connect', 58, daysAgo(2));
    expect(await restingHrDisplay(u, { now: NOW })).toEqual({ bpm: 58, source: 'health_connect', at: daysAgo(2).toISOString() });
  });

  test('another source, or nothing recent, is null', async () => {
    const u = await grantedUid();
    await vital(u, 'apple_health', 50, daysAgo(1));
    await vital(u, 'garmin', 52, daysAgo(RESTING_LOOKBACK_DAYS + 1));
    expect(await restingHrDisplay(u, { now: NOW })).toBeNull();
  });
});

// Round 2 (security-auditor at b09ab81), SEC-380-5: each resting read is an audited biometric access, one record
// per read, naming the user and the purpose and never the value.
describe('SEC-380-5: every resting read is audited, without its value', () => {
  const audit = require('../app/utils/biometricAudit');
  let spy;
  beforeEach(() => { spy = jest.spyOn(audit, 'logBiometricAccess').mockImplementation(() => ({})); });
  afterEach(() => spy.mockRestore());

  test.each([
    ['the body word\'s resting read', (u) => restingBpmFor(u, { now: NOW }), 'offers.restingBpm'],
    ['the resting tile', (u) => restingHrDisplay(u, { now: NOW }), 'pulse.restingDisplay'],
  ])('%s: one audit record per read, no value', async (_name, read, purpose) => {
    const u = await grantedUid();
    await vital(u, 'health_connect', 57, daysAgo(1));
    await read(u);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(u, purpose, { count: 1 });
    expect(spy.mock.calls).toEqual([[u, purpose, { count: 1 }]]); // the exact arguments: no value rides along (RA-25: a stringified id could hold "57")
    // The user id is masked first: a random ObjectId's hex can hold "57" (seen at a92c31b), which is not the value.
    expect(JSON.stringify(spy.mock.calls).split(String(u)).join('<uid>')).not.toContain('57');
    await read(await grantedUid()); // nothing on file is still a read
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
