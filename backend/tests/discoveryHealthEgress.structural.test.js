'use strict';

// BE-231 — the structural half of "Spotify receives no value derived from medical information"
// (the owner's ruling of 2026-10-28). discoveryHealthEgress.test.js proves the requests the real
// generate path sends; this proves there is no other way to send one. Every Spotify discovery
// request leaves through fetchVibeDiscovery, getRecommendations, searchTracksByGenres,
// searchVibePlaylists or getVibePlaylistTracks in spotify.js, so the references to those names under
// backend/app ARE the discovery surface; fetchVibeDiscovery builds what it sends with
// toDiscoveryQuery; the generation core hands the discovery port a positional second argument,
// `fetchTracks(params, query)`; and the handler's one send (fetchSpotifyDiscovery) sends `query`,
// never `params`. Since BE-231 RA-1 only the user-driven paths reach that send — the emotion port
// and the session-open refresh — and the heart-rate port reads the per-user cache only.
//
// Identifier references are counted with comments stripped, so a comment can neither hide a
// reference nor invent one. Each check is also run on a mutated copy of a real file, so it cannot
// pass vacuously.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '../app');
const NAMES = [
  'fetchVibeDiscovery', 'getRecommendations', 'searchTracksByGenres', 'searchVibePlaylists',
  'getVibePlaylistTracks', 'toDiscoveryQuery', 'bioDiscoveryQuery',
];

// file (relative to backend/app) → name → number of identifier references: definitions, imports,
// exports and calls alike.
const ALLOWED = {
  'services/spotify.js': {
    // "כמה גיוון" (docs/contracts P-36): fetchVibeDiscoveryPlanned makes one more of each of the same requests (a playlist
    // search, a playlist read, the genre top-up through getRecommendations); no function and no endpoint is new.
    // BE-815: readSlope makes one more playlist search and one more read, for the mood a sloped set ends in; its words are the closed
    // neighbour table's, chosen by the plan's own direction, and pass the same allow-list (set.slopeBuild.test.js: a bias changes nothing).
    getRecommendations: 4, searchTracksByGenres: 2, searchVibePlaylists: 5,
    getVibePlaylistTracks: 5, fetchVibeDiscovery: 2, toDiscoveryQuery: 3,
  },
  // The variety plan shapes the query it is handed (fewer or more of the query's own seed genres); it builds it with the same allow-list.
  'services/discovery/varietyPlan.js':    { toDiscoveryQuery: 2 },
  'services/discovery/discoveryQuery.js': { toDiscoveryQuery: 3, bioDiscoveryQuery: 2 },
  // DEC-208 (2026-12-17): adjustBiometricPlaylist, the engine's bioDiscoveryQuery caller, is deleted.
  'services/geminiEngine.js':             { toDiscoveryQuery: 2 },
  // BE-231 RA-1: the one send sits in fetchSpotifyDiscovery; the session-open refresh builds the
  // heart branch's old query (the first two top genres) itself, so the heart branch needs none.
  // BE-669 (RA-18): toDiscoveryQuery is the import and one call, in buildWithoutModel, the build a failing model step falls back to on the
  // EMOTION trigger. What goes in is the mood's own parameters, buildMoodParams(taps, the profile's non-health words, the plan's styles,
  // exclusions and context): no heart value and nothing health-shaped, and what comes out has the same three lists as every other query, since
  // toDiscoveryQuery allow-lists only seed_genres, mood_keywords and playlist_queries (so exclude_styles and chosen_styles never reach Spotify).
  // It is sent through the same emotion port as the model-built query (fetchTracks), so the one send below is still the only send, and the
  // heart branch is still not wired to it (the pins on buildWithoutModel's caller and its input are in the describe below).
  'sockets/biometricHandler.js':          { fetchVibeDiscovery: 1, bioDiscoveryQuery: 2, toDiscoveryQuery: 2 },
  // BE-417: after a set starts, one playlist search and one read a side for softer and livelier songs. Its words come from the
  // closed neighbour table and the set's own styles, through the same allow-list; set.tailReserve.test.js proves the requests
  // are the same with and without a heart rate, a grant and an accepted offer.
  'services/set/tailReserve.js':          { searchVibePlaylists: 1, getVibePlaylistTracks: 1, toDiscoveryQuery: 2 },
};

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

function references(src) {
  const code = stripComments(src);
  const out = {};
  for (const name of NAMES) {
    const n = (code.match(new RegExp(`(?<![\\w$])${name}(?![\\w$])`, 'g')) || []).length;
    if (n) out[name] = n;
  }
  return out;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(c|m)?js$/.test(e.name) ? [p] : [];
  });
}

function scan(fn) {
  const found = {};
  for (const file of walk(APP)) {
    const hit = fn(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(hit) ? hit.length : Object.keys(hit).length) found[path.relative(APP, file).split(path.sep).join('/')] = hit;
  }
  return found;
}

const read = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
function inject(src, anchor, text) {
  const at = src.indexOf(anchor);
  if (at < 0) throw new Error(`anchor not found: ${anchor}`);
  return src.slice(0, at) + text + src.slice(at);
}
function replaceOnce(src, from, to) {
  const at = src.indexOf(from);
  if (at < 0) throw new Error(`anchor not found: ${from}`);
  return src.slice(0, at) + to + src.slice(at + from.length);
}

// A function's body by its declaration, comments stripped: from the declaration to the first line
// that is a lone closing brace at column 0.
function body(src, decl) {
  const code = stripComments(src);
  const at = code.indexOf(decl);
  if (at < 0) return null;
  return code.slice(at, code.indexOf('\n}\n', at) + 2);
}

// Every call of `callee(` in the code, as its full text with balanced parentheses.
function calls(src, callee) {
  const code = stripComments(src);
  const out = [];
  const re = new RegExp(`(?<![\\w$.])${callee}\\(`, 'g');
  let m;
  while ((m = re.exec(code))) {
    let depth = 0;
    let i = m.index + callee.length;
    for (; i < code.length; i++) {
      if (code[i] === '(') depth++;
      else if (code[i] === ')' && --depth === 0) break;
    }
    out.push(code.slice(m.index, i + 1));
  }
  return out;
}

// The guarded properties, as functions, so the same check runs on the real file and on a mutated copy.
const TARGET_KEY = /(?<![\w$])(?:target|min|max)_(?:tempo|bpm|energy|valence|acousticness|danceability|loudness)(?![\w$])/;
const spotifyTargets = (src) => (stripComments(src).match(new RegExp(TARGET_KEY.source, 'g')) || []);
const engineFetchCalls = (src) => calls(src, 'fetchTracks');
function handlerSpotifyClosure(src) {
  const code = stripComments(src);
  const at = code.indexOf("if (provider === 'spotify') {");
  if (at < 0) return null;
  return code.slice(at, code.indexOf('} else {', at));
}
// BE-661: the ONE call text the handler's send is pinned to. The real-file check and every mutation check
// below read this constant, so a mutation can only count when it really moves the call off it.
// RA-206 (BE-750): `probe` is the stall clock's two local stamping functions; it is the adapter's, never a request field.
// "כמה גיוון": the other key is the plan's closed step name (very_close .. very_varied), set only for a set; it picks WHICH of the
// query's own requests are made and how the answers are ordered, and is never a request field.
// BE-815: `slope` is { side, level, query } from slopeOf (the plan's direction and styles, the set's mood); only `query` is sent.
// `deadlineAt` is the pass's own end on this server's clock: the adapter reads it to decide whether to start an extra read; it is in no request.
const SEND_CALL = 'spotify.fetchVibeDiscovery(accessToken, query, { limit: DISCOVERY_FETCH_LIMIT, skip, signal, probe, ...(variety ? { variety } : {}), ...(slope ? { slope } : {}), ...(run?.deadlineAt ? { deadlineAt: run.deadlineAt } : {}) })';
// RA-206 / RA-301: the probe object the send builds: its own keys and its text, which may name no person's data
const probeBlock = (sendSrc) => /const probe = run \? \{[\s\S]*?\n  \} : null;/.exec(sendSrc ?? '')?.[0] ?? '';
const probeKeys = (sendSrc) => [...probeBlock(sendSrc).matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]);
const sendCalls = (handlerSrc) => calls(handlerFn(handlerSrc, 'send'), 'spotify.fetchVibeDiscovery');
// BE-231 RA-1: the handler's discovery ports and the one function that sends, by declaration.
const HANDLER_FN = {
  send:    'async function fetchSpotifyDiscovery(',
  emotion: 'function emotionDiscoveryPort(',
  heart:   'function heartDiscoveryPort(',
  open:    'async function _refreshDiscoveryCache(',
};
const handlerFn = (src, which) => body(src, HANDLER_FN[which]);
// The names that reach Spotify, or write the cache, from inside the handler.
const SENDS = /(?<![\w$])(?:fetchVibeDiscovery|fetchSpotifyDiscovery|getRecommendations|searchTracksByGenres|searchVibePlaylists|getVibePlaylistTracks|tagSpotifyDiscovery|getArtistsGenres|writeDiscoveryCandidates|getValidToken|refreshDiscoveryOnSessionOpen)(?![\w$])/;
// The handler functions above that call `callee(`, one entry per call, the callee's own declaration excluded.
function callersOf(src, callee) {
  const out = [];
  for (const [which, decl] of Object.entries(HANDLER_FN)) {
    const fn = body(src, decl);
    if (fn && !decl.includes(`function ${callee}(`)) out.push(...calls(fn, callee).map(() => which));
  }
  return out.sort();
}
const totalCalls = (src, callee) => calls(src, callee).length;
// The axios.get calls of one function of spotify.js, as text (comments stripped), for the fences that read what a request carries.
const axiosCalls = (src, decl) => calls(body(src, decl) ?? '', 'axios.get').join('\n');

describe('the Spotify discovery surface is exactly the allow-list', () => {
  it('every reference to the discovery functions and the query builders under backend/app is pinned', () => {
    expect(scan(references)).toEqual(ALLOWED);
  });

  // BE-880: GET /recommendations is dead for new apps; the call and its fallback flag are gone, so no code names the path (it was
  // "only in spotify.js" before). getRecommendations is now the genre search alone and has no request of its own.
  it('the /recommendations path appears in no code, and getRecommendations sends nothing itself', () => {
    expect(scan((src) => (stripComments(src).includes('/recommendations') ? ['/recommendations'] : []))).toEqual({});
    expect(axiosCalls(read('services/spotify.js'), 'async function getRecommendations(')).toBe('');
  });

  it('not vacuous: a second fetchVibeDiscovery call in the real handler changes its count', () => {
    const real = read('sockets/biometricHandler.js');
    const mutated = inject(real, '  const tagged = await tagSpotifyDiscovery(', '  await spotify.fetchVibeDiscovery(accessToken, params);\n');
    expect(references(real)).toEqual(ALLOWED['sockets/biometricHandler.js']);
    expect(references(mutated)).not.toEqual(ALLOWED['sockets/biometricHandler.js']);
  });

  it('not vacuous: a commented-out call is not counted', () => {
    const real = read('sockets/biometricHandler.js');
    expect(references(`${real}\n// spotify.getRecommendations(token, params)\n/* searchTracksByGenres(t, g) */\n`)).toEqual(references(real));
  });
});

describe('no numeric audio target is sent, and the query is the only input', () => {
  it('spotify.js names no target_*, min_* or max_* audio key in code', () => {
    expect(spotifyTargets(read('services/spotify.js'))).toEqual([]);
  });

  it('fetchVibeDiscovery builds what it sends with toDiscoveryQuery', () => {
    const fn = body(read('services/spotify.js'), 'async function fetchVibeDiscovery(');
    expect(fn).not.toBeNull();
    expect(fn).toMatch(/toDiscoveryQuery\(/);
    expect(fn).not.toMatch(/\.\.\.params/);
  });

  // DEC-208: the heart-rate build is deleted, so the core has exactly one call to the port.
  it('the generation core calls the discovery port only as fetchTracks(params, query), once', () => {
    const found = engineFetchCalls(read('services/geminiEngine.js'));
    expect(found).toEqual(['fetchTracks(params, query)']);
  });

  it('the handler\'s Spotify block wires the emotion port on the emotion branch and the cache-only port on the heart-rate branch', () => {
    const closure = handlerSpotifyClosure(read('sockets/biometricHandler.js'));
    expect(closure).not.toBeNull();
    expect(closure).toMatch(/fetchTracks = useEmotion\s*\?\s*emotionDiscoveryPort\(/);
    expect(closure).toMatch(/:\s*heartDiscoveryPort\(\{ userId, musicProfile, bandTargets \}\)/);
    expect(closure).not.toMatch(/fetchVibeDiscovery|fetchSpotifyDiscovery/);
  });

  // SEC-DR-3 and SEC-DR-6 (BE-661): the local `skip`, the serve window and the abort signal are never a
  // request: no axios call of any discovery function in spotify.js (its URL, params or config) names them.
  // SEC-BP-14 (BE-784): the variety step is the local shaping of a pool; like the skip, it is never a request field.
const NEVER_SENT = /\b(?:skip|exclude\w*|signal|probe|variety)\b/;
  const VIBE_FNS = [
    'async function searchVibePlaylists(', 'async function getVibePlaylistTracks(', 'async function getRecommendations(',
    'async function searchTracksByGenres(', 'async function fetchVibeDiscovery(', 'async function getArtistsGenres(',
    // SEC-BP-14 (BE-784): the variety lane's planned pass makes its requests through the functions above today; a request added
    // to it later is scanned too.
    'async function fetchVibeDiscoveryPlanned(',
    // BE-815: the sloped set's second mood is read here; it makes its requests through the functions above today, and a request added to it later is scanned too.
    'async function readSlope(',
  ];
  it('the local skip, the serve window, the abort signal and the stall probe are in no axios request of the discovery functions in spotify.js', () => {
    const src = read('services/spotify.js');
    for (const decl of VIBE_FNS) {
      expect(body(src, decl)).not.toBeNull();
      expect(axiosCalls(src, decl)).not.toMatch(NEVER_SENT);
    }
    // not vacuous in the other direction: the fences read the real calls (each of the request functions has one)
    for (const decl of VIBE_FNS.filter((d) => !/fetchVibeDiscovery|getRecommendations|readSlope/.test(d))) {
      expect(axiosCalls(src, decl)).toMatch(/axios\.get\(/);
    }
  });

  it('not vacuous: a request that carries the skip, an exclusion or the signal is caught, in each request function', () => {
    const src = read('services/spotify.js');
    const cases = [
      ['async function getVibePlaylistTracks(', "params:  { limit: per },", "params:  { limit: per, skip },"],
      ['async function searchVibePlaylists(', "params:  { q, type: 'playlist',", "params:  { exclude: 1, q, type: 'playlist',"],
      ['async function searchTracksByGenres(', "params:  offset ? { q, type: 'track', limit: pageLimit, offset } :", "params:  offset ? { q, type: 'track', limit: pageLimit, offset, skip } :"],
      // SEC-BP-14 (BE-784): a request added to the planned pass is scanned, and `variety` is a field that may never be sent
      ['async function fetchVibeDiscoveryPlanned(', 'async function fetchVibeDiscoveryPlanned(', "async function fetchVibeDiscoveryPlanned(token, query, plan) {\n  await axios.get(`${BASE_API}/search`, { params: { q: query.seed_genres.join(' '), variety: plan.step } });\n}\nasync function fetchVibeDiscoveryPlanned__real("],
      ['async function getVibePlaylistTracks(', "params:  { limit: per },", "params:  { limit: per, variety: 'close' },"],
      // BE-815: a request added to readSlope is scanned, and `skip` (the local serve window) may never be sent from it
      ['async function readSlope(', 'async function readSlope(', "async function readSlope(accessToken, query, plan, slope, opts) {\n  await axios.get(`${BASE_API}/search`, { params: { q: slope.query, skip: opts.skip } });\n}\nasync function readSlope__real("],
      // RA-206 (BE-750): the stall probe in the request itself (its params, headers or config) is caught, in each request function
      ['async function getVibePlaylistTracks(', "params:  { limit: per },", "params:  { limit: per, probe },"],
      ['async function searchVibePlaylists(', "params:  { q, type: 'playlist',", "params:  { probe, q, type: 'playlist',"],
      ['async function searchTracksByGenres(', "params:  offset ? { q, type: 'track', limit: pageLimit, offset } :", "params:  offset ? { q, type: 'track', limit: pageLimit, offset, probe } :"],
      ['async function getArtistsGenres(', "/artists`, {\n          headers: authHeader(accessToken),\n          params:  { ids: batch.join(',') },\n          timeout: 10_000,", "/artists`, {\n          headers: authHeader(accessToken),\n          params:  { ids: batch.join(',') },\n          timeout: 10_000, signal,"],
    ];
    for (const [decl, from, to] of cases) {
      expect(axiosCalls(replaceOnce(src, from, to), decl)).toMatch(NEVER_SENT);
    }
  });

  it('the one send is fetchSpotifyDiscovery, and it sends only the query', () => {
    const send = handlerFn(read('sockets/biometricHandler.js'), 'send');
    expect(send).not.toBeNull();
    // BE-661: the second option is a LOCAL predicate built from the serve window; it is never a request field.
    expect(sendCalls(read('sockets/biometricHandler.js'))).toEqual([SEND_CALL]);
    expect(send).toMatch(/const skip = exclude && exclude\.size\s*\?\s*\(t\) => exclude\.has\(canonicalKey\(\{ \.\.\.t, provider: t\.provider \?\? 'spotify' \}\)\)\s*:\s*undefined;/);
    // the serve window reaches Spotify's adapter only as that predicate: its name is not inside the call (SEC-DR-2)
    expect(calls(send, 'spotify.fetchVibeDiscovery')[0]).not.toMatch(/\bexclude/);
    // RA-206: the probe the call carries is built here from two local stamps and holds nothing else (no id, no value, no text)
    expect(probeKeys(send)).toEqual(['start', 'end']);
    expect(probeBlock(send)).not.toMatch(/userId|accessToken|query|params|exclude|\braw\b|token/);
  });

  it('the emotion port takes (params, query), fails closed without a query, then sends it and refreshes the cache', () => {
    const port = handlerFn(read('sockets/biometricHandler.js'), 'emotion');
    expect(port).not.toBeNull();
    expect(port).toMatch(/return async \(params, query, refresh\) =>/);
    expect(port).toMatch(/if \(!query\) return \[\];/);
    expect(calls(port, 'fetchSpotifyDiscovery')).toEqual(['fetchSpotifyDiscovery(accessToken, musicProfile, sent, run, refresh?.excludeCanonicalKeys, refresh?.signal ?? run?.abort?.signal, variety, slope)']);
    // what it sends is the query shaped by the person's own step, built from the query's lists and the plan's own styles, nothing else
    expect(port).toMatch(/const sent = shapeQuery\(query, \{ variety, params, styles, excludeStyles, styleWords: STYLE_GENRES \}\);/);
    expect(port.indexOf('if (!query) return [];')).toBeLessThan(port.indexOf('fetchSpotifyDiscovery('));
    expect(calls(port, 'writeDiscoveryCandidates')).toEqual(['writeDiscoveryCandidates(userId, onTaste)']);
  });

  it('RA-1: the heart-rate port reads the cache, and nothing in it can reach Spotify or write the cache', () => {
    const port = handlerFn(read('sockets/biometricHandler.js'), 'heart');
    expect(port).not.toBeNull();
    expect(port).not.toMatch(SENDS);
    expect(port).not.toMatch(/\bspotify\.|accessToken|query/);
    expect(calls(port, 'readDiscoveryCandidates')).toEqual(['readDiscoveryCandidates(userId)']);
  });

  // DEC-208 / R-02 (2026-12-17): the session-open refresh lost its only caller with Live mode. Its body is
  // still pinned below (so it cannot start sending more if revived), and the live_mode door calls nothing.
  it('RA-1: only the emotion port can send — the live_mode door refreshes nothing and the session-open refresh has no caller', () => {
    const handler = read('sockets/biometricHandler.js');
    expect(callersOf(handler, 'fetchSpotifyDiscovery')).toEqual(['emotion', 'open']);
    expect(totalCalls(handler, 'fetchSpotifyDiscovery')).toBe(3); // its declaration and those two calls
    expect(callersOf(handler, 'writeDiscoveryCandidates')).toEqual(['emotion', 'open']);
    expect(totalCalls(handler, 'writeDiscoveryCandidates')).toBe(2);
    expect(callersOf(handler, 'readDiscoveryCandidates')).toEqual(['heart']);
    expect(totalCalls(handler, 'readDiscoveryCandidates')).toBe(1);
    const open = handlerFn(handler, 'open');
    expect(open).not.toBeNull();
    expect(calls(open, 'bioDiscoveryQuery')).toEqual(['bioDiscoveryQuery(musicProfile)']);
    // resilience RA-1 (round 2): the floor is claimed before the first Mongo read
    expect(calls(open, 'claimDiscoveryRefresh')).toEqual(['claimDiscoveryRefresh(userId)']);
    expect(open.indexOf('claimDiscoveryRefresh(')).toBeLessThan(open.indexOf('User.findById('));
    const code = stripComments(handler);
    const liveMode = code.slice(code.indexOf("socket.on('live_mode',"), code.indexOf("socket.on('emotion_update',"));
    expect(liveMode).toMatch(/socket\.on\('live_mode', \(\) => \{\}\);/);
    expect(totalCalls(handler, 'refreshDiscoveryOnSessionOpen')).toBe(0);
    expect(totalCalls(handler, '_refreshDiscoveryCache')).toBe(1); // its declaration only: no caller
  });

  // BE-669 (RA-18) and BE-231 RA-1: the mood-only build has exactly one caller, only on the EMOTION branch's model failure, and takes
  // nothing health-shaped. This is the wall for the one new toDiscoveryQuery call above.
  const moodBuildOf = (src) => { const c = stripComments(src); const i = c.indexOf('const buildWithoutModel = async () => {'); return i < 0 ? '' : c.slice(i, c.indexOf('\n    };\n', i)); };
  it('BE-669: the mood-only build is built from taps, profile words and the plan alone, runs only when the model step failed, and is never the heart branch', () => {
    const handler = read('sockets/biometricHandler.js');
    const code = stripComments(handler);
    const build = moodBuildOf(handler);
    expect(build).not.toBe('');
    expect(calls(build, 'toDiscoveryQuery')).toEqual(['toDiscoveryQuery(params)']);
    expect(calls(build, 'buildMoodParams')).toHaveLength(1);
    // its inputs: the taps, the profile and the plan; no heart-rate value, band, trigger or biometric sample
    expect(build).not.toMatch(/\b(?:bandTargets|heartRate|hrv|bpm|biometric|samples?|vitals?|readings?)\b/i);
    // its one caller needs the emotion trigger (useEmotion) and a model step that failed before discovery began
    expect(calls(code, 'buildWithoutModel')).toEqual(['buildWithoutModel()']);
    expect(code).toMatch(/useEmotion && !discoveryBegan \? await buildWithoutModel\(\)/);
    // it sends through the emotion port's fetchTracks, never Spotify itself
    expect(build).not.toMatch(SENDS);
  });

  it('BE-669 not vacuous: a heart value in the build, a direct send, or a caller off the emotion trigger is caught', () => {
    const handler = read('sockets/biometricHandler.js');
    const leaksHeart = replaceOnce(handler, 'const query = toDiscoveryQuery(params);', 'const query = toDiscoveryQuery({ ...params, seed_genres: bandTargets });');
    expect(moodBuildOf(leaksHeart)).toMatch(/bandTargets/);
    const sends = replaceOnce(handler, 'const query = toDiscoveryQuery(params);', 'const query = toDiscoveryQuery(params); await spotify.fetchVibeDiscovery(accessToken, query);');
    expect(moodBuildOf(sends)).toMatch(SENDS);
    const second = replaceOnce(handler, 'const moodBuild = useEmotion && !discoveryBegan ? await buildWithoutModel() : null;', 'const moodBuild = !discoveryBegan ? await buildWithoutModel() : null;');
    expect(stripComments(second)).not.toMatch(/useEmotion && !discoveryBegan \? await buildWithoutModel\(\)/);
  });

  it('not vacuous: each check fails on a mutated copy of the real file', () => {
    const handler0 = read('sockets/biometricHandler.js');
    const spotify = read('services/spotify.js');
    // the anchor is a request that exists today (the genre search's own params): a target key added there is found by the same fence
    expect(spotifyTargets(replaceOnce(spotify, "{ q, type: 'track', limit: pageLimit, offset } :", "{ q, type: 'track', limit: pageLimit, offset, target_tempo: 1 } :"))).toEqual(['target_tempo']);

    const engine = read('services/geminiEngine.js');
    expect(engineFetchCalls(replaceOnce(engine, 'tracks: await fetchTracks(params, query)', 'tracks: await fetchTracks(params)')))
      .not.toEqual(['fetchTracks(params, query)']);
    expect(engineFetchCalls(inject(engine, 'module.exports = {', 'function leak(p) { return fetchTracks(p, p); }\n')))
      .toHaveLength(2);
    // a revived live_mode refresh is caught
    const revived = replaceOnce(handler0, "socket.on('live_mode', () => {});", "socket.on('live_mode', () => { _refreshDiscoveryCache(socket.data.user._id); });");
    expect(totalCalls(revived, '_refreshDiscoveryCache')).toBe(2);

    const handler = read('sockets/biometricHandler.js');
    // SEC-DR-1: control first (the real file IS the constant), then each mutation must move the call off it.
    expect(sendCalls(handler)).toEqual([SEND_CALL]);
    const sendsParams = replaceOnce(handler, 'spotify.fetchVibeDiscovery(accessToken, query,', 'spotify.fetchVibeDiscovery(accessToken, params,');
    expect(sendCalls(sendsParams)).not.toEqual([SEND_CALL]);
    // BE-661: a send that put the serve window into the request itself is caught
    const leaksExclude = replaceOnce(handler, SEND_CALL, 'spotify.fetchVibeDiscovery(accessToken, query, { limit: DISCOVERY_FETCH_LIMIT, skip, signal, exclude })');
    expect(sendCalls(leaksExclude)).not.toEqual([SEND_CALL]);
    // ... and one that loses the local guard (the call without its skip) is caught too
    const losesSkip = replaceOnce(handler, SEND_CALL, 'spotify.fetchVibeDiscovery(accessToken, query, { limit: DISCOVERY_FETCH_LIMIT, signal })');
    expect(sendCalls(losesSkip)).not.toEqual([SEND_CALL]);
    // RA-206: a probe that carries anything beyond the two stamps is caught
    expect(probeKeys(handlerFn(handler, 'send'))).toEqual(['start', 'end']); // control: the real file
    const probeLeaks = replaceOnce(handler, '    start: () => stamp(Date.now()),', '    start: () => stamp(Date.now()),\n    userId: String(userId),');
    expect(probeKeys(handlerFn(probeLeaks, 'send'))).not.toEqual(['start', 'end']);
    const probeQuery = replaceOnce(handler, 'run.spotifyTimedOut = ', 'run.spotifyTimedOut = query && ');
    expect(probeBlock(handlerFn(probeQuery, 'send'))).toMatch(/userId|accessToken|query|params|exclude|\braw\b|token/);
    // a mutation that changes nothing must NOT count as one: the check is only as good as this difference
    expect(sendCalls(replaceOnce(handler, SEND_CALL, SEND_CALL))).toEqual([SEND_CALL]);
    const noGuard = replaceOnce(handler, 'if (!query) return [];', '');
    expect(handlerFn(noGuard, 'emotion')).not.toMatch(/if \(!query\) return \[\];/);

    // RA-1: a heart port that sends, refreshes or writes is caught, and so is a heart branch wired to the emotion port.
    const heartAnchor = '    return readDiscoveryCandidates(userId);';
    for (const leak of [
      '    await fetchSpotifyDiscovery(accessToken, musicProfile, query);\n',
      '    await writeDiscoveryCandidates(userId, []);\n',
      '    await spotify.fetchVibeDiscovery(token, q);\n',
    ]) {
      expect(handlerFn(inject(handler, heartAnchor, leak), 'heart')).toMatch(SENDS);
    }
    const heartSends = inject(handler, heartAnchor, '    await fetchSpotifyDiscovery(accessToken, musicProfile, query);\n');
    expect(callersOf(heartSends, 'fetchSpotifyDiscovery')).not.toEqual(['emotion', 'open']);
    const wiredWrong = replaceOnce(handler, ': heartDiscoveryPort({ userId, musicProfile, bandTargets })', ': emotionDiscoveryPort({ userId, accessToken: spotifyToken, musicProfile, bandTargets })');
    expect(handlerSpotifyClosure(wiredWrong)).not.toMatch(/:\s*heartDiscoveryPort\(\{ userId, musicProfile, bandTargets \}\)/);

    const fvd = body(inject(spotify, '  const genreSearch', '  const leaked = { ...params };\n'), 'async function fetchVibeDiscovery(');
    expect(fvd).toMatch(/\.\.\.params/);
  });
});
