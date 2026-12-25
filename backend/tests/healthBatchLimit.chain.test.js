'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-857 (W-4), through the real assembled app: the first Health Connect upload is 22 to 260 requests back to back, and the
// general limit (100 in 15 minutes for one address, all of /api/) then refused every other call of the phone, the token
// refresh included. The upload has its own budget per account; a request with no valid access token still meets the address's
// limit. The general limit of a signed-in call is signedInLimit.chain.test.js (BE-859). Every case has an address of its own, since the limits live as long as this file does.

const request = require('supertest');
const jwt = require('jsonwebtoken');

jest.mock('../app/config/db', () => jest.fn().mockResolvedValue(undefined));
jest.mock('../app/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined), getRedis: jest.fn(() => null), createConnection: jest.fn(),
}));
jest.mock('../app/workers', () => ({ startInProcessWorkers: jest.fn(() => []) }));
jest.mock('../app/config/sentry', () => ({
  initSentry: jest.fn(), captureException: jest.fn(), sentryErrorHandler: (err, req, res, next) => next(err),
}));
jest.mock('../app/utils/tokenDenylist', () => ({ isRevoked: jest.fn().mockResolvedValue(false), revoke: jest.fn().mockResolvedValue(true) }));
jest.mock('../app/models/User', () => ({
  findById: jest.fn((id) => ({ select: jest.fn().mockResolvedValue({ _id: id, deletedAt: null, email: 'u@example.com' }) })),
  findOne: jest.fn().mockResolvedValue(null),
}));
// No grant: the gate behind the sign-in answers 403, so a 403 here is a request that passed the limits and the sign-in.
jest.mock('../app/services/privacy/consent', () => ({
  ...jest.requireActual('../app/services/privacy/consent'), getConsentStatus: jest.fn().mockResolvedValue({ granted: false }),
}));

const { app } = require('../app/index');
const { signTyped } = require('../app/services/auth/typedTokens');
const { isRevoked } = require('../app/utils/tokenDenylist');

const BATCH = '/api/integrations/health/batch';
const PER_ACCOUNT = 300; // docs/contracts/parameters.md P-37
const GENERAL = 100;
const SIGNED_IN = 300; // P-38
const access = (userId) => signTyped('access', { userId, ep: 0, did: null }, 900);

let server;
beforeAll((done) => { server = app.listen(0, '127.0.0.1', done); });
afterAll((done) => { server.close(done); });

const call = (method, path, ip, token) => {
  const r = request(server)[method](path).set('X-Forwarded-For', ip);
  return token ? r.set('Authorization', `Bearer ${token}`) : r;
};
const batch = (ip, token) => call('post', BATCH, ip, token).send({ platform: 'health_connect', samples: [] });
async function statuses(n, send) {
  const seen = {};
  for (let i = 0; i < n; i += 1) {
    const { status } = await send(i); // eslint-disable-line no-await-in-loop -- back to back, as the phone sends
    seen[status] = (seen[status] || 0) + 1;
  }
  return seen;
}

test('the upload of a month leaves the phone\'s other calls alone', async () => {
  const ip = '203.0.113.1';
  const token = access('user-1');
  expect(await statuses(130, () => batch(ip, token))).toEqual({ 403: 130 }); // one sample every 10 s: 130 requests
  expect((await call('get', '/api/auth/me', ip, token)).status).toBe(200);
  expect((await call('post', '/api/auth/refresh', ip).send({})).status).not.toBe(429);
}, 60_000);

test('with no valid access token the address\'s 100 counts, in one budget with every other unsigned call of the address', async () => {
  const ip = '203.0.113.2';
  const bad = [
    null, 'not-a-token',
    jwt.sign({ userId: 'user-1', typ: 'access' }, 'another-secret', { expiresIn: 900 }),
    jwt.sign({ userId: 'user-1', typ: 'access' }, process.env.JWT_SECRET, { expiresIn: -1 }),
    signTyped('offer', { userId: 'user-1', sid: 's' }, 900),
  ];
  expect(await statuses(GENERAL, (i) => batch(ip, bad[i % bad.length]))).toEqual({ 401: GENERAL });
  expect((await batch(ip, null)).status).toBe(429);
  expect((await call('get', '/api/auth/me', ip)).status).toBe(429);
  expect((await call('get', '/api/auth/me', ip, access('user-1'))).status).toBe(200); // signed in: its own budget (BE-859)
}, 60_000);

test('only the upload itself is outside: another method on the path counts with the account\'s other calls', async () => {
  const ip = '203.0.113.3';
  const token = access('user-2');
  await statuses(SIGNED_IN, () => call('get', BATCH, ip, token));
  expect((await call('get', '/api/auth/me', ip, token)).status).toBe(429);
  expect((await batch(ip, token)).status).toBe(403);
}, 60_000);

test('the ceiling is the account\'s, whatever the address: 429 with the wait, and only for the upload', async () => {
  const token = access('user-3');
  expect(await statuses(PER_ACCOUNT, (i) => batch(`198.51.100.${i % 200}`, token))).toEqual({ 403: PER_ACCOUNT });
  const refused = await batch('198.51.100.250', token);
  expect(refused.status).toBe(429);
  expect(refused.body).toEqual({ error: expect.any(String), code: 'RATE_LIMITED', retryAfterSec: expect.any(Number) });
  expect(refused.body.retryAfterSec).toBeGreaterThan(0);
  expect(refused.body.retryAfterSec).toBeLessThanOrEqual(900);
  expect(refused.headers['retry-after']).toBe(String(refused.body.retryAfterSec));
  expect((await batch('198.51.100.250', access('user-4'))).status).toBe(403); // another account at the same address
  expect((await call('get', '/api/auth/me', '198.51.100.250', token)).status).toBe(200);
}, 60_000);

test('a revoked session is still refused by the sign-in, and its tries are counted too', async () => {
  const token = access('user-5');
  isRevoked.mockResolvedValue(true);
  try {
    expect(await statuses(PER_ACCOUNT, () => batch('203.0.113.5', token))).toEqual({ 401: PER_ACCOUNT });
    expect((await batch('203.0.113.5', token)).status).toBe(429);
  } finally { isRevoked.mockResolvedValue(false); }
}, 60_000);
