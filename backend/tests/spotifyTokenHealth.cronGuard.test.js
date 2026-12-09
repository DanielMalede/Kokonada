'use strict';

// The resilience audit of #366 at c0a5882 on BE-373's guard:
//   RA-4 (S3): BullMQ reads the repeatable's pattern in the PROCESS zone (app/queues/queue.js passes no `utc`
//     or `tz`), so the guard must read it the same way — no `utc: true`. A daylight-saving change in the
//     process zone moves a daily fire by an hour, which must not count as "less than daily".
//   RA-5 (S3): only a value of 5 or 6 cron-shaped fields is quoted in the fallback line; anything else (a
//     credential pasted into the variable) is never echoed.
//   RA-6 (S3): cron-parser is not a direct dependency (BE-391); pin that the worker's `cron-parser` is the
//     very file bullmq loads, so the guard and the scheduler read the pattern with the same parser.

jest.mock('../app/services/privacy/spotifyRevocation', () => ({ runTokenHealth: jest.fn() }));

const path = require('path');
const { execFileSync } = require('child_process');

const ORIGINAL_TZ = process.env.TZ;
let lines;
beforeEach(() => {
  lines = [];
  for (const m of ['log', 'info', 'warn', 'error']) jest.spyOn(console, m).mockImplementation((...a) => lines.push(a.join(' ')));
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.resetModules();
  jest.dontMock('cron-parser');
  if (ORIGINAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = ORIGINAL_TZ;
});

describe('RA-4: the guard reads the pattern in the scheduler\'s zone', () => {
  it('passes cron-parser no `utc` and no `tz`, as BullMQ\'s repeatable does', () => {
    const seen = [];
    jest.doMock('cron-parser', () => {
      const real = jest.requireActual('cron-parser');
      return { ...real, parseExpression: (p, opts) => { seen.push(opts); return real.parseExpression(p, opts); } };
    });
    const { tokenHealthCron } = require('../app/workers/spotifyTokenHealth.worker');
    expect(tokenHealthCron('0 4 * * *')).toBe('0 4 * * *');
    expect(seen.length).toBeGreaterThan(0);
    for (const opts of seen) {
      expect(opts).not.toHaveProperty('utc');
      expect(opts).not.toHaveProperty('tz');
    }
  });

  // The zone is a process's, set before it starts: jest's process.env is a copy, so setting TZ inside a test
  // reaches nothing on Linux. Each zone runs the real guard in a fresh Node process with TZ set.
  function guardIn(tz, patterns) {
    const script = [
      "const off = (m) => new Date(Date.UTC(2028, m, 15)).getTimezoneOffset();",
      "const { tokenHealthCron } = require('./app/workers/spotifyTokenHealth.worker');",
      "const lines = []; console.warn = (...a) => lines.push(a.join(' '));",
      `const out = ${JSON.stringify(patterns)}.map((p) => tokenHealthCron(p));`,
      "process.stdout.write(JSON.stringify({ dst: off(0) !== off(6), out, lines }));",
    ].join('\n');
    const stdout = execFileSync(process.execPath, ['-e', script], {
      cwd: path.join(__dirname, '..'),
      env: { ...process.env, TZ: tz, NODE_ENV: 'test', ENCRYPTION_KEY: 'a'.repeat(64) },
      encoding: 'utf8',
      timeout: 60_000,
    });
    return JSON.parse(stdout);
  }

  it.each([['America/New_York'], ['Asia/Jerusalem'], ['Europe/London']])(
    'in %s (daylight saving within the checked year) a daily pattern is kept, a two-day one still falls back',
    (tz) => {
      const r = guardIn(tz, ['15 3 * * *', '0 */6 * * *', '0 3 */2 * *']);
      expect(r.dst).toBe(true); // precondition: the zone really changes its offset during the year
      expect(r.out).toEqual(['15 3 * * *', '0 */6 * * *', '15 3 * * *']);
      expect(r.lines).toHaveLength(1); // only the two-day pattern's fallback
      expect(r.lines[0]).toContain('"0 3 */2 * *"');
    },
    60_000,
  );
});

describe('RA-5: only a cron-shaped value of 5 or 6 fields is quoted', () => {
  it.each([
    ['abcde fghij klmno pqrst uvwxy'],
    ['sk live 51Habc def ghi'],
    ['AKIA EXAMPLE KEY VALUE HERE'],
    ['password'],
    ['15 3 * *'],
    ['1 2 3 4 5 6 7'],
  ])('%p is never echoed', (raw) => {
    const { tokenHealthCron } = require('../app/workers/spotifyTokenHealth.worker');
    expect(tokenHealthCron(raw)).toBe('15 3 * * *');
    const named = lines.filter((l) => l.includes('[spotifyTokenHealth]'));
    expect(named).toHaveLength(1);
    expect(named[0]).not.toContain(`"${raw}"`);
    expect(named[0]).toContain("(a value not shaped like a cron pattern)");
  });

  it.each([
    ['0 3 */2 * *'],
    ['15 3 * * MON-FRI'],
    ['0 0 3 1 JAN *'],
    ['0 3 1,15 * *'],
  ])('a cron-shaped %p is quoted', (raw) => {
    const { tokenHealthCron } = require('../app/workers/spotifyTokenHealth.worker');
    expect(tokenHealthCron(raw)).toBe('15 3 * * *');
    const named = lines.filter((l) => l.includes('[spotifyTokenHealth]'));
    expect(named).toHaveLength(1);
    expect(named[0]).toContain(`"${raw}"`);
  });
});

describe('RA-6: the worker\'s cron-parser is the one bullmq loads', () => {
  it('both resolve to the same file', () => {
    const workerDir = path.join(__dirname, '..', 'app', 'workers');
    const fromWorker = require.resolve('cron-parser', { paths: [workerDir] });
    const fromBullmq = require.resolve('cron-parser', { paths: [path.dirname(require.resolve('bullmq'))] });
    expect(fromWorker).toBe(fromBullmq);
    expect(typeof require(fromWorker).parseExpression).toBe('function');
  });
});
