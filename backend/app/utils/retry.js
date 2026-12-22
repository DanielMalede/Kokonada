'use strict';

// Retry delay is 0 in test env so tests don't hang on setTimeout
const delayMs = (ms) =>
  process.env.NODE_ENV === 'test'
    ? Promise.resolve()
    : new Promise(r => setTimeout(r, ms));

// Longest Retry-After withRetry will sleep through.
const MAX_WAIT_SEC = 30;

/**
 * Wraps an async function with exponential-backoff retry.
 * Specifically handles HTTP 429 responses using the Retry-After header; a 429 with the body
 * reason QUOTA_EXCEEDED is never retried, and one whose Retry-After is above 30 s is rethrown at once.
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
        const retryAfterSec = parseInt(err.response.headers?.['retry-after'] || '1', 10);
        // A large Retry-After (Spotify sends hours) is not slept through: it would park the caller
        // for that long. Above the cap the 429 is rethrown at once so the caller's fallback runs.
        if (retryAfterSec > MAX_WAIT_SEC) throw err;
        const jitter = Math.floor(Math.random() * 300);
        await delayMs(retryAfterSec * 1000 + jitter);
      } else {
        throw err;
      }
    }
  }
}

module.exports = { withRetry };
