'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// RA-304: a change row written with a `key` exists once in its moment, whoever writes it again. The key must not
// weaken the withdrawal: a repeat after an erasure writes nothing back.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const momentRepo = require('../app/repositories/momentRepo');
const MomentRow = require('../app/models/MomentRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_moment_row_key'); });
afterAll(async () => stop());

const tick = () => new Promise((r) => setTimeout(r, 5));
const consent = async (userId, status) => {
  await tick();
  return ConsentRecord.create({
    userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status,
    ...(status === 'granted' ? { grantedAt: new Date(), dataCategories: ['heart_rate'] } : { withdrawnAt: new Date() }),
  });
};
async function world() {
  const { userId } = await makeUser();
  await consent(userId, 'granted');
  const moment = async () => String((await momentRepo.createNote({
    userId, clientId: String(new mongoose.Types.ObjectId()), clientAt: new Date().toISOString(), taps: [{ x: 0, y: 0 }], contextKey: null,
  })).moment._id);
  const momentId = await moment();
  const write = (over = {}) => momentRepo.appendRow({ userId, momentId, src: 'hr', kind: 'offer_accepted', d: 1, atTrack: 1, key: 'o1', ...over });
  return { userId, momentId, moment, write, rows: () => MomentRow.find({ userId }) };
}

test('the same key twice, together or one after the other, is one row', async () => {
  const w = await world();
  const [a, b] = await Promise.all([w.write(), w.write()]);
  const c = await w.write({ atTrack: 2 });
  expect([a.ok, b.ok, c.ok]).toEqual([true, true, true]);
  expect(new Set([a.rowId, b.rowId, c.rowId]).size).toBe(1);
  expect((await w.rows()).map((r) => [r.kind, r.d, r.atTrack])).toEqual([['offer_accepted', 1, 1]]);
});

test('another key, another moment, or no key is another row', async () => {
  const w = await world();
  await w.write();
  await w.write({ key: 'o2' });
  await w.write({ momentId: await w.moment() });
  await w.write({ key: undefined });
  await w.write({ key: undefined });
  expect(await w.rows()).toHaveLength(5);
});

test('after a withdrawal and its erasure the same key writes nothing back', async () => {
  const w = await world();
  await w.write();
  await consent(w.userId, 'withdrawn');
  await momentRepo.eraseHrRows({ userId: w.userId });
  expect(await w.write()).toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
  expect(await w.rows()).toHaveLength(0);
});

test('dropHrRow takes back that row only, and only its owner\'s', async () => {
  const w = await world();
  const stranger = await makeUser();
  await w.write();
  await w.write({ key: 'o2', kind: 'offer_declined' });
  expect(await momentRepo.dropHrRow({ userId: stranger.userId, momentId: w.momentId, key: 'o1' })).toEqual({ deleted: 0 });
  expect(await momentRepo.dropHrRow({ userId: w.userId, momentId: w.momentId, key: 'o1' })).toEqual({ deleted: 1 });
  expect((await w.rows()).map((r) => r.kind)).toEqual(['offer_declined']);
});
