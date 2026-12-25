'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// SEC-BP-9 (security review of the joined server at f8a9912): the offer engine's writeRow ignored momentRepo.appendRow's
// { ok: false } answer (the repository refuses a row for a moment it cannot find, or an src:'hr' row once the grant is
// gone) and reported the row as written. The heart-rate source then stayed claimed with no row, so the set never
// recorded where its heart rate came from. A refused row now counts as not written: the claim is let go and the next
// sample writes it. Real offer engine, real momentRepo, real Mongo, real consent ledger.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { currentGrantId } = require('../app/services/offers');
const momentRepo = require('../app/repositories/momentRepo');
const MomentRow = require('../app/models/MomentRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_sec_refused_hr_row'); });
afterAll(async () => stop());
afterEach(() => jest.restoreAllMocks());

const planOf = (consentGrantId) => ({
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: false, consentGrantId, lang: 'he', source: { kind: 'next', fromMomentId: null }, builtAt: new Date().toISOString(),
});

test('a row the repository refused is not counted as written: the source is not left claimed, the next sample writes it', async () => {
  const { userId } = await makeUser();
  const grantId = String((await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate', 'resting_heart_rate'] }))._id);
  let t = Date.now();
  const engine = createOfferEngine({
    store: createMemoryStore({ now: () => t }), bus: createMemoryBus(), momentRepo, consent: { currentGrantId }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now: () => t,
  });
  const setId = new mongoose.Types.ObjectId().toString();
  await momentRepo.createSetMoment({ setId, userId, plan: planOf(grantId), taps: [{ x: 0.1, y: 0.2 }], contextKey: null, provider: 'spotify' });
  await engine.onSetPlaying({ userId, setId, plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: grantId, contextKey: null });
  await engine.onPlayback({ userId, setId, state: 'playing' });
  const sample = async () => { t += 1000; await engine.onHrSample({ userId, source: 'ble_strap', bpm: 71, sampleAt: new Date(t).toISOString(), settled: true }); };

  // The repository's own refusal shape (momentRepo.appendRow), once.
  const appendRow = jest.spyOn(momentRepo, 'appendRow').mockResolvedValueOnce({ ok: false, code: 'NOT_FOUND' });
  await sample();
  expect(appendRow).toHaveBeenCalledTimes(1);
  expect(await MomentRow.countDocuments({ userId, src: 'hr' })).toBe(0);

  await sample();
  expect(await MomentRow.find({ userId, src: 'hr' }).distinct('kind')).toEqual(['hr_live']);
});
