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

// RA-12 — withRetry reads Retry-After with the same semantics as spotify.js: delta-seconds or an
// HTTP-date, a 1 s floor; an invalid, NaN or negative value waits a bounded default (never zero, never
// an immediate retry); a wait above 30 s rethrows. Each wait is pinned (jitter held at 0).
describe('withRetry — the wait for each Retry-After form (NODE_ENV=production, fake timers)', () => {
  const realEnv = process.env.NODE_ENV;
  const NOW = 1_800_000_000_000;
  let timeoutSpy;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    jest.useFakeTimers();
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    jest.spyOn(Math, 'random').mockReturnValue(0);
    timeoutSpy = jest.spyOn(global, 'setTimeout');
  });
  afterEach(() => { process.env.NODE_ENV = realEnv; jest.restoreAllMocks(); jest.useRealTimers(); });

  const with429 = (header) => Object.assign(new Error('429'), {
    response: { status: 429, headers: header === undefined ? {} : { 'retry-after': header }, data: { error: { status: 429 } } },
  });
  // the delay of the one sleep withRetry asks for, or null when it rethrows without sleeping
  async function waitFor(header) {
    const fn = jest.fn().mockRejectedValueOnce(with429(header)).mockResolvedValueOnce('ok');
    timeoutSpy.mockClear();
    const p = withRetry(fn);
    const settled = p.then(() => 'resolved', () => 'rejected');
    await Promise.resolve(); await Promise.resolve();
    const sleeps = timeoutSpy.mock.calls.map((c) => c[1]).filter((ms) => typeof ms === 'number');
    if (sleeps.length) { await jest.advanceTimersByTimeAsync(sleeps[0] + 1); await settled; }
    else await settled;
    return { sleeps, calls: fn.mock.calls.length, outcome: await settled };
  }

  it.each([
    ['numeric seconds', '5', 5000],
    ['decimal seconds', '1.5', 1500],
    ['zero (the 1 s floor)', '0', 1000],
    ['the 30 s limit itself', '30', 30_000],
    ['an HTTP-date 10 s ahead', new Date(NOW + 10_000).toUTCString(), 10_000],
    ['an HTTP-date in the past (the 1 s floor)', new Date(NOW - 60_000).toUTCString(), 1000],
  ])('%s waits the pinned time and retries', async (_name, header, ms) => {
    const r = await waitFor(header);
    expect(r.sleeps).toEqual([ms]);
    expect(r.calls).toBe(2);
    expect(r.outcome).toBe('resolved');
  });

  it.each([
    ['a missing header', undefined],
    ['garbage', 'soon'],
    ['a negative number', '-5'],
    ['NaN', 'NaN'],
    ['Infinity', 'Infinity'],
    ['an empty value', ''],
  ])('%s waits the bounded default of 1 s, never zero, and retries', async (_name, header) => {
    const r = await waitFor(header);
    expect(r.sleeps).toEqual([1000]);
    expect(r.calls).toBe(2);
  });

  it.each([
    ['numeric above 30 s', '31'],
    ['an hours-long value', '7200'],
    ['an HTTP-date 60 s ahead', new Date(NOW + 60_000).toUTCString()],
  ])('%s rethrows at once with no sleep', async (_name, header) => {
    const r = await waitFor(header);
    expect(r.sleeps).toEqual([]);
    expect(r.calls).toBe(1);
    expect(r.outcome).toBe('rejected');
  });
});
