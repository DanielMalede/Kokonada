'use strict';

// RA-7 — the Spotify service keeps three pieces of process state (the /artists gate, the search
// pause, the logged-rejection set; the /recommendations flag went with the endpoint, BE-880). A test resets them with ONE hook,
// _resetProcessState, and the hook is a test seam only: no production file may call any reset.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
// Any `_reset…` identifier reached through a spotify module object (a call, a reference or a
// destructure), and any Spotify reset name on their own, call or not (the removed RecommendationsCache stays in the pattern, so a
// revived hook is caught too).
const RESET = /\b_reset(ArtistGenresCache|RecommendationsCache|LoggedRejections|ProcessState)\b|\bspotify\w*\s*\.\s*_reset\w+\b|\{[^}]*\b_reset\w+\b[^}]*\}\s*=\s*require\([^)]*spotify/i;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

describe('the Spotify process-state reset hook', () => {
  it('no file under app/ outside services/spotify.js calls a Spotify reset', () => {
    const callers = walk(APP)
      .filter((f) => path.basename(f) !== 'spotify.js' || path.basename(path.dirname(f)) !== 'services')
      .filter((f) => RESET.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(APP, f));
    expect(callers).toEqual([]);
  });

  it('the scan is not vacuous: it sees the definition in services/spotify.js', () => {
    expect(RESET.test(fs.readFileSync(path.join(APP, 'services', 'spotify.js'), 'utf8'))).toBe(true);
  });

  it.each([
    ['a call', "spotify._resetProcessState();"],
    ['a bare reference', "const f = spotify._resetFutureThing;"],
    ['a reference without a call', "x(spotify._resetArtistGenresCache)"],
    ['a destructure', "const { _resetWhatever } = require('./spotify');"],
    ['a renamed module object', "spotifySvc._resetProcessState()"],
    ['a name on its own', "const r = _resetRecommendationsCache;"],
  ])('the pattern catches %s', (_name, line) => {
    expect(RESET.test(line)).toBe(true);
  });

  it('the pattern leaves other modules\' own resets alone', () => {
    expect(RESET.test('function _resetDebounceState() {}')).toBe(false);
    expect(RESET.test('baselines._resetRefreshCooldown()')).toBe(false);
  });

  it('_resetProcessState clears all three markers', async () => {
    jest.resetModules();
    process.env.NODE_ENV = 'test';
    jest.doMock('axios');
    jest.doMock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
    const axios = require('axios');
    const spotify = require('../app/services/spotify');
    const err = Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '3600' }, data: {} } });
    axios.get.mockImplementation(async (url) => {
      throw err;
    });
    jest.spyOn(console, 'info').mockImplementation(() => {});
    await spotify.fetchVibeDiscovery('tok', { seed_genres: ['pop'] }, { limit: 3 });
    expect(spotify.artistGenresAvailable()).toBe(false);
    expect(spotify.searchPaused()).toBe(true);

    spotify._resetProcessState();
    expect(spotify.artistGenresAvailable()).toBe(true);
    expect(spotify.searchPaused()).toBe(false);
    // the genre search is asked again (the pause is cleared; BE-880: it was /recommendations before) and a logged rejection can log again
    axios.get.mockClear();
    axios.get.mockImplementation(async () => ({ data: { tracks: { items: [{ id: 'r1' }] } } }));
    const out = await spotify.getRecommendations('tok', { seed_genres: ['pop'], limit: 1 });
    expect(axios.get.mock.calls[0][0]).toMatch(/\/search$/);
    expect(out).toEqual([{ id: 'r1' }]);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const e400 = Object.assign(new Error('400'), { response: { status: 400, data: {} } });
    axios.get.mockImplementation(async () => { throw e400; });
    await spotify.searchVibePlaylists('tok', ['q']);
    spotify._resetProcessState();
    await spotify.searchVibePlaylists('tok', ['q']);
    expect(warn.mock.calls.filter((c) => /rejected with 400/.test(c.join(' ')))).toHaveLength(2);
  });
});
