'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// DEC-208 / R-01, R-02: heart rate NEVER shapes the set. Through the REAL socket handler, the REAL Groq prompt
// builder (captured at axios, the network boundary) and the REAL targets builder:
//  - two runs with identical taps and context, one on a socket that has a live heart rate and whose user has
//    stored vitals, baselines and nights, one without → the identical prompt, the identical generation inputs,
//    the identical targets and the identical aims;
//  - band crossings, a regime change and an activity change during a playing set emit no playlist_*, no
//    recalibration_* and start no generation; a strap or Health Connect sample only reaches setBus hr_sample.
// Faked here (data sources and providers, never the code under test): the user and profile reads, Spotify, the
// selection engine (a capturing fake that runs the REAL buildTargets on what it receives), the serve ledger.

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
  artistGenresAvailable: jest.fn(() => true), artistTagsAvailable: jest.fn(() => true), discoveryPaused: jest.fn(() => false),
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
      mockGen.push({ live: args.live, moodKey: args.moodKey, aiParams: args.aiParams, targets, variety: args.variety });
      const merged = [
        { id: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa', uri: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa', title: 'A', artist: 'X', provider: 'spotify' },
        { id: 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb', uri: 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb', title: 'B', artist: 'Y', provider: 'spotify' },
      ];
      return { familiar: merged, discovery: [], merged, targets, telemetry: null };
    }),
  };
});
jest.mock('../app/services/spotifySessionPlaylist', () => ({ writeSessionPlaylist: jest.fn(async () => { throw new Error('no context in tests'); }) }));

const setBus = require('../app/services/set/setBus');
const orchestrator = require('../app/services/generation/orchestrator');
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

async function moodRun({ withHeart }) {
  mockPosts.length = 0;
  mockGen.length = 0;
  const s = fakeSocket();
  if (withHeart) {
    for (const [i, hr] of [72, 128, 150, 171].entries()) {
      await s.fire('biometric_push', { source: 'garmin', raw: { heartRate: hr, activityType: 1, startTimeLocal: Date.now() - (4 - i) * 1000 } });
    }
  }
  s.fire('emotion_update', { taps: [{ x: 0.3, y: 0.4 }], activity: 'walking', textPrompt: 'after the hospital, heart racing' });
  s.fire('request_playlist', { reqId: 5 });
  await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
  const ready = s.emitted.find(([ev]) => ev === 'playlist_ready');
  expect(ready).toBeTruthy();
  return { prompt: mockPosts[0], gen: mockGen[0], ready: ready[1] };
}

test('identical taps and context → identical prompt, generation inputs, targets and aims, with or without a heart rate and stored vitals (R-01)', async () => {
  const plain = await moodRun({ withHeart: false });
  const hearty = await moodRun({ withHeart: true });
  expect(hearty.prompt).toBe(plain.prompt);
  expect(hearty.gen).toEqual(plain.gen);
  expect(hearty.gen.live).not.toHaveProperty('heartRate', expect.anything());
  expect(hearty.gen.targets.healthShaped).toBe(false);
  expect(hearty.ready.aims).toEqual(plain.ready.aims);
  expect(hearty.ready.tracks.map((t) => t.codes?.basis ?? null)).not.toContain('heart');
  expect(hearty.prompt).not.toMatch(/hospital|heart|racing/i);
  // R-24: the legacy session row stores no note, even under a current grant, and no heart rate.
  await new Promise((r) => setTimeout(r, 30));
  const rows = require('../app/models/PlaylistSession').create.mock.calls.map(([doc]) => doc);
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.contextPrompt).toBe('');
    expect(row.biometricSnapshot).not.toHaveProperty('heartRate');
  }
});

test('band crossings, a regime change and an activity change start nothing (R-02)', async () => {
  orchestrator.generateV2.mockClear();
  const s = fakeSocket();
  s.fire('live_mode', { enabled: true }); // accepted and ignored for one release
  const readings = [[60, 0], [95, 0], [130, 1], [165, 1], [70, 0], [140, 6], [55, 0]];
  for (const [i, [hr, act]] of readings.entries()) {
    await s.fire('biometric_push', { source: 'garmin', raw: { heartRate: hr, activityType: act, startTimeLocal: Date.now() - (readings.length - i) * 1000 } });
  }
  await new Promise((r) => setTimeout(r, 50));
  const names = s.emitted.map(([ev]) => ev);
  expect(names.filter((e) => /^playlist_|^recalibration_/.test(e))).toEqual([]);
  expect(orchestrator.generateV2).not.toHaveBeenCalled();
  expect(handler.recalibrateForBand).toBeUndefined();
});

test('a strap or Health Connect sample reaches only setBus hr_sample, with the device time; Garmin never does', async () => {
  const seen = [];
  const listener = (e) => seen.push(e);
  setBus.on(setBus.EVENTS.HR_SAMPLE, listener);
  try {
    orchestrator.generateV2.mockClear();
    const s = fakeSocket();
    const sampleAt = new Date(Date.now() - 2000).toISOString();
    await s.fire('biometric_push', { source: 'ble_strap', raw: { bpm: 131, sampleAt, settled: true } });
    await s.fire('biometric_push', { source: 'health_connect', raw: { bpm: 88, sampleAt, settled: false } });
    await s.fire('biometric_push', { source: 'ble_strap', raw: { bpm: 'x', sampleAt } });
    await s.fire('biometric_push', { source: 'garmin', raw: { heartRate: 90, activityType: 0, startTimeLocal: Date.now() - 500 } });
    expect(seen).toEqual([
      { userId: 'user-hr', socketId: s.socket.id, source: 'ble_strap', bpm: 131, sampleAt, settled: true },
      { userId: 'user-hr', socketId: s.socket.id, source: 'health_connect', bpm: 88, sampleAt, settled: false },
    ]);
    expect(s.emitted.filter(([ev]) => /^playlist_/.test(ev))).toEqual([]);
    expect(orchestrator.generateV2).not.toHaveBeenCalled();
  } finally {
    setBus.off(setBus.EVENTS.HR_SAMPLE, listener);
  }
});

test('without a current grant a sample reaches nothing', async () => {
  const consent = require('../app/services/privacy/consent');
  consent.getConsentStatus.mockResolvedValueOnce({ granted: false });
  const seen = [];
  const listener = (e) => seen.push(e);
  setBus.on(setBus.EVENTS.HR_SAMPLE, listener);
  try {
    const s = fakeSocket();
    await s.fire('biometric_push', { source: 'ble_strap', raw: { bpm: 120, sampleAt: new Date().toISOString(), settled: true } });
    expect(seen).toEqual([]);
  } finally {
    setBus.off(setBus.EVENTS.HR_SAMPLE, listener);
  }
});

test('a set started by set_start builds from its frozen plan: styles reach the prompt, the ready carries the setId and the public plan, the pending set holds the tracks, no PlaylistSession', async () => {
  const live = require('../app/services/set/liveStore');
  const { keyOf } = require('../app/services/set/setEngine');
  const PlaylistSession = require('../app/models/PlaylistSession');
  live._resetMemory();
  PlaylistSession.create.mockClear();
  mockPosts.length = 0;
  const setId = '64b0000000000000000000aa';
  const plan = { v: 1, setLenMin: 40, dir: 'auto', line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: ['jazz'], excludeStyles: ['metal'],
    noLearn: false, fitAskDrawn: true, lang: 'he', consentGrantId: 'grant-1', source: 'next', builtAt: '2026-12-17T09:00:00.000Z' };
  await live.set(keyOf.pending('user-hr', setId), { userId: 'user-hr', reqId: 9, plan, taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', provider: 'spotify', built: {}, tracks: null }, 900);
  const s = fakeSocket();
  await handler.startSetGeneration(s.socket, { setId, reqId: 9 });
  await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready'));
  const [, ready] = s.emitted.find(([ev]) => ev === 'playlist_ready');
  expect(ready.setId).toBe(setId);
  expect(ready.reqId).toBe(9);
  expect(ready.plan).toMatchObject({ styles: ['jazz'], excludeStyles: ['metal'], fitAskDrawn: true });
  expect(ready.plan).not.toHaveProperty('consentGrantId');
  expect(ready.plan).not.toHaveProperty('source');
  expect(mockPosts[0]).toMatch(/Styles to draw from:[^\n]*jazz/);
  await new Promise((r) => setTimeout(r, 30));
  const pending = await live.get(keyOf.pending('user-hr', setId));
  expect(pending.tracks.map((t) => t.uri)).toEqual(['spotify:track:aaaaaaaaaaaaaaaaaaaaaa', 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb']);
  expect(PlaylistSession.create).not.toHaveBeenCalled();
});

// "כמה גיוון" is the listener's own closed choice, frozen in the plan. A heart rate, stored vitals or a live strap
// never move it, and it never reaches the prompt (DEC-208, R-01).
test('variety is unchanged with and without heart rate', async () => {
  const live = require('../app/services/set/liveStore');
  const { keyOf } = require('../app/services/set/setEngine');
  live._resetMemory();
  const plan = (variety) => ({ v: 1, setLenMin: 40, dir: 'auto', variety, line: { start: 0.5, end: 0.5, shape: 'auto' }, styles: [], excludeStyles: [],
    noLearn: false, fitAskDrawn: false, lang: 'he', consentGrantId: 'grant-1', source: 'next', builtAt: '2026-12-23T09:00:00.000Z' });
  async function setRun(variety, { withHeart }) {
    mockPosts.length = 0;
    mockGen.length = 0;
    const setId = `64b00000000000000000${withHeart ? '01' : '02'}${variety.length.toString().padStart(2, '0')}`;
    await live.set(keyOf.pending('user-hr', setId), { userId: 'user-hr', reqId: 11, plan: plan(variety), taps: [{ x: 0.2, y: 0.3 }], contextKey: 'walking', provider: 'spotify', built: {}, tracks: null }, 900);
    const s = fakeSocket();
    if (withHeart) {
      for (const [i, hr] of [72, 128, 150, 171].entries()) {
        await s.fire('biometric_push', { source: 'garmin', raw: { heartRate: hr, activityType: 1, startTimeLocal: Date.now() - (4 - i) * 1000 } });
      }
    }
    await handler.startSetGeneration(s.socket, { setId, reqId: 11 });
    await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready'));
    return { prompt: mockPosts[0], gen: mockGen[0], ready: s.emitted.find(([ev]) => ev === 'playlist_ready')[1] };
  }
  const prompts = [];
  for (const variety of ['very_close', 'close', 'middle', 'varied', 'very_varied']) {
    const plain = await setRun(variety, { withHeart: false });
    const hearty = await setRun(variety, { withHeart: true });
    expect([variety, plain.gen.variety, hearty.gen.variety]).toEqual([variety, variety, variety]);
    expect(hearty.ready.plan.variety).toBe(variety);
    expect(hearty.prompt).toBe(plain.prompt);
    prompts.push(plain.prompt);
  }
  // The prompt is the same for all five steps: the choice never reaches the LLM.
  expect(new Set(prompts).size).toBe(1);
  expect(prompts[0]).not.toMatch(/variety|גיוון|varied|very_close/i);
});
