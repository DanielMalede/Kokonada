'use strict';

// RA-330 (RA-329, BE-669): the build hands the ledger ONE DEADLINE, not a duration. A generation can wait for the account's running writes (BE-899)
// up to three times: the first selection's reads, the refresh's read of the serve window, and the second selection's reads. A duration would be
// spent three times over; a deadline is spent once. The real orchestrator, pipeline and ledger run here; only the stores are fakes (no Redis: the
// ledger reads Mongo), and the write never ends.

process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn(() => null), createConnection: jest.fn() }));
jest.mock('../app/models/ServeEvent', () => ({ insertMany: jest.fn(), find: jest.fn(() => ({ lean: async () => [] })) }));
jest.mock('../app/services/vector/vectorIndex', () => ({
  getMany: jest.fn().mockResolvedValue(new Map()),
  upsertMany: jest.fn().mockResolvedValue({ upserted: 0 }),
  queryNear: jest.fn().mockResolvedValue([]),
  use: jest.fn(),
}));
jest.mock('../app/repositories/audioFeatureRepo', () => ({ getMany: jest.fn().mockResolvedValue(new Map()), upsertMany: jest.fn(), missingKeys: jest.fn() }));

const ledger = require('../app/services/ledger/serveLedger');
const pendingWrites = require('../app/services/ledger/pendingWrites');
const { generateV2 } = require('../app/services/generation/orchestrator');

const USER = 'u-ra330';
const fresh = Array.from({ length: 12 }, (_, i) => ({ id: `d${i}`, provider: 'spotify', uri: `spotify:track:d${i}`, name: `Fresh ${i}`, artist: `Artist ${i}`, genres: ['pop'], isDiscovery: true }));
const ARGS = {
  userId: USER, musicProfile: { library: [], lastAnalyzed: new Date('2026-07-01') }, moodKey: 'uplift', provider: 'spotify',
  aiParams: {}, targets: { bpmCenter: 120, bpmWidth: 40, energyFloor: 0.2, energyCeiling: 0.9, valenceTarget: 0.6, confidence: 1 }, k: 10,
};

beforeEach(() => {
  pendingWrites._forget();
  ledger._setWriteWaitMs(10_000); // the ledger's own ceiling is far off: only the caller's deadline can end a wait here
  for (const m of ['log', 'warn']) jest.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => { pendingWrites._forget(); ledger._setWriteWaitMs(3000); jest.restoreAllMocks(); });

test('a write that never ends and an empty first selection: the three waits together end at the deadline', async () => {
  pendingWrites.track(USER, new Promise(() => {}));
  const refreshDiscovery = jest.fn(async () => fresh);
  const t0 = Date.now();
  const out = await generateV2({ ...ARGS, refreshDiscovery, ledgerWaitUntil: t0 + 600 });
  const took = Date.now() - t0;
  expect(refreshDiscovery).toHaveBeenCalledTimes(1); // the first selection was empty, so all three waits happened
  expect(out.merged.length).toBeGreaterThan(0);
  expect(took).toBeGreaterThanOrEqual(550); // it did wait for the write: not vacuous
  expect(took).toBeLessThan(1200);          // once, not once per read
}, 45_000);
