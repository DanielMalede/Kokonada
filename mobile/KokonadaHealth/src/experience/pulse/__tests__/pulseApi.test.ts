// C-P7-2 (B2 P7 charter §2): GET /api/pulse/state is parsed, never cast. `affect` and `morning` are typed
// exactly as backend/app/controllers/pulseController.js sends them (toAffectDTO, toMorningDTO), the parse
// fails closed (QA-147), the Garmin values are dropped unless `garminLinked` (RA-106), and only the exact
// consent codes map to consent (RA-73).

import { classifyPulseResponse, parsePulseState, type PulseState } from '../pulseApi';

// The server's DTO as toPulseStateDTO builds it: the legacy five keys plus affect and morning (W4-D43).
// Dates arrive as JSON strings.
const wire = () => ({
  stateVector: { status: 'Calm Focus', confidence: 0.7, computedAt: '2026-11-30T08:00:00.000Z' },
  vitals: { hrv: 62, bodyBattery: 74, dailyReadiness: 81, restingHeartRate: 55 },
  sleep: { lastNight: { deep: 90, light: 250, rem: 80, date: '2026-11-30T05:00:00.000Z' }, updatedAt: '2026-11-30T06:00:00.000Z' },
  lastAnalyzed: '2026-11-30T08:00:00.000Z',
  sampleCount: 1200,
  affect: { domain: 'arousal', band: 'moderate', confidence: 0.6, computedAt: '2026-11-30T08:00:00.000Z' },
  morning: {
    date: '2026-11-30T00:00:00.000Z',
    readinessBucket: 'mid',
    readinessConfidence: 0.5,
    sleepDebt: { bucket: 'low', nights: 3, confidence: 0.4 },
    cosinor: { confidence: 0.3, source: 'fit' },
    drift: { rhr: { flagged: true, direction: 'up', referenceDays: 14 }, hrv: { flagged: false, direction: null, referenceDays: 14 } },
    v: 2,
  },
});

const parsed = (): PulseState => ({
  stateVector: { status: 'Calm Focus', confidence: 0.7, computedAt: '2026-11-30T08:00:00.000Z' },
  vitals: { hrv: 62, bodyBattery: null, dailyReadiness: null, restingHeartRate: 55 },
  sleep: { lastNight: { deep: 90, light: 250, rem: 80, date: '2026-11-30T05:00:00.000Z' }, updatedAt: '2026-11-30T06:00:00.000Z' },
  lastAnalyzed: '2026-11-30T08:00:00.000Z',
  sampleCount: 1200,
  affect: { domain: 'arousal', band: 'moderate', confidence: 0.6, computedAt: '2026-11-30T08:00:00.000Z' },
  morning: {
    date: '2026-11-30T00:00:00.000Z',
    readinessBucket: 'mid',
    readinessConfidence: 0.5,
    sleepDebt: { bucket: 'low', nights: 3, confidence: 0.4 },
    cosinor: { confidence: 0.3, source: 'fit' },
    v: 2,
  },
  garminLinked: false,
});

describe('parsePulseState — the wire, typed without drift', () => {
  it('parses the server DTO into the typed state (Garmin values dropped: no garminLinked)', () => {
    expect(parsePulseState(wire())).toStrictEqual(parsed());
  });

  it('(RA-403, DEC-072) the server still sends morning.drift; the parsed morning carries none', () => {
    expect(wire().morning.drift).toBeDefined();
    const m = parsePulseState(wire())?.morning;
    expect(m).not.toHaveProperty('drift');
    expect(JSON.stringify(m)).not.toMatch(/drift|referenceDays|flagged/);
  });

  it('a legacy response with no affect and no morning (the S11 kill switch) parses with both null', () => {
    const w: Record<string, unknown> = wire();
    delete w.affect;
    delete w.morning;
    expect(parsePulseState(w)).toStrictEqual({ ...parsed(), affect: null, morning: null });
  });

  it('keys the server never sends are not carried (an explicit whitelist)', () => {
    const w = { ...wire(), stateId: 'secret', extra: 1, stateVector: { ...wire().stateVector, stateId: 's' } };
    expect(parsePulseState(w)).toStrictEqual(parsed());
  });
});

describe('parsePulseState — the Garmin fence on sources.garminLinked (RA-106, RA-402, P7-G C; P7-25)', () => {
  it('bodyBattery and dailyReadiness present without garminLinked: neither survives', () => {
    const p = parsePulseState(wire());
    expect(p?.vitals.bodyBattery).toBeNull();
    expect(p?.vitals.dailyReadiness).toBeNull();
    expect(p?.garminLinked).toBe(false);
  });

  it.each([['false', false], ['the string "true"', 'true'], ['1', 1], ['an object', {}]])('sources.garminLinked %s is not linked', (_n, linked) => {
    const p = parsePulseState({ ...wire(), sources: { garminLinked: linked } });
    expect(p?.garminLinked).toBe(false);
    expect(p?.vitals.bodyBattery).toBeNull();
  });

  it('a top-level garminLinked, or sources that is not an object, is not linked', () => {
    expect(parsePulseState({ ...wire(), garminLinked: true })?.garminLinked).toBe(false);
    expect(parsePulseState({ ...wire(), sources: [true] })?.garminLinked).toBe(false);
    expect(parsePulseState({ ...wire(), sources: 'garminLinked' })?.garminLinked).toBe(false);
  });

  it('sources.garminLinked true keeps Body Battery; Readiness is dropped whatever the payload holds (BE-013)', () => {
    const p = parsePulseState({ ...wire(), sources: { garminLinked: true } });
    expect(p?.garminLinked).toBe(true);
    expect(p?.vitals.bodyBattery).toBe(74);
    expect(p?.vitals.dailyReadiness).toBeNull();
  });
});

describe('parsePulseState — fails closed (QA-147)', () => {
  it.each([
    ['null', null], ['a string', 'ok'], ['an array', [wire()]], ['a number', 3],
    ['no stateVector', { ...wire(), stateVector: undefined }],
    ['vitals an array', { ...wire(), vitals: [] }],
    ['sleep null', { ...wire(), sleep: null }],
    ['sleep.lastNight missing', { ...wire(), sleep: { updatedAt: null } }],
  ])('%s is malformed (null)', (_n, raw) => {
    expect(parsePulseState(raw)).toBeNull();
  });

  it.each([
    ['NaN', Number.NaN], ['Infinity', Number.POSITIVE_INFINITY], ['a numeric string', '62'], ['a boolean', true], ['an object', { v: 62 }],
  ])('a vital that is %s is honest-empty (null), the rest kept', (_n, bad) => {
    const w = wire();
    const p = parsePulseState({ ...w, vitals: { ...w.vitals, hrv: bad, restingHeartRate: bad } });
    expect(p?.vitals.hrv).toBeNull();
    expect(p?.vitals.restingHeartRate).toBeNull();
    expect(p?.sleep.lastNight.deep).toBe(90);
  });

  it('a non-string status or date is null; a negative or fractional sampleCount is 0 or truncated', () => {
    const w = wire();
    const p = parsePulseState({
      ...w, stateVector: { status: 7, confidence: 'high', computedAt: 12 }, lastAnalyzed: {}, sampleCount: -4,
    });
    expect(p?.stateVector).toStrictEqual({ status: null, confidence: null, computedAt: null });
    expect(p?.lastAnalyzed).toBeNull();
    expect(p?.sampleCount).toBe(0);
    expect(parsePulseState({ ...w, sampleCount: 12.9 })?.sampleCount).toBe(12);
    expect(parsePulseState({ ...w, sampleCount: 'many' })?.sampleCount).toBe(0);
  });

  it('a malformed affect block is null; an off-range confidence is null', () => {
    expect(parsePulseState({ ...wire(), affect: 'calm' })?.affect).toBeNull();
    expect(parsePulseState({ ...wire(), affect: [] })?.affect).toBeNull();
    const p = parsePulseState({ ...wire(), affect: { domain: 3, band: 'high', confidence: 1.5, computedAt: null } });
    expect(p?.affect).toStrictEqual({ domain: null, band: 'high', confidence: null, computedAt: null });
  });

  it('a malformed morning block is null; its fields fail closed one by one', () => {
    expect(parsePulseState({ ...wire(), morning: 'today' })?.morning).toBeNull();
    const p = parsePulseState({
      ...wire(),
      morning: {
        date: 5, readinessBucket: 4, readinessConfidence: -0.1,
        sleepDebt: { bucket: null, nights: Number.NaN, confidence: 2 },
        cosinor: { confidence: 0.2, source: 'guess' },
        drift: { rhr: { flagged: 'yes', direction: 'sideways', referenceDays: -3 }, hrv: null },
        v: 'two',
      },
    });
    expect(p?.morning).toStrictEqual({
      date: null, readinessBucket: 'n/a', readinessConfidence: null,
      sleepDebt: { bucket: 'n/a', nights: 0, confidence: null },
      cosinor: { confidence: 0.2, source: null },
      v: null,
    });
  });

  it('a bucket off the server closed list (affectEngine.BAND_LABELS plus n/a) is n/a', () => {
    const w = wire();
    const p = parsePulseState({ ...w, morning: { ...w.morning, readinessBucket: 'moderate', sleepDebt: { ...w.morning.sleepDebt, bucket: 'toString' } } });
    expect(p?.morning?.readinessBucket).toBe('n/a');
    expect(p?.morning?.sleepDebt.bucket).toBe('n/a');
  });

  it('prototype keys are never read or carried (RA-80)', () => {
    const raw = JSON.parse(`{"__proto__":{"sources":{"garminLinked":true}},${JSON.stringify(wire()).slice(1)}`);
    const p = parsePulseState(raw);
    expect(p?.garminLinked).toBe(false);
    expect(p?.vitals.bodyBattery).toBeNull();
    const inherited = Object.create({ sources: { garminLinked: true } });
    Object.assign(inherited, wire());
    expect(parsePulseState(inherited)?.garminLinked).toBe(false);
  });
});

describe('classifyPulseResponse — consent only on the exact codes (RA-73)', () => {
  it('ok with a parseable body is data', () => {
    expect(classifyPulseResponse({ ok: true, data: wire() })).toStrictEqual({ kind: 'ok', data: parsed() });
  });

  it('(RA-401) the ApiClient unparseable-body result is malformed, never network', () => {
    expect(classifyPulseResponse({ ok: false, malformed: true, error: 'invalid response body' })).toStrictEqual({ kind: 'error', error: 'malformed' });
  });

  it('ok with an unparseable body is malformed, never data', () => {
    expect(classifyPulseResponse({ ok: true, data: null })).toStrictEqual({ kind: 'error', error: 'malformed' });
  });

  it.each(['consent_required', 'consent_stale'] as const)('a 403 %p is consent', (code) => {
    expect(classifyPulseResponse({ ok: false, status: 403, code, error: 'request failed (403)' })).toStrictEqual({ kind: 'consent', code });
  });

  it.each([
    ['a 403 with no code (an HTML or proxy answer)', { ok: false as const, status: 403, error: 'request failed (403)' }],
    ['a 403 with another code', { ok: false as const, status: 403, code: 'forbidden', error: 'x' }],
    ['a near-miss code', { ok: false as const, status: 403, code: 'Consent_Required', error: 'x' }],
    ['a code with a suffix', { ok: false as const, status: 403, code: 'consent_required ', error: 'x' }],
    ['a consent code on a 500', { ok: false as const, status: 500, code: 'consent_required', error: 'x' }],
    ['a 5xx', { ok: false as const, status: 503, error: 'x' }],
    ['a 401 with the session kept', { ok: false as const, status: 401, sessionKept: true as const, error: 'unauthorized' }],
  ])('%s is server, never consent', (_n, res) => {
    expect(classifyPulseResponse(res)).toStrictEqual({ kind: 'error', error: 'server' });
  });

  it('a 429 is rateLimited', () => {
    expect(classifyPulseResponse({ ok: false, status: 429, error: 'x' })).toStrictEqual({ kind: 'error', error: 'rateLimited' });
  });

  it('no status (network or the client deadline) is network', () => {
    expect(classifyPulseResponse({ ok: false, error: 'network error' })).toStrictEqual({ kind: 'error', error: 'network' });
  });
});
