import { createPulseStateStore, PULSE_READ_TIMEOUT_MS } from '../pulseStateStore';
import { ApiClient, type ApiResult } from '../../../net/apiClient';

// The server's wire shape (pulseController.toPulseStateDTO); the store parses it (C-P7-2).
const sample = {
  stateVector: { status: 'Peak Athletic Performance', confidence: 0.9, computedAt: '2026-07-03T11:00:00Z' },
  vitals: { hrv: 68, bodyBattery: 74, dailyReadiness: 81, restingHeartRate: 54 },
  sleep: { lastNight: { deep: 90, light: 280, rem: 85, date: '2026-07-03T06:00:00Z' }, updatedAt: '2026-07-03T07:00:00Z' },
  lastAnalyzed: '2026-07-03T10:00:00Z', sampleCount: 4200,
};
const ok = (data: unknown = sample): ApiResult<unknown> => ({ ok: true, data });

// A fetcher the test answers by hand, one deferred per call.
function deferredFetcher() {
  const calls: Array<(r: ApiResult<unknown>) => void> = [];
  const fetcher = jest.fn(() => new Promise<ApiResult<unknown>>((r) => { calls.push(r); }));
  return { fetcher, calls };
}
const flush = async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); };

describe('pulseStateStore', () => {
  it('populates data + fetchedAt on a successful refresh', async () => {
    const store = createPulseStateStore(async () => ok());
    await store.getState().refresh();
    expect(store.getState().data?.vitals.hrv).toBe(68);
    expect(store.getState().fetchedAt).not.toBeNull();
    expect(store.getState().loading).toBe(false);
  });

  it('is SINGLE-FLIGHT: a burst of refreshes during one in-flight fetch calls the API once', async () => {
    const { fetcher, calls } = deferredFetcher();
    const store = createPulseStateStore(fetcher);
    store.getState().refresh(); store.getState().refresh(); store.getState().refresh();
    expect(fetcher).toHaveBeenCalledTimes(1);
    calls[0](ok());
    await flush();
  });

  it('stale-while-revalidate: a failed refresh keeps the last good data', async () => {
    let up = true;
    const store = createPulseStateStore(async () => (up ? ok() : { ok: false, status: 500, error: 'down' }));
    await store.getState().refresh();
    up = false;
    await store.getState().refresh();
    expect(store.getState().data?.vitals.hrv).toBe(68); // last good preserved
    expect(store.getState().error).toStrictEqual({ kind: 'server' });
    expect(store.getState().loading).toBe(false);
  });

  // AR338-6: v1 caught a fetcher that throws before returning a promise; the bounded read keeps that.
  it('never rejects when the fetcher throws synchronously; the read ends as the server error', async () => {
    const store = createPulseStateStore(() => { throw new Error('sync'); });
    await expect(store.getState().refresh()).resolves.toBeUndefined();
    expect(store.getState().loading).toBe(false);
    expect(store.getState().error).toStrictEqual({ kind: 'server' });
    expect(jest.getTimerCount()).toBe(0);
  });

  it('never throws even if the fetcher rejects', async () => {
    const store = createPulseStateStore(async () => { throw new Error('airplane'); });
    await expect(store.getState().refresh()).resolves.toBeUndefined();
    expect(store.getState().loading).toBe(false);
  });
});

describe('pulseStateStore C-P7-2 — the parse (QA-147, RA-106)', () => {
  it('the stored data is the parsed state: Garmin values dropped without garminLinked', async () => {
    const store = createPulseStateStore(async () => ok());
    await store.getState().refresh();
    expect(store.getState().data?.vitals.bodyBattery).toBeNull();
    expect(store.getState().data?.vitals.dailyReadiness).toBeNull();
  });

  // RA-401: through the real ApiClient, so the shapes are the ones it produces: a parsed body of the wrong
  // shape, and a 200 whose body is not JSON at all (an HTML proxy page).
  it.each([
    ['a JSON body of the wrong shape', async () => '<html>'],
    ['a 200 whose body is not JSON', async () => { throw new SyntaxError('Unexpected token <'); }],
  ])('%s is the malformed error, and the last good data is kept', async (_n, badJson) => {
    let bad = false;
    const client = new ApiClient({
      baseUrl: 'http://127.0.0.1', getAccessToken: () => 'a', refresh: async () => null,
      fetchImpl: (async () => ({ ok: true, status: 200, json: bad ? badJson : async () => sample })) as unknown as typeof fetch,
    });
    const store = createPulseStateStore(() => client.get('/api/pulse/state'));
    await store.getState().refresh();
    bad = true;
    await store.getState().refresh();
    expect(store.getState().error).toStrictEqual({ kind: 'malformed' });
    expect(store.getState().data?.vitals.hrv).toBe(68);
  });

  it('a success clears an earlier error', async () => {
    let up = false;
    const store = createPulseStateStore(async () => (up ? ok() : { ok: false, error: 'network error' }));
    await store.getState().refresh();
    expect(store.getState().error).toStrictEqual({ kind: 'network' });
    up = true;
    await store.getState().refresh();
    expect(store.getState().error).toBeNull();
  });
});

describe('pulseStateStore C-P7-2 — consent clears at once; any other 403 is server (RA-73)', () => {
  it.each(['consent_required', 'consent_stale'] as const)('a %p 403 clears the data and records the code', async (code) => {
    let consent = false;
    const store = createPulseStateStore(async () => (consent ? { ok: false, status: 403, code, error: 'request failed (403)' } : ok()));
    await store.getState().refresh();
    consent = true;
    await store.getState().refresh();
    expect(store.getState().data).toBeNull();
    expect(store.getState().fetchedAt).toBeNull();
    expect(store.getState().consent).toBe(code);
    expect(store.getState().error).toBeNull();
  });

  it('an HTML or proxy 403 keeps the data and is the server error, never consent', async () => {
    let blocked = false;
    const store = createPulseStateStore(async () => (blocked ? { ok: false, status: 403, error: 'request failed (403)' } : ok()));
    await store.getState().refresh();
    blocked = true;
    await store.getState().refresh();
    expect(store.getState().data?.vitals.hrv).toBe(68);
    expect(store.getState().consent).toBeNull();
    expect(store.getState().error).toStrictEqual({ kind: 'server' });
  });

  it('(item 115) clearForConsent: a refused renewal after an unclear send clears the last good data', async () => {
    const store = createPulseStateStore(async () => ok());
    await store.getState().refresh();
    store.getState().clearForConsent('consent_required');
    expect(store.getState().data).toBeNull();
    expect(store.getState().consent).toBe('consent_required');
  });

  it('a read in flight when consent is cleared never lands its data', async () => {
    const { fetcher, calls } = deferredFetcher();
    const store = createPulseStateStore(fetcher);
    void store.getState().refresh();
    store.getState().clearForConsent('consent_stale');
    calls[0](ok());
    await flush();
    expect(store.getState().data).toBeNull();
    expect(store.getState().consent).toBe('consent_stale');
  });

  it('a later success after consent returns clears the consent code', async () => {
    let consent = true;
    const store = createPulseStateStore(async () => (consent ? { ok: false, status: 403, code: 'consent_required', error: 'x' } : ok()));
    await store.getState().refresh();
    consent = false;
    await store.getState().refresh();
    expect(store.getState().consent).toBeNull();
    expect(store.getState().data?.vitals.hrv).toBe(68);
  });
});

describe('pulseStateStore C-P7-2 — the read is bounded (RA-74)', () => {
  afterEach(() => { jest.useRealTimers(); });

  it('a hung read ends at the bound as the timeout error; loading is released; the data kept', async () => {
    jest.useFakeTimers();
    let hang = false;
    const store = createPulseStateStore(() => (hang ? new Promise<ApiResult<unknown>>(() => undefined) : Promise.resolve(ok())));
    await store.getState().refresh();
    hang = true;
    let done = false;
    void store.getState().refresh().then(() => { done = true; });
    await jest.advanceTimersByTimeAsync(PULSE_READ_TIMEOUT_MS - 1);
    expect(done).toBe(false);
    expect(store.getState().loading).toBe(true);
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    expect(store.getState().loading).toBe(false);
    expect(store.getState().error).toStrictEqual({ kind: 'timeout' });
    expect(store.getState().data?.vitals.hrv).toBe(68);
  });

  it('the bound is injectable', async () => {
    jest.useFakeTimers();
    const store = createPulseStateStore(() => new Promise<ApiResult<unknown>>(() => undefined), { timeoutMs: 1000 });
    void store.getState().refresh();
    await jest.advanceTimersByTimeAsync(1000);
    expect(store.getState().error).toStrictEqual({ kind: 'timeout' });
  });

  it('a late answer after the bound is dropped, and a new refresh may start', async () => {
    jest.useFakeTimers();
    const { fetcher, calls } = deferredFetcher();
    const store = createPulseStateStore(fetcher, { timeoutMs: 1000 });
    void store.getState().refresh();
    await jest.advanceTimersByTimeAsync(1000);
    void store.getState().refresh();
    expect(fetcher).toHaveBeenCalledTimes(2);
    calls[0](ok({ ...sample, vitals: { ...sample.vitals, hrv: 1 } }));
    await flush();
    expect(store.getState().data).toBeNull();
    expect(store.getState().loading).toBe(true); // the second read still owns the flag
    calls[1](ok());
    await flush();
    expect(store.getState().data?.vitals.hrv).toBe(68);
    expect(store.getState().loading).toBe(false);
  });

  it('a settled read clears its timer', async () => {
    jest.useFakeTimers();
    const store = createPulseStateStore(async () => ok(), { timeoutMs: 1000 });
    await store.getState().refresh();
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('pulseStateStore C-P7-2 — teardown and the epoch (RA-51; wired by C-B2-T)', () => {
  it('reset clears everything and bumps the epoch', async () => {
    const store = createPulseStateStore(async () => ({ ok: false, status: 500, error: 'x' }));
    await store.getState().refresh();
    const before = store.getState().epoch;
    store.getState().reset();
    expect(store.getState()).toMatchObject({ data: null, loading: false, fetchedAt: null, error: null, consent: null, epoch: before + 1 });
  });

  it('a read in flight at reset never lands, and does not clobber the next read\'s flag', async () => {
    const { fetcher, calls } = deferredFetcher();
    const store = createPulseStateStore(fetcher);
    void store.getState().refresh();
    store.getState().reset();
    void store.getState().refresh();
    expect(fetcher).toHaveBeenCalledTimes(2);
    calls[0](ok());
    await flush();
    expect(store.getState().data).toBeNull();
    expect(store.getState().loading).toBe(true);
    calls[1]({ ok: false, status: 500, error: 'x' });
    await flush();
    expect(store.getState().data).toBeNull();
    expect(store.getState().loading).toBe(false);
  });
});

describe('pulseStateStore C-P7-2 — ages from a monotonic clock (RA-82)', () => {
  it('fetchedAt is the injected monotonic clock, never the wall clock', async () => {
    const store = createPulseStateStore(async () => ok(), { now: () => 4242 });
    const wall = jest.spyOn(Date, 'now');
    await store.getState().refresh();
    expect(store.getState().fetchedAt).toBe(4242);
    expect(wall).not.toHaveBeenCalled();
    wall.mockRestore();
  });
});
