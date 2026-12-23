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
