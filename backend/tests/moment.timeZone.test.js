'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// MB-552, MB-602 (D-01 tz; S-01, H-04, H-05, H-06): the zone the phone was in when a moment was made, so the phone can
// say "home time" away from home. A zone name only; anything else becomes null and never stops a set. Real Mongo, HTTP.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const engine = require('../app/services/set/setEngine');
const live = require('../app/services/set/liveStore');
const Moment = require('../app/models/Moment');
const { zoneOf } = require('../app/utils/timeZone');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => { stop = await startMongo('kokonada_moment_tz'); app = buildApp(); });
afterAll(async () => stop());
beforeEach(() => live._resetMemory());

const deps = { resolveProvider: async () => 'spotify', rng: () => 0.99 };
let req = 0;
async function playedSet(userId, extra, from = { kind: 'next', planVersion: 0 }) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from, taps: [{ x: 0, y: 0 }], contextKey: null, lang: 'he', ...extra }, deps });
  expect(s).toMatchObject({ ok: true });
  expect((await engine.playing({ userId, payload: { v: 3, setId: s.setId } })).ok).toBe(true);
  await engine.end({ userId, payload: { v: 3, setId: s.setId, reason: 'completed' } });
  return s.setId;
}
const get = async (auth, path) => (await request(app).get(`/api/moments${path}`).set('Authorization', auth)).body;

test.each(['Asia/Jerusalem', 'America/Argentina/Buenos_Aires', 'UTC', 'Etc/GMT+3'])('zoneOf keeps %s', (z) => expect(zoneOf(z)).toBe(z));
test.each([['+03:00'], ['Asia/Nowhere'], ['my private words'], ['31.77,35.21'], [''], ['A'.repeat(70)], [null], [undefined], [180], [{}], [['UTC']]])(
  'zoneOf drops %p', (z) => expect(zoneOf(z)).toBeNull(),
);

describe('a set (S-01)', () => {
  test('its zone is stored encrypted and answered by the list and the detail', async () => {
    const { userId, auth } = await makeUser();
    const id = await playedSet(userId, { tz: 'Asia/Jerusalem' });
    expect((await get(auth, `/${id}`)).tz).toBe('Asia/Jerusalem');
    expect((await get(auth, '')).items[0].tz).toBe('Asia/Jerusalem');
    const raw = await mongoose.connection.collection('moments').findOne({ _id: new mongoose.Types.ObjectId(id) });
    expect(typeof raw.tz).toBe('string');
    expect(raw.tz).not.toContain('Jerusalem');
  });

  test('an older phone sends none, and a value that is no zone never stops the set: null', async () => {
    const { userId, auth } = await makeUser();
    for (const extra of [{}, { tz: 'my private words' }, { tz: { toString: 1 } }]) {
      const id = await playedSet(userId, extra);
      expect((await get(auth, `/${id}`)).tz).toBeNull();
    }
  });

  test('a repeat takes the zone of its own start, never the old moment\'s', async () => {
    const { userId, auth } = await makeUser();
    const first = await playedSet(userId, { tz: 'Asia/Jerusalem' });
    const again = await playedSet(userId, { tz: 'Europe/Paris' }, { kind: 'repeat', momentId: first });
    expect((await get(auth, `/${again}`)).tz).toBe('Europe/Paris');
    const silent = await playedSet(userId, {}, { kind: 'repeat', momentId: first });
    expect((await get(auth, `/${silent}`)).tz).toBeNull();
  });
});

test('a note (H-04) keeps its zone; an unknown value is null and the note is saved', async () => {
  const { auth } = await makeUser();
  const post = async (tz) => {
    const r = await request(app).post('/api/moments').set('Authorization', auth)
      .send({ clientId: crypto.randomUUID(), clientAt: new Date().toISOString(), taps: [{ x: 0, y: 0 }], contextKey: null, tz });
    expect(r.status).toBe(201);
    return (await get(auth, `/${r.body.momentId}`)).tz;
  };
  expect(await post('Asia/Tokyo')).toBe('Asia/Tokyo');
  expect(await post('not a zone')).toBeNull();
  expect(await post(undefined)).toBeNull();
});

test('the schema itself refuses a value that is not a zone; a moment stored before the field reads null', async () => {
  const { userId, auth } = await makeUser();
  const base = { userId, kind: 'note', status: 'ended', taps: [{ x: 0, y: 0 }] };
  await expect(Moment.create({ ...base, tz: 'my private words' })).rejects.toThrow();
  const m = await Moment.create(base);
  await mongoose.connection.collection('moments').updateOne({ _id: m._id }, { $unset: { tz: '' } });
  expect((await get(auth, `/${m._id}`)).tz).toBeNull();
});
