'use strict';

// Retry delay is 0 in test env so tests don't hang on setTimeout
const delayMs = (ms) =>
  process.env.NODE_ENV === 'test'
    ? Promise.resolve()
    : new Promise(r => setTimeout(r, ms));

// Longest Retry-After withRetry will sleep through, and the wait when the header is missing or unreadable.
const MAX_WAIT_MS = 30_000;
const DEFAULT_WAIT_MS = 1000;
const MIN_WAIT_MS = 1000;

/**
 * Retry-After (RFC 9110) as milliseconds: delta-seconds (a finite number of 0 or more) or an
 * HTTP-date (Date.parse(h) - Date.now()), with a 1 s floor. A digits-only value too large for a
 * double is `Infinity` (above every cap, never "retry in 1 s"). A missing, negative, NaN or
 * unreadable value is `null`: the caller picks its own bounded default, never zero.
 * The one reader for withRetry and for services/spotify.js.
 * @param {Record<string, string>|undefined} headers
 * @returns {number|null}
 */
function parseRetryAfterMs(headers) {
  const h = String(headers?.['retry-after'] ?? '').trim();
  let ms = null;
  if (/^\d+(\.\d+)?$/.test(h)) { ms = Number(h) * 1000; if (!Number.isFinite(ms)) return Infinity; }
  else if (/[A-Za-z]{3}/.test(h)) { const at = Date.parse(h); if (Number.isFinite(at)) ms = at - Date.now(); } // an HTTP-date names its day and month
  if (ms === null || !Number.isFinite(ms)) return null;
  return Math.max(ms, MIN_WAIT_MS);
}

/**
 * Wraps an async function with exponential-backoff retry.
 * Specifically handles HTTP 429 responses using the Retry-After header; a 429 with the body
 * reason QUOTA_EXCEEDED is never retried, and one whose Retry-After is above 30 s is rethrown at once.
 * Retry-After is read by parseRetryAfterMs: seconds or an HTTP-date, a 1 s floor. When it gives no
 * usable wait the backoff is DEFAULT_WAIT_MS * 2 ** attempt (1 s, 2 s, 4 s); a digits-only value too
 * large for a double is above the cap and is rethrown.
 *
 * @param {() => Promise<any>} fn        - The async operation to attempt
 * @param {number}             maxRetries - Max additional attempts after first failure (default 3)
 */
async function withRetry(fn, maxRetries = 3) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const is429 = err.response?.status === 429;
      // Spotify's rate-limits page: a 429 whose body reason is QUOTA_EXCEEDED is an exhausted
      // quota ("retrying won't help"), unlike a plain rate limit, which Retry-After clears.
      if (is429 && err.response?.data?.error?.reason === 'QUOTA_EXCEEDED') throw err;
      const hasRetries = attempt < maxRetries;

      if (is429 && hasRetries) {
        const waitMs = parseRetryAfterMs(err.response.headers) ?? DEFAULT_WAIT_MS * 2 ** attempt;
        // A large Retry-After (Spotify sends hours) is not slept through: it would park the caller
        // for that long. Above the cap the 429 is rethrown at once so the caller's fallback runs.
        if (waitMs > MAX_WAIT_MS) throw err;
        const jitter = Math.floor(Math.random() * 300);
        await delayMs(waitMs + jitter);
      } else {
        throw err;
      }
    }
  }
}

module.exports = { withRetry, parseRetryAfterMs };
