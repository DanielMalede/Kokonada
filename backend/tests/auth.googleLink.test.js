'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'google-client-id';
process.env.AUTH_ARGON_MEMORY_KIB = '1024';
process.env.AUTH_ARGON_TIME = '1';

// H-69, H-70 (BE-851 to BE-853): an email account adds a Google sign-in to itself and takes it off again. The Google
// account must be verified by Google, hold the account's own address, and open no other Kokonada account; the refusal never
// says whose it is. After it, both ways reach the same account, never a second one. Real: MongoDB in memory, argon2, the
// auth router, the phone's signature, the memory mail transport, the export and the erasure; Google's verifier is the one fake.

const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const mockRedis = require('./helpers/redisHashFake').createRedisFake();
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis, connectRedis: async () => {}, createConnection: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })) }));

const User = require('../app/models/User');
const Identity = require('../app/models/Identity');
const AuthCode = require('../app/models/AuthCode');
const RefreshToken = require('../app/models/RefreshToken');
const Device = require('../app/models/Device');
const EmailChange = require('../app/models/EmailChange');
const mail = require('../app/services/mail');
const devices = require('../app/services/auth/devices');
const { exportUserData } = require('../app/services/privacy/userDataExport');
const { newPhone, signedInstallation } = require('./helpers/installationProof');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);

let mem;
let box;
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_auth_google_link' });
  await Promise.all([User, Identity].map((m) => m.init())); // the unique keys the rules rest on
});
afterAll(async () => {
  await mongoose.disconnect();
  await mem.stop();
});
beforeEach(async () => {
  mockRedis.store.clear();
  mockVerifyIdToken.mockReset();
  require('../app/services/auth/loginThrottle').resetForTests();
  process.env.EMAIL_ACCOUNTS_ENABLED = 'true';
  box = mail.createMemoryTransport();
  mail.setTransportForTests(box);
  await Promise.all([User, Identity, AuthCode, RefreshToken, Device, EmailChange].map((m) => m.deleteMany({})));
});
afterEach(() => {
  delete process.env.EMAIL_ACCOUNTS_ENABLED;
  mail.resetTransportForTests();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
app.use((err, req, res, next) => { void next; res.status(500).json({ error: 'server' }); });
const post = (path, token, body = {}, headers = {}) => request(app).post(`/api/auth${path}`).set({ ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }).send(body);

const DANA = 'dana@example.test';
const NOA = 'noa@example.test';
const PW = 'violet-harbor-trains';
const lastCode = (purpose, to) => box.sent.filter((m) => m.kind === 'code' && m.vars.purpose === purpose && m.to === to).pop()?.vars.code;
const kinds = () => box.sent.map((m) => m.kind);

const proofOf = async (phone, purpose, account, withKey = false) =>
  signedInstallation(phone, { nonce: (await devices.issueNonce()).nonce, purpose, account, withKey });

// The account's first phone is known at once, so these flows need no step-up unless a test makes it new.
async function account(email) {
  const phone = newPhone();
  await post('/signup', null, { email, password: PW, lang: 'he' });
  const res = await post('/verify', null, { email, code: lastCode('signup', email), password: PW, purpose: 'signup', installation: await proofOf(phone, 'sign_in', `password:${email}`, true) });
  expect(res.status).toBe(200);
  return { phone, token: res.body.token, user: res.body.user, refresh: res.body.refreshToken };
}

function googleSays({ sub = 'g-dana', email = DANA, verified = true } = {}) {
  mockVerifyIdToken.mockResolvedValue({ getPayload: () => ({ sub, email, email_verified: verified, name: 'A Name From Google', picture: 'https://p.example/x' }) });
  return sub;
}

async function link(who, google = {}, { headers = {}, installation } = {}) {
  const sub = googleSays(google);
  return post('/google/link', who.token, { idToken: 'an-id-token', installation: installation ?? await proofOf(who.phone, 'google_link', `google:${sub}`) }, headers);
}
const googleSignIn = async (google = {}, phone = newPhone()) => {
  const sub = googleSays(google);
  return post('/google', null, { idToken: 'an-id-token', installation: await proofOf(phone, 'sign_in', `google:${sub}`, true) });
};
const googleRows = () => Identity.find({ provider: 'google' }).lean();

describe('H-69 · POST /api/auth/google/link', () => {
  it('links the Google account of the same address: both ways open one account, and the owner is told', async () => {
    const dana = await account(DANA);
    expect(dana.user.googleLinked).toBe(false);
    const res = await link(dana);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ googleLinked: true });

    const told = box.last('google_linked');
    expect(told).toMatchObject({ to: DANA, vars: { model: 'Pixel 8', at: expect.any(String) } });
    expect((await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${dana.token}` })).body.googleLinked).toBe(true);

    const byGoogle = await googleSignIn({}, dana.phone); // the phone is this account's already
    expect(byGoogle.status).toBe(200);
    expect(byGoogle.body.user).toMatchObject({ id: dana.user.id, email: DANA, googleLinked: true });
    const byPassword = await post('/login', null, { email: DANA, password: PW });
    expect(byPassword.status).toBe(200);
    expect(byPassword.body.user.id).toBe(dana.user.id);
    expect(await User.countDocuments({})).toBe(1);
  });

  it('keeps only the address and the Google id: no name and no picture', async () => {
    const dana = await account(DANA);
    await link(dana);
    const [row] = await googleRows();
    expect(row).toMatchObject({ provider: 'google', providerUserId: 'g-dana', email: DANA, emailVerified: true, passwordHash: null });
    expect(String(row.userId)).toBe(dana.user.id);
    expect(JSON.stringify([row, await User.findById(dana.user.id).lean()])).not.toMatch(/A Name From Google|p\.example/);
  });

  it('a capital in Google\'s spelling of the address is the same address', async () => {
    expect((await link(await account(DANA), { email: 'Dana@Example.test' })).status).toBe(200);
  });

  it('a Google account that opens another Kokonada account is refused, and nothing says whose', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    expect((await link(noa, { sub: 'g-shared', email: NOA })).status).toBe(200);
    // Google's address moved to Dana's since: the same Google account is still Noa's.
    const linkedElsewhere = await link(dana, { sub: 'g-shared' });
    expect(linkedElsewhere.status).toBe(409);
    expect(linkedElsewhere.body).toEqual({ code: 'GOOGLE_TAKEN' });

    // One that has a Google account of its own, with no Identity row yet (an account from before them).
    await User.create({ ssoProvider: 'google', ssoId: 'g-own', email: 'third@example.test', emailVerified: true });
    const own = await link(dana, { sub: 'g-own' });
    expect([own.status, own.body]).toEqual([409, { code: 'GOOGLE_TAKEN' }]);
    expect((await googleRows()).map((r) => [r.providerUserId, String(r.userId)])).toEqual([['g-shared', noa.user.id]]);
    expect(box.sent.filter((m) => m.to === DANA && m.kind === 'google_linked')).toEqual([]);
  });

  it('two accounts that ask for one Google account at the same moment: one gets it', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    await User.updateOne({ _id: noa.user.id }, { $set: { email: DANA } }); // both would pass the address rule
    googleSays({ sub: 'g-race' });
    const bodies = await Promise.all([dana, noa].map(async (w) => ({ idToken: 't', installation: await proofOf(w.phone, 'google_link', 'google:g-race') })));
    const answers = await Promise.all([dana, noa].map((w, i) => post('/google/link', w.token, bodies[i])));
    expect(answers.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(answers.find((r) => r.status === 409).body).toEqual({ code: 'GOOGLE_TAKEN' });
    expect(await googleRows()).toHaveLength(1);
  });

  it('another address is refused, and so is one Google has not verified', async () => {
    const dana = await account(DANA);
    const other = await link(dana, { email: 'someone@example.test' });
    expect([other.status, other.body]).toEqual([409, { code: 'GOOGLE_OTHER_EMAIL' }]);
    const unverified = await link(dana, { verified: false });
    expect([unverified.status, unverified.body]).toEqual([409, { code: 'GOOGLE_UNVERIFIED' }]);
    expect(await googleRows()).toEqual([]);
  });

  it('a token Google did not sign is 400; Google that cannot be asked is 503, and nothing is linked', async () => {
    const dana = await account(DANA);
    const installation = await proofOf(dana.phone, 'google_link', 'google:g-dana');
    mockVerifyIdToken.mockRejectedValue(new Error('Invalid token signature'));
    expect((await post('/google/link', dana.token, { idToken: 'forged', installation })).body).toEqual({ code: 'BAD_REQUEST' });
    mockVerifyIdToken.mockRejectedValue(new Error('Failed to retrieve verification certificates: ENOTFOUND'));
    const down = await post('/google/link', dana.token, { idToken: 't', installation });
    expect([down.status, down.body.code]).toEqual([503, 'UNAVAILABLE']);
    expect((await post('/google/link', dana.token, { installation })).status).toBe(400);
    expect(await googleRows()).toEqual([]);
  });

  it('the phone signs it, for this purpose and this Google account, and a nonce is spent once', async () => {
    const dana = await account(DANA);
    googleSays();
    const nobody = await post('/google/link', dana.token, { idToken: 't' });
    expect(nobody.status).toBe(400);
    for (const wrong of [
      await proofOf(dana.phone, 'sign_in', 'google:g-dana'), // a captured sign-in
      await proofOf(dana.phone, 'google_link', 'google:g-other'),
      await proofOf(newPhone(), 'google_link', 'google:g-dana', true), // another phone with the token
    ]) {
      const r = await link(dana, {}, { installation: wrong });
      expect([r.status, r.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
    }
    const once = await proofOf(dana.phone, 'google_link', 'google:g-dana');
    expect((await link(dana, {}, { installation: once })).status).toBe(200);
    expect((await link(dana, {}, { installation: once })).status).toBe(400);
  });

  it('asked again for the same Google account it answers the same and mails once; a second Google account is refused', async () => {
    const dana = await account(DANA);
    await link(dana);
    expect((await link(dana)).body).toEqual({ googleLinked: true });
    expect(kinds().filter((k) => k === 'google_linked')).toHaveLength(1);
    const second = await link(dana, { sub: 'g-second' });
    expect([second.status, second.body]).toEqual([409, { code: 'CONFLICT' }]);
    expect(await googleRows()).toHaveLength(1);
  });

  it('a Google account has nothing to link or unlink', async () => {
    const phone = newPhone();
    const g = await googleSignIn({ sub: 'g-only', email: 'only@example.test' }, phone);
    expect(g.body.user.googleLinked).toBeUndefined();
    const tried = await link({ phone, token: g.body.token }, { sub: 'g-x', email: 'only@example.test' });
    expect([tried.status, tried.body]).toEqual([409, { code: 'GOOGLE_ACCOUNT' }]);
    const off = await post('/google/unlink', g.body.token);
    expect([off.status, off.body]).toEqual([409, { code: 'GOOGLE_ACCOUNT' }]);
    expect(await googleRows()).toHaveLength(1);
  });

  it('while email accounts are off neither route exists, and no token is no entry', async () => {
    const dana = await account(DANA);
    expect((await post('/google/link', null, {})).status).toBe(401);
    expect((await post('/google/unlink', null, {})).status).toBe(401);
    delete process.env.EMAIL_ACCOUNTS_ENABLED;
    for (const path of ['/google/link', '/google/unlink']) expect((await post(path, dana.token)).body).toEqual({ code: 'NOT_FOUND' });
  });
});

describe('H-43, H-44 · on a new phone each needs its own mailed code', () => {
  const stepUp = async (who, action) => {
    await post('/step-up/code', who.token, { action });
    return (await post('/step-up/verify', who.token, { action, code: lastCode('step_up', DANA) })).body.stepUpToken;
  };
  it('the code of one does not open the other, and opens its own once', async () => {
    const dana = await account(DANA);
    await Device.updateMany({}, { $set: { knownAt: new Date(Date.now() + 3600000) } });
    const none = await link(dana);
    expect([none.status, none.body]).toEqual([403, { code: 'STEP_UP_REQUIRED' }]);
    const forUnlink = await stepUp(dana, 'google_unlink');
    expect((await link(dana, {}, { headers: { 'X-Step-Up-Token': forUnlink } })).status).toBe(403);
    const forLink = await stepUp(dana, 'google_link');
    expect((await link(dana, {}, { headers: { 'X-Step-Up-Token': forLink } })).status).toBe(200);
    expect((await link(dana, {}, { headers: { 'X-Step-Up-Token': forLink } })).status).toBe(403);
    expect((await post('/google/unlink', dana.token)).status).toBe(403);
    expect((await post('/google/unlink', dana.token, {}, { 'X-Step-Up-Token': forUnlink })).body).toEqual({ googleLinked: false });
  });
});

describe('H-70 · POST /api/auth/google/unlink', () => {
  it('takes the Google id off, tells the owner, and leaves the password; Google then opens no second account', async () => {
    const dana = await account(DANA);
    await link(dana);
    const res = await post('/google/unlink', dana.token);
    expect([res.status, res.body]).toEqual([200, { googleLinked: false }]);
    expect(await googleRows()).toEqual([]);
    expect(box.last('google_unlinked')).toMatchObject({ to: DANA, vars: { model: 'Pixel 8', at: expect.any(String) } });
    expect((await post('/login', null, { email: DANA, password: PW })).body.user).toMatchObject({ id: dana.user.id, googleLinked: false });
    const g = await googleSignIn();
    expect([g.status, g.body]).toEqual([409, { code: 'EMAIL_HAS_PASSWORD_ACCOUNT' }]);
    expect(await User.countDocuments({})).toBe(1);
  });

  it('touches no other account, and asked again it answers the same with no second mail', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    await link(dana);
    await link(noa, { sub: 'g-noa', email: NOA });
    await post('/google/unlink', dana.token);
    expect((await post('/google/unlink', dana.token)).body).toEqual({ googleLinked: false });
    expect(kinds().filter((k) => k === 'google_unlinked')).toHaveLength(1);
    expect((await googleRows()).map((r) => r.providerUserId)).toEqual(['g-noa']);
    // Free again: the Google account may be linked back.
    expect((await link(dana)).status).toBe(200);
  });

  it('is refused when no password would be left', async () => {
    const dana = await account(DANA);
    await link(dana);
    await Identity.updateOne({ provider: 'password' }, { $set: { passwordHash: null } });
    const res = await post('/google/unlink', dana.token);
    expect([res.status, res.body]).toEqual([409, { code: 'NO_PASSWORD' }]);
    expect(await googleRows()).toHaveLength(1);
  });
});

describe('H-51 · a sign-in with a linked Google account', () => {
  it('goes by the Google id: it still finds the account after Google\'s address changed, and never makes a second one', async () => {
    const dana = await account(DANA);
    await link(dana);
    const res = await googleSignIn({ email: 'renamed@example.test', verified: false });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: dana.user.id, email: DANA });
    expect(await User.countDocuments({})).toBe(1);
    expect((await googleRows())[0].email).toBe(DANA);
  });

  it('while email accounts are off it is answered as the address of a password account, and makes nothing', async () => {
    const dana = await account(DANA);
    await link(dana);
    await User.updateOne({ _id: dana.user.id }, { $set: { email: 'moved@example.test' } });
    delete process.env.EMAIL_ACCOUNTS_ENABLED;
    const res = await googleSignIn({ email: 'renamed@example.test' });
    expect([res.status, res.body]).toEqual([409, { code: 'EMAIL_HAS_PASSWORD_ACCOUNT' }]);
    expect(await User.countDocuments({})).toBe(1);
  });

  it('a row whose account is gone opens nothing: the sign-in makes its own account and takes the row', async () => {
    await Identity.create({ provider: 'google', providerUserId: 'g-dana', userId: new mongoose.Types.ObjectId(), email: DANA });
    const res = await googleSignIn();
    expect(res.status).toBe(200);
    expect(String((await googleRows())[0].userId)).toBe(res.body.user.id);
  });

  it('a first Google sign-in that loses the race to a link never takes the link away', async () => {
    const dana = await account(DANA);
    googleSays({ email: 'renamed@example.test' });
    // The link lands between the sign-in's look and its write.
    const create = User.create.bind(User);
    const spy = jest.spyOn(User, 'create').mockImplementationOnce(async (doc) => {
      await Identity.create({ provider: 'google', providerUserId: 'g-dana', userId: dana.user.id, email: DANA, emailVerified: true });
      return create(doc);
    });
    const res = await post('/google', null, { idToken: 't' });
    spy.mockRestore();
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(dana.user.id);
    expect(await User.countDocuments({})).toBe(1);
    expect(String((await googleRows())[0].userId)).toBe(dana.user.id);
  });
});

describe('H-41 · the undo of an address change', () => {
  it('takes off a Google account that was linked with the address it undoes', async () => {
    const dana = await account(DANA);
    const EVIL = 'evil@example.test';
    await post('/email/change/request', dana.token, { currentPassword: PW, newEmail: EVIL });
    const moved = await post('/email/change/confirm', dana.token, { code: lastCode('email_change', EVIL) });
    expect(moved.status).toBe(200);
    expect((await link({ ...dana, token: moved.body.token }, { sub: 'g-evil', email: EVIL })).status).toBe(200);
    const undo = await post('/email/change/undo', null, { undoToken: box.last('email_changed').vars.undoToken });
    expect(undo.body).toEqual({ restored: true });
    expect(await googleRows()).toEqual([]);
  });

  it('keeps the one of the address it goes back to', async () => {
    const dana = await account(DANA);
    await link(dana);
    await post('/email/change/request', dana.token, { currentPassword: PW, newEmail: 'new@example.test' });
    await post('/email/change/confirm', dana.token, { code: lastCode('email_change', 'new@example.test') });
    await post('/email/change/undo', null, { undoToken: box.last('email_changed').vars.undoToken });
    expect((await googleRows()).map((r) => r.providerUserId)).toEqual(['g-dana']);
  });
});

describe('the person\'s own copy and the deletion', () => {
  it('the export names the linked Google account; a deletion leaves no row of it, and touches no other account\'s', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    await link(dana);
    await link(noa, { sub: 'g-noa', email: NOA });
    const text = JSON.stringify(await exportUserData(dana.user.id));
    expect(text).toContain('g-dana');
    expect(text).not.toContain('g-noa');
    const gone = await request(app).delete('/api/auth/account').set({ Authorization: `Bearer ${dana.token}` }).send({ clientAt: new Date().toISOString() });
    expect(gone.status).toBe(202);
    expect((await googleRows()).map((r) => r.providerUserId)).toEqual(['g-noa']);
    const back = await googleSignIn(); // free again: a new account, not the deleted one
    expect(back.status).toBe(200);
    expect(back.body.user.id).not.toBe(dana.user.id);
  });
});
