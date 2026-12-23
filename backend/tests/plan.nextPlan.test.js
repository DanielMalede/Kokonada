'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// DEC-209 / D-06 / H-01, H-02 over real HTTP, a real Mongo and the real requireToken: "הסט הבא" is the account's
// draft. GET creates it with defaults; PUT needs If-Match on planVersion and refuses an overlap or too many
// styles. The one-shot choices are cleared only by compare-and-clear against the snapshot that started
// playing: a value the user changed since that build stays.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const request = require('supertest');
const { startMongo, buildApp, makeUser } = require('./helpers/setTrackHarness');
const nextPlanRepo = require('../app/repositories/nextPlanRepo');

jest.setTimeout(120000);

let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_plan_next');
  app = buildApp();
});
afterAll(async () => stop());

const body = (over = {}) => ({
  persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [], ...over.persistent },
  oneShot: { styles: null, noLearn: false, ...over.oneShot },
});

describe('NextPlan (H-01, H-02)', () => {
  test('GET creates the draft with defaults on first read', async () => {
    const { auth } = await makeUser();
    const r = await request(app).get('/api/plan/next').set('Authorization', auth);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      planVersion: 0,
      persistent: { setLenMin: 40, dir: 'auto', styles: [], excludeStyles: [] },
      oneShot: { styles: null, noLearn: false },
    });
  });

  test('no token → 401 UNAUTHENTICATED', async () => {
    const r = await request(app).get('/api/plan/next');
    expect(r.status).toBe(401);
    expect(r.body).toEqual({ code: 'UNAUTHENTICATED' });
  });

  test('PUT with the current version bumps it; a stale version is 409 PLAN_VERSION_CONFLICT', async () => {
    const { auth } = await makeUser();
    await request(app).get('/api/plan/next').set('Authorization', auth);
    const ok = await request(app).put('/api/plan/next').set('Authorization', auth).set('If-Match', '0')
      .send(body({ persistent: { dir: 'down', styles: ['jazz'] }, oneShot: { styles: ['rock'], noLearn: true } }));
    expect(ok.status).toBe(200);
    expect(ok.body.planVersion).toBe(1);
    expect(ok.body.persistent.dir).toBe('down');
    expect(ok.body.oneShot).toEqual({ styles: ['rock'], noLearn: true });
    const stale = await request(app).put('/api/plan/next').set('Authorization', auth).set('If-Match', '0').send(body());
    expect(stale.status).toBe(409);
    expect(stale.body).toEqual({ code: 'PLAN_VERSION_CONFLICT' });
    const noHeader = await request(app).put('/api/plan/next').set('Authorization', auth).send(body());
    expect(noHeader.status).toBe(409);
  });

  test('refuses an overlap, too many styles and values outside the vocabularies', async () => {
    const { auth } = await makeUser();
    const put = (b) => request(app).put('/api/plan/next').set('Authorization', auth).set('If-Match', '0').send(b);
    expect((await put(body({ persistent: { styles: ['jazz'], excludeStyles: ['jazz'] } }))).body).toEqual({ code: 'STYLE_OVERLAP' });
    expect((await put(body({ persistent: { excludeStyles: ['rock'] }, oneShot: { styles: ['rock'] } }))).body).toEqual({ code: 'STYLE_OVERLAP' });
    expect((await put(body({ persistent: { styles: ['jazz', 'rock', 'pop', 'folk'] } }))).body).toEqual({ code: 'TOO_MANY_STYLES' });
    expect((await put(body({ persistent: { dir: 'sideways' } }))).status).toBe(400);
    expect((await put(body({ persistent: { setLenMin: 30 } }))).status).toBe(400);
    expect((await put(body({ persistent: { styles: ['polka'] } }))).status).toBe(400);
    expect((await put({ ...body(), heartRate: 80 })).status).toBe(400);
  });
});

describe('one-shot consumption (DEC-209)', () => {
  test('clears exactly the one-shot values the playing snapshot was built from', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, body({ oneShot: { styles: ['rock'], noLearn: true } }));
    const r = await nextPlanRepo.consumeOneShot(userId, { styles: ['rock'], noLearn: true });
    expect(r.consumed).toEqual({ styles: true, noLearn: true });
    const after = await nextPlanRepo.getOrCreate(userId);
    expect(after.oneShot).toEqual({ styles: null, noLearn: false });
    expect(r.planVersion).toBe(after.planVersion);
  });

  test('a value the user changed after the build stays', async () => {
    const { userId } = await makeUser();
    await nextPlanRepo.getOrCreate(userId);
    await nextPlanRepo.put(userId, 0, body({ oneShot: { styles: ['rock'], noLearn: true } }));
    const built = { styles: ['rock'], noLearn: true }; // what the snapshot was built from
    await nextPlanRepo.put(userId, 1, body({ oneShot: { styles: ['jazz'], noLearn: true } })); // edited during the build
    const r = await nextPlanRepo.consumeOneShot(userId, built);
    expect(r.consumed).toEqual({ styles: false, noLearn: true });
    const after = await nextPlanRepo.getOrCreate(userId);
    expect(after.oneShot).toEqual({ styles: ['jazz'], noLearn: false });
  });

  test('nothing to consume when the build had no one-shot values', async () => {
    const { userId } = await makeUser();
    const before = await nextPlanRepo.getOrCreate(userId);
    const r = await nextPlanRepo.consumeOneShot(userId, { styles: null, noLearn: false });
    expect(r.consumed).toEqual({ styles: false, noLearn: false });
    expect(r.planVersion).toBe(before.planVersion);
  });
});
