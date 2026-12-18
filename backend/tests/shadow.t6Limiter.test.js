'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const express = require('express');
const request = require('supertest');
const router = require('../app/routes/auth'); // the production router, default limiters

const app = express();
app.use(express.json());
app.use('/api/auth', router);

// RA-10 (#382): receipt polling and installation nonces must not spend the sign-in budget of the IP.
describe('RA-10 · polling and nonces have their own budget', () => {
  it('five deletion-status polls and five nonces, then a Google sign-in is answered on its merits, not 429', async () => {
    for (let i = 0; i < 5; i += 1) {
      await request(app).get('/api/auth/account/deletion-status').set('Authorization', 'Bearer kdr_unknown');
      await request(app).post('/api/auth/nonce').send({});
    }
    const res = await request(app).post('/api/auth/google').send({});
    expect(res.status).toBe(400);
  });

  it('ten undo-page posts, then a Google sign-in is answered on its merits, not 429', async () => {
    for (let i = 0; i < 10; i += 1) await request(app).post('/api/auth/email/change/undo').send({ undoToken: 'keu_nope' });
    const res = await request(app).post('/api/auth/google').send({});
    expect(res.status).toBe(400);
  });
});
