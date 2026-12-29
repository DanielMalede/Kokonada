'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// BE-915 (SEC-BP-29): a Redis that takes the connection and then answers nothing held up the acts a person must always be able to do,
// because the shared client waited for an answer without end. The client here is the app's own, built by connectRedis over a real
// socket: the server below answers the handshake, then goes silent. Nothing of ioredis is faked, so the option is what is tested.

const net = require('net');
const crypto = require('crypto');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));
// The job queue has its own connection and its own budget (userJobPurge.js, 2.5 s), tested in its own suites.
jest.mock('../app/queues/userJobPurge', () => ({ purgeUserJobs: async () => ({ byQueue: {}, inFlight: 0 }) }));
jest.mock('google-auth-library', () => ({ OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: jest.fn() })) }));

const redisConfig = require('../app/config/redis');
const User = require('../app/models/User');
const Device = require('../app/models/Device');
const Moment = require('../app/models/Moment');
const ConsentRecord = require('../app/models/ConsentRecord');
const devices = require('../app/services/auth/devices');
const { signTyped } = require('../app/services/auth/typedTokens');
const { isRevoked } = require('../app/utils/tokenDenylist');
const { HEALTH_CONSENT_PURPOSE, CURRENT_CONSENT_VERSION } = require('../app/services/privacy/consent');
const { createAuthRouter } = require('../app/routes/auth');

jest.setTimeout(180000);
const LIMIT = redisConfig.REDIS_COMMAND_TIMEOUT_MS;

// A server that speaks just enough of the protocol for a handshake: one reply per command, INFO with a body, until `silent`.
const INFO = 'redis_version:7.0.0\r\nloading:0\r\n';
let silent = false;
const connections = new Set();
const server = net.createServer((sock) => {
  connections.add(sock);
  sock.on('close', () => connections.delete(sock));
  sock.on('error', () => {});
  sock.on('data', (buf) => {
    if (silent) return;
    for (const cmd of buf.toString('latin1').split(/(?=^\*\d+\r\n)/m)) {
      const name = (cmd.split('\r\n')[2] || '').toLowerCase();
      sock.write(name === 'info' ? `$${INFO.length}\r\n${INFO}\r\n` : '+OK\r\n');
    }
  });
});

// BE-929 (RA-338): every command that leaves the client, whatever the code calls it by: ioredis sends all of them, those of a multi()
// too, through sendCommand. A command that waits by design would be cut after LIMIT, so it has no place here.
const WAITS = /^(b[lrz]\w*pop\w*|blmove|blmpop|brpoplpush|xread\w*|wait|waitaof|p?subscribe|ssubscribe|monitor|keys|flushall|flushdb|sort|debug)$/;
function watchCommands(client) {
  const names = [];
  const real = client.sendCommand.bind(client);
  client.sendCommand = (command, ...rest) => { names.push(command.name.toLowerCase()); return real(command, ...rest); };
  return names;
}

let mem;
let redis;
let sent;
const savedUrl = process.env.REDIS_URL;
beforeAll(async () => {
  for (const m of ['log', 'warn', 'error', 'info']) jest.spyOn(console, m).mockImplementation(() => {});
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  process.env.REDIS_URL = `redis://127.0.0.1:${server.address().port}`;
  redis = await redisConfig.connectRedis();
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri(), { dbName: 'kokonada_redis_silent' });
  silent = true;
  sent = watchCommands(redis);
});
afterAll(async () => {
  if (redis) redis.disconnect();
  for (const s of connections) s.destroy();
  await new Promise((r) => { server.close(r); });
  await mongoose.disconnect();
  await mem.stop();
  if (savedUrl === undefined) delete process.env.REDIS_URL; else process.env.REDIS_URL = savedUrl;
  jest.restoreAllMocks();
});

const pass = (req, res, next) => next();
const app = express();
app.use(express.json());
app.use('/api/auth', createAuthRouter({ publicLimiter: pass, refreshLimiter: pass }));
app.use('/api/consent', require('../app/routes/consent'));
for (const { path, router } of require('../app/routes/mounts.d/set')) app.use(`/api${path}`, router);
app.use((err, req, res, next) => { void next; res.status(err.statusCode || 500).json({ error: err.message }); });

async function account() {
  const did = crypto.randomUUID();
  const user = await User.create({ ssoProvider: 'google', ssoId: crypto.randomUUID(), email: `${did}@example.test`, activeDeviceId: did });
  const past = new Date(Date.now() - 3 * 86400000);
  await Device.create({ userId: user._id, installationId: did, publicKey: 'k', model: 'Pixel 8', platform: 'android', firstSeenAt: past, activeSince: past, knownAt: past });
  const access = signTyped('access', { userId: String(user._id), ep: 0, did }, 600);
  return { user, did, access, eraseToken: (await devices.mintEraseToken(user._id, did)).eraseToken };
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const timed = async (fn) => { const t0 = Date.now(); const out = await fn(); return { out, ms: Date.now() - t0 }; };

it('the client is connected, and a command that gets no answer fails after REDIS_COMMAND_TIMEOUT_MS', async () => {
  expect(redis.status).toBe('ready');
  const { ms } = await timed(() => expect(redis.get('x')).rejects.toThrow('Command timed out'));
  expect(ms).toBeGreaterThanOrEqual(LIMIT - 100);
  expect(ms).toBeLessThan(LIMIT + 2000);
  expect(redis.status).toBe('ready'); // silent, not gone
  await expect(redis.multi().incrby('x', 1).pttl('x').exec()).rejects.toThrow('Command timed out');
});

// The phone waits 60 s for the first two (apiClient.ts SLOW_TIMEOUT_MS) and 15 s for a moment (REQUEST_TIMEOUT_MS).
it('delete my account: 202 inside the phone\'s wait, and the account is gone', async () => {
  const a = await account();
  const { out, ms } = await timed(() => request(app).delete('/api/auth/account').set(auth(a.eraseToken)).send({ clientAt: new Date().toISOString() }));
  expect([out.status, ms >= LIMIT, ms < 40000]).toEqual([202, true, true]); // it did ask Redis
  expect(await User.countDocuments({ _id: a.user._id })).toBe(0);
  expect(await Device.countDocuments({ userId: a.user._id })).toBe(0);
});

it('withdraw: it ends inside the phone\'s wait, and the withdrawal stands', async () => {
  const a = await account();
  const grant = await ConsentRecord.create({ userId: a.user._id, purpose: HEALTH_CONSENT_PURPOSE, consentVersion: CURRENT_CONSENT_VERSION, status: 'granted', grantedAt: new Date() });
  const { out, ms } = await timed(() => request(app).post('/api/consent/withdraw').set(auth(a.eraseToken))
    .send({ purpose: HEALTH_CONSENT_PURPOSE, grantId: String(grant._id), clientAt: new Date().toISOString() }));
  expect([out.status, out.body.erasure, ms >= LIMIT, ms < 45000]).toEqual([200, 'pending', true, true]);
  expect((await ConsentRecord.latestFor(a.user._id, HEALTH_CONSENT_PURPOSE)).status).toBe('withdrawn');
});

// As with a Redis that is down (RA-11): whether the moment is a set that plays cannot be read, so nothing is deleted and nobody is told it
// was; the phone's outbox asks again. What changed is that it is told, inside its wait.
it('delete this moment: it is told inside the phone\'s wait that it was not done, and the moment stays for the retry', async () => {
  const a = await account();
  const m = await Moment.create({ userId: a.user._id, kind: 'note', clientId: crypto.randomUUID(), status: 'ended', taps: [{ x: 0.1, y: 0.2 }] });
  const { out, ms } = await timed(() => request(app).delete(`/api/moments/${m._id}`).set(auth(a.access)));
  expect({ status: out.status, body: out.body, inTime: ms < 15000 }).toMatchObject({ status: 500, inTime: true });
  expect(await Moment.countDocuments({ _id: m._id })).toBe(1);
});

// Until the timeout a silent denylist let nobody pass. A timeout must not become "not revoked" (tokenDenylist.js, isRevoked).
describe('a token whose revocation nobody can read', () => {
  it('a single-use token is refused: isRevoked answers true unless its caller brings another answer', async () => {
    expect(await isRevoked('some-jti')).toBe(true);
    expect(await isRevoked('some-jti', { ifSilent: () => false })).toBe(false);
  });

  it('a session goes by its phone in the database: signed out is refused, signed in passes', async () => {
    const a = await account();
    expect((await request(app).get('/api/auth/me').set(auth(a.access))).status).toBe(200);
    await devices.markSignedOut(a.user._id, a.did);
    expect((await request(app).get('/api/auth/me').set(auth(a.access))).status).toBe(401);
  });

  it('a session that names no phone gets an error, not a sign-out and not a way in', async () => {
    const a = await account();
    const bare = signTyped('access', { userId: String(a.user._id), ep: 0 }, 600);
    expect((await request(app).get('/api/auth/me').set(auth(bare))).status).toBe(503);
  });
});

// BE-922 (SEC-BP-34): the code was right; "a code is needed" would send the person round and round while Redis is silent.
it('a step-up approval that nobody can check answers 503, not "a code is needed", and nothing is deleted', async () => {
  const mailer = jest.spyOn(require('../app/services/mail'), 'isDeliverable').mockReturnValue(true);
  try {
    const a = await account();
    await Device.updateOne({ userId: a.user._id }, { $set: { knownAt: new Date(Date.now() + 86400000) } });
    const approval = signTyped('stepup', { userId: String(a.user._id), ep: 0, did: a.did, act: 'delete' }, 300);
    const res = await request(app).delete('/api/auth/account').set({ ...auth(a.access), 'X-Step-Up-Token': approval }).send({});
    expect([res.status, res.body.code]).toEqual([503, 'UNAVAILABLE']);
    expect(await User.countDocuments({ _id: a.user._id })).toBe(1);
  } finally { mailer.mockRestore(); }
});

it('BE-929: no command that waits by design left the shared client in any of the above', async () => {
  expect(sent).toEqual(expect.arrayContaining(['get', 'set', 'scan', 'incrby', 'publish'])); // not vacuous: a multi()'s own command too
  expect(sent.filter((n) => WAITS.test(n))).toEqual([]);
  await redis.multi().blpop('x', 1).exec().catch(() => {}); // and one that did would be seen, under another name and inside a multi
  expect(sent.filter((n) => WAITS.test(n))).toEqual(['blpop']);
});

// RA-334's fix (the server recovers when Redis does) is BE-927; this pins that the start ends.
it('BE-928: a start on a Redis that is silent from the first command ends, and does not hang', async () => {
  let config;
  let client;
  jest.isolateModules(() => {
    const proto = require('ioredis').prototype;
    const real = proto.connect;
    jest.spyOn(proto, 'connect').mockImplementation(function connect(...args) { client = client || this; return real.apply(this, args); });
    config = require('../app/config/redis');
  });
  try {
    const { ms } = await timed(() => config.connectRedis());
    expect([ms >= LIMIT - 100, ms < 15000]).toEqual([true, true]);
  } finally { client?.disconnect(); }
});
