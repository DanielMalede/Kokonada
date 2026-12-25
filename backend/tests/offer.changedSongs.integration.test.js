'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// BE-869: an accepted offer says whether the songs changed (S-11 with its repeat and H-21, S-13, the row of the trail). The
// production assembly of the offer engine on the real set engine, real Mongo, real consent records; the sockets are captured.

const mockGot = [];
jest.mock('../app/sockets/index', () => ({
  getIo: () => ({ local: { in: () => ({ fetchSockets: async () => [{ data: { wire: 3 }, emit: (event, payload) => mockGot.push({ event, payload }) }] }) } }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const S = require('./helpers/tailSet');
const setEngine = require('../app/services/set/setEngine');
const tailReserve = require('../app/services/set/tailReserve');
const live = require('../app/services/set/liveStore');
const setBus = require('../app/services/set/setBus');
const ConsentRecord = require('../app/models/ConsentRecord');
const MomentRow = require('../app/models/MomentRow');
const { HR_TRIGGER } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const { withdrawConsent, HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);
let stop;
beforeAll(async () => { stop = await startMongo('kokonada_offer_changed_songs'); });
afterAll(async () => { await stop(); });
beforeEach(() => { live._resetMemory(); S.phones(); mockGot.length = 0; process.env.HR_OFFERS_ENABLED = 'true'; runtime.getOfferEngine(); });
afterEach(async () => { await S.drain(); jest.restoreAllMocks(); runtime.shutdownOfferRuntime(); delete process.env.HR_OFFERS_ENABLED; });

const idle = async () => { await runtime.offerRuntimeIdle(); await setEngine._drain(); };
let stamp = 0;
function feed(userId, bpm, n) {
  for (let i = 0; i < n; i += 1) {
    stamp = Math.max(stamp + 1, Date.now());
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId, socketId: 'x', source: 'ble_strap', bpm, sampleAt: new Date(stamp).toISOString(), settled: true });
  }
}
/** A playing set under a grant, with an offer of a livelier rest; `reserve` false: its other songs are still on their way. */
async function offered({ reserve = true } = {}) {
  const { userId } = await makeUser();
  await ConsentRecord.create({ userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date(), dataCategories: ['heart_rate'] });
  const setId = await S.playing(userId);
  await tailReserve._drain();
  if (reserve) await S.reserve(userId, setId);
  else await live.update(setEngine.keyOf.live(userId, setId), (c) => ({ ...c, reserve: 'fetching', noSide: [] }), 3600);
  expect((await setEngine.playback({ userId, payload: { v: 3, setId, state: 'playing' } })).ok).toBe(true);
  await idle();
  feed(userId, 70, HR_TRIGGER.minSamples);
  feed(userId, 70 + HR_TRIGGER.k + 20, 3);
  await idle();
  const offerId = await runtime.getOfferEngine().pendingOfferOf({ userId, setId });
  expect(offerId).toEqual(expect.any(String));
  return { userId, setId, offerId };
}
let key = 0;
const answer = ({ userId, setId, offerId }, over = {}) => { key += 1; return runtime.getOfferEngine().answer({ userId, setId, offerId, accept: true, surface: 'card', idemKey: `k${key}`, ...over }); };
const rows = async (userId) => (await MomentRow.find({ userId, src: 'hr', kind: 'offer_accepted' }).lean()).map((r) => r.changed);
const answered = () => mockGot.filter((g) => g.event === 'offer_answered').map((g) => g.payload.changed);

test('the songs changed: the ack, its repeat from the lock screen, offer_answered and the row say true', async () => {
  const o = await offered();
  expect(await answer(o)).toMatchObject({ ok: true, accept: true, duplicate: false, changed: true });
  await idle();
  expect(await answer(o, { surface: 'lock' })).toMatchObject({ duplicate: true, changed: true });
  expect(answered()).toEqual([true]);
  expect(await rows(o.userId)).toEqual([true]);
});

test('the songs are for now the same: the answer says false, the row says nothing; when the songs land, the row is corrected', async () => {
  const o = await offered({ reserve: false });
  expect(await answer(o)).toMatchObject({ ok: true, accept: true, changed: false });
  await idle();
  expect(answered()).toEqual([false]);
  expect(await rows(o.userId)).toEqual([undefined]);
  await S.reserve(o.userId, o.setId);
  await S.drain();
  expect((await S.state(o.userId, o.setId)).rev).toBe(1);
  expect(await rows(o.userId)).toEqual([true]);
});

test('a declined offer, and one the set did not take, carry no word on the songs', async () => {
  const declined = await answer(await offered(), { accept: false });
  expect(declined).toMatchObject({ ok: true, accept: false });
  expect(declined).not.toHaveProperty('changed');
  const o = await offered();
  await live.del(setEngine.keyOf.livePool(o.userId, o.setId)); // the held songs expired
  const refused = await answer(o);
  expect(refused).toMatchObject({ ok: true, applied: false });
  expect(refused).not.toHaveProperty('changed');
  expect(await rows(o.userId)).toEqual([]);
});

test('the row was written only on a later try: it still says the songs changed', async () => {
  const o = await offered();
  jest.spyOn(MomentRow, 'create').mockRejectedValueOnce(new Error('mongo'));
  expect(await answer(o)).toMatchObject({ changed: true });
  await idle();
  expect(await rows(o.userId)).toEqual([]);
  feed(o.userId, 90, 1);
  await idle();
  expect(await rows(o.userId)).toEqual([true]);
  expect(await answer(o)).toMatchObject({ duplicate: true, changed: true });
});

test('a correction never brings back a row a withdrawal erased', async () => {
  const o = await offered({ reserve: false });
  await answer(o);
  await idle();
  await new Promise((r) => setTimeout(r, 5));
  await withdrawConsent(o.userId, HEALTH_CONSENT_PURPOSE);
  await S.reserve(o.userId, o.setId);
  await S.drain();
  expect(await MomentRow.countDocuments({ userId: o.userId, src: 'hr' })).toBe(0);
});
