'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// SEC-382-3: the account-deletion cascade (services/privacy/erasure.js eraseUserChildData) empties EVERY model that
// has a `userId` path, for that user only. Every model file under app/models is loaded; each one with a userId path
// gets a row for the erased user and one for another user; after the cascade the first is gone and the second stays.
// AuthCode rows of the account's email (keyed by emailHash, no userId yet) go too. Real MongoDB in memory; the Redis
// and job-queue purges are recording fakes (they are best-effort side channels, not collections).

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockPurged = [];
jest.mock('../app/utils/userRedisPurge', () => ({ purgeUserKeys: async (id) => { mockPurged.push(String(id)); } }));
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => {} }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));

const MODELS_DIR = path.join(__dirname, '..', 'app', 'models');
for (const f of fs.readdirSync(MODELS_DIR).filter((n) => n.endsWith('.js'))) require(path.join(MODELS_DIR, f));
const { eraseUserChildData } = require('../app/services/privacy/erasure');

jest.setTimeout(180000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_erasure_coverage' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

// The User document itself is removed by the caller, LAST (erasure.js header).
const NOT_A_CHILD = new Set(['User']);
const userOwned = () => mongoose.modelNames()
  .filter((name) => !NOT_A_CHILD.has(name) && mongoose.model(name).schema.path('userId'));

// A probe row fills every other field of a unique index with its own value, so a model with a unique key (track 3's
// MomentTracks on momentId, for one) takes two probe rows (build-plan integration, 2026-12-18).
function probeRow(name, userId) {
  const row = { userId, probe: 1 };
  for (const [fields, opts] of mongoose.model(name).schema.indexes()) {
    if (!opts || !opts.unique) continue;
    for (const key of Object.keys(fields)) {
      if (key === 'userId') continue;
      const parts = key.split('.');
      let at = row;
      for (const part of parts.slice(0, -1)) at = at[part] = at[part] || {};
      at[parts[parts.length - 1]] = new mongoose.Types.ObjectId();
    }
  }
  return row;
}

describe('SEC-382-3 · eraseUserChildData covers every user-owned model', () => {
  it('the guard is not vacuous: the track 6 models are among the user-owned ones', () => {
    expect(userOwned()).toEqual(expect.arrayContaining(['Device', 'AuthCode', 'EmailChange', 'Identity', 'RefreshToken']));
  });

  it('every model with a userId path is emptied for the erased user, and only for that user', async () => {
    const gone = new mongoose.Types.ObjectId();
    const kept = new mongoose.Types.ObjectId();
    const names = userOwned();
    for (const name of names) {
      const { collection } = mongoose.model(name);
      await mongoose.model(name).init(); // its indexes exist before the probes, whatever the suite's timing
      await collection.insertMany([probeRow(name, gone), probeRow(name, kept)]);
    }
    await eraseUserChildData(gone);
    const left = [];
    for (const name of names) {
      const { collection } = mongoose.model(name);
      if (await collection.countDocuments({ userId: gone })) left.push(name);
      expect(await collection.countDocuments({ userId: kept, probe: 1 })).toBe(1);
    }
    expect(left).toEqual([]);
    expect(mockPurged).toContain(String(gone));
  });

  it('AuthCode rows of the account\'s email hash go too, even with no userId; another email\'s stay', async () => {
    const AuthCode = mongoose.model('AuthCode');
    const gone = new mongoose.Types.ObjectId();
    await AuthCode.collection.insertMany([
      { emailHash: 'hash-of-gone', userId: null, purpose: 'reset' },
      { emailHash: 'hash-of-other', userId: null, purpose: 'reset' },
    ]);
    await eraseUserChildData(gone, { emailHash: 'hash-of-gone' });
    expect(await AuthCode.collection.countDocuments({ emailHash: 'hash-of-gone' })).toBe(0);
    expect(await AuthCode.collection.countDocuments({ emailHash: 'hash-of-other' })).toBe(1);
  });
});
