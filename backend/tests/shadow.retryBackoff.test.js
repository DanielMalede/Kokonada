// backend/tests/shadow.retryBackoff.test.js — RED against RA-17 (proposed by resilience-auditor)
'use strict';

process.env.NODE_ENV = 'test';

const { withRetry } = require('../app/utils/retry');

describe('RA-17 · withRetry backs off when Retry-After gives no usable wait', () => {
  const realEnv = process.env.NODE_ENV;
  let timeoutSpy;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0);
    timeoutSpy = jest.spyOn(global, 'setTimeout');
  });
  afterEach(() => { process.env.NODE_ENV = realEnv; jest.restoreAllMocks(); jest.useRealTimers(); });

  const with429 = (headers) => Object.assign(new Error('429'), { response: { status: 429, headers, data: {} } });
  const sleeps = () => timeoutSpy.mock.calls.map((c) => c[1]).filter((ms) => typeof ms === 'number');

  it('three 429s with no Retry-After wait 1 s, 2 s, 4 s, then the call succeeds', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(with429({}))
      .mockRejectedValueOnce(with429({}))
      .mockRejectedValueOnce(with429({}))
      .mockResolvedValueOnce('ok');
    const p = withRetry(fn);
    await jest.advanceTimersByTimeAsync(10_000);
    await expect(p).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(4);
    expect(sleeps()).toEqual([1000, 2000, 4000]);
  });

  it('a numeric Retry-After too large for a double is above the cap, never "retry in 1 s"', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(with429({ 'retry-after': '9'.repeat(400) }))
      .mockResolvedValueOnce('ok');
    const settled = withRetry(fn).then(() => 'resolved', () => 'rejected');
    await jest.advanceTimersByTimeAsync(5_000);
    expect(await settled).toBe('rejected');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(sleeps()).toEqual([]);
  });
});
