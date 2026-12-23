'use strict';

// BE-647 (the architect's ruling on track 3 at 849ff75, option B): track 4 exports a reader of the pending offer of one
// set, which track 3's set view takes by injection (no require cycle, and track 3 never knows track 4's key).
//   pendingOfferOf({ userId, setId }) → the pending offer's id, or null
// Through this process's offer engine when one is bound; else straight on Redis; else null. A store error, a missing
// set, a set of another user and a bad argument all read as null: it never throws and it logs nothing.

process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

const mockRedis = { client: null };
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis.client, createConnection: () => { throw new Error('no redis'); } }));

const { createMemoryStore, createRedisStore } = require('../app/services/offers/offerStore');
const consentChannel = require('../app/services/offers/consentChannel');
const { describeRealRedis, openTestRedis, flushTestDb } = require('./helpers/realRedis');

const U = 'a1b2c3d4e5f60718293a4b5c';
const OTHER = 'b1b2c3d4e5f60718293a4b5c';
const state = (userId, pending) => ({ userId, setId: 's1', planGrantId: 'g1', pending, shownCount: 1 });

let logs;
beforeEach(() => {
  logs = [];
  for (const k of ['log', 'info', 'warn', 'error']) jest.spyOn(console, k).mockImplementation((...a) => logs.push(a));
});
afterEach(() => { jest.restoreAllMocks(); consentChannel.bindEngine(null); mockRedis.client = null; });


describe('through a bound engine (memory store)', () => {
  let store;
  beforeEach(async () => {
    store = createMemoryStore();
    const { createOfferEngine } = require('../app/services/offers/offerEngine');
    const { createMemoryBus } = require('../app/services/offers/instanceBus');
    const eng = createOfferEngine({
      store,
      bus: createMemoryBus(),
      momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
      consent: { async currentGrantId() { return 'g1'; } },
      restingBpm: async () => 60,
      flags: { hrOffersEnabled: () => true },
      deliverLocal: async () => {},
      emitLineShift: () => {},
    });
    consentChannel.bindEngine(() => eng);
  });

  test('a pending offer reads as its id', async () => {
    await store.update(U, 's1', () => ({ state: state(U, { offerId: 'o7', kind: 'mid' }) }), { ttlSec: 60 });
    await expect(consentChannel.pendingOfferOf({ userId: U, setId: 's1' })).resolves.toBe('o7');
  });

  test('no pending offer, no set, or a set stored for another user reads as null', async () => {
    await store.update(U, 's1', () => ({ state: state(U, null) }), { ttlSec: 60 });
    await store.update(OTHER, 's2', () => ({ state: state(U, { offerId: 'o9' }) }), { ttlSec: 60 });
    await expect(consentChannel.pendingOfferOf({ userId: U, setId: 's1' })).resolves.toBeNull();
    await expect(consentChannel.pendingOfferOf({ userId: U, setId: 'nope' })).resolves.toBeNull();
    await expect(consentChannel.pendingOfferOf({ userId: OTHER, setId: 's2' })).resolves.toBeNull();
  });

  test('a store error and a bad argument read as null, never throw, and log nothing', async () => {
    store.get = async () => { throw new Error(`redis down for ${U}`); };
    await expect(consentChannel.pendingOfferOf({ userId: U, setId: 's1' })).resolves.toBeNull();
    await expect(consentChannel.pendingOfferOf({ userId: '*', setId: 's1' })).resolves.toBeNull();
    await expect(consentChannel.pendingOfferOf(undefined)).resolves.toBeNull();
    expect(logs).toEqual([]);
  });
});

test('no engine and no Redis: null', async () => {
  await expect(consentChannel.pendingOfferOf({ userId: U, setId: 's1' })).resolves.toBeNull();
});

describeRealRedis('no engine, straight on Redis', (url) => {
  let client;
  beforeAll(async () => { client = await openTestRedis(url); });
  afterAll(async () => { if (client) await client.quit(); });
  beforeEach(async () => { await flushTestDb(client); mockRedis.client = client; });

  test('reads the pending offer id from the user\'s own key, null otherwise', async () => {
    const store = createRedisStore(client);
    await store.update(U, 's1', () => ({ state: state(U, { offerId: 'o7' }) }), { ttlSec: 60 });
    await expect(consentChannel.pendingOfferOf({ userId: U, setId: 's1' })).resolves.toBe('o7');
    await expect(consentChannel.pendingOfferOf({ userId: OTHER, setId: 's1' })).resolves.toBeNull();
  });
});
