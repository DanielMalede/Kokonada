'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

// MB-601 (H-26 `baseline`): the live heart rate against the person's own resting baseline. The baseline exists only with
// readings on enough different days, from Health Connect only (DEC-211), and never as a general value presented as
// theirs. Real Mongo and real encrypted fields for the read; the real engine and controller for the answer.

const mockCapture = jest.fn();
jest.mock('../app/config/sentry', () => ({ captureException: (...a) => mockCapture(...a) }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const VitalSample = require('../app/models/VitalSample');
const audit = require('../app/utils/biometricAudit');
const { restingBaselineFor, RESTING_LOOKBACK_DAYS, BASELINE_MIN_DAYS } = require('../app/services/offers/restingHr');
const { baselineCompareOf } = require('../app/services/body/bodyState');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const runtime = require('../app/services/offers');
const { getPulseState } = require('../app/controllers/pulseController');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_pulse_baseline' });
});
afterAll(async () => { runtime.shutdownOfferRuntime(); await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => { await VitalSample.deleteMany({}); mockCapture.mockClear(); });

const NOW = Date.parse('2026-12-17T10:00:00.000Z');
const uid = () => new mongoose.Types.ObjectId();
const vital = (userId, source, value, daysAgo) => new VitalSample({
  userId, metric: 'restingHeartRate', source, value, recordedAt: new Date(NOW - daysAgo * 86400_000),
}).save();
const days = async (userId, n, value = 60, source = 'health_connect') => { for (let i = 1; i <= n; i += 1) await vital(userId, source, value, i); };

describe('restingBaselineFor', () => {
  test('one day short of enough is null; enough days answer the median and the count of days', async () => {
    const u = uid();
    await days(u, BASELINE_MIN_DAYS - 1);
    expect(await restingBaselineFor(u, { now: NOW })).toBeNull();
    await vital(u, 'health_connect', 90, BASELINE_MIN_DAYS); // one odd day does not move a median
    expect(await restingBaselineFor(u, { now: NOW })).toEqual({ bpm: 60, days: BASELINE_MIN_DAYS });
  });

  test('many readings on one day are one day', async () => {
    const u = uid();
    for (let i = 0; i < 20; i += 1) await vital(u, 'health_connect', 60, 1 + i / 1000);
    expect(await restingBaselineFor(u, { now: NOW })).toBeNull();
  });

  test('Garmin, another user, and readings past the window never count', async () => {
    const u = uid();
    await days(u, BASELINE_MIN_DAYS - 1);
    await days(u, 10, 45, 'garmin');
    await days(uid(), 10, 80);
    await vital(u, 'health_connect', 60, RESTING_LOOKBACK_DAYS + 1);
    expect(await restingBaselineFor(u, { now: NOW })).toBeNull();
  });

  test('one audit record per read, with a count and no value', async () => {
    const u = uid();
    await days(u, 6, 57);
    const spy = jest.spyOn(audit, 'logBiometricAccess').mockImplementation(() => ({}));
    await restingBaselineFor(u, { now: NOW });
    expect(spy.mock.calls).toEqual([[u, 'pulse.restingBaseline', { count: 6 }]]);
    spy.mockRestore();
  });
});

test.each([[54, 'below'], [55, 'near'], [85, 'near'], [86, 'slightly_above'], [105, 'slightly_above'], [106, 'above']])(
  'against a baseline of 60, %i is %s', (bpm, word) => expect(baselineCompareOf({ bpm, baselineBpm: 60 })).toBe(word),
);
test('no baseline or no plausible rate: no word, never a comparison with a default', () => {
  for (const a of [{ bpm: 70, baselineBpm: null }, { bpm: 70 }, { bpm: 0, baselineBpm: 60 }, {}]) expect(baselineCompareOf(a)).toBeNull();
});

describe('GET /api/pulse/state', () => {
  function world(baseline = { bpm: 58, days: 9 }) {
    const w = { t: NOW, grant: 'g1', reads: 0, user: String(uid()) };
    w.store = createMemoryStore({ now: () => w.t });
    const bus = createMemoryBus();
    w.make = () => createOfferEngine({
      store: w.store, bus, momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
      consent: { currentGrantId: async () => w.grant }, restingBpm: async () => 60,
      restingBaseline: async () => { w.reads += 1; if (baseline instanceof Error) throw baseline; return baseline; },
      flags: { hrOffersEnabled: () => false }, deliverLocal: async () => {}, emitLineShift: () => {}, now: () => w.t,
    });
    w.ask = async (engine) => {
      runtime.useOfferEngine(engine);
      const res = { json: jest.fn() };
      const next = jest.fn();
      await getPulseState({ user: { _id: w.user } }, res, next);
      expect(next).not.toHaveBeenCalled();
      return res.json.mock.calls[0][0];
    };
    w.feed = async (engine, bpm) => {
      w.t += 1000;
      await engine.onHrSample({ userId: w.user, source: 'ble_strap', bpm, sampleAt: new Date(w.t).toISOString(), settled: true });
    };
    return w;
  }

  test('between sets the held sample gives the word; the live rate itself is on no wire', async () => {
    const w = world();
    const e = w.make();
    await w.feed(e, 97);
    const body = await w.ask(e);
    expect(body.baseline).toEqual({ bpm: 58, days: 9, compare: 'slightly_above' });
    expect(Object.values(body.baseline)).not.toContain(97);
    expect(Object.values(body.body)).not.toContain(97);
  });

  test('during a set another instance answers the same word; the shared sample holds the word and no number', async () => {
    const w = world();
    const a = w.make();
    await a.onSetPlaying({ userId: w.user, setId: 's1', plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: 'g1' });
    await w.feed(a, 97);
    expect((await w.ask(w.make())).baseline).toEqual({ bpm: 58, days: 9, compare: 'slightly_above' });
    const shared = await w.store.getSample(w.user, 's1');
    expect(shared.baselineCompare).toBe('slightly_above');
    expect(Object.values(shared).some((v) => typeof v === 'number')).toBe(false);
  });

  test('no fresh sample: the baseline stands and the word is null', async () => {
    const w = world();
    const e = w.make();
    await w.feed(e, 97);
    w.t += 60_000;
    expect((await w.ask(e)).baseline).toEqual({ bpm: 58, days: 9, compare: null });
  });

  test('not enough readings: null, although the body word (against a general range) still answers', async () => {
    const w = world(null);
    const e = w.make();
    await w.feed(e, 97);
    const body = await w.ask(e);
    expect(body.baseline).toBeNull();
    expect(body.body.bodyState).toBe('brisk');
  });

  test('no current grant: null, and the health store is not read', async () => {
    const w = world();
    w.grant = null;
    expect((await w.ask(w.make())).baseline).toBeNull();
    expect(w.reads).toBe(0);
  });

  test('a withdrawal drops the held baseline', async () => {
    const w = world();
    const e = w.make();
    await w.feed(e, 97);
    expect((await w.ask(e)).baseline).not.toBeNull();
    w.grant = null;
    await e.publishConsentWithdrawn({ userId: w.user, grantId: 'g1', at: null });
    expect(e.heldVitals(w.user)).toBe(false);
    expect((await w.ask(e)).baseline).toBeNull();
  });

  test('a withdrawal that lands during the baseline read answers null', async () => {
    const w = world();
    let e;
    const store = w.store;
    const bus = createMemoryBus();
    e = createOfferEngine({
      store, bus, momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
      consent: { currentGrantId: async () => 'g1' }, restingBpm: async () => 60,
      restingBaseline: async () => { await e.publishConsentWithdrawn({ userId: w.user, grantId: 'g1', at: null }); return { bpm: 58, days: 9 }; },
      flags: { hrOffersEnabled: () => false }, deliverLocal: async () => {}, emitLineShift: () => {}, now: () => w.t,
    });
    expect((await w.ask(e)).baseline).toBeNull();
  });

  test('a failed baseline read costs the baseline only, and is reported without the user', async () => {
    const w = world(new Error('mongo down'));
    const e = w.make();
    await w.feed(e, 97);
    const body = await w.ask(e);
    expect(body.baseline).toBeNull();
    expect(body.body.bodyState).toBe('brisk');
    expect(mockCapture).toHaveBeenCalled();
    expect(JSON.stringify(mockCapture.mock.calls)).not.toContain(w.user);
  });
});
