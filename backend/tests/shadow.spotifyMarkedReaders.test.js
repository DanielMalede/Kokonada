'use strict';

// BE-377 (CMP-139, Terms App. A §5 ¶3), T7 — a structural guard over the readers of a user's Spotify
// link and of the Spotify-derived Live stores. From the mark on, an account counts as disconnected
// (backend/app/utils/providerSelect.js spotifyUsable; spotify.getValidToken forces a refresh; the socket
// handler's fresh reads). A NEW reader that tests the token blob itself, decrypts the Spotify token
// outside the token door, or reads the `disc:bio:` cache or the Live buffer would bypass that, so every
// such use in backend/app is pinned here, per file and by count, each with the reason it is safe. A new
// use fails this test until it is reviewed against the mark and added with its reason.
//
// Comments are stripped before counting, so prose that names a pattern never counts.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');

const PATTERNS = Object.freeze({
  blob:      /spotifyToken\??\.blob/g,                        // the stored link, tested or read directly
  getToken:  /getToken\(\s*['"]spotifyToken['"]\s*\)/g,       // the Spotify token decrypted
  readDisc:  /\breadDiscoveryCandidates\s*\(/g,               // the user-scoped disc:bio: cache
  getBuffer: /\bgetBuffer\s*\(/g,                             // the Live buffer of Spotify tracks
});

// file (relative to backend/app) → the exact counts, and why each use is safe for a marked account.
const ALLOWED = Object.freeze({
  'utils/providerSelect.js': {
    counts: { blob: 1 },
    why: 'spotifyUsable: the one definition of "connected" (a token AND no mark), R1',
  },
  'services/spotify.js': {
    counts: { blob: 9, getToken: 4 },
    why: 'the token door: getValidToken forces a refresh for a marked account (R3) and digests the refused '
      + 'token for its cooldown (C1); refreshStoredToken, persistRefreshedToken and markRevocationSuspected '
      + 'are the compare-and-set writes and the re-check\'s refresh',
  },
  'sockets/biometricHandler.js': {
    counts: { blob: 2, readDisc: 1, getBuffer: 1 },
    why: 'R5 (the marked-account guard before generation reads anything), stillLinkedToSpotify (predicate Q, '
      + 'R8/R10); the disc:bio: read is only reached after R5; the buffer read is gated by spotifyMarkedNow (R9)',
  },
  'services/privacy/spotifyRevocation.js': {
    counts: { blob: 3 },
    why: 'the daily re-check and its confirm: reads the marked link on purpose, to settle the mark',
  },
  'services/privacy/spotifyErasure.js': {
    counts: { blob: 1 },
    why: 'the erasure and settle-before-link paths: read the link on purpose, to erase it',
  },
  'services/musicProfileService.js': {
    counts: { blob: 1 },
    why: '_spotifyStillLinked gates a profile WRITE after a build; it reads no Spotify-derived data',
  },
  'controllers/integrationsController.js': {
    counts: { blob: 1 },
    why: 'spotifyStatus (the dead per-provider route, BE-380): req.user has no blob, so it never reads one',
  },
  'services/discovery/discoveryCache.js': {
    counts: { readDisc: 1 },
    why: 'the definition of readDiscoveryCandidates',
  },
  'repositories/shadowBufferRepo.js': {
    counts: { getBuffer: 1 },
    why: 'the definition of getBuffer',
  },
});

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|[^:'"`])\/\/.*$/, '$1'))
    .join('\n');
}

function countUses(src) {
  const code = stripComments(src);
  const counts = {};
  for (const [name, re] of Object.entries(PATTERNS)) {
    const n = (code.match(re) || []).length;
    if (n) counts[name] = n;
  }
  return counts;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return e.name.endsWith('.js') ? [full] : [];
  });
}

function scanApp() {
  const found = {};
  for (const file of walk(APP)) {
    const counts = countUses(fs.readFileSync(file, 'utf8'));
    if (Object.keys(counts).length) found[path.relative(APP, file).split(path.sep).join('/')] = counts;
  }
  return found;
}

describe('the scanner itself', () => {
  it('counts each pattern in code and ignores it in comments', () => {
    const src = [
      "const a = user.spotifyToken?.blob; // spotifyToken.blob in a comment",
      "/* readDiscoveryCandidates(userId) */",
      "const t = user.getToken('spotifyToken');",
      "await readDiscoveryCandidates(id); await repo.getBuffer(id, key);",
      "User.exists({ 'spotifyToken.blob': { $type: 'string' } });",
    ].join('\n');
    expect(countUses(src)).toEqual({ blob: 2, getToken: 1, readDisc: 1, getBuffer: 1 });
  });
});

describe('BE-377: every reader of the Spotify link and the Spotify-derived Live stores is reviewed', () => {
  const found = scanApp();

  it('no file outside the allow-list uses one', () => {
    const unreviewed = Object.keys(found).filter((f) => !ALLOWED[f]);
    expect(unreviewed).toEqual([]);
  });

  it('each allowed file uses exactly the reviewed count (a new use is reviewed before it lands)', () => {
    const actual = Object.fromEntries(Object.keys(ALLOWED).map((f) => [f, found[f] || {}]));
    const expected = Object.fromEntries(Object.entries(ALLOWED).map(([f, v]) => [f, v.counts]));
    expect(actual).toEqual(expected);
  });

  it('every entry carries its reason', () => {
    for (const v of Object.values(ALLOWED)) expect(v.why.length).toBeGreaterThan(20);
  });
});
