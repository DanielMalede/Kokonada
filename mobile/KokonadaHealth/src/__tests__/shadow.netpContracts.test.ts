// mobile/KokonadaHealth/src/__tests__/shadow.netpContracts.test.ts
// PR #338 (C-P7-2, C-P3-4) resilience guards. RA-401, RA-402 and RA-403 are RED at 6235c43; RA-404 is a mutation pin, green.
import { ApiClient } from '../net/apiClient';
import { classifyPulseResponse, parsePulseState } from '../experience/pulse/pulseApi';
import { parsePlaylistReady } from '../net/playlistReady';

const wire = () => ({
  stateVector: { status: 'Calm Focus', confidence: 0.7, computedAt: '2026-11-30T08:00:00.000Z' },
  vitals: { hrv: 62, bodyBattery: 74, dailyReadiness: 81, restingHeartRate: 55 },
  sleep: { lastNight: { deep: 90, light: 250, rem: 80, date: '2026-11-30T05:00:00.000Z' }, updatedAt: '2026-11-30T06:00:00.000Z' },
  lastAnalyzed: '2026-11-30T08:00:00.000Z',
  sampleCount: 1200,
  affect: { domain: 'arousal', band: 'mid', confidence: 0.6, computedAt: '2026-11-30T08:00:00.000Z' },
  morning: {
    date: '2026-11-30T00:00:00.000Z', readinessBucket: 'mid', readinessConfidence: 0.5,
    sleepDebt: { bucket: 'low', nights: 3, confidence: 0.4 }, cosinor: { confidence: 0.3, source: 'fit' },
    drift: { rhr: { flagged: true, direction: 'up', referenceDays: 14 }, hrv: { flagged: false, direction: null, referenceDays: 14 } },
    v: 2,
  },
});

const clientWith = (fetchImpl: () => Promise<unknown>) => new ApiClient({
  baseUrl: 'http://127.0.0.1', getAccessToken: () => 'a', refresh: async () => null,
  fetchImpl: fetchImpl as unknown as typeof fetch,
});

describe('RA-401: a 200 whose body is not JSON is malformed, never network (P7 charter :70)', () => {
  it('through the real ApiClient', async () => {
    const res = await clientWith(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } }))
      .get('/api/pulse/state');
    expect(classifyPulseResponse(res)).toStrictEqual({ kind: 'error', error: 'malformed' });
  });
  it('a real transport failure stays network', async () => {
    const res = await clientWith(async () => { throw new TypeError('Network request failed'); }).get('/api/pulse/state');
    expect(classifyPulseResponse(res)).toStrictEqual({ kind: 'error', error: 'network' });
  });
});

describe('RA-402: the Garmin fact is C-P7-1\'s sources.garminLinked (P7 charter :28)', () => {
  it('sources.garminLinked true keeps Body Battery; Readiness still dropped', () => {
    const p = parsePulseState({ ...wire(), sources: { garminLinked: true } });
    expect(p?.garminLinked).toBe(true);
    expect(p?.vitals.bodyBattery).toBe(74);
    expect(p?.vitals.dailyReadiness).toBeNull();
  });
  it('an inherited sources.garminLinked is never read', () => {
    const sources = Object.create({ garminLinked: true });
    expect(parsePulseState({ ...wire(), sources })?.garminLinked).toBe(false);
  });
});

describe('RA-403: morning is typed without drift (P7 charter :33, DEC-072)', () => {
  it('the parsed morning carries no drift key', () => {
    const m = parsePulseState(wire())?.morning;
    expect(m).not.toBeNull();
    expect(Object.keys(m as object)).not.toContain('drift');
    expect(JSON.stringify(m)).not.toMatch(/referenceDays|flagged/);
  });
});

describe('RA-404: RA-56 holds on a biometric trigger alone', () => {
  it('a biometric push with a mood basis and no readings shape still drops targetBpm', () => {
    const p = parsePlaylistReady({
      trigger: 'biometric', mode: 'live', reqId: 1,
      aims: { shapedByReadings: false },
      tracks: [{ id: 'a', uri: 'spotify:track:a', receipt: { codes: { kind: 'discovery', basis: 'mood', targetBpm: 120 } } }],
    });
    expect(p?.tracks[0].codes?.basis).toBe('mood');
    expect(p?.tracks[0].codes?.targetBpm).toBeNull();
  });
  it('the control: an emotion push with a mood basis keeps it', () => {
    const p = parsePlaylistReady({
      trigger: 'emotion', tracks: [{ uri: 'spotify:track:a', receipt: { codes: { kind: 'discovery', basis: 'mood', targetBpm: 120 } } }],
    });
    expect(p?.tracks[0].codes?.targetBpm).toBe(120);
  });
});
