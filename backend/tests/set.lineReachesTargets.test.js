'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-584 (P1): the plan's line reaches the track choice. Before this, the learned bias, a steer press and an
// accepted offer moved only the drawn line (planSnapshot.js:74): the scorer and the discovery band read the
// energy window of buildTargets(moodKey, activity, clock), never the line. Now:
//  - buildTargets takes an `energyCenter`, and the energy window is centre ± LINE_TARGET_HALF_WIDTH, clamped to
//    [0, 1]; without one the targets are byte-identical to before;
//  - a set started by set_start selects around plan.line.start + pending.hrBias (0 when absent);
//  - nothing of it reaches Groq: two sets that differ only in their line or their hrBias send the identical
//    prompt (DEC-208: heart rate never reaches the LLM).
// Same harness as set.hrNeverShapes: axios captures the real Groq prompt; the selection engine is a capturing
// fake that records the targets it is handed.

const mockPosts = [];
jest.mock('axios', () => ({
  post: jest.fn(async (url, body) => {
    mockPosts.push(body.messages[0].content);
    return { data: { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.4, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['warm', 'calm'], tempo_category: 'active' }) } }], usage: {} } };
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));
jest.mock('../app/models/User', () => ({
  findById: jest.fn(async () => ({ _id: 'user-hr', spotifyToken: { blob: 'x' }, musicProvider: 'spotify', spotifyScopes: '' })),
}));
jest.mock('../app/models/MusicProfile', () => ({
  findOne: jest.fn(() => ({ lean: async () => ({ userId: 'user-hr', library: [], topGenres: [], genreSet: [], createdAt: new Date(0) }) })),
}));
// Rich stored health data: under the old code each of these moved the targets.
jest.mock('../app/models/MedicalProfile', () => ({
  findOne: jest.fn(async () => ({ lastNightSleep: { deep: 0.1, light: 0.2, rem: 0.05 }, hrv: 18, bodyBattery: 4, dailyReadiness: 9, restingHeartRate: 47 })),
}));
jest.mock('../app/services/biosonic/baselines', () => ({
  peekBaselines: jest.fn(async () => ({ rhrMedian: 47, rhrMAD: 2, hrvMedian: 70, hrvMAD: 8 })),
}));
jest.mock('../app/repositories/sleepHistoryRepo', () => ({ readNightHistory: jest.fn(async () => [{ date: '2026-12-16', debtMin: 400 }]) }));
jest.mock('../app/models/BiometricLog', () => ({ exists: jest.fn(async () => null), insertMany: jest.fn(async (docs) => docs), find: jest.fn() }));
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus: jest.fn(async () => ({ granted: true, currentVersion: 1, staleVersion: false })),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
jest.mock('../app/services/spotify', () => ({
  getValidToken: jest.fn(async () => 'tok'),
  fetchVibeDiscovery: jest.fn(async () => []),
  getArtistsGenres: jest.fn(async () => ({})),
  artistGenresAvailable: jest.fn(() => true),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));
jest.mock('../app/services/ledger/serveLedger', () => ({ recordServes: jest.fn(async () => ({ recorded: 0 })) }));
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: true })) }));
jest.mock('../app/models/PlaylistSession', () => ({ create: jest.fn(async () => ({})) }));
const mockGen = [];
jest.mock('../app/services/generation/orchestrator', () => {
  const { buildTargets } = jest.requireActual('../app/services/generation/targetsBuilder');
  return {
    buildTargets,
    generateV2: jest.fn(async (args) => {
      const targets = args.targets ?? await buildTargets({ userId: args.userId, live: args.live, moodKey: args.moodKey, now: Date.UTC(2026, 11, 17, 9) });
      mockGen.push({ live: args.live, moodKey: args.moodKey, aiParams: args.aiParams, targets });
      const merged = [
        { id: 'spotify:track:a', uri: 'spotify:track:a', title: 'A', artist: 'X', provider: 'spotify' },
        { id: 'spotify:track:b', uri: 'spotify:track:b', title: 'B', artist: 'Y', provider: 'spotify' },
      ];
      return { familiar: merged, discovery: [], merged, targets, telemetry: null };
    }),
  };
});
jest.mock('../app/services/spotifySessionPlaylist', () => ({ writeSessionPlaylist: jest.fn(async () => { throw new Error('no context in tests'); }) }));

const handler = require('../app/sockets/biometricHandler');

beforeAll(() => { process.env.LLM_API_KEY = 'test-key-not-real'; });
afterAll(() => { delete process.env.LLM_API_KEY; });
afterEach(() => handler._resetDebounceState());

let n = 0;
function fakeSocket() {
  const handlers = new Map();
  const emitted = [];
  const socket = {
    id: `sock-${++n}`,
    data: { user: { _id: 'user-hr' }, wire: 3 },
    on: (ev, fn) => handlers.set(ev, fn),
    emit: (ev, p) => emitted.push([ev, p]),
  };
  handler.registerBiometricHandler(socket);
  return { socket, handlers, emitted, fire: (ev, p) => handlers.get(ev)(p) };
}

const until = async (fn, ms = 4000) => {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 5));
  }
};

const P = require('../app/services/set/params');
const { buildTargets } = require('../app/services/generation/targetsBuilder');
const live = require('../app/services/set/liveStore');
const { keyOf } = require('../app/services/set/setEngine');

const NOW = Date.UTC(2026, 11, 17, 9);
const r3 = (n) => Math.round(n * 1000) / 1000;

describe('buildTargets energyCenter', () => {
  test('LINE_TARGET_HALF_WIDTH is a named parameter in (0, 0.5)', () => {
    expect(P.LINE_TARGET_HALF_WIDTH).toBeGreaterThan(0);
    expect(P.LINE_TARGET_HALF_WIDTH).toBeLessThan(0.5);
  });

  test('the energy window is centre ± LINE_TARGET_HALF_WIDTH; every other field is the plain targets', async () => {
    const plain = await buildTargets({ moodKey: 'calm', live: { activity: 'walking' }, now: NOW });
    const t = await buildTargets({ moodKey: 'calm', live: { activity: 'walking' }, now: NOW, energyCenter: 0.5 });
    expect(t.energyFloor).toBe(r3(0.5 - P.LINE_TARGET_HALF_WIDTH));
    expect(t.energyCeiling).toBe(r3(0.5 + P.LINE_TARGET_HALF_WIDTH));
    const { energyFloor: _f, energyCeiling: _c, ...rest } = t;
    const { energyFloor: _pf, energyCeiling: _pc, ...plainRest } = plain;
    expect(rest).toEqual(plainRest);
    expect(t.healthInputs).toBe(false);
    expect(t.healthShaped).toBe(false);
  });

  test.each([
    [0.02, 0, r3(0.02 + 0.15)],
    [0.97, r3(0.97 - 0.15), 1],
    [-0.4, 0, r3(0 + 0.15)],
    [1.6, r3(1 - 0.15), 1],
  ])('centre %p clamps into [0, 1]', async (c, floor, ceiling) => {
    expect(P.LINE_TARGET_HALF_WIDTH).toBe(0.15); // the table above is written for the placeholder value
    const t = await buildTargets({ moodKey: 'calm', now: NOW, energyCenter: c });
    expect([t.energyFloor, t.energyCeiling]).toEqual([floor, ceiling]);
  });

  test.each([undefined, null, NaN, Infinity, '0.5', {}])('a centre of %p leaves the targets byte-identical', async (c) => {
    const plain = await buildTargets({ moodKey: 'calm', live: { activity: 'walking' }, now: NOW });
    const t = await buildTargets({ moodKey: 'calm', live: { activity: 'walking' }, now: NOW, energyCenter: c });
    expect(JSON.stringify(t)).toBe(JSON.stringify(plain));
  });
});

async function setRun({ start, hrBias, consentGrantId = 'grant-1' }) {
  live._resetMemory();
  mockPosts.length = 0;
  mockGen.length = 0;
  const setId = '64b0000000000000000000bb';
  const plan = { v: 1, setLenMin: 40, dir: 'auto', line: { start, end: start, shape: 'auto' }, styles: ['jazz'], excludeStyles: [],
    noLearn: false, fitAskDrawn: false, lang: 'he', consentGrantId, source: 'next', builtAt: '2026-12-17T09:00:00.000Z' };
  const pending = { userId: 'user-hr', reqId: 9, plan, taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', provider: 'spotify', built: {}, tracks: null };
  if (hrBias !== undefined) pending.hrBias = hrBias;
  await live.set(keyOf.pending('user-hr', setId), pending, 900);
  const s = fakeSocket();
  await handler.startSetGeneration(s.socket, { setId, reqId: 9 });
  await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
  expect(s.emitted.find(([ev]) => ev === 'playlist_ready')).toBeTruthy();
  return { prompt: mockPosts[0], gen: mockGen[0] };
}

describe('a set selects around its line', () => {
  test('the selection targets are centred on plan.line.start', async () => {
    const low = await setRun({ start: 0.3 });
    const high = await setRun({ start: 0.7 });
    expect([low.gen.targets.energyFloor, low.gen.targets.energyCeiling]).toEqual([r3(0.3 - P.LINE_TARGET_HALF_WIDTH), r3(0.3 + P.LINE_TARGET_HALF_WIDTH)]);
    expect([high.gen.targets.energyFloor, high.gen.targets.energyCeiling]).toEqual([r3(0.7 - P.LINE_TARGET_HALF_WIDTH), r3(0.7 + P.LINE_TARGET_HALF_WIDTH)]);
  });

  test('pending.hrBias moves the centre: start + hrBias', async () => {
    const t = (await setRun({ start: 0.5, hrBias: 0.06 })).gen.targets;
    expect([t.energyFloor, t.energyCeiling]).toEqual([r3(0.56 - P.LINE_TARGET_HALF_WIDTH), r3(0.56 + P.LINE_TARGET_HALF_WIDTH)]);
  });

  test('BE-583: targets an hrBias moved say so (healthInputs, healthShaped), failing closed for the captions and the aims', async () => {
    const moved = (await setRun({ start: 0.5, hrBias: 0.04 })).gen.targets;
    expect([moved.healthInputs, moved.healthShaped]).toEqual([true, true]);
    for (const hrBias of [undefined, 0]) {
      const plain = (await setRun({ start: 0.5, hrBias })).gen.targets;
      expect([plain.healthInputs, plain.healthShaped]).toEqual([false, false]);
    }
  });

  test('BE-583: an hrBias on a plan built with no grant is never applied', async () => {
    const t = (await setRun({ start: 0.5, hrBias: 0.06, consentGrantId: null })).gen.targets;
    expect([t.energyFloor, t.energyCeiling]).toEqual([r3(0.5 - P.LINE_TARGET_HALF_WIDTH), r3(0.5 + P.LINE_TARGET_HALF_WIDTH)]);
    expect(t.healthShaped).toBe(false);
  });

  test('the Groq prompt and the LLM params are byte-identical whatever the line and the hrBias (DEC-208)', async () => {
    const runs = [await setRun({ start: 0.3 }), await setRun({ start: 0.7 }), await setRun({ start: 0.5, hrBias: 0.06 }), await setRun({ start: 0.5, hrBias: -0.06 })];
    expect(typeof runs[0].prompt).toBe('string');
    for (const r of runs) {
      expect(r.prompt).toBe(runs[0].prompt);
      expect(r.gen.aiParams).toEqual(runs[0].gen.aiParams);
      expect(r.gen.live).toEqual(runs[0].gen.live);
    }
    expect(runs[0].prompt).not.toMatch(/hrBias|energyCenter|centre|heart/i);
  });

  test('a mood run outside a set keeps the plain targets', async () => {
    mockPosts.length = 0;
    mockGen.length = 0;
    const s = fakeSocket();
    s.fire('emotion_update', { taps: [{ x: 0.3, y: 0.4 }], activity: 'walking' });
    s.fire('request_playlist', { reqId: 5 });
    await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
    const plain = await buildTargets({ userId: 'user-hr', live: mockGen[0].live, moodKey: mockGen[0].moodKey, now: Date.UTC(2026, 11, 17, 9) });
    expect(mockGen[0].targets).toEqual(plain);
  });
});
