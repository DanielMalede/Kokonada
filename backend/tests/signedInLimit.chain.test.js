'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-859, through the real assembled app: a busy quarter of an hour of one phone is about 75 requests, so two phones behind one
// address passed the 100 an address had for everyone. A call with a valid access token now counts for its account (300), under
// a ceiling for the address (1,000). Every other call stays in the address's 100, and so do the sign-in, refresh, code,
// export and deletion routes even with a valid token. Every case has an address of its own: the limits live as long as this
// file does. The numbers are docs/contracts/parameters.md P-38, written out.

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

// The withdrawal's own effect is proven in withdraw.grantBinding.test.js; here it is whether the call gets through.
jest.mock('../app/services/privacy/consent', () => ({
  ...jest.requireActual('../app/services/privacy/consent'),
  withdrawConsent: jest.fn().mockResolvedValue({}), getConsentStatus: jest.fn().mockResolvedValue({ granted: false }),
}));

const { app } = require('../app/index');
const { signTyped } = require('../app/services/auth/typedTokens');
const { isRevoked } = require('../app/utils/tokenDenylist');

const PER_ADDRESS_UNSIGNED = 100;
const PER_ACCOUNT = 300;
const PER_ADDRESS = 1000;
const ME = '/api/auth/me';
const NOWHERE = '/api/no-such-route'; // answered 404 by the app itself: what is counted here is the limit alone
const access = (userId) => signTyped('access', { userId, ep: 0, did: null }, 900);

let server;
beforeAll((done) => { server = app.listen(0, '127.0.0.1', done); });
afterAll((done) => { server.close(done); });

const call = (method, path, ip, token) => {
  const r = request(server)[method](path).set('X-Forwarded-For', ip);
  return token ? r.set('Authorization', `Bearer ${token}`) : r;
};
async function statuses(n, send) {
  const seen = {};
  for (let i = 0; i < n; i += 1) {
    const { status } = await send(i); // eslint-disable-line no-await-in-loop -- in order: the count is what is measured
    seen[status] = (seen[status] || 0) + 1;
  }
  return seen;
}

test('two busy phones behind one address: 150 calls each go through, and a call with no token there still does', async () => {
  const ip = '203.0.113.21';
  const phones = [access('two-a'), access('two-b')];
  expect(await statuses(300, (i) => call('get', ME, ip, phones[i % 2]))).toEqual({ 200: 300 });
  expect((await call('get', ME, ip)).status).toBe(401);
}, 60_000);

test('one account has 300, whatever the address: then 429 with the wait, for that account alone', async () => {
  const token = access('one-a');
  expect(await statuses(PER_ACCOUNT, (i) => call('get', ME, `198.51.100.${i % 200}`, token))).toEqual({ 200: PER_ACCOUNT });
  const refused = await call('get', ME, '198.51.100.250', token);
  expect(refused.status).toBe(429);
  expect(refused.body).toEqual({ error: expect.any(String), code: 'RATE_LIMITED', retryAfterSec: expect.any(Number) });
  expect(refused.body.retryAfterSec).toBeGreaterThan(0);
  expect(refused.body.retryAfterSec).toBeLessThanOrEqual(900);
  expect(refused.headers['retry-after']).toBe(String(refused.body.retryAfterSec));
  expect((await call('get', ME, '198.51.100.250', access('one-b'))).status).toBe(200);
}, 60_000);

test('an address has 1,000 over all its signed-in calls, however many accounts are behind it', async () => {
  const ip = '203.0.113.22';
  const tokens = Array.from({ length: 10 }, (_, i) => access(`many-${i}`));
  expect(await statuses(PER_ADDRESS, (i) => call('get', NOWHERE, ip, tokens[i % 10]))).toEqual({ 404: PER_ADDRESS });
  expect((await call('get', ME, ip, access('many-new'))).status).toBe(429);
  expect((await call('get', ME, '203.0.113.23', access('many-new'))).status).toBe(200);
}, 120_000);

test('no token, a forged one, an ended one and one of another type stay in the address\'s 100, and a signed-in call does not', async () => {
  const ip = '203.0.113.24';
  const bad = [
    null, 'not-a-token',
    jwt.sign({ userId: 'user-1', typ: 'access' }, 'another-secret', { expiresIn: 900 }),
    jwt.sign({ userId: 'user-1', typ: 'access' }, process.env.JWT_SECRET, { expiresIn: -1 }),
    signTyped('offer', { userId: 'user-1', sid: 's' }, 900),
  ];
  expect(await statuses(PER_ADDRESS_UNSIGNED, (i) => call('get', NOWHERE, ip, bad[i % bad.length]))).toEqual({ 404: PER_ADDRESS_UNSIGNED });
  for (const token of bad) expect((await call('get', NOWHERE, ip, token)).status).toBe(429); // eslint-disable-line no-await-in-loop
  expect((await call('get', ME, ip, access('user-1'))).status).toBe(200);
}, 60_000);

test.each([
  ['as written', 25, (p) => p],
  ['in capitals, which the router takes as the same route', 26, (p) => p.toUpperCase()],
  ['with a slash at the end, which the router takes as the same route', 27, (p) => `${p}/`],
])('a valid token widens no sign-in, refresh, code, export or deletion route: %s', async (_name, host, as) => {
  const ip = `203.0.113.${host}`;
  // Each account sends far fewer than its 300: only the address's 100 can refuse here.
  const strict = [
    ['post', '/api/auth/login'], ['post', '/api/auth/google'], ['post', '/api/auth/refresh'], ['post', '/api/auth/logout'],
    ['post', '/api/auth/step-up/code'], ['post', '/api/auth/step-up/verify'], ['post', '/api/auth/erase-token'],
    ['post', '/api/auth/password/change'], ['post', '/api/auth/email/change/request'], ['post', '/api/auth/sessions/revoke-others'],
    ['get', '/api/auth/account/export'], ['delete', '/api/auth/account'], ['post', ME],
  ];
  const token = (i) => access(`strict-${host}-${i % 5}`);
  await statuses(PER_ADDRESS_UNSIGNED, (i) => call('get', as('/api/auth/account/deletion-status'), ip, token(i)));
  for (const [method, path] of strict) expect([path, (await call(method, as(path), ip, token(0)).send({})).status]).toEqual([path, 429]); // eslint-disable-line no-await-in-loop
  expect((await call('get', as(ME), ip, token(0))).status).toBe(200); // the one route under /api/auth that is a plain read
}, 60_000);

test('the health upload in capitals or with a slash at the end is still the upload: its own budget, not the general one', async () => {
  const token = access('upload-a');
  const batch = (path) => call('post', path, '203.0.113.28', token).send({ platform: 'health_connect', samples: [] });
  const ways = ['/api/integrations/health/batch', '/api/integrations/health/batch/', '/API/Integrations/Health/Batch'];
  await statuses(PER_ACCOUNT, (i) => batch(ways[i % 3]));
  for (const way of ways) expect((await batch(way)).status).toBe(429); // eslint-disable-line no-await-in-loop
  expect((await call('get', ME, '203.0.113.28', token)).status).toBe(200);
}, 60_000);

// BE-874 (SEC-BP-20): a stolen access token spends the account's 300 from anywhere, and until it ends the owner's withdrawal
// answered 429. What a person must always be able to do has a budget of its own, for the account AT its address.
describe('a stolen token cannot stop the owner', () => {
  const PURPOSE = 'health_biometric_processing';
  const THIEF = '192.0.2.66';
  const withdraw = (ip, token) => call('post', '/api/consent/withdraw', ip, token).send({ purpose: PURPOSE });

  test('with the account\'s 300 spent, a withdrawal still answers 200 and a deletion still goes through; other calls wait', async () => {
    const token = access('owner-a');
    expect(await statuses(PER_ACCOUNT, () => call('get', NOWHERE, THIEF, token))).toEqual({ 404: PER_ACCOUNT });
    const home = '203.0.113.41';
    expect((await call('get', ME, home, token)).status).toBe(429);
    expect((await withdraw(home, token)).status).toBe(200);
    expect((await call('delete', NOWHERE, home, token)).status).toBe(404);
    expect((await call('delete', '/api/integrations/spotify/saved-tracks', home, token)).status).toBe(429); // a like taken back is not one
  }, 60_000);

  test('the thief cannot spend the owner\'s withdrawals: neither by grants nor by withdrawals of his own', async () => {
    const token = access('owner-b');
    await statuses(21, () => call('post', '/api/consent', THIEF, token).send({ purpose: PURPOSE }));
    expect((await call('post', '/api/consent', THIEF, token).send({ purpose: PURPOSE })).status).toBe(429);
    expect(await statuses(20, () => withdraw(THIEF, token))).toEqual({ 200: 20 });
    expect((await withdraw(THIEF, token)).status).toBe(429); // the withdrawal's own limiter stays
    expect((await withdraw('203.0.113.42', token)).status).toBe(200);
  }, 60_000);

  test('it is a budget, not an open door: 100 for the account at one address', async () => {
    const token = access('owner-c');
    expect(await statuses(100, () => call('delete', NOWHERE, THIEF, token))).toEqual({ 404: 100 });
    const refused = await call('delete', NOWHERE, THIEF, token);
    expect(refused.status).toBe(429);
    expect(refused.body).toMatchObject({ code: 'RATE_LIMITED', retryAfterSec: expect.any(Number) });
    expect((await call('delete', NOWHERE, '203.0.113.43', token)).status).toBe(404);
    expect((await call('get', ME, THIEF, token)).status).toBe(200);
  }, 60_000);

  test('the outbox\'s erase token has it too, so strangers who spent the address\'s 100 do not hold an owed withdrawal', async () => {
    const ip = '203.0.113.44';
    await statuses(PER_ADDRESS_UNSIGNED, () => call('get', NOWHERE, ip));
    const erase = signTyped('erase', { userId: 'owner-d', did: 'd' }, 900);
    expect((await call('delete', NOWHERE, ip, erase)).status).toBe(404);
    expect((await call('get', NOWHERE, ip, erase)).status).toBe(429); // for these calls alone
    expect((await call('delete', NOWHERE, ip, 'not-a-token')).status).toBe(429);
  }, 60_000);

  test('signing out, signing the others out and deleting the account never count in the account\'s budget', async () => {
    const token = access('owner-e');
    await statuses(PER_ACCOUNT, () => call('get', NOWHERE, THIEF, token));
    for (const [method, path] of [['post', '/api/auth/logout'], ['post', '/api/auth/sessions/revoke-others'], ['delete', '/api/auth/account']]) {
      isRevoked.mockResolvedValue(true); // the sign-in answers, so nothing behind it runs: 401 is a call the limits let through
      try { expect([path, (await call(method, path, '203.0.113.45', token).send({})).status]).toEqual([path, 401]); } // eslint-disable-line no-await-in-loop
      finally { isRevoked.mockResolvedValue(false); }
    }
  }, 60_000);

  test.each([
    ['POST', '/api/consent/withdraw', true], ['POST', '/api/learned/reset', true], ['DELETE', '/api/learned/facets/x', true],
    ['DELETE', '/api/moments/1', true], ['DELETE', '/api/moments/by-client/1', true], ['DELETE', '/api/integrations/spotify/disconnect', true],
    ['DELETE', '/api/integrations/garmin/disconnect', true], ['DELETE', '/api/integrations/wearable/garmin', true], ['DELETE', '/api/integrations/watch/token', true],
    ['DELETE', '/api/integrations/spotify/saved-tracks', false], ['POST', '/api/consent', false], ['GET', '/api/consent/withdraw', false],
    ['POST', '/api/moments', false], ['PUT', '/api/plan/next', false], ['POST', '/api/integrations/health/batch', false],
  ])('%s %s: %s', (method, path, always) => {
    expect(require('../app/middleware/rateLimiter')._isAlwaysAllowed({ method }, path)).toBe(always);
  });
});

test('a revoked session is refused by the sign-in, and its tries are counted for its account', async () => {
  const token = access('revoked-a');
  isRevoked.mockResolvedValue(true);
  try {
    expect(await statuses(PER_ACCOUNT, () => call('get', ME, '203.0.113.29', token))).toEqual({ 401: PER_ACCOUNT });
    expect((await call('get', ME, '203.0.113.29', token)).status).toBe(429);
  } finally { isRevoked.mockResolvedValue(false); }
}, 60_000);
