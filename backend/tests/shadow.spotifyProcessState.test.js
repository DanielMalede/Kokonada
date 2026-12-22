'use strict';

// RA-7 — the Spotify service keeps four pieces of process state (the /artists gate, the search
// pause, the /recommendations flag, the logged-rejection set). A test resets them with ONE hook,
// _resetProcessState, and the hook is a test seam only: no production file may call any reset.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const RESET = /\b_reset(ArtistGenresCache|RecommendationsCache|LoggedRejections|ProcessState)\(/;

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

  it('_resetProcessState clears all four markers', async () => {
    jest.resetModules();
    process.env.NODE_ENV = 'test';
    jest.doMock('axios');
    jest.doMock('../app/models/User', () => ({ updateOne: jest.fn(), findById: jest.fn() }));
    const axios = require('axios');
    const spotify = require('../app/services/spotify');
    const err = Object.assign(new Error('429'), { response: { status: 429, headers: { 'retry-after': '3600' }, data: {} } });
    axios.get.mockImplementation(async (url) => {
      if (url.endsWith('/recommendations')) throw Object.assign(new Error('404'), { response: { status: 404, data: {} } });
      throw err;
    });
    jest.spyOn(console, 'info').mockImplementation(() => {});
    await spotify.fetchVibeDiscovery('tok', { seed_genres: ['pop'] }, { limit: 3 });
    expect(spotify.artistGenresAvailable()).toBe(false);
    expect(spotify.searchPaused()).toBe(true);

    spotify._resetProcessState();
    expect(spotify.artistGenresAvailable()).toBe(true);
    expect(spotify.searchPaused()).toBe(false);
    // /recommendations is asked again (its flag is cleared) and a logged rejection can log again
    axios.get.mockClear();
    axios.get.mockImplementation(async () => ({ data: { tracks: [{ id: 'r1' }] } }));
    const out = await spotify.getRecommendations('tok', { seed_genres: ['pop'], limit: 1 });
    expect(axios.get.mock.calls[0][0]).toMatch(/\/recommendations$/);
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
