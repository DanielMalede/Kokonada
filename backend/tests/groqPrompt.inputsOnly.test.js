'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// DEC-215 / R-20, R-21, R-22: Groq receives only the taps, the chosen context and the styles (and the excluded
// styles), plus fixed instructions. Never the journal words or anything derived from them, never a heart rate,
// a band, stored vitals or anything derived from them, never the Spotify-derived profile (tempo, energy,
// valence, acousticness, genres), never an artist name. The request is captured at the network boundary
// (axios.post), so whatever reaches Groq is exactly what this test reads.

const mockPosts = [];
jest.mock('axios', () => ({
  post: jest.fn(async (url, body) => {
    mockPosts.push({ url, body });
    return {
      data: {
        choices: [{
          finish_reason: 'stop',
          message: { content: JSON.stringify({ target_bpm: 110, target_energy: 0.6, target_valence: 0.5, target_acousticness: 0.3, seed_artists: [], seed_genres: ['jazz'], mood_keywords: ['warm', 'easy'], tempo_category: 'active' }) },
        }],
        usage: {},
      },
    };
  }),
}));
jest.mock('../app/config/redis', () => ({ getRedis: () => null }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn() }));

const fs = require('fs');
const path = require('path');
const gemini = require('../app/services/geminiEngine');

beforeAll(() => { process.env.LLM_API_KEY = 'test-key-not-real'; });
afterAll(() => { delete process.env.LLM_API_KEY; });
beforeEach(() => { mockPosts.length = 0; });

const NOTE = 'feeling anxious after my cardiologist visit, going for a run with Sarah';
const profile = {
  tempoBaseline: 123.4, energy: 0.777, valence: 0.333, acousticness: 0.111,
  topGenres: ['k-pop secret genre'], genreSet: ['k-pop secret genre'], library: [{ artist: 'Secret Artist', title: 'Secret Song', genres: ['k-pop secret genre'] }],
};
const vitals = { heartRate: 158, restingHeartRate: 49, hrv: 21, sleep: { deep: 0.4 }, bodyBattery: 12, stressLevel: 88 };
const fetchTracks = async () => [];

function prompt() {
  expect(mockPosts).toHaveLength(1);
  const { body } = mockPosts[0];
  expect(Object.keys(body).sort()).toEqual(expect.arrayContaining(['messages', 'model']));
  expect(body.messages).toHaveLength(1);
  return body.messages[0].content;
}

test('the outbound prompt carries the taps, the context and the styles, and nothing else of the user', async () => {
  await gemini.buildEmotionPlaylist({
    musicProfile: profile,
    taps: [{ x: 0.4, y: -0.3 }],
    contextKey: 'walking',
    styles: ['jazz', 'amb'],
    excludeStyles: ['metal'],
    textPrompt: NOTE,
    biometricContext: vitals,
    fetchTracks,
  });
  const p = prompt();
  expect(p).toContain('0.4');
  expect(p).toContain('-0.3');
  expect(p).toContain('walking');
  expect(p).toMatch(/jazz/);
  expect(p).toMatch(/ambient/);
  expect(p).toMatch(/metal/); // as an excluded style
  for (const leak of ['anxious', 'cardiolog', 'run', 'Sarah', '123.4', '0.777', '0.333', '0.111', 'k-pop secret', 'Secret Artist', 'Secret Song', '158', '49', 'heart', 'bpm of', 'sleep', 'stress', 'Baseline', 'intent']) {
    expect(p.toLowerCase()).not.toContain(leak.toLowerCase());
  }
});

test('the same taps, context and styles give the same prompt whatever the note, the vitals or the profile', async () => {
  const base = { taps: [{ x: -0.2, y: 0.6 }], contextKey: 'running', styles: [], excludeStyles: ['class'], fetchTracks };
  await gemini.buildEmotionPlaylist({ ...base, musicProfile: {} });
  const a = prompt();
  mockPosts.length = 0;
  await gemini.buildEmotionPlaylist({ ...base, musicProfile: profile, textPrompt: NOTE, biometricContext: vitals, activity: 'workout' });
  const b = prompt();
  expect(b).toBe(a);
  // with no styles chosen, the allowed list is every style but the excluded ones
  const drawFrom = a.split('\n').find((l) => l.startsWith('Styles to draw from:'));
  expect(drawFrom).toMatch(/jazz/);
  expect(drawFrom).not.toMatch(/classical/);
});

test('the legacy activity chip maps to a context key only from the closed list; anything else is dropped', async () => {
  await gemini.buildEmotionPlaylist({ musicProfile: {}, emotionTaps: [{ x: 0, y: 0 }], activity: 'winding down', fetchTracks });
  expect(prompt()).not.toMatch(/winding/);
  mockPosts.length = 0;
  await gemini.buildEmotionPlaylist({ musicProfile: {}, emotionTaps: [{ x: 0, y: 0 }], activity: 'commuting', fetchTracks });
  expect(prompt()).toMatch(/commuting/);
});

test('no artist names reach the LLM (R-22): the catalogue ingest infers nothing; the only caller left is the sealed library backfill', () => {
  const root = path.join(__dirname, '..', 'app');
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (f.endsWith('.js') && /inferArtistGenres\s*\(/.test(fs.readFileSync(f, 'utf8'))) hits.push(path.relative(root, f).split(path.sep).join('/'));
    }
  };
  walk(root);
  // geminiEngine defines it; musicProfileService's call is behind an allowlist that is empty while
  // YOUTUBE_EGRESS_ENABLED is false (pinned with real transports by profileBackfillYoutube.test.js).
  expect(hits.sort()).toEqual(['services/geminiEngine.js', 'services/musicProfileService.js']);
  const src = fs.readFileSync(path.join(root, 'services', 'musicProfileService.js'), 'utf8');
  expect(src).toMatch(/const LLM_BACKFILL_PROVIDERS = YOUTUBE_EGRESS_ENABLED \? new Set\(\['youtube_music'\]\) : new Set\(\);/);
  expect(require('../app/config/youtubeSeal').YOUTUBE_EGRESS_ENABLED).toBe(false);
});

test('the heart-rate pipeline that built a set from a band is gone (R-03)', () => {
  expect(gemini.adjustBiometricPlaylist).toBeUndefined();
});

// "כמה גיוון" chooses among candidates after the model has answered. It is not an input of the model: whatever
// a caller passes under that name, the five steps send the same bytes, and the word never appears in them.
test('the prompt is identical for all five steps', async () => {
  const base = { taps: [{ x: 0.1, y: 0.5 }], contextKey: 'walking', styles: ['jazz'], excludeStyles: ['metal'], musicProfile: {}, fetchTracks };
  mockPosts.length = 0;
  await gemini.buildEmotionPlaylist({ ...base });
  const without = prompt();
  const seen = [];
  for (const variety of ['very_close', 'close', 'middle', 'varied', 'very_varied']) {
    mockPosts.length = 0;
    await gemini.buildEmotionPlaylist({ ...base, variety });
    seen.push(prompt());
  }
  expect(new Set(seen).size).toBe(1);
  expect(seen[0]).toBe(without);
  expect(without).not.toMatch(/variety|varied|very_close|גיוון/i);
});
