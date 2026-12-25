'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// MB-603, UI-883, UI-884 (D-03 kinds hr_live and strap_settled; H-05, H-06): which device a set's heart rate came
// from, and when the strap settled during it. The real offer engine writes through the real momentRepo to a real
// Mongo, under the real consent ledger, and the moments are read over real HTTP. Every trace goes with a withdrawal.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const mongoose = require('mongoose');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { currentGrantId } = require('../app/services/offers');
const setEngine = require('../app/services/set/setEngine');
const momentRepo = require('../app/repositories/momentRepo');
const MomentRow = require('../app/models/MomentRow');
const ConsentRecord = require('../app/models/ConsentRecord');
const { withdrawConsent, HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => { stop = await startMongo('kokonada_moment_hr_source'); app = buildApp(); });
afterAll(async () => stop());

const consentRow = (userId, status, at = new Date()) => ConsentRecord.create({
  userId, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status,
  ...(status === 'granted' ? { grantedAt: at, dataCategories: ['heart_rate'] } : { withdrawnAt: at }),
});
const grant = async (userId, at) => String((await consentRow(userId, 'granted', at))._id);
const tick = () => new Promise((r) => setTimeout(r, 5));

const planOf = (consentGrantId) => ({
  v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: [], excludeStyles: [],
  noLearn: false, fitAskDrawn: false, consentGrantId, lang: 'he', source: { kind: 'next', fromMomentId: null }, builtAt: new Date().toISOString(),
});

function world({ offers = true, repo = momentRepo } = {}) {
  const w = { t: Date.now() };
  const now = () => w.t;
  w.store = createMemoryStore({ now });
  const bus = createMemoryBus();
  w.instance = () => createOfferEngine({
    store: w.store, bus, momentRepo: repo, consent: { currentGrantId }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => offers }, deliverLocal: async () => {}, emitLineShift: () => {}, now,
  });
  w.engine = w.instance();
  w.sample = async (userId, source, settled) => {
    w.t += 1000;
    await w.engine.onHrSample({ userId, source, bpm: 71, sampleAt: new Date(w.t).toISOString(), settled });
  };
  return w;
}

async function playingSet(w, userId, grantId) {
  const setId = new mongoose.Types.ObjectId().toString();
  await momentRepo.createSetMoment({ setId, userId, plan: planOf(grantId), taps: [{ x: 0.1, y: 0.2 }], contextKey: null, provider: 'spotify' });
  await w.engine.onSetPlaying({ userId, setId, plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: grantId, contextKey: null });
  await w.engine.onPlayback({ userId, setId, state: 'playing' });
  return setId;
}

const detail = async (auth, id) => (await request(app).get(`/api/moments/${id}`).set('Authorization', auth)).body;
const listed = async (auth, id) => (await request(app).get('/api/moments').set('Authorization', auth)).body.items.find((m) => m.momentId === id);
const facts = (m) => ({ hrSource: m.hrSource, hrUsed: m.hrUsed });
const NONE = { hrSource: null, hrUsed: false };
const kinds = async (userId) => (await MomentRow.find({ userId })).map((r) => r.kind).sort();

describe('hrSource and hrUsed (H-05, H-06)', () => {
  test.each(['ble_strap', 'health_connect'])('%s: named in the list and the detail, one row however many samples arrive', async (source) => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    for (let i = 0; i < 4; i += 1) await w.sample(userId, source, true);
    expect(facts(await detail(auth, id))).toEqual({ hrSource: source, hrUsed: true });
    expect(facts(await listed(auth, id))).toEqual({ hrSource: source, hrUsed: true });
    expect(await kinds(userId)).toEqual(['hr_live']);
  });

  test('two instances sharing the store write one row', async () => {
    const { userId } = await makeUser();
    const w = world();
    const other = w.instance();
    await playingSet(w, userId, await grant(userId));
    w.t += 1000;
    const s = { userId, source: 'ble_strap', bpm: 70, sampleAt: new Date(w.t).toISOString(), settled: true };
    await Promise.all([w.engine.onHrSample(s), other.onHrSample(s)]);
    expect(await kinds(userId)).toEqual(['hr_live']);
  });

  test('a source that changed during the set: the last one', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', true);
    await tick();
    await w.sample(userId, 'health_connect', true);
    expect(facts(await detail(auth, id))).toEqual({ hrSource: 'health_connect', hrUsed: true });
  });

  test('a set with no sample of its own: null and false, even when one came before it', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const g = await grant(userId);
    await w.sample(userId, 'ble_strap', true); // no set plays
    const id = await playingSet(w, userId, g);
    expect(facts(await detail(auth, id))).toEqual(NONE);
    expect(facts(await listed(auth, id))).toEqual(NONE);
  });

  test('a set built without a grant never records a source, even when a grant is given while it plays', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, null);
    await grant(userId);
    await w.sample(userId, 'ble_strap', false);
    await w.sample(userId, 'ble_strap', true);
    expect(await kinds(userId)).toEqual([]);
    expect(facts(await detail(auth, id))).toEqual(NONE);
  });

  test('ciphertext at rest, 30 days, and in neither the trail nor the set view', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', true);
    const raw = await mongoose.connection.collection('momentrows').findOne({ userId: new mongoose.Types.ObjectId(userId), kind: 'hr_live' });
    expect(typeof raw.source).toBe('string');
    expect(raw.source).not.toContain('strap');
    expect(raw.expiresAt).toBeInstanceOf(Date);
    expect((await detail(auth, id)).trail).toEqual([]);
    expect((await setEngine.getSetView({ userId, setId: id })).shifts).toEqual([]);
  });

  test('another user\'s row under this moment id is never read (owner filter)', async () => {
    const mine = await makeUser();
    const theirs = await makeUser();
    const id = await playingSet(world(), mine.userId, await grant(mine.userId));
    await MomentRow.create({ userId: theirs.userId, momentId: id, src: 'hr', kind: 'hr_live', source: 'ble_strap', atTrack: 0 });
    expect(facts(await detail(mine.auth, id))).toEqual(NONE);
    expect(facts(await listed(mine.auth, id))).toEqual(NONE);
  });

  test('a write that failed is tried again on the next sample', async () => {
    const { userId } = await makeUser();
    let down = true;
    const w = world({ repo: { ...momentRepo, appendRow: async (r) => { if (down) throw new Error('mongo down'); return momentRepo.appendRow(r); } } });
    await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', false);
    await w.sample(userId, 'ble_strap', true);
    expect(await kinds(userId)).toEqual([]);
    down = false;
    await w.sample(userId, 'ble_strap', true);
    expect(await kinds(userId)).toEqual(['hr_live', 'strap_settled']);
  });
});

describe('strap_settled in the trail (UI-883)', () => {
  test('warming and then settling during the set is one row: its kind and time, no value', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', false);
    expect((await detail(auth, id)).trail).toEqual([]);
    await w.sample(userId, 'ble_strap', true);
    await w.sample(userId, 'ble_strap', false); // it slips and settles again: still one row
    await w.sample(userId, 'ble_strap', true);
    expect((await detail(auth, id)).trail).toEqual([
      { src: 'hr', kind: 'strap_settled', d: null, bodyState: null, atTrack: 0, at: expect.any(String) },
    ]);
  });

  test.each([['already settled at its first sample', 'ble_strap', true, true], ['Health Connect', 'health_connect', false, true], ['offers off', 'ble_strap', false, false]])(
    '%s: no row', async (_name, source, first, offers) => {
      const { userId } = await makeUser();
      const w = world({ offers });
      await playingSet(w, userId, await grant(userId));
      await w.sample(userId, source, first);
      await w.sample(userId, source, true);
      expect(await kinds(userId)).toEqual(['hr_live']);
    },
  );
});

describe('a withdrawal takes both away', () => {
  test('the rows go, the answers read null, and the set that keeps playing writes nothing new', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', false);
    await w.sample(userId, 'ble_strap', true);
    expect(await kinds(userId)).toEqual(['hr_live', 'strap_settled']);
    await tick();
    await withdrawConsent(userId, HEALTH_CONSENT_PURPOSE);
    await w.engine.publishConsentWithdrawn({ userId, grantId: null, at: new Date().toISOString() });
    expect(await kinds(userId)).toEqual([]);
    expect(facts(await detail(auth, id))).toEqual(NONE);
    // What was written is a heart-rate trace too: the live state forgets it.
    const st = await w.store.get(userId, id);
    expect([st.hrSources, st.strap]).toEqual([[], null]);
    await tick();
    await grant(userId); // a new grant does not revive the old set
    await w.sample(userId, 'ble_strap', true);
    expect(await kinds(userId)).toEqual([]);
  });

  test('a withdrawal that lands while the row is being written leaves no row', async () => {
    const { userId } = await makeUser();
    let arm = false;
    const w = world({ repo: { ...momentRepo,
      appendRow: async (r) => {
        const out = await momentRepo.appendRow(r);
        if (arm) { arm = false; await consentRow(userId, 'withdrawn'); }
        return out;
      } } });
    await playingSet(w, userId, await grant(userId, new Date(Date.now() - 1000)));
    arm = true;
    await w.sample(userId, 'ble_strap', true);
    expect(arm).toBe(false); // the race really ran
    expect(await kinds(userId)).toEqual([]);
  });

  test('without a current grant nothing is shown, even while an erasure is still owed', async () => {
    const { userId, auth } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId, new Date(Date.now() - 1000)));
    await w.sample(userId, 'ble_strap', false);
    await w.sample(userId, 'ble_strap', true);
    await momentRepo.appendRow({ userId, momentId: id, src: 'user', kind: 'steer', d: 1, atTrack: 1 });
    await consentRow(userId, 'withdrawn');
    expect(await kinds(userId)).toEqual(['hr_live', 'steer', 'strap_settled']); // not erased yet
    const d = await detail(auth, id);
    expect(facts(d)).toEqual(NONE);
    expect(d.trail.map((r) => r.kind)).toEqual(['steer']);
    expect(facts(await listed(auth, id))).toEqual(NONE);
  });

  test('deleting the moment deletes its rows', async () => {
    const { userId } = await makeUser();
    const w = world();
    const id = await playingSet(w, userId, await grant(userId));
    await w.sample(userId, 'ble_strap', true);
    await momentRepo.deleteMoment(userId, id);
    expect(await kinds(userId)).toEqual([]);
  });
});
