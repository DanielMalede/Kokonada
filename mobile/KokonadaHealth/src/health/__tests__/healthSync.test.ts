import {
  syncMedicalProfile, getLastSyncCounts, subscribeSyncCounts, healthSyncLastAtKey, healthSyncCountsKey,
} from '../healthSync';

// D-4a: the re-homed Health Connect → MedicalProfile sync. All deps injected — no
// native module, fully deterministic.

// hrv: a caller may still hand an HRV list over; since DEC-212 (R-15) it is never sent nor counted.
const HISTORY = {
  heartRate: [{ samples: [{ time: 't1', beatsPerMinute: 70 }] }],
  hrv: [{ time: 't2', heartRateVariabilityMillis: 45 }],
  sleep: [],
  restingHeartRate: [{ time: 't3', beatsPerMinute: 52 }],
};

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);
const C = 'c'.repeat(24);
// The account and the read gate are injected; each case that is not about them runs as A, gate open.
const base = { getUserId: () => A, allowed: () => true };

function makeKv(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getString: (k: string) => store.get(k) ?? null,
    set: jest.fn((k: string, v: string) => { store.set(k, v); }),
    delete: jest.fn((k: string) => { store.delete(k); }),
    store,
  };
}

describe('syncMedicalProfile (D-4a)', () => {
  it('fetches, maps (incl. resting_heart_rate) and uploads when permission is granted', async () => {
    const upload = jest.fn(async (samples: any[]) => ({ accepted: samples.length, inserted: 2 }));
    const kv = makeKv();
    const res = await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => HISTORY,
      upload,
      kv,
      now: () => 1_000_000,
      minIntervalMs: 0,
    });
    expect(res).toEqual({
      synced: true, accepted: 2, inserted: 2,
      counts: { heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 }, // per-type diagnostics (D-4a v2)
    });
    const types = upload.mock.calls[0][0].map((s: any) => s.type);
    expect(types).toContain('resting_heart_rate'); // the classifier's missing input now flows
    expect(types).not.toContain('hrv'); // DEC-212: heart rate only
    expect(kv.set).toHaveBeenCalled(); // lastSync recorded
    expect(getLastSyncCounts()).toEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 });
  });

  it('publishes counts to subscribers so Pulse can annotate "not shared" gauges', async () => {
    const seen: any[] = [];
    const off = subscribeSyncCounts((c) => seen.push(c));
    await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => ({ ...HISTORY, hrv: [] }), // watch shares no HRV
      upload: async () => ({ accepted: 2, inserted: 2 }),
      minIntervalMs: 0,
    });
    off();
    expect(seen[seen.length - 1]).toEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 });
  });

  it('does NOT sync (and never prompts) without a granted permission', async () => {
    const upload = jest.fn();
    const res = await syncMedicalProfile({ ...base, granted: async () => [], upload, minIntervalMs: 0 });
    expect(res).toEqual({ synced: false, reason: 'no-permission' });
    expect(upload).not.toHaveBeenCalled();
  });

  it('throttles a bootstrap sync when the last one is fresh', async () => {
    const upload = jest.fn();
    const kv = makeKv({ [healthSyncLastAtKey(A)]: '900000' });
    const res = await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => HISTORY,
      upload, kv,
      now: () => 1_000_000,
      minIntervalMs: 200_000, // 100k elapsed < 200k window
    });
    expect(res).toEqual({ synced: false, reason: 'throttled' });
    expect(upload).not.toHaveBeenCalled();
  });

  it('minIntervalMs: 0 (the manual CTA) bypasses the throttle', async () => {
    const upload = jest.fn(async () => ({ accepted: 1, inserted: 1 }));
    const kv = makeKv({ [healthSyncLastAtKey(A)]: '999999' });
    const res = await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => HISTORY,
      upload, kv,
      now: () => 1_000_000,
      minIntervalMs: 0,
    });
    expect(res.synced).toBe(true);
  });

  it('an empty health store is a clean no-data result, not an upload', async () => {
    const upload = jest.fn();
    const res = await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => ({ heartRate: [], hrv: [], sleep: [], restingHeartRate: [] }),
      upload,
      minIntervalMs: 0,
    });
    expect(res).toEqual({
      synced: false, reason: 'no-data',
      counts: { heartRate: 0, hrv: 0, sleep: 0, restingHeartRate: 0 },
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('fail-soft: a throwing fetch degrades to error WITH the message (never throws into bootstrap)', async () => {
    // The error detail is the #90 unblock — the silent catch used to swallow it.
    await expect(syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => { throw new Error('HC read failed'); },
      minIntervalMs: 0,
    })).resolves.toEqual({ synced: false, reason: 'error', error: 'HC read failed' });
  });

  it('a FAILED upload keeps the read counts + surfaces the status (the #90 mystery)', async () => {
    // Root of #90: the watch data IS read, but the POST to /health/batch fails and the
    // old silent catch hid it. Now the result carries the failure detail AND the counts
    // that were read, so we can tell "read fine, upload broke" from "watch shared nothing".
    const res = await syncMedicalProfile({
      ...base,
      granted: async () => [{ recordType: 'HeartRate' }],
      fetch: async () => HISTORY,
      upload: async () => { throw new Error('Ingest failed (401) on chunk starting at 0'); },
      minIntervalMs: 0,
    });
    expect(res.synced).toBe(false);
    expect(res.reason).toBe('error');
    expect(res.error).toContain('401');
    expect(res.counts).toEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 });
  });
});

// A history of `n` heart-rate samples: more than one upload chunk (2000) when n > 2000.
const bigHistory = (n: number) => ({
  heartRate: [{ samples: Array.from({ length: n }, (_, i) => ({ time: `t${i}`, beatsPerMinute: 60 + (i % 40) })) }],
  hrv: [], sleep: [], restingHeartRate: [],
});

describe('syncMedicalProfile · per account (MB-230, C-P6-4)', () => {
  it('names its two keys per account, under one prefix family', () => {
    expect(healthSyncLastAtKey(A)).toBe(`koko.healthSync.${A}.lastSyncAt`);
    expect(healthSyncCountsKey(A)).toBe(`koko.healthSync.${A}.lastCounts`);
  });

  it('A syncs, then B signs in: B sees none of A\'s counts and is not held back by A\'s throttle', async () => {
    const kv = makeKv();
    let uid = A;
    const deps = { allowed: () => true, getUserId: () => uid, granted: async () => [{ recordType: 'HeartRate' }], kv, now: () => 1_000_000, minIntervalMs: 12 * 3600_000 };
    await expect(syncMedicalProfile({ ...deps, fetch: async () => HISTORY, upload: async () => ({ accepted: 3, inserted: 3 }) }))
      .resolves.toMatchObject({ synced: true });
    expect(getLastSyncCounts()).toEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 });

    uid = B;
    expect(getLastSyncCounts()).toBeNull(); // A's counts are never shown to B
    const seen: unknown[] = [];
    const off = subscribeSyncCounts((c) => seen.push(c));
    const upload = jest.fn(async () => ({ accepted: 1, inserted: 1 }));
    const res = await syncMedicalProfile({ ...deps, fetch: async () => ({ ...HISTORY, hrv: [], restingHeartRate: [] }), upload });
    off();
    expect(res.synced).toBe(true); // not throttled by A's sync
    expect(upload).toHaveBeenCalledTimes(1);
    expect(seen).not.toContainEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 1 });
    expect(getLastSyncCounts()).toEqual({ heartRate: 1, hrv: 0, sleep: 0, restingHeartRate: 0 });
    expect(kv.store.get(healthSyncLastAtKey(A))).toBe('1000000');
    expect(kv.store.get(healthSyncLastAtKey(B))).toBe('1000000');
  });

  it('a throttled sync rehydrates only this account\'s counts', async () => {
    const kv = makeKv({
      [healthSyncLastAtKey(C)]: '999999',
      [healthSyncCountsKey(A)]: JSON.stringify({ heartRate: 9, hrv: 9, sleep: 9, restingHeartRate: 9 }),
    });
    const res = await syncMedicalProfile({ allowed: () => true, getUserId: () => C, granted: async () => [{}], fetch: async () => HISTORY, kv, now: () => 1_000_000, minIntervalMs: 10_000 });
    expect(res).toEqual({ synced: false, reason: 'throttled' });
    expect(getLastSyncCounts()).toBeNull();
  });

  it('removes the old device-wide keys, which belonged to no account', async () => {
    const kv = makeKv({ 'koko-health-last-sync-at': '1', 'koko-health-last-counts': '{}' });
    await syncMedicalProfile({ ...base, granted: async () => [{}], fetch: async () => HISTORY, upload: async () => ({ accepted: 3, inserted: 3 }), kv, minIntervalMs: 0 });
    expect(kv.store.has('koko-health-last-sync-at')).toBe(false);
    expect(kv.store.has('koko-health-last-counts')).toBe(false);
  });

  it('no signed-in account: no read and no upload', async () => {
    const fetch = jest.fn(async () => HISTORY);
    const upload = jest.fn();
    const res = await syncMedicalProfile({ allowed: () => true, getUserId: () => null, granted: async () => [{}], fetch, upload, minIntervalMs: 0 });
    expect(res).toEqual({ synced: false, reason: 'gated' });
    expect(fetch).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('the read gate closed (owed marker, or the read switch off): no Health Connect read at all', async () => {
    const fetch = jest.fn(async () => HISTORY);
    const allowed = jest.fn(() => false);
    const res = await syncMedicalProfile({ getUserId: () => A, allowed, granted: async () => [{}], fetch, minIntervalMs: 0 });
    expect(res).toEqual({ synced: false, reason: 'gated' });
    expect(fetch).not.toHaveBeenCalled();
    expect(allowed).toHaveBeenCalledWith(A);
  });
});

describe('syncMedicalProfile · the gate before each upload chunk (MB-280, B3·RA-170)', () => {
  it('uploads in chunks of at most 2000 while the gate stays open', async () => {
    const sizes: number[] = [];
    const res = await syncMedicalProfile({
      ...base, granted: async () => [{}], fetch: async () => bigHistory(4500), minIntervalMs: 0,
      upload: async (chunk) => { sizes.push(chunk.length); return { accepted: chunk.length, inserted: 1 }; },
    });
    expect(sizes).toEqual([2000, 2000, 500]);
    expect(res).toMatchObject({ synced: true, accepted: 4500, inserted: 3 });
  });

  it('the owed marker set between chunk 1 and chunk 2: 0 further uploads, and the sync is not recorded', async () => {
    let owed = false;
    const kv = makeKv();
    const upload = jest.fn(async (chunk: unknown[]) => { owed = true; return { accepted: chunk.length, inserted: 0 }; });
    const res = await syncMedicalProfile({
      getUserId: () => A, allowed: () => !owed, granted: async () => [{}], fetch: async () => bigHistory(4500),
      upload, kv, minIntervalMs: 0,
    });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ synced: false, reason: 'gated' });
    expect(kv.store.has(healthSyncLastAtKey(A))).toBe(false);
  });

  it('the account changed between chunks: 0 further uploads', async () => {
    let uid = A;
    const upload = jest.fn(async (chunk: unknown[]) => { uid = B; return { accepted: chunk.length, inserted: 0 }; });
    const res = await syncMedicalProfile({
      getUserId: () => uid, allowed: () => true, granted: async () => [{}], fetch: async () => bigHistory(4500), upload, minIntervalMs: 0,
    });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ synced: false, reason: 'gated' });
  });
});

describe('syncMedicalProfile · the default fetch reads under the same gate', () => {
  it('a fetch refused by the gate mid-way is gated, not an error', async () => {
    const { HealthReadBlockedError } = jest.requireActual('../fetchHistory');
    const res = await syncMedicalProfile({
      ...base, granted: async () => [{}], minIntervalMs: 0,
      fetch: async () => { throw new HealthReadBlockedError(); },
    });
    expect(res).toEqual({ synced: false, reason: 'gated' });
  });
});
