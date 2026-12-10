'use strict';

const { runTokenHealth } = require('../services/privacy/spotifyRevocation');

// BE-053 (CMP-139): the daily Spotify token-health run — a forced refresh for every linked user, and
// the confirm (unlink + purge) of a revocation made on Spotify's side. All the logic, and its one
// counts-only `[spotifyRevocation]` line, live in services/privacy/spotifyRevocation.js. The payload is
// `{}`; a run with a failed purge fails the job, so the worker logs it (a failed purge stays owed and
// the daily sessionTrim sweep finishes it).
async function processJob() {
  const result = await runTokenHealth();
  // RA-7: only a purge failure fails the job (an erasure left owed). A re-check error erased nothing and
  // is counted in the line (`recheckErrors=`).
  if (result.purgeFailures > 0) {
    throw new Error(`spotify token health: ${result.purgeFailures} purge failure(s)`);
  }
  return result;
}

// BE-373 (SEC365-4): the revocation check's day counts (confirm on day 2, the hold bound on day 3, all
// under Spotify's 5 days) assume the run fires at least once a day. A SPOTIFY_TOKEN_HEALTH_CRON that
// fires less often, or that cannot be read, falls back to the default with one line naming it.
const DEFAULT_TOKEN_HEALTH_CRON = '15 3 * * *';
const DAY_MS = 24 * 3600 * 1000;
// A year from a fixed start that crosses a leap February: every month length, every weekday, the
// month-end and the 29 February cases all fall inside it.
const CHECK_FROM = Date.UTC(2027, 11, 1);
const CHECK_SPAN_MS = 400 * DAY_MS;

// The same cron parser BullMQ schedules the repeatable with: bullmq depends on cron-parser (4.x, its
// `parseExpression`), so the check reads the pattern exactly as the scheduler will. It is not a direct
// dependency of ours and bullmq stays reached only through app/queues/ (tests/userJobPurge.guards.test.js):
// a static require of the parser alone. Should it ever be missing or change its API, firesDaily throws and
// every set pattern falls back to the daily default — the check fails toward daily, never away from it.
function cronParser() {
  return require('cron-parser');
}

// True when no gap between two consecutive fires is longer than a day, over CHECK_SPAN_MS. Walks a day
// at a time: from a fire f, the LAST fire at or before f + MAX_GAP_MS must come after f. Read in the
// PROCESS zone, as BullMQ reads the repeatable (app/queues/queue.js passes no `utc` or `tz`; the audit's
// RA-4 at c0a5882): a daylight-saving change there moves a daily fire by an hour, so the longest gap
// allowed is a day and an hour. Throws on an unreadable pattern.
const MAX_GAP_MS = DAY_MS + 3600 * 1000;
function firesDaily(pattern) {
  const { parseExpression } = cronParser();
  const at = (date, step) => parseExpression(pattern, { currentDate: new Date(date) })[step]().getTime();
  let fire = at(CHECK_FROM - 1, 'next');
  if (fire - CHECK_FROM > MAX_GAP_MS) return false;
  while (fire < CHECK_FROM + CHECK_SPAN_MS) {
    const last = at(fire + MAX_GAP_MS + 1, 'prev');
    if (last <= fire) return false;
    fire = last;
  }
  return true;
}

// Only a value shaped like a cron pattern is quoted in the line: 5 or 6 whitespace-separated fields, each
// made of numbers, `*`, `?`, `L`/`W`, three-letter month or day names and the separators `, - / #`
// (RA-5 at c0a5882). Anything else — a credential pasted into the variable — is never echoed.
const NAME = '(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|SUN|MON|TUE|WED|THU|FRI|SAT)';
const ATOM = `(?:\\*|\\?|L|LW|\\d{1,2}[LW]?|${NAME})`;
const PART = `${ATOM}(?:[-/#](?:\\d{1,2}|${NAME}))?`;
const CRON_FIELD = new RegExp(`^${PART}(?:,${PART})*$`, 'i');
function cronShaped(pattern) {
  const fields = pattern.split(/\s+/);
  return pattern.length <= 100 && (fields.length === 5 || fields.length === 6) && fields.every((f) => CRON_FIELD.test(f));
}

function tokenHealthCron(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return DEFAULT_TOKEN_HEALTH_CRON;
  const pattern = String(raw).trim();
  let daily = false;
  try {
    daily = firesDaily(pattern);
  } catch {
    daily = false;
  }
  if (daily) return pattern;
  const shown = cronShaped(pattern) ? `"${pattern}"` : '(a value not shaped like a cron pattern)';
  console.warn(`[spotifyTokenHealth] SPOTIFY_TOKEN_HEALTH_CRON ${shown} fires less often than once a day or cannot be read; using "${DEFAULT_TOKEN_HEALTH_CRON}"`);
  return DEFAULT_TOKEN_HEALTH_CRON;
}

module.exports = { process: processJob, tokenHealthCron, DEFAULT_TOKEN_HEALTH_CRON };
