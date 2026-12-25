'use strict';
process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
delete process.env.REDIS_URL;

// SEC-BP-2 (security review of the joined server at f8a9912): POST /api/consent recorded a grant at version 2 when the
// client sent no clientVersion, and with any dataCategories, so an older client (or a stolen access token) posting
// { purpose } made the person a current version-2 grantor who never saw the version-2 text. The door now records a
// grant only from a client built against this version that names exactly this version's categories; anything else
// gets the answer an outdated app already handles (409 stale_client) and writes no row. The live phone sends both
// (mobile consentApi.ts grantConsent: clientVersion CONSENT_SCREEN_VERSION, dataCategories CONSENT_DATA_CATEGORIES).
// Real Mongo, the real router, auth and consent service.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => { throw new Error('no redis'); } }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const express = require('express');
const request = require('supertest');
const { startMongo, makeUser } = require('./helpers/setTrackHarness');
const ConsentRecord = require('../app/models/ConsentRecord');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION, CONSENT_DATA_CATEGORIES } = require('../app/services/privacy/consentState');

jest.setTimeout(120000);
let stop;
let app;
beforeAll(async () => {
  stop = await startMongo('kokonada_sec_grant_door');
  app = express();
  app.use(express.json());
  app.use('/api/consent', require('../app/routes/consent'));
});
afterAll(async () => { await stop(); });
beforeEach(() => ConsentRecord.deleteMany({}));

// What the live phone sends.
const PHONE = { purpose: HEALTH_CONSENT_PURPOSE, dataCategories: [...CONSENT_DATA_CATEGORIES], clientVersion: CURRENT_CONSENT_VERSION };

test('the live phone\'s grant is recorded at this version, with this version\'s categories', async () => {
  const { userId, auth } = await makeUser();
  const res = await request(app).post('/api/consent').set('Authorization', auth).send({ ...PHONE, dataCategories: [...CONSENT_DATA_CATEGORIES].reverse() });
  expect(res.status).toBe(201);
  const rows = await ConsentRecord.find({ userId }).lean();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toEqual(expect.objectContaining({ status: 'granted', consentVersion: CURRENT_CONSENT_VERSION }));
});

test.each([
  ['no clientVersion (an older client, or a bare { purpose })', { clientVersion: undefined }],
  ['no clientVersion and no categories', { clientVersion: undefined, dataCategories: undefined }],
  ['the right version, a wider list (hrv)', { dataCategories: ['heart_rate', 'resting_heart_rate', 'hrv'] }],
  ['the right version, a narrower list', { dataCategories: ['heart_rate'] }],
  ['the right version, no categories', { dataCategories: undefined }],
  ['the right version, categories not a list', { dataCategories: 'heart_rate,resting_heart_rate' }],
  ['the right version, a repeated category', { dataCategories: ['heart_rate', 'heart_rate'] }],
  ['the old version', { clientVersion: CURRENT_CONSENT_VERSION - 1 }],
])('%s: 409 stale_client and no row', async (_name, over) => {
  const { userId, auth } = await makeUser();
  const body = { ...PHONE, ...over };
  for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
  const res = await request(app).post('/api/consent').set('Authorization', auth).send(body);
  expect(res.status).toBe(409);
  expect(res.body).toEqual({ error: 'stale_client', currentVersion: CURRENT_CONSENT_VERSION });
  expect(await ConsentRecord.countDocuments({ userId })).toBe(0);
});
