'use strict';

// CMP-590-2 — Spotify's rate-limits page (developer.spotify.com/documentation/web-api/concepts/rate-limits):
// a 429 whose body carries "reason": "QUOTA_EXCEEDED" is an exhausted quota, not a burst, and
// "retrying won't help". A 429 without a reason is a rate limit and keeps its Retry-After retries.
// withRetry has other callers (YouTube, the LLM client, ReccoBeats): their 429 behaviour must not move.

process.env.NODE_ENV = 'test';
const { withRetry } = require('../app/utils/retry');

const err429 = (reason) => Object.assign(new Error('429'), {
  response: { status: 429, headers: { 'retry-after': '1' }, data: reason ? { error: { status: 429, message: 'Too many requests', reason } } : { error: { status: 429 } } },
});

describe('withRetry and QUOTA_EXCEEDED', () => {
  it('never retries a 429 whose body reason is QUOTA_EXCEEDED', async () => {
    const fn = jest.fn().mockRejectedValue(err429('QUOTA_EXCEEDED'));
    await expect(withRetry(fn)).rejects.toMatchObject({ response: { status: 429 } });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a plain 429 still retries up to maxRetries (4 calls by default)', async () => {
    const fn = jest.fn().mockRejectedValue(err429());
    await expect(withRetry(fn)).rejects.toMatchObject({ response: { status: 429 } });
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it('a plain 429 that clears on the second try returns the result', async () => {
    const fn = jest.fn().mockRejectedValueOnce(err429()).mockResolvedValueOnce('ok');
    await expect(withRetry(fn)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('a 429 with some other reason is still a rate limit (retried)', async () => {
    const fn = jest.fn().mockRejectedValue(err429('SOMETHING_ELSE'));
    await expect(withRetry(fn, 2)).rejects.toBeDefined();
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('a non-429 error is never retried', async () => {
    const fn = jest.fn().mockRejectedValue(Object.assign(new Error('500'), { response: { status: 500 } }));
    await expect(withRetry(fn)).rejects.toBeDefined();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

// RA-9 / L-2 — in production withRetry really sleeps for Retry-After. A provider that answers with
// a large one (Spotify sends hours) must not park a request, a socket handler or a worker for that
// long: above 30 s the 429 is rethrown at once, so the caller's own fallback runs. A short one is
// still waited out and retried.
describe('withRetry and a large Retry-After (NODE_ENV=production, fake timers)', () => {
  const realEnv = process.env.NODE_ENV;
  beforeEach(() => { process.env.NODE_ENV = 'production'; jest.useFakeTimers(); });
  afterEach(() => { process.env.NODE_ENV = realEnv; jest.useRealTimers(); });
  const with429 = (retryAfter) => Object.assign(new Error('429'), {
    response: { status: 429, headers: { 'retry-after': String(retryAfter) }, data: { error: { status: 429 } } },
  });

  it('rethrows at once when Retry-After is above 30 s: one call, no timer', async () => {
    const fn = jest.fn().mockRejectedValue(with429(31));
    await expect(withRetry(fn)).rejects.toMatchObject({ response: { status: 429 } });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('rethrows at once for an hours-long Retry-After', async () => {
    const fn = jest.fn().mockRejectedValue(with429(7200));
    await expect(withRetry(fn)).rejects.toBeDefined();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a Retry-After of exactly 30 s is still waited out and retried', async () => {
    const fn = jest.fn().mockRejectedValueOnce(with429(30)).mockResolvedValueOnce('ok');
    const p = withRetry(fn);
    await Promise.resolve();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(1);
    await jest.advanceTimersByTimeAsync(30_400);
    await expect(p).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('a short Retry-After is waited and retried', async () => {
    const fn = jest.fn().mockRejectedValueOnce(with429(2)).mockResolvedValueOnce('ok');
    const p = withRetry(fn);
    await jest.advanceTimersByTimeAsync(2_400);
    await expect(p).resolves.toBe('ok');
  });
});
