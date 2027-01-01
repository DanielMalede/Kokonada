'use strict';

// GET /api/pulse/state — H-26 (DEC-207, R-07, DEC-211, R-16). The endpoint now carries exactly two blocks: the
// body word (an estimate, never a number or a state) and the display-only resting tile. This suite used to pin
// the A11 owner-vitals whitelist (stateVector, vitals, sleep) and the W4-D43 superset (affect, morning); R-07 and
// R-16 removed every one of those blocks. The two readers are stood in here: the body word's engine is proven in
// offer.engine.test.js (bodyNow) and the resting read against real Mongo in bodyState.restingSource.test.js.

const mockBodyNow = jest.fn();
jest.mock('../app/services/offers', () => ({ getOfferEngine: () => ({ bodyNow: (...a) => mockBodyNow(...a) }) }));
jest.mock('../app/services/body/restingDisplay', () => ({ restingHrDisplay: jest.fn() }));

const { restingHrDisplay } = require('../app/services/body/restingDisplay');
const ctrl = require('../app/controllers/pulseController');

// The two new blocks are pinned here; the legacy keys the same answer carries, empty, are pinned in
// pulse.legacyWire.test.js (RA-1, RA-21).
const newBlocks = ({ body, restingHr }) => ({ body, restingHr });

function buildRes() {
  return { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBodyNow.mockResolvedValue({ v: 3, bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' });
  restingHrDisplay.mockResolvedValue({ bpm: 54, source: 'garmin_connect', at: '2026-12-16T06:00:00.000Z' });
});

describe('GET /api/pulse/state — the body block and the resting tile (H-26)', () => {
  it('answers the body block and the resting tile for the caller', async () => {
    const res = buildRes();
    await ctrl.getPulseState({ user: { _id: 'u1' }, query: {} }, res, jest.fn());
    expect(mockBodyNow).toHaveBeenCalledWith('u1');
    expect(restingHrDisplay).toHaveBeenCalledWith('u1');
    expect(newBlocks(res.body)).toEqual({
      body: { bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: '2026-12-17T10:00:00.000Z' },
      restingHr: { bpm: 54, source: 'garmin_connect', at: '2026-12-16T06:00:00.000Z' },
    });
  });

  it('never ships a number, a state or a sleep field, even when a reader hands one over (deep scan)', async () => {
    mockBodyNow.mockResolvedValue({ v: 3, bodyState: 'brisk', estimate: true, source: 'ble_strap', sampleAt: null, bpm: 131, stateId: 'acute-stress', domain: 'stress', confidence: 0.9 });
    restingHrDisplay.mockResolvedValue({ bpm: 54, source: 'garmin_connect', at: null, hrv: 40, sleepStages: { deep: 90 } });
    const res = buildRes();
    await ctrl.getPulseState({ user: { _id: 'u1' }, query: {} }, res, jest.fn());
    const { body, restingHr } = res.body;
    const blob = JSON.stringify({ body, restingHr });
    for (const forbidden of ['bpm":131', 'stateId', 'domain', 'confidence', 'hrv', 'sleep', 'acute-stress', 'stateVector', 'vitals', 'affect', 'morning']) {
      expect(blob).not.toContain(forbidden);
    }
  });

  it('nothing known: a null word that is still an estimate, and no resting tile (200, not 404)', async () => {
    mockBodyNow.mockResolvedValue({ v: 3, bodyState: null, estimate: true, source: null, sampleAt: null });
    restingHrDisplay.mockResolvedValue(null);
    const res = buildRes();
    await ctrl.getPulseState({ user: { _id: 'u1' }, query: {} }, res, jest.fn());
    expect(res.statusCode).toBe(200);
    expect(newBlocks(res.body)).toEqual({ body: { bodyState: null, estimate: true, source: null, sampleAt: null }, restingHr: null });
  });

  it('a reader failure goes to the error handler, never a half answer', async () => {
    mockBodyNow.mockRejectedValue(new Error('boom'));
    const res = buildRes();
    const next = jest.fn();
    await ctrl.getPulseState({ user: { _id: 'u1' }, query: {} }, res, next);
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(res.body).toBeNull();
  });
});
