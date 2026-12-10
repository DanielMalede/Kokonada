'use strict';

// BE-053 (CMP-139) S4 — the daily Spotify token-health job: the worker, its schedule and its settings.

jest.mock('../app/services/privacy/spotifyRevocation', () => ({ runTokenHealth: jest.fn() }));

const fs = require('fs');
const path = require('path');
const { runTokenHealth } = require('../app/services/privacy/spotifyRevocation');
const worker = require('../app/workers/spotifyTokenHealth.worker');

const RESULT = { checked: 3, alive: 2, marked: 1, cleared: 0, confirmed: 0, forced: 0, held: 0, overdue: 0, transient: 0, breaker: 'closed', recheckErrors: 0, purgeFailures: 0 };

describe('spotifyTokenHealth.worker', () => {
  beforeEach(() => jest.clearAllMocks());

  it('runs the service once and returns its counts; the payload is ignored', async () => {
    runTokenHealth.mockResolvedValueOnce(RESULT);
    await expect(worker.process({ data: {} })).resolves.toEqual(RESULT);
    expect(runTokenHealth).toHaveBeenCalledTimes(1);
    expect(runTokenHealth).toHaveBeenCalledWith();
  });

  it('fails the job when any purge failed, so the worker logs it and the run is visible', async () => {
    runTokenHealth.mockResolvedValueOnce({ ...RESULT, purgeFailures: 2 });
    await expect(worker.process({ data: {} })).rejects.toThrow(/spotify token health: 2 purge failure/);
  });

  // RA-7: a re-check that errored (our database, mid-refresh) erased nothing and is retried tomorrow; it
  // is counted in the line but does not fail the job.
  it('does not fail the job on re-check errors alone', async () => {
    runTokenHealth.mockResolvedValueOnce({ ...RESULT, recheckErrors: 3 });
    await expect(worker.process({ data: {} })).resolves.toMatchObject({ recheckErrors: 3 });
  });

  it('the failure message carries counts only', async () => {
    runTokenHealth.mockResolvedValueOnce({ ...RESULT, purgeFailures: 1 });
    const err = await worker.process({ data: {} }).catch((e) => e);
    expect(err.message).not.toMatch(/[0-9a-f]{24}|@/i);
  });
});

describe('the schedule (backend/app/index.js)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../app/index.js'), 'utf8');

  // BE-373: the pattern goes through tokenHealthCron (default 03:15 daily; less than daily falls back).
  it('registers the repeatable at SPOTIFY_TOKEN_HEALTH_CRON through the daily guard, with an empty payload', () => {
    expect(src).toMatch(/scheduleRepeatable\(\s*QUEUES\.SPOTIFY_TOKEN_HEALTH,\s*tokenHealthCron\(process\.env\.SPOTIFY_TOKEN_HEALTH_CRON\),\s*\{\}\s*\)/);
    expect(src).toMatch(/const \{ tokenHealthCron \} = require\('\.\/workers\/spotifyTokenHealth\.worker'\)/);
  });

  it('registers it inside the in-process worker block, like sessionTrim', () => {
    const block = src.slice(src.indexOf('if (inProcessWorkers.length)'), src.indexOf('Graceful shutdown'));
    expect(block).toContain('QUEUES.SESSION_TRIM');
    expect(block).toContain('QUEUES.SPOTIFY_TOKEN_HEALTH');
  });
});

describe('the settings are documented in backend/.env.example (names and defaults only)', () => {
  const example = fs.readFileSync(path.join(__dirname, '../.env.example'), 'utf8');
  const service = fs.readFileSync(path.join(__dirname, '../app/services/privacy/spotifyRevocation.js'), 'utf8');

  it.each([
    ['SPOTIFY_TOKEN_HEALTH_CRON', '15 3 * * *'],
    ['SPOTIFY_TOKEN_HEALTH_BATCH', '100'],
    ['SPOTIFY_REVOCATION_CONFIRM_DAYS', '2'],
    ['SPOTIFY_REVOCATION_HOLD_MAX_DAYS', '3'],
    ['SPOTIFY_REVOCATION_BREAKER_MIN', '3'],
    ['SPOTIFY_REVOCATION_BREAKER_RATIO', '0.10'],
    ['SPOTIFY_REVOCATION_MARKED_WAIT_MINUTES', '45'],
  ])('%s=%s', (name, value) => {
    expect(example.split(/\r?\n/)).toContain(`${name}=${value}`);
  });

  it('every variable the service reads is documented', () => {
    const read = [...service.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((m) => m[1]);
    expect(read.length).toBeGreaterThan(0);
    for (const name of read) expect(example).toMatch(new RegExp(`^${name}=`, 'm'));
  });
});
