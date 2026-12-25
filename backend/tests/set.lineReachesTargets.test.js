'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// BE-584 (P1): the plan's line reaches the track choice. Before this, the learned bias, a steer press and an
// accepted offer moved only the drawn line (planSnapshot.js:74): the scorer and the discovery band read the
// energy window of buildTargets(moodKey, activity, clock), never the line. Now:
//  - buildTargets takes an `energyLine` {start, end}; the energy window spans the line, [min − hw, max + hw] with
//    hw = max(LINE_TARGET_HALF_WIDTH, half the plain window) so the window is never narrower than before (RA-14),
//    moved inside [0, 1] whole where it fits; the targets carry trajectory.start/end.energy = the line's ends
//    (RA-13); without a line the targets are byte-identical to before;
//  - a set started by set_start selects along plan.line shifted by pending.hrBias, and the hrBias counts only with
//    HR_LEARNING_ENABLED on and the user's current grant equal to the plan's (SEC-379-T3-1, RA-15);
//  - an hrBias-shaped set says so on the wire (aims.shapedByReadings, the receipts' targetBpm) and its serve is
//    undone when consent lapses (BE-016; architect R1); the fallback and the no-playback path get the same
//    targets (architect R3);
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
// The consent store answers from `mockConsent`; the grant record from `mockGrant` (the set engine's currentGrantId).
let mockConsent = true;
let mockGrant = 'grant-1';
jest.mock('../app/services/privacy/consent', () => ({
  getConsentStatus: jest.fn(async () => (mockConsent ? { granted: true, currentVersion: 1, staleVersion: false } : { granted: false })),
  HEALTH_CONSENT_PURPOSE: 'health_biometric_processing',
}));
jest.mock('../app/services/spotify', () => ({
  getValidToken: jest.fn(async () => 'tok'),
  fetchVibeDiscovery: jest.fn(async () => []),
  getArtistsGenres: jest.fn(async () => ({})),
  artistGenresAvailable: jest.fn(() => true),
  artistTagsAvailable: jest.fn(() => true), // RA-29: the handler reads the two states apart
  discoveryPaused: jest.fn(() => false),
  markDiscoveryUnavailable: jest.fn(),
}));
jest.mock('../app/services/crossPlatform', () => ({
  ...jest.requireActual('../app/services/crossPlatform'),
  translateToSpotify: jest.fn(async (tracks) => ({ tracks, translated: 0, missed: 0 })),
}));
jest.mock('../app/services/ledger/serveLedger', () => ({ recordServes: jest.fn(async () => ({ recorded: 0 })) }));
jest.mock('../app/services/features/featureService', () => ({ enqueueHydration: jest.fn(async () => ({ queued: true })) }));
jest.mock('../app/models/PlaylistSession', () => ({ create: jest.fn(async () => ({})) }));
jest.mock('../app/models/ConsentRecord', () => ({ latestFor: jest.fn(async () => (mockGrant ? { _id: mockGrant, status: 'granted' } : null)) }));
// The deterministic fallback: a capturing fake (it serves nothing, so the run ends in playlist_error).
const mockFallback = [];
jest.mock('../app/services/generation/deterministicFallback', () => ({
  buildDeterministicFallback: jest.fn(async (args) => {
    mockFallback.push(args);
    return { tracks: [], built: null, params: {}, fallbackTier: null, featured: 0, reason: 'test' };
  }),
}));
// No playback sink when `mockNoPlayback`: the familiar-only short-circuit (no LLM).
let mockNoPlayback = false;
jest.mock('../app/utils/providerSelect', () => {
  const actual = jest.requireActual('../app/utils/providerSelect');
  return {
    ...actual,
    resolvePlaybackProvider: (u) => (mockNoPlayback ? null : actual.resolvePlaybackProvider(u)),
    resolveMusicProvider: (u) => (mockNoPlayback ? 'spotify' : actual.resolveMusicProvider(u)),
  };
});
const mockGen = [];
jest.mock('../app/services/generation/orchestrator', () => {
  const { buildTargets } = jest.requireActual('../app/services/generation/targetsBuilder');
  return {
    buildTargets,
    generateV2: jest.fn(async (args) => {
      const targets = args.targets ?? await buildTargets({ userId: args.userId, live: args.live, moodKey: args.moodKey, now: Date.UTC(2026, 11, 17, 9) });
      mockGen.push({ live: args.live, moodKey: args.moodKey, aiParams: args.aiParams, targets });
      const merged = [
        { id: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa', uri: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa', title: 'A', artist: 'X', provider: 'spotify' },
        { id: 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb', uri: 'spotify:track:bbbbbbbbbbbbbbbbbbbbbb', title: 'B', artist: 'Y', provider: 'spotify' },
      ];
      return { familiar: merged, discovery: [], merged, targets, telemetry: null };
    }),
  };
});
jest.mock('../app/services/spotifySessionPlaylist', () => ({ writeSessionPlaylist: jest.fn(async () => { throw new Error('no context in tests'); }) }));

const handler = require('../app/sockets/biometricHandler');

beforeAll(() => { process.env.LLM_API_KEY = 'test-key-not-real'; });
afterAll(() => { delete process.env.LLM_API_KEY; });
beforeEach(() => {
  mockConsent = true;
  mockGrant = 'grant-1';
  mockNoPlayback = false;
  mockFallback.length = 0;
  process.env.HR_LEARNING_ENABLED = 'true';
});
afterEach(() => { handler._resetDebounceState(); delete process.env.HR_LEARNING_ENABLED; });

let n = 0;
function fakeSocket() {
  const handlers = new Map();
  const emitted = [];
  const socket = {
    id: `sock-${++n}`,
    data: { user: { _id: 'user-hr' }, wire: 3 },
    on: (ev, fn) => handlers.set(ev, fn),
    emit: (ev, p) => { emitted.push([ev, p]); },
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
const orchestrator = require('../app/services/generation/orchestrator');
const serveLedger = require('../app/services/ledger/serveLedger');

const NOW = Date.UTC(2026, 11, 17, 9);
const r3 = (x) => Math.round(x * 1000) / 1000;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// The rule, restated: the window spans the line, at least as wide as the plain one, moved inside [0, 1] whole.
function windowOf(plain, start, end) {
  const a = clamp01(start);
  const b = clamp01(end);
  const hw = Math.max(P.LINE_TARGET_HALF_WIDTH, (plain.energyCeiling - plain.energyFloor) / 2);
  let floor = Math.min(a, b) - hw;
  let ceil = Math.max(a, b) + hw;
  if (ceil - floor >= 1) return [0, 1];
  if (floor < 0) { ceil -= floor; floor = 0; }
  if (ceil > 1) { floor -= ceil - 1; ceil = 1; }
  return [r3(floor), r3(ceil)];
}

describe('buildTargets energyLine', () => {
  const plainArgs = { moodKey: null, live: { activity: 'walking' }, now: NOW };

  test('LINE_TARGET_HALF_WIDTH is a named parameter in (0, 0.5), the minimum half width', () => {
    expect(P.LINE_TARGET_HALF_WIDTH).toBeGreaterThan(0);
    expect(P.LINE_TARGET_HALF_WIDTH).toBeLessThan(0.5);
  });

  test('the window spans the line at the plain half width; every other field is the plain targets plus the trajectory', async () => {
    const plain = await buildTargets(plainArgs);
    expect([plain.energyFloor, plain.energyCeiling]).toEqual([0.25, 0.71]); // the fixture the numbers below assume
    const t = await buildTargets({ ...plainArgs, energyLine: { start: 0.6, end: 0.3 } });
    expect([t.energyFloor, t.energyCeiling]).toEqual([0.07, 0.83]);
    expect(t.trajectory).toEqual({ archetype: 'monotone-wind-down', start: { energy: 0.6 }, end: { energy: 0.3 } });
    const { energyFloor: _f, energyCeiling: _c, trajectory: _t, ...rest } = t;
    const { energyFloor: _pf, energyCeiling: _pc, ...plainRest } = plain;
    expect(rest).toEqual(plainRest);
    expect([t.healthInputs, t.healthShaped]).toEqual([false, false]);
  });

  test('RA-13: for a down line the floor reaches the line\'s end and the trajectory falls; an up line mirrors it', async () => {
    const down = await buildTargets({ ...plainArgs, energyLine: { start: 0.8, end: 0.2 } });
    expect(down.energyFloor).toBeLessThanOrEqual(0.2);
    expect(down.energyCeiling).toBeGreaterThanOrEqual(0.8);
    expect(down.trajectory.end.energy).toBeLessThan(down.trajectory.start.energy);
    const up = await buildTargets({ ...plainArgs, energyLine: { start: 0.2, end: 0.8 } });
    expect(up.trajectory.end.energy).toBeGreaterThan(up.trajectory.start.energy);
    expect([up.energyFloor, up.energyCeiling]).toEqual([down.energyFloor, down.energyCeiling]);
  });

  test.each([
    [{ start: 0.1, end: 0.1 }, [0, 0.46]],
    [{ start: 0.95, end: 0.95 }, [0.54, 1]],
    [{ start: 1.6, end: 1.6 }, [0.54, 1]],
    [{ start: 0.9, end: 0.05 }, [0, 1]],
  ])('line %p moves inside [0, 1] whole: %p', async (line, expected) => {
    const plain = await buildTargets(plainArgs);
    const t = await buildTargets({ ...plainArgs, energyLine: line });
    expect([t.energyFloor, t.energyCeiling]).toEqual(expected);
    expect([t.energyFloor, t.energyCeiling]).toEqual(windowOf(plain, line.start, line.end));
    expect(r3(t.energyCeiling - t.energyFloor)).toBeGreaterThanOrEqual(Math.min(1, r3(plain.energyCeiling - plain.energyFloor)));
  });

  test('RA-21: a falling line names monotone-wind-down, a rising one gentle-lift, a level one no archetype', async () => {
    expect((await buildTargets({ ...plainArgs, energyLine: { start: 0.8, end: 0.2 } })).trajectory)
      .toEqual({ archetype: 'monotone-wind-down', start: { energy: 0.8 }, end: { energy: 0.2 } });
    expect((await buildTargets({ ...plainArgs, energyLine: { start: 0.2, end: 0.8 } })).trajectory)
      .toEqual({ archetype: 'gentle-lift', start: { energy: 0.2 }, end: { energy: 0.8 } });
    expect((await buildTargets({ ...plainArgs, energyLine: { start: 0.5, end: 0.5 } })).trajectory)
      .toEqual({ start: { energy: 0.5 }, end: { energy: 0.5 } });
  });

  test.each([
    [{ start: 1.04, end: 0.98 }, { start: 1, end: 0.94 }],
    [{ start: 0.02, end: -0.04 }, { start: 0.06, end: 0 }],
    [{ start: -0.1, end: 0.2 }, { start: 0, end: 0.3 }],
  ])('RA-25 / SEC-379-T3-7: a line %p past an edge moves inside [0, 1] whole and keeps its direction: %p', async (energyLine, moved) => {
    const t = await buildTargets({ ...plainArgs, energyLine });
    expect({ start: t.trajectory.start.energy, end: t.trajectory.end.energy }).toEqual(moved);
    expect(Math.sign(t.trajectory.start.energy - t.trajectory.end.energy)).toBe(Math.sign(energyLine.start - energyLine.end));
  });

  test('RA-25: a plan line of 0.98 → 0.92 under an hrBias of +0.06 still falls', async () => {
    const t = await buildTargets({ ...plainArgs, energyLine: { start: 0.98 + 0.06, end: 0.92 + 0.06 } });
    expect(t.trajectory.start.energy).toBeGreaterThan(t.trajectory.end.energy);
    expect(t.trajectory.archetype).toBe('monotone-wind-down');
  });

  describe('ARCH-1: a level line the user chose (stay, shape flat) is steady, not a warm-up arc', () => {
    const { resolveArchetype, buildCurve } = require('../app/agents/runtime/delivery/trajectoryPlanner');
    const curveOf = (t) => buildCurve(resolveArchetype(t), t, 12);
    const workout = { moodKey: null, live: { activity: 'workout' }, now: NOW };

    test('workout + flat: the archetype is steady and the energy curve is constant', async () => {
      const t = await buildTargets({ ...workout, energyLine: { start: 0.6, end: 0.6, shape: 'flat' } });
      expect(t.trajectory.archetype).toBe('steady');
      const e = curveOf(t).energy;
      for (const v of e) expect(v).toBeCloseTo(e[0], 9);
    });

    test('workout + auto (or no shape): the band\'s own arc stands, and it peaks', async () => {
      for (const energyLine of [{ start: 0.6, end: 0.6, shape: 'auto' }, { start: 0.6, end: 0.6 }]) {
        const t = await buildTargets({ ...workout, energyLine });
        expect(t.trajectory.archetype).toBeUndefined();
        expect(resolveArchetype(t)).toBe('warmup-peak-cooldown');
        const e = curveOf(t).energy;
        expect(Math.max(...e)).toBeGreaterThan(e[0] + 0.05);
      }
    });

    test('running + flat: no archetype is named, so the cadence lock applies and the tempo stays pinned', async () => {
      const t = await buildTargets({ moodKey: null, live: { activity: 'running' }, now: NOW, energyLine: { start: 0.6, end: 0.6, shape: 'flat' } });
      expect(t.trajectory.archetype).toBeUndefined();
      expect(resolveArchetype(t)).toBe('cadence-locked');
      for (const v of curveOf(t).l2) expect(v).toBeCloseTo(Math.log2(t.bpmCenter), 6);
    });

    test('a flat shape on a sloped line still names steady', async () => {
      const t = await buildTargets({ ...workout, energyLine: { start: 0.7, end: 0.4, shape: 'flat' } });
      expect(t.trajectory.archetype).toBe('steady');
    });
  });

  test.each([undefined, null, NaN, '0.5', {}, { start: 0.5 }, { start: NaN, end: 0.5 }, { start: '0.5', end: 0.5 }])(
    'a line of %p leaves the targets byte-identical', async (energyLine) => {
      const plain = await buildTargets(plainArgs);
      const t = await buildTargets({ ...plainArgs, energyLine });
      expect(JSON.stringify(t)).toBe(JSON.stringify(plain));
    },
  );
});

async function setRun({ start, end = start, hrBias, consentGrantId = 'grant-1', shape = 'auto', contextKey = 'walking' } = {}) {
  live._resetMemory();
  mockPosts.length = 0;
  mockGen.length = 0;
  const setId = '64b0000000000000000000bb';
  const plan = { v: 1, setLenMin: 40, dir: start === end ? 'auto' : start > end ? 'down' : 'up', line: { start, end, shape }, styles: ['jazz'], excludeStyles: [],
    noLearn: false, fitAskDrawn: false, lang: 'he', consentGrantId, source: 'next', builtAt: '2026-12-17T09:00:00.000Z' };
  const pending = { userId: 'user-hr', reqId: 9, plan, taps: [{ x: 0.2, y: 0.3 }], contextKey, provider: 'spotify', built: {}, tracks: null };
  if (hrBias !== undefined) pending.hrBias = hrBias;
  await live.set(keyOf.pending('user-hr', setId), pending, 900);
  const s = fakeSocket();
  await handler.startSetGeneration(s.socket, { setId, reqId: 9 });
  await until(() => s.emitted.some(([ev]) => ev === 'playlist_ready' || ev === 'playlist_error'));
  const ready = s.emitted.find(([ev]) => ev === 'playlist_ready');
  return { prompt: mockPosts[0], gen: mockGen[0], ready: ready ? ready[1] : null, emitted: s.emitted };
}
const plainOf = (gen) => buildTargets({ userId: 'user-hr', live: gen.live, moodKey: gen.moodKey, now: Date.now() });

describe('a set selects along its line', () => {
  test('the selection targets span plan.line, with its trajectory', async () => {
    for (const [start, end] of [[0.3, 0.3], [0.7, 0.7], [0.6, 0.3]]) {
      const { gen, ready } = await setRun({ start, end });
      expect(ready).toBeTruthy();
      expect([gen.targets.energyFloor, gen.targets.energyCeiling]).toEqual(windowOf(await plainOf(gen), start, end));
      expect(gen.targets.trajectory).toEqual({ ...(start === end ? {} : { archetype: start > end ? 'monotone-wind-down' : 'gentle-lift' }), start: { energy: start }, end: { energy: end } });
    }
  });

  test('ARCH-1: the plan line\'s shape reaches the targets: a workout set the user chose to keep level is steady', async () => {
    const flat = await setRun({ start: 0.6, shape: 'flat', contextKey: 'workout' });
    expect(flat.ready).toBeTruthy();
    expect(flat.gen.targets.trajectory.archetype).toBe('steady');
    const auto = await setRun({ start: 0.6, shape: 'auto', contextKey: 'workout' });
    expect(auto.gen.targets.trajectory.archetype).toBeUndefined();
  });

  test('pending.hrBias moves the whole line, under the switch and the plan\'s own current grant', async () => {
    const { gen } = await setRun({ start: 0.5, end: 0.3, hrBias: 0.06 });
    expect([gen.targets.energyFloor, gen.targets.energyCeiling]).toEqual(windowOf(await plainOf(gen), 0.56, 0.36));
    expect(gen.targets.trajectory).toEqual({ archetype: 'monotone-wind-down', start: { energy: 0.56 }, end: { energy: 0.36 } });
  });

  test.each([
    ['the switch is off', () => { delete process.env.HR_LEARNING_ENABLED; }],
    ['the current grant is a newer one', () => { mockGrant = 'grant-2'; }],
    ['there is no current grant', () => { mockGrant = null; }],
    ['consent is not current', () => { mockConsent = false; }],
  ])('SEC-379-T3-1 / RA-15: no hrBias when %s', async (_name, arrange) => {
    arrange();
    const { gen } = await setRun({ start: 0.5, hrBias: 0.06 });
    expect([gen.targets.energyFloor, gen.targets.energyCeiling]).toEqual(windowOf(await plainOf(gen), 0.5, 0.5));
    expect(gen.targets.healthShaped).toBe(false);
  });

  test('an hrBias on a plan built with no grant is never applied', async () => {
    const { gen } = await setRun({ start: 0.5, hrBias: 0.06, consentGrantId: null });
    expect([gen.targets.energyFloor, gen.targets.energyCeiling]).toEqual(windowOf(await plainOf(gen), 0.5, 0.5));
    expect(gen.targets.healthShaped).toBe(false);
  });

  test('targets an hrBias moved say so (healthInputs, healthShaped); none or 0 say false', async () => {
    const moved = (await setRun({ start: 0.5, hrBias: 0.04 })).gen.targets;
    expect([moved.healthInputs, moved.healthShaped]).toEqual([true, true]);
    for (const hrBias of [undefined, 0]) {
      const plain = (await setRun({ start: 0.5, hrBias })).gen.targets;
      expect([plain.healthInputs, plain.healthShaped]).toEqual([false, false]);
    }
  });

  test('architect R1: an hrBias-shaped set says shapedByReadings on its aims and withholds every receipt\'s targetBpm', async () => {
    const shaped = (await setRun({ start: 0.5, hrBias: 0.04 })).ready;
    expect(shaped.aims.shapedByReadings).toBe(true);
    expect(shaped.tracks.length).toBeGreaterThan(0);
    expect(shaped.tracks.every((t) => t.receipt.codes.targetBpm === null)).toBe(true);
    const plain = (await setRun({ start: 0.5 })).ready;
    expect(plain.aims.shapedByReadings).toBe(false);
    expect(plain.tracks.every((t) => t.receipt.codes.targetBpm === 100)).toBe(true);
  });

  test('architect R1 / BE-016: an hrBias-shaped serve is undone when consent lapses right after it; a plain one is not checked', async () => {
    const lines = [];
    const warn = jest.spyOn(console, 'warn').mockImplementation((l) => lines.push(String(l)));
    const error = jest.spyOn(console, 'error').mockImplementation((l) => lines.push(String(l)));
    try {
      // The consent lapses as the serve is written, just before the check that follows the writes. Not on playlist_ready: that is sent
      // after the session playlist is attached, in turn with other writes of it (BE-882), so it can come after the check.
      const lapse = () => serveLedger.recordServes.mockImplementationOnce(async () => { mockConsent = false; return { recorded: 0 }; });
      lapse();
      expect((await setRun({ start: 0.5, hrBias: 0.04 })).ready).toBeTruthy();
      await until(() => lines.some((l) => /compensating-strip .*lane=generate/.test(l)));
      // RA-214 (BE-752): the line names the user by the keyed pseudonym, never the raw id (here 'user-hr')
      const stripLine = lines.find((l) => /compensating-strip .*lane=generate/.test(l));
      expect(stripLine).toMatch(/^\[sessionHealth\] compensating-strip user=u-[A-Za-z0-9_-]{22} lane=generate reason=\w+ outcome=(?:stripped|nothing|failed error=[A-Za-z][A-Za-z0-9]*)$/);
      expect(stripLine).not.toContain('user-hr');
      lines.length = 0;
      mockConsent = true;
      lapse();
      expect((await setRun({ start: 0.5 })).ready).toBeTruthy();
      await new Promise((r) => setTimeout(r, 60));
      expect(mockConsent).toBe(false); // it did lapse
      expect(lines.filter((l) => /compensating-strip/.test(l))).toEqual([]);
    } finally {
      warn.mockRestore();
      error.mockRestore();
    }
  });

  test('architect R3: the deterministic fallback gets the line targets', async () => {
    orchestrator.generateV2.mockImplementationOnce(async (args) => {
      mockGen.push({ live: args.live, moodKey: args.moodKey, aiParams: args.aiParams, targets: args.targets });
      return { familiar: [], discovery: [], merged: [], targets: args.targets, telemetry: null };
    });
    const { gen } = await setRun({ start: 0.6, end: 0.3, hrBias: 0.04 });
    expect(mockFallback).toHaveLength(1);
    expect(mockFallback[0].targets).toBe(gen.targets);
    expect(mockFallback[0].targets.trajectory).toEqual({ archetype: 'monotone-wind-down', start: { energy: 0.64 }, end: { energy: 0.34 } });
  });

  test('architect R3: the no-playback (familiar-only) generateV2 gets the line targets, and no LLM call is made', async () => {
    mockNoPlayback = true;
    const { gen, prompt } = await setRun({ start: 0.6, end: 0.3 });
    expect(prompt).toBeUndefined();
    // BE-897: the set's chosen styles reach the score (they pick what is heard), by name; this is the plan's own closed style key ('jazz', set in
    // setRun) and nothing else: no excluded style, no value of the person, and no LLM params (there is no model call on this path).
    expect(gen.aiParams).toEqual({ chosen_styles: ['jazz'] });
    expect(gen.targets.trajectory).toEqual({ archetype: 'monotone-wind-down', start: { energy: 0.6 }, end: { energy: 0.3 } });
    expect([gen.targets.energyFloor, gen.targets.energyCeiling]).toEqual(windowOf(await plainOf(gen), 0.6, 0.3));
  });

  test('the Groq prompt and the LLM params are byte-identical whatever the line and the hrBias (DEC-208)', async () => {
    const runs = [await setRun({ start: 0.3 }), await setRun({ start: 0.7, end: 0.4 }), await setRun({ start: 0.5, hrBias: 0.06 }), await setRun({ start: 0.5, hrBias: -0.06 })];
    expect(typeof runs[0].prompt).toBe('string');
    for (const r of runs) {
      expect(r.prompt).toBe(runs[0].prompt);
      expect(r.gen.aiParams).toEqual(runs[0].gen.aiParams);
      expect(r.gen.live).toEqual(runs[0].gen.live);
    }
    expect(runs[0].prompt).not.toMatch(/hrBias|energyLine|trajectory|centre|heart/i);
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
