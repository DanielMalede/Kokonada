'use strict';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.NODE_ENV = 'test';

// Redis was configured but not up when the offer engine was built, and comes back while a set plays.
//  RA-306: a withdrawal that arrives then must be published and scrubbed on Redis, not in the old in-process engine.
//  RA-308: the set that is playing goes on on Redis and keeps its offers, but nothing is carried past a withdrawal.
// The Redis fake keeps values, TTLs and the store's two scripts (the lock release and the fenced write).

let mockClient = null;
jest.mock('../app/config/redis', () => ({
  getRedis: () => mockClient,
  createConnection: () => ({ on() {}, subscribe: async () => {}, disconnect() {} }),
}));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/sockets/index', () => ({ getIo: () => null }));
const mockLedger = { grant: 'g1', onRead: null };
jest.mock('../app/services/privacy/consentState', () => ({
  ...jest.requireActual('../app/services/privacy/consentState'),
  getConsentState: async () => {
    const id = mockLedger.grant;
    if (mockLedger.onRead) mockLedger.onRead();
    return { status: { granted: !!id, staleVersion: false }, latest: id ? { _id: id } : null };
  },
}));
jest.mock('../app/services/offers/restingHr', () => ({ restingBpmFor: async () => 60, restingBaselineFor: async () => null }));
jest.mock('../app/services/offers/momentPort', () => ({
  appendRow: async () => ({ ok: true }), dropHrRow: async () => ({ deleted: 0 }), eraseHrRows: async () => ({ deleted: 0 }), mirrorOffers: async () => ({}),
}));

const setBus = require('../app/services/set/setBus');
const { HR_TRIGGER } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const { publishConsentWithdrawn } = require('../app/services/offers/consentChannel');

function fakeRedis() {
  const m = new Map(); // key -> { v, exp: ms | null }
  const get = (k) => {
    const e = m.get(k);
    if (!e) return null;
    if (e.exp !== null && e.exp <= Date.now()) { m.delete(k); return null; }
    return e.v;
  };
  const expiry = (unit, n) => {
    if (unit === 'EX') return Date.now() + Number(n) * 1000;
    return unit === 'PX' ? Date.now() + Number(n) : null;
  };
  const published = [];
  return {
    published,
    keys: () => [...m.keys()].filter((k) => get(k) !== null && !k.startsWith('offer:lock:')),
    async publish(channel, raw) { published.push([channel, JSON.parse(raw)]); return 1; },
    async get(k) { return get(k); },
    async set(k, v, unit, n, nx) {
      if (nx === 'NX' && get(k) !== null) return null;
      m.set(k, { v: String(v), exp: expiry(unit, n) });
      return 'OK';
    },
    async del(...ks) { return ks.filter((k) => m.delete(k)).length; },
    async pttl(k) {
      if (get(k) === null) return -2;
      const { exp } = m.get(k);
      return exp === null ? -1 : exp - Date.now();
    },
    async scan(_cursor, _match, pattern) {
      return ['0', [...m.keys()].filter((k) => get(k) !== null && k.startsWith(pattern.slice(0, -1)))];
    },
    async eval(_script, keyCount, ...a) {
      if (keyCount === 1) return get(a[0]) === a[1] && m.delete(a[0]) ? 1 : 0; // the lock release
      const [lock, key, token, op, value, ttl] = a; // the fenced write
      if (get(lock) !== token) return -1;
      if (op === 'del') m.delete(key);
      else m.set(key, { v: value, exp: expiry(op.toUpperCase(), ttl) });
      return 1;
    },
  };
}

const U = 'u1';
const SET = 's1';
let stamp = 0;
function feed(bpm, n) {
  for (let i = 0; i < n; i += 1) {
    stamp = Math.max(stamp + 1, Date.now());
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: U, socketId: 'x', source: 'ble_strap', bpm, sampleAt: new Date(stamp).toISOString(), settled: true });
  }
}
async function playingInMemory() {
  process.env.REDIS_URL = 'redis://127.0.0.1:1/0';
  runtime.getOfferEngine();
  setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: U, setId: SET, plan: { setLenMin: 40, dir: 'auto' }, consentGrantId: 'g1', contextKey: null });
  setBus.emit(setBus.EVENTS.SET_PLAYBACK, { userId: U, setId: SET, state: 'playing' });
  await runtime.offerRuntimeIdle();
}

beforeEach(() => { process.env.HR_OFFERS_ENABLED = 'true'; mockLedger.grant = 'g1'; mockLedger.onRead = null; });
afterEach(() => { runtime.shutdownOfferRuntime(); mockClient = null; delete process.env.REDIS_URL; delete process.env.HR_OFFERS_ENABLED; });

test('RA-306: a withdrawal after Redis came back is published on Redis, not in the old in-process engine', async () => {
  await playingInMemory();
  mockClient = fakeRedis();
  mockLedger.grant = null;
  await publishConsentWithdrawn({ userId: U, grantId: 'g1' });
  expect(mockClient.published).toEqual([['kokonada:consent', expect.objectContaining({ userId: U, grantId: 'g1', scope: 'current' })]]);
  await runtime.offerRuntimeIdle();
  expect(mockClient.keys()).toEqual([]); // and the set in memory is not carried after it
});

test('RA-306: with no engine in this process a withdrawal builds none', async () => {
  mockClient = fakeRedis();
  await publishConsentWithdrawn({ userId: U, grantId: 'g1' });
  expect(mockClient.published).toHaveLength(1);
  expect(runtime.peekOfferEngine()).toBeNull();
});

test('RA-308: the set already playing goes on on Redis and still gets an offer', async () => {
  await playingInMemory();
  mockClient = fakeRedis();
  const engine = runtime.getOfferEngine();
  feed(70, HR_TRIGGER.minSamples);
  feed(70 + HR_TRIGGER.k + 20, 3);
  await runtime.offerRuntimeIdle();
  expect(await engine.pendingOfferOf({ userId: U, setId: SET })).toEqual(expect.any(String));
  expect(mockClient.keys()).toEqual(expect.arrayContaining([`offer:set:${U}:${SET}`, `offer:user:${U}`]));
});

test('RA-308: a withdrawal that lands while the set is carried leaves nothing of it on Redis', async () => {
  await playingInMemory();
  mockClient = fakeRedis();
  mockLedger.onRead = () => { mockLedger.onRead = null; mockLedger.grant = null; }; // right after the first read said g1
  runtime.getOfferEngine();
  await runtime.offerRuntimeIdle();
  expect(mockLedger.grant).toBeNull(); // the race really ran
  expect(mockClient.keys()).toEqual([]);
});

// RA-316 (BE-837): only the setBus events waited for the carry. An answer, a body match or a "shown" over HTTP or the
// socket that is the first use after Redis came back read Redis before the playing set was carried there, and was
// refused SET_NOT_FOUND. They wait for the carry too.
test('RA-316: an accept that is the first use after Redis came back finds its offer', async () => {
  await playingInMemory();
  feed(70, HR_TRIGGER.minSamples);
  feed(70 + HR_TRIGGER.k + 20, 3);
  await runtime.offerRuntimeIdle();
  const offerId = await runtime.getOfferEngine().pendingOfferOf({ userId: U, setId: SET });
  expect(offerId).toEqual(expect.any(String)); // the offer exists in memory, before Redis is back
  mockClient = fakeRedis();
  const r = await runtime.getOfferEngine().answer({ userId: U, setId: SET, offerId, accept: true, surface: 'card', idemKey: 'k-ra316' });
  expect(r).toEqual(expect.objectContaining({ ok: true }));
});
