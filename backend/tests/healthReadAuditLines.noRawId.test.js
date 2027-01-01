'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);

// BE-782 (SEC-BP-7, T1): the health-read audit lines and their neighbours named the user by the raw id. The keyed
// pseudonym (`userLogId`: `u-` and 22 base64url characters) is the one reference every other withdrawal, erasure and
// deletion line uses (owner's ruling 2026-12-22). Behavioural for the audit helper (every caller of it, the new baseline
// read's included); a text test for the controller and handler lines that need a whole request to run.
//   Left to their own rows, on purpose: BE-598 (`youtubeRetention.worker.js` purging, `[hydrateLibrary]`, the `[gen]`
//   playlist_ready / playlist_error lines) and BE-653's declarations.

const fs = require('fs');
const path = require('path');
const { logBiometricAccess, auditedDecrypt } = require('../app/utils/biometricAudit');
const { userLogId } = require('../app/services/privacy/logId');
const { encrypt } = require('../app/utils/encryption');

const RAW_ID = '6ac4f1735f6b0330a04313c9';

describe('the biometric-access line', () => {
  let lines;
  beforeEach(() => { lines = []; jest.spyOn(console, 'info').mockImplementation((...a) => { lines.push(a.map(String).join(' ')); }); });
  afterEach(() => jest.restoreAllMocks());

  test('names the keyed pseudonym, never the id, and carries only the purpose, the time and the count', () => {
    logBiometricAccess(RAW_ID, 'pulse.restingBaseline', { count: 4 });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[biometric-access\] user=u-[A-Za-z0-9_-]{22} purpose=pulse\.restingBaseline at=\S+ count=4$/);
    expect(lines[0]).toContain(`user=${userLogId(RAW_ID)} `);
    expect(lines[0]).not.toContain(RAW_ID);
  });

  test('the same user reads the same on every line; another user reads differently; no id reads u-none, never a hash of "null"', () => {
    logBiometricAccess(RAW_ID, 'a');
    logBiometricAccess(RAW_ID, 'b');
    logBiometricAccess('6ac4f1735f6b0330a04313ca', 'c');
    logBiometricAccess(null, 'd');
    const who = lines.map((l) => /user=(\S+)/.exec(l)[1]);
    expect(who[0]).toBe(who[1]);
    expect(who[2]).not.toBe(who[0]);
    expect(who[3]).toBe('u-none');
  });

  test('the returned record is unchanged (a caller aggregating by id still can); only the printed line is pseudonymised', () => {
    const rec = logBiometricAccess(RAW_ID, 'x', { count: 1 });
    expect(rec).toMatchObject({ tag: 'biometric-access', userId: RAW_ID, purpose: 'x', count: 1 });
  });

  test('auditedDecrypt logs through the same line: the decrypted value and the id are in no line', () => {
    const blob = encrypt('secret-value-7731', RAW_ID);
    expect(auditedDecrypt(RAW_ID, 'test', blob)).toBe('secret-value-7731');
    expect(lines.join('\n')).not.toContain(RAW_ID);
    expect(lines.join('\n')).not.toContain('secret-value-7731');
  });
});

describe('the controller and handler lines, read as text', () => {
  const APP = path.join(__dirname, '../app');
  const src = (rel) => fs.readFileSync(path.join(APP, rel), 'utf8');
  // A raw id: a `${…}` that holds an id expression (`_id`, `userId`) and is not itself `userLogId(…)`. `for user ${userLogId(…)}`
  // is the pseudonym and passes; `${err.message}` is not an id.
  const RAW = /\$\{(?!userLogId\()[^}]*\b(?:_id|userId)\b[^}]*\}/;
  const linesWith = (rel, tag) => src(rel).split('\n').filter((l) => l.includes(tag));

  test.each([
    ['controllers/integrationsController.js', '[garmin] backfill skipped'],
    ['controllers/integrationsController.js', '[healthBatch] recv'],
    ['controllers/integrationsController.js', '[healthBatch] FAILED user='], // the v2 line (`FAILED v2`) names nobody
    ['sockets/biometricHandler.js', '[gen] recv request_playlist'],
  ])('%s: the %s line names userLogId(...), not the raw id', (rel, tag) => {
    const found = linesWith(rel, tag);
    expect(found.length).toBeGreaterThan(0); // not vacuous: the line exists
    for (const l of found) {
      expect(l).toMatch(/userLogId\(/);
      expect(l).not.toMatch(RAW);
    }
  });

  test('not vacuous: the check catches the old forms', () => {
    expect('console.info(`[garmin] backfill skipped — no current Art.9 consent for user ${user._id}`);').toMatch(RAW);
    expect('console.warn(`[healthBatch] FAILED user=${req.user?._id}: ${err.message}`);').toMatch(RAW);
    expect('console.warn(`x user=${userId}`);').toMatch(RAW);
    // ... and passes the pseudonym and a value that is not an id
    expect('console.warn(`for user ${userLogId(user._id)} ${err.message}`);').not.toMatch(RAW);
    expect('console.warn(`[healthBatch] recv platform=${p} samples=${n} user=${req.user?._id}`);').toMatch(RAW);
    expect('`[gen] recv request_playlist reqId=${reqId} user=${socket?.data?.user?._id ?? \'\'}`').toMatch(RAW);
  });

  test('both modules import the helper', () => {
    expect(src('controllers/integrationsController.js')).toMatch(/require\('\.\.\/services\/privacy\/logId'\)/);
    expect(src('sockets/biometricHandler.js')).toMatch(/require\('\.\.\/services\/privacy\/logId'\)/);
    expect(src('utils/biometricAudit.js')).toMatch(/require\('\.\.\/services\/privacy\/logId'\)/);
  });
});
