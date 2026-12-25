'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-806: the live set keeps the ids of the heart-rate changes it applied (RA-204), so a re-send applies nothing. A
// withdrawal erases them with the shifts: an id left behind says a heart-rate offer was accepted. Nothing can apply twice
// once they are gone, because a heart-rate change applies only under the grant its set was built with. Real Mongo, the
// real engine and the real in-process live store.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_set_hr_offer_ids'); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

let req = 0;
const tick = () => new Promise((r) => setTimeout(r, 5)); // the newest row wins: two rows never share a moment
const grant = async (userId) => { await tick(); return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] }); };
async function playingSet(userId) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.1, y: 0.1 }], contextKey: null, lang: 'he' }, deps: { resolveProvider: async () => 'spotify' } });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  return s.setId;
}
const change = (userId, setId, offerId) => engine.applyHrShift({ userId, setId, src: 'hr', d: -1, offerId, appliesFrom: 'next' });
const state = (userId, setId) => live.get(engine.keyOf.live(userId, setId));

test('a withdrawal erases the ids with the shifts, and a re-send under a new grant applies nothing', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await change(userId, setId, 'offer-1');
  expect((await state(userId, setId)).hrOfferIds).toEqual(['offer-1']);
  expect((await state(userId, setId)).pendingShifts).toHaveLength(1);

  await tick();
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date() });
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  expect(JSON.stringify(await state(userId, setId))).not.toMatch(/offer-1|"hr"/);

  await change(userId, setId, 'offer-1'); // re-sent with no grant
  await grant(userId);
  await change(userId, setId, 'offer-1'); // and under a newer one
  const after = await state(userId, setId);
  expect(after.pendingShifts).toEqual([]);
  expect(after.lineShift).toBe(0);
  expect(after.hrOfferIds).toEqual([]);
});

test('ids that are the only trace left are erased too, and counted once', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await live.update(engine.keyOf.live(userId, setId), (cur) => ({ ...cur, hrOfferIds: ['offer-2'] }), 3600);
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 1 });
  expect((await state(userId, setId)).hrOfferIds).toEqual([]);
  expect(await engine.eraseHrShifts({ userId })).toEqual({ erased: 0 });
});

test('the erasure of another grant leaves this set\'s ids, so its change still applies once', async () => {
  const { userId } = await makeUser();
  await grant(userId);
  const setId = await playingSet(userId);
  await change(userId, setId, 'offer-3');
  await engine.eraseHrShifts({ userId, grantId: String(new mongoose.Types.ObjectId()) });
  await change(userId, setId, 'offer-3');
  const s = await state(userId, setId);
  expect(s.hrOfferIds).toEqual(['offer-3']);
  expect(s.pendingShifts).toHaveLength(1);
});
