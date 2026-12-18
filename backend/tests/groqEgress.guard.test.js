'use strict';

// DEC-215 (track 4's guard half) and BE-414: nothing derived from heart rate reaches the Groq request body.
// The transport is the only stand-in: axios.post captures the real outbound body the real prompt builders
// produce. The heart-rate inputs carry distinctive values so a leak of any of them is visible in the body.
// The taps-only shape of the prompt is track 3's (groqPrompt.inputsOnly.test.js); this suite pins egress.

process.env.LLM_API_KEY = 'test-key-not-real';
process.env.LLM_MAX_RETRIES = '0';

const mockPost = jest.fn();
jest.mock('axios', () => ({ post: (...a) => mockPost(...a) }));
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));

const fs = require('fs');
const path = require('path');
const geminiEngine = require('../app/services/geminiEngine');

const { buildEmotionPlaylist } = geminiEngine;
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const LLM_ANSWER = {
  target_bpm: 100, target_energy: 0.5, target_valence: 0.5, target_acousticness: 0.3,
  seed_artists: [], seed_genres: ['pop'], tempo_category: 'active',
};

beforeEach(() => {
  mockPost.mockReset();
  mockPost.mockResolvedValue({
    data: { choices: [{ message: { content: JSON.stringify(LLM_ANSWER) }, finish_reason: 'stop' }], usage: {} },
  });
});

// Every HR-derived thing the server can hold, with values no fixed instruction would carry.
const HR_CONTEXT = {
  heartRate: 143, restingHeartRate: 57, hrv: 31, bodyState: 'brisk', stateId: 'acute-stress',
  domain: 'stress', band: 'peak', confidence: 0.83, activity: 'running',
};
const HR_MARKERS = ['143', '"57', ' 57', '31 ', 'brisk', 'acute-stress', 'heartRate', 'restingHeartRate', 'hrv', 'bodyState', 'body_state', '0.83', 'heart rate', 'pulse'];

const bodyOf = (call) => JSON.stringify(call[1]);

test('the emotion pipeline: the outbound body carries no heart-rate value, word or state', async () => {
  const fetchTracks = jest.fn().mockResolvedValue([]);
  await buildEmotionPlaylist({
    musicProfile: { topGenres: ['pop'] },
    emotionTaps: [{ valence: 0.2, arousal: 0.7 }],
    biometricContext: HR_CONTEXT,
    fetchTracks,
  });
  expect(mockPost).toHaveBeenCalledTimes(1);
  const body = bodyOf(mockPost.mock.calls[0]);
  for (const m of HR_MARKERS) expect(body.toLowerCase()).not.toContain(m.toLowerCase());
});

// Integration of tracks 3 and 4 (2026-12-18): DEC-208 deleted the heart-rate pipeline, so there is no
// adjustBiometricPlaylist left to call Groq; the engine's only prompt builder is the taps-only one above.
test('the heart-rate pipeline is gone: the engine exports no heart-rate builder that could call Groq', () => {
  expect(geminiEngine.adjustBiometricPlaylist).toBeUndefined();
  const exported = Object.keys(geminiEngine).filter((k) => typeof geminiEngine[k] === 'function');
  expect(exported.filter((k) => /biometric|heart|hr(?![a-z])|pulse|vital/i.test(k))).toEqual([]);
});

test('an offer, an answer and a "match my body now" tap make no outbound call', async () => {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const rows = [];
  const engine = createOfferEngine({
    store: createMemoryStore({ now }),
    bus: createMemoryBus(),
    momentRepo: { appendRow: async (r) => rows.push(r), eraseHrRows: async () => ({ deleted: 0 }), mirrorOffers: async () => {} },
    consent: { currentGrantId: async () => 'g1' },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async () => {},
    emitLineShift: () => {},
    now,
    newId: () => 'o1',
  });
  await engine.onSetPlaying({ userId: 'u1', setId: 's1', plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await engine.onPlayback({ userId: 'u1', setId: 's1', state: 'playing' });
  for (let i = 0; i < 12; i += 1) {
    clock += 1000;
    await engine.onHrSample({ userId: 'u1', source: 'ble_strap', bpm: 120, sampleAt: new Date(clock).toISOString(), settled: true });
  }
  const matched = await engine.matchBodyNow({ userId: 'u1', setId: 's1', surface: 'card', idemKey: 'k1' });
  expect(matched).toMatchObject({ ok: true, applied: true, dir: 'livelier' });
  expect(mockPost).not.toHaveBeenCalled();
});

test('structural: nothing under the offer or body services can reach an LLM or an HTTP client', () => {
  const dirs = ['../app/services/offers', '../app/services/body'].map((d) => path.join(__dirname, d));
  for (const dir of dirs) {
    for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      expect({ f, hit: /require\(['"][^'"]*(llmCall|geminiEngine|axios|llmProvider|node-fetch|undici)['"]\)/.test(src) }).toEqual({ f, hit: false });
    }
  }
});
