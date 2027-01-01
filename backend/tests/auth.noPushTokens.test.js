'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';

// R-31: no FCM, no push token. A sign-in that still carries a device token and a platform (every shipped client
// sends them) stores nothing. The schema path itself stays until the encrypted-array guard suites
// (wave4.aadUpdateBinding, userFieldCrypto) move to a fixture schema: they use it as their one array leaf.
// Real: MongoDB in memory.

const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');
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
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_no_push' });
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));

describe('R-31 · no push tokens', () => {
  it('a Google sign-in with a device token stores no push token, new account or returning', async () => {
    mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1', email: 'p@example.test', email_verified: true, name: '' }) });
    for (let i = 0; i < 2; i += 1) {
      const res = await request(app).post('/api/auth/google').send({ idToken: 't', deviceToken: 'fcm-device-token', platform: 'android', client: 'mobile' });
      expect(res.status).toBe(200);
    }
    const raw = await User.collection.findOne({ email: 'p@example.test' });
    expect(raw.pushTokens || []).toEqual([]);
    expect(JSON.stringify(raw)).not.toContain('fcm-device-token');
  });

  it('the auth controller has no push-token writer', () => {
    const src = fs.readFileSync(path.join(__dirname, '../app/controllers/authController.js'), 'utf8');
    expect(src).not.toMatch(/pushTokens|deviceToken/);
  });
});
