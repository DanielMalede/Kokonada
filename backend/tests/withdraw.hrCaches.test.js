'use strict';

// BE-567 round 2 (owner ruling 2026-12-22: "every heart-rate-derived trace" is BROAD). A health-consent withdrawal
// also erases:
//   (a) the Live mark: a heart-rate session's moodKey becomes null, never the mark `bio:` (which still says the
//       session was driven by the heart rate), and a mark an earlier withdrawal left is cleared as well;
//   (b) the carried affect posterior `bio:affect:<userId>` (up to 2 h), under its own token 'bio-affect';
//   (c) the candidate pools whose key names a heart-rate band `pool:<userId>:bio:…` (up to 12 h), under its own
//       token 'hr-pools'.
// Kept: `plan.consentGrantId` (the consent proof, Art. 7(1)), a preset moodKey, the user's taps; another user's
// rows and keys. A failed step is recorded 'pending' with its token and a repeat withdrawal retries it.
//
// Real Mongo and the real session-health erasure. Redis is a small STATEFUL store answering SCAN/DEL/SET/GET over
// real keys (the consentWithdrawalSessionHealth precedent), with a one-shot failure on a DEL that names a prefix.

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
delete process.env.REDIS_URL;

jest.mock('../app/config/redis', () => {
  const store = new Map();
  const glob = (pattern) => new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  const fake = {
    store,
    failDelOf: null, // a key prefix: every DEL naming such a key throws while it is set
    async scan(cursor, _match, pattern) { const re = glob(pattern); return ['0', [...store.keys()].filter((k) => re.test(k))]; },
    async del(...keys) {
      const flat = keys.flat();
      if (fake.failDelOf && flat.some((k) => k.startsWith(fake.failDelOf))) {
        throw Object.assign(new Error('READONLY'), { name: 'ReplyError' });
      }
      return flat.reduce((n, k) => n + (store.delete(k) ? 1 : 0), 0);
    },
    async set(key, value) { store.set(key, value); return 'OK'; },
    async get(key) { return store.has(key) ? store.get(key) : null; },
    async exists(key) { return store.has(key) ? 1 : 0; },
    async publish() { return 0; },
  };
  return { getRedis: () => fake, connectRedis: jest.fn(), createConnection: () => { throw new Error('no subscriber'); }, __fake: fake };
});
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const ConsentRecord = require('../app/models/ConsentRecord');
const PlaylistSession = require('../app/models/PlaylistSession');
const { __fake: redis } = require('../app/config/redis');
const { recordConsent, withdrawConsent, HEALTH_CONSENT_PURPOSE } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let mem;
let infoSpy;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_withdraw_hr_caches' });
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => {
  infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  redis.store.clear();
  redis.failDelOf = null;
  await PlaylistSession.deleteMany({});
  await ConsentRecord.deleteMany({});
});
afterEach(() => infoSpy.mockRestore());

const raw = (id) => PlaylistSession.collection.findOne({ _id: id });
async function session(userId, moodKey, over = {}) {
  const r = await PlaylistSession.collection.insertOne({
    userId, moodKey, createdAt: new Date(Date.now() - 3600_000), emotionTaps: [{ x: 0, y: 0 }],
    biometricSnapshot: { heartRate: null, activity: null }, targetBpm: null, targetEnergy: null, targetValence: null,
    targetGenres: [], ...over,
  });
  return r.insertedId;
}
async function grant(userId) {
  const { record } = await recordConsent(userId, { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: ['heart_rate'] });
  return String(record._id);
}
function seedKeys(id) {
  for (const k of [`bio:affect:${id}`, `pool:${id}:bio:peak:running`, `pool:${id}:bio:calm:walking`]) redis.store.set(k, 'x');
}

test('(a) a heart session loses its band AND the Live mark; an older mark goes too; a preset session keeps its key', async () => {
  const u = new mongoose.Types.ObjectId();
  const other = new mongoose.Types.ObjectId();
  const heart = await session(u, 'bio:peak:running', { biometricSnapshot: { heartRate: 120, activity: 'running' } });
  const marked = await session(u, 'bio:'); // left by a withdrawal made before this ruling
  const preset = await session(u, 'calm');
  const theirs = await session(other, 'bio:');
  const grantId = await grant(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });

  expect(out.erasureFailures).toEqual([]);
  expect((await raw(heart)).moodKey).toBeNull();
  expect((await raw(heart)).biometricSnapshot).toEqual({ heartRate: null, activity: null });
  expect((await raw(marked)).moodKey).toBeNull();
  expect((await raw(preset)).moodKey).toBe('calm');
  expect((await raw(preset)).emotionTaps).toEqual([{ x: 0, y: 0 }]);
  expect((await raw(theirs)).moodKey).toBe('bio:');
});

test('(b)(c) the affect posterior and every band-named pool of the user go; another user\'s stay', async () => {
  const u = new mongoose.Types.ObjectId();
  const other = new mongoose.Types.ObjectId();
  seedKeys(u);
  seedKeys(other);
  const grantId = await grant(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });

  expect(out.erasureFailures).toEqual([]);
  expect([...redis.store.keys()].filter((k) => k.includes(String(u)))).toEqual([]);
  expect([...redis.store.keys()].sort())
    .toEqual([`bio:affect:${other}`, `pool:${other}:bio:calm:walking`, `pool:${other}:bio:peak:running`].sort());
});

test.each([
  ['bio-affect', (id) => `bio:affect:${id}`],
  ['hr-pools', (id) => `pool:${id}:bio:`],
])('a failed %s erasure is recorded under its own token and a repeat withdrawal retries it', async (token, prefix) => {
  const u = new mongoose.Types.ObjectId();
  seedKeys(u);
  const grantId = await grant(u);
  redis.failDelOf = prefix(u);

  const out = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  const row = await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean();
  expect(out.erasureFailures).toContain(token);
  expect([row.status, row.erasure.state]).toEqual(['withdrawn', 'pending']);
  expect(row.erasure.failed).toContain(token);

  redis.failDelOf = null;
  const retry = await withdrawConsent(u, HEALTH_CONSENT_PURPOSE, { grantId });
  expect(retry.erasureFailures).toEqual([]);
  expect((await ConsentRecord.findOne({ withdrawsGrantId: grantId }).lean()).erasure.state).toBe('done');
  expect([...redis.store.keys()].filter((k) => k.includes(String(u)))).toEqual([]);
});
