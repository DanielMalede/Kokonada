'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// SEC-BP-8 (security review of the joined server at f8a9912): H-05 and H-06 showed a set's heart-rate facts (the
// source, hrUsed, the src:'hr' trail rows) under ANY current grant, not the one the set was built under, and did not
// check again after the read. They now show them only while the set's own grant (plan.consentGrantId) is the current
// one, before and after the read. The same rule H-03 follows (BE-731). Real offer engine, real momentRepo, real Mongo,
// the real consent ledger, over real HTTP.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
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
let app;
beforeAll(async () => { stop = await startMongo('kokonada_sec_moment_hr_grant'); app = buildApp(); });
afterAll(async () => stop());
afterEach(() => jest.restoreAllMocks());

const tick = () => new Promise((r) => setTimeout(r, 5));
const grant = async (userId) => {
  await tick();
  return String((await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate', 'resting_heart_rate'] }))._id);
};
const withdrawRow = async (userId, grantId) => {
  await tick();
  return ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'withdrawn', withdrawnAt: new Date(), withdrawsGrantId: grantId });
};

const planOf = (consentGrantId) => ({
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: false, consentGrantId, lang: 'he', source: { kind: 'next', fromMomentId: null }, builtAt: new Date().toISOString(),
});

// A set built under `grantId` that recorded its heart-rate source (one src:'hr' row), as moment.hrSource does.
async function setWithHrRow(userId, grantId) {
  let t = Date.now();
  const engine = createOfferEngine({
    store: createMemoryStore({ now: () => t }), bus: createMemoryBus(), momentRepo, consent: { currentGrantId }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now: () => t,
  });
  const setId = new mongoose.Types.ObjectId().toString();
  await momentRepo.createSetMoment({ setId, userId, plan: planOf(grantId), taps: [{ x: 0.1, y: 0.2 }], contextKey: null, provider: 'spotify' });
  await engine.onSetPlaying({ userId, setId, plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: grantId, contextKey: null });
  await engine.onPlayback({ userId, setId, state: 'playing' });
  t += 1000;
  await engine.onHrSample({ userId, source: 'ble_strap', bpm: 71, sampleAt: new Date(t).toISOString(), settled: true });
  // The sample wrote the set's `hr_live` row, which H-06 never lists in its trail (momentRepo.rowsOf leaves it out: it is
  // what hrSource is read from, not a change; MB-603). The control and the "no heart-rate trail" cases below need a row
  // the trail CAN show, so the fixture also records a real change row of the heart-rate source (the strap passing its
  // warm-up, `strap_settled`), the kind H-06 lists. Without it hrRows was 0 under the set's own grant too, and every
  // "hrRows: 0" below proved nothing (RA r22: the control read 0 where the database held one row).
  await momentRepo.appendRow({ userId, momentId: setId, src: 'hr', kind: 'strap_settled', atTrack: 0, at: new Date(t), key: 'strap_settled' });
  expect(await MomentRow.countDocuments({ userId, src: 'hr', kind: 'hr_live' })).toBe(1);
  expect(await MomentRow.countDocuments({ userId, src: 'hr', kind: 'strap_settled' })).toBe(1);
  return setId;
}

const detail = async (auth, id) => (await request(app).get(`/api/moments/${id}`).set('Authorization', auth)).body;
const listed = async (auth, id) => (await request(app).get('/api/moments').set('Authorization', auth)).body.items.find((m) => m.momentId === id);
const hrOf = (m) => ({ hrSource: m.hrSource, hrUsed: m.hrUsed, hrRows: (m.trail ?? []).filter((r) => r.src === 'hr').length });

test('the control: under the set\'s own grant the facts are shown (the test is not vacuous)', async () => {
  const { userId, auth } = await makeUser();
  const id = await setWithHrRow(userId, await grant(userId));
  expect(hrOf(await detail(auth, id))).toEqual({ hrSource: 'ble_strap', hrUsed: true, hrRows: 1 });
  expect(hrOf(await listed(auth, id))).toEqual(expect.objectContaining({ hrSource: 'ble_strap', hrUsed: true }));
});

test('a newer grant is current, not the set\'s own: no source, no hrUsed, no heart-rate trail', async () => {
  const { userId, auth } = await makeUser();
  const id = await setWithHrRow(userId, await grant(userId));
  await grant(userId); // agreed again (a new grant row): the set's grant is no longer the current one
  expect(hrOf(await detail(auth, id))).toEqual({ hrSource: null, hrUsed: false, hrRows: 0 });
  expect(hrOf(await listed(auth, id))).toEqual(expect.objectContaining({ hrSource: null, hrUsed: false }));
});

test('H-06: a withdrawal that lands while the read is held shows nothing of the heart rate', async () => {
  const { userId, auth } = await makeUser();
  const g = await grant(userId);
  const id = await setWithHrRow(userId, g);
  const rowsOf = momentRepo.rowsOf.bind(momentRepo);
  jest.spyOn(momentRepo, 'rowsOf').mockImplementation(async (...a) => { const rows = await rowsOf(...a); await withdrawRow(userId, g); return rows; });
  expect(hrOf(await detail(auth, id))).toEqual({ hrSource: null, hrUsed: false, hrRows: 0 });
});

test('H-05: a withdrawal that lands while the read is held shows no source', async () => {
  const { userId, auth } = await makeUser();
  const g = await grant(userId);
  const id = await setWithHrRow(userId, g);
  const hrSourcesOf = momentRepo.hrSourcesOf.bind(momentRepo);
  jest.spyOn(momentRepo, 'hrSourcesOf').mockImplementation(async (...a) => { const s = await hrSourcesOf(...a); await withdrawRow(userId, g); return s; });
  expect(hrOf(await listed(auth, id))).toEqual(expect.objectContaining({ hrSource: null, hrUsed: false }));
});
