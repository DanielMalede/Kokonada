'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';

// R-30: the legacy path that minted a 7-day, non-rotating, untyped JWT for any Google caller without
// client:'mobile' (authController.js:99-104, utils/jwt.js signToken) is gone. Every caller gets the short access
// token with a rotating refresh family, and the controller no longer imports signToken. Real: MongoDB in memory.

const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(120000);

let mem;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_no_legacy' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => { await User.deleteMany({}); });

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

describe('R-30 · no 7-day token', () => {
  it('a Google caller without client:"mobile" gets a 15-minute typed access token and a refresh token', async () => {
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'x@example.test', email_verified: true, name: '' }) });
    const res = await request(app).post('/api/auth/google').send({ idToken: 'id-token' });
    expect(res.status).toBe(200);
    const claims = jwt.decode(res.body.token);
    expect(claims.typ).toBe('access');
    expect(claims.exp - claims.iat).toBe(15 * 60);
    expect(res.body.refreshToken).toMatch(/^krt_/);
  });

  it('the auth controller no longer reaches for signToken', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/controllers/authController.js'), 'utf8');
    expect(src).not.toMatch(/\bsignToken\b/);
  });
});
