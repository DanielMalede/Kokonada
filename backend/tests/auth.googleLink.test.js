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
// H-70, signed by the phone the session is on: its answer is a new session for that phone.
const unlink = async (who, { headers = {}, installation } = {}) =>
  post('/google/unlink', who.token, { installation: installation ?? await proofOf(who.phone, 'sign_out_others', `user:${who.user.id}`) }, headers);
const me = (token) => request(app).get('/api/auth/me').set({ Authorization: `Bearer ${token}` });
const refreshOf = (refreshToken) => post('/refresh', null, { refreshToken });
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
    expect((await unlink(dana, { headers: { 'X-Step-Up-Token': forUnlink } })).body.user).toMatchObject({ id: dana.user.id, googleLinked: false });
  });
});

describe('H-70 · POST /api/auth/google/unlink', () => {
  it('takes the Google id off, tells the owner, and leaves the password; Google then opens no second account', async () => {
    const dana = await account(DANA);
    await link(dana);
    const res = await unlink(dana);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ token: expect.any(String), refreshToken: expect.any(String), eraseToken: null, user: expect.objectContaining({ id: dana.user.id, googleLinked: false }) });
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
    dana.token = (await unlink(dana)).body.token;
    const again = await unlink(dana);
    expect([again.status, again.body.user.googleLinked]).toEqual([200, false]);
    dana.token = again.body.token;
    expect(kinds().filter((k) => k === 'google_unlinked')).toHaveLength(1);
    expect((await googleRows()).map((r) => r.providerUserId)).toEqual(['g-noa']);
    // Free again: the Google account may be linked back.
    expect((await link(dana)).status).toBe(200);
  });

  // SEC-BP-18: whoever came in through Google is out with it, and the phone that took it off stays in.
  it('ends every other session of the account and gives this phone a new one', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    await link(dana);
    googleSays();
    const byGoogle = await post('/google', null, { idToken: 't' });
    expect([byGoogle.status, byGoogle.body.user.id]).toEqual([200, dana.user.id]);
    const res = await unlink(dana);
    expect(res.status).toBe(200);
    expect((await me(byGoogle.body.token)).status).toBe(401);
    const old = await refreshOf(byGoogle.body.refreshToken);
    expect([old.status, old.body.code]).toEqual([401, 'SESSION_REVOKED']);
    expect((await me(dana.token)).status).toBe(401);
    expect((await me(res.body.token)).body).toMatchObject({ id: dana.user.id, googleLinked: false });
    expect((await refreshOf(res.body.refreshToken)).status).toBe(200);
    expect((await me(noa.token)).status).toBe(200);
  });

  it('the answer holds a new refresh token, so an access token alone is refused, and so is a session of no phone; nothing changes', async () => {
    const dana = await account(DANA);
    await link(dana);
    googleSays();
    const byGoogle = await post('/google', null, { idToken: 't' });
    const mine = `user:${dana.user.id}`;
    expect((await post('/google/unlink', dana.token)).body).toEqual({ code: 'BAD_REQUEST' });
    for (const wrong of [
      await proofOf(dana.phone, 'google_link', 'google:g-dana'),
      await proofOf(dana.phone, 'erase_token', mine),
      await proofOf(newPhone(), 'sign_out_others', mine, true),
    ]) {
      const r = await unlink(dana, { installation: wrong });
      expect([r.status, r.body]).toEqual([400, { code: 'BAD_REQUEST' }]);
    }
    // A session of no phone steps up like a new one (SEC-382-4), and that gate comes first: with a mail provider the answer is 403
    // STEP_UP_REQUIRED and says nothing of the account (a stolen token alone learns neither "Google account" nor "no password left").
    // Only where no step-up is demanded (no mail provider can deliver a code) does the route's own 409 CONFLICT answer.
    const noPhone = await unlink({ ...dana, token: byGoogle.body.token });
    expect([noPhone.status, noPhone.body]).toEqual([403, { code: 'STEP_UP_REQUIRED' }]);
    mail.resetTransportForTests(); // the no-op transport delivers nothing: isDeliverable() is false, so no step-up
    const noPhoneNoMail = await unlink({ ...dana, token: byGoogle.body.token });
    mail.setTransportForTests(box);
    expect([noPhoneNoMail.status, noPhoneNoMail.body]).toEqual([409, { code: 'CONFLICT' }]);
    expect(await googleRows()).toHaveLength(1);
    expect(kinds()).not.toContain('google_unlinked');
    expect([(await me(dana.token)).status, (await me(byGoogle.body.token)).status]).toEqual([200, 200]);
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

// SEC-BP-18: the Google account is of the address the person leaves, and whoever holds that one must not keep a way in.
describe('H-40 · an address change', () => {
  it('takes off the Google account of the old address: it opens nothing here any more, and the answer says so', async () => {
    const dana = await account(DANA);
    const noa = await account(NOA);
    await link(dana);
    await link(noa, { sub: 'g-noa', email: NOA });
    googleSays();
    const byGoogle = await post('/google', null, { idToken: 't' });
    expect(byGoogle.body.user.id).toBe(dana.user.id);

    await post('/email/change/request', dana.token, { currentPassword: PW, newEmail: 'new@example.test' });
    expect((await googleRows())).toHaveLength(2); // asking alone changes nothing
    const moved = await post('/email/change/confirm', dana.token, { code: lastCode('email_change', 'new@example.test') });
    expect(moved.status).toBe(200);
    expect(moved.body.user).toMatchObject({ id: dana.user.id, email: 'new@example.test', googleLinked: false });
    expect((await me(moved.body.token)).body.googleLinked).toBe(false);
    expect((await googleRows()).map((r) => r.providerUserId)).toEqual(['g-noa']);

    expect((await me(byGoogle.body.token)).status).toBe(401);
    // Google moved with the person: the id alone opens nothing. With the old address it is a stranger's own new account.
    const follows = await googleSignIn({ email: 'new@example.test' });
    expect([follows.status, follows.body]).toEqual([409, { code: 'EMAIL_HAS_PASSWORD_ACCOUNT' }]);
    const old = await googleSignIn();
    expect(old.body.user?.id).not.toBe(dana.user.id);
    expect((await User.findById(dana.user.id)).email).toBe('new@example.test');
  });

  it('the Google account of the new address may be linked then', async () => {
    const dana = await account(DANA);
    await link(dana);
    await post('/email/change/request', dana.token, { currentPassword: PW, newEmail: 'new@example.test' });
    const moved = await post('/email/change/confirm', dana.token, { code: lastCode('email_change', 'new@example.test') });
    expect((await link({ ...dana, token: moved.body.token }, { sub: 'g-new', email: 'new@example.test' })).status).toBe(200);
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
    await post('/email/change/request', dana.token, { currentPassword: PW, newEmail: 'new@example.test' });
    await post('/email/change/confirm', dana.token, { code: lastCode('email_change', 'new@example.test') });
    // H-40 took off the one linked before; this row is one that is there all the same.
    await Identity.create({ provider: 'google', providerUserId: 'g-dana', userId: dana.user.id, email: DANA, emailVerified: true });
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
