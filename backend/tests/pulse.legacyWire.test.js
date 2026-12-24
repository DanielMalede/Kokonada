'use strict';

// RA-1 (resilience audit of #380 at 2720e83): H-26 answered { body, restingHr } to every client. The shipped
// mobile client (pulseApi.ts parsePulseState) treats a body without stateVector, vitals and sleep.lastNight as
// MALFORMED, so the Pulse screen would have gone blank for every client built before the new parser (track 2).
// Every client therefore also gets the legacy keys, EMPTY: no inference (R-07), no sleep, no Garmin reading
// (R-16), no affect, no morning. RA-21: there is no wire header; the superset is served unconditionally and the
// legacy keys go one release after the new client parser has shipped (BE-451, the contracts README rule).

const mockBodyNow = jest.fn();
jest.mock('../app/services/offers', () => ({ getOfferEngine: () => ({ bodyNow: (...a) => mockBodyNow(...a) }) }));
jest.mock('../app/services/body/restingDisplay', () => ({ restingHrDisplay: jest.fn() }));

const { restingHrDisplay } = require('../app/services/body/restingDisplay');
const ctrl = require('../app/controllers/pulseController');

const buildRes = () => ({ statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } });
const ask = async (headers) => {
  const res = buildRes();
  await ctrl.getPulseState({ user: { _id: 'u1' }, query: {}, headers }, res, jest.fn());
  return res.body;
};

// The shape pulseApi.ts parsePulseState requires (src/experience/pulse/pulseApi.ts, the guard after `ln`):
// stateVector, vitals, sleep and sleep.lastNight must each be an own plain object, or the answer is null.
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const ownObj = (o, k) => { const v = own(o, k); return isObj(v) ? v : null; };
function shippedParserAccepts(raw) {
  if (!isObj(raw)) return null;
  const sv = ownObj(raw, 'stateVector');
  const vt = ownObj(raw, 'vitals');
  const sl = ownObj(raw, 'sleep');
  const ln = sl ? ownObj(sl, 'lastNight') : null;
  if (!sv || !vt || !sl || !ln) return null;
  return { sv, vt, sl, ln };
}
const numbersIn = (o) => JSON.stringify(o).match(/-?\d+(\.\d+)?/g) || [];

beforeEach(() => {
  jest.clearAllMocks();
  mockBodyNow.mockResolvedValue({ v: 3, bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' });
  restingHrDisplay.mockResolvedValue({ bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' });
});

describe('H-26 carries the legacy keys, empty, next to the new blocks (RA-1)', () => {
  it.each([
    ['no wire header (every shipped client)', {}],
    ['wire 2', { 'x-wire': '2' }],
    ['a garbage wire value', { 'x-wire': 'three' }],
  ])('%s: the shipped parser accepts the answer, and the legacy blocks are empty', async (_name, headers) => {
    const body = await ask(headers);
    const parsed = shippedParserAccepts(body);
    expect(parsed).not.toBeNull();
    expect(parsed.sv).toEqual({ status: null, confidence: null, computedAt: null });
    expect(parsed.vt).toEqual({ hrv: null, bodyBattery: null, dailyReadiness: null, restingHeartRate: null });
    expect(parsed.sl).toEqual({ lastNight: { deep: null, light: null, rem: null, date: null }, updatedAt: null });
    expect(body.lastAnalyzed).toBeNull();
    expect(body.sampleCount).toBe(0);
    expect(body.affect).toBeNull();
    expect(body.morning).toBeNull();
    // R-07 and R-16: no inference, no Garmin link claim, and the new blocks are still there.
    expect(body.sources).toEqual({ garminLinked: false });
    expect(body.body).toEqual({ bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' });
    expect(body.restingHr).toEqual({ bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' });
  });

  it('the legacy blocks carry no number at all (the only bpm on the wire is the resting tile)', async () => {
    const body = await ask({});
    const { body: _b, restingHr: _r, ...legacy } = body;
    expect(numbersIn(legacy)).toEqual(['0']); // sampleCount: 0, nothing else
  });

  it('no inference reaches the legacy blocks even when the readers hand one over', async () => {
    mockBodyNow.mockResolvedValue({ v: 3, bodyState: 'brisk', estimate: true, source: 'ble_strap', sampleAt: null, bpm: 131, stateId: 'acute-stress', domain: 'stress', confidence: 0.9 });
    const blob = JSON.stringify(await ask({}));
    for (const forbidden of ['acute-stress', 'stateId', 'domain', '131', '0.9']) expect(blob).not.toContain(forbidden);
  });
});

describe('H-26 answers the one superset to every client (RA-21)', () => {
  // RA-21: serving a different shape by an `X-Wire` header meant a client that sent it (or a proxy that added it)
  // got an answer the shipped parser reads as malformed, and nothing else needed the header. The superset is
  // additive, so it is served unconditionally, and the header is not read at all.
  it('a request declaring wire 3 gets the same answer as one declaring nothing', async () => {
    const plain = await ask({});
    const wire3 = await ask({ 'x-wire': '3' });
    expect(wire3).toEqual(plain);
    expect(shippedParserAccepts(wire3)).not.toBeNull();
    expect(wire3.body).toEqual({ bodyState: 'steady', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' });
    expect(wire3.restingHr).toEqual({ bpm: 55, source: 'health_connect', at: '2026-12-17T08:00:00.000Z' });
  });

  it('no request header changes the answer', async () => {
    const plain = await ask({});
    for (const headers of [{ 'x-wire': '99' }, { 'x-wire': '1' }, { 'X-Wire': '3' }]) expect(await ask(headers)).toEqual(plain);
  });
});
