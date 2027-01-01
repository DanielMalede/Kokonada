'use strict';

// Seam SM-3 — the in-process set bus (docs/contracts/socket.md § setBus). A Node EventEmitter singleton with
// frozen event names. A listener that throws is caught and reported; it never breaks the emitter or the other
// listeners. No payload is logged (T1).

const { EventEmitter } = require('events');

const mockCapture = jest.fn();
jest.mock('../app/config/sentry', () => ({ captureException: (...a) => mockCapture(...a) }));

const setBus = require('../app/services/set/setBus');

const NAMES = ['hr_sample', 'set_playing', 'set_playback', 'set_boundary', 'set_ended', 'line_shift'];

describe('SM-3 services/set/setBus.js', () => {
  let logSpies;
  beforeEach(() => {
    mockCapture.mockClear();
    setBus.bus.removeAllListeners();
    logSpies = ['log', 'info', 'warn', 'error', 'debug'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
  });
  afterEach(() => jest.restoreAllMocks());

  it('names exactly the six contract events, frozen', () => {
    expect(Object.values(setBus.EVENTS).sort()).toEqual([...NAMES].sort());
    expect(setBus.EVENTS).toEqual({
      HR_SAMPLE: 'hr_sample',
      SET_PLAYING: 'set_playing',
      SET_PLAYBACK: 'set_playback',
      SET_BOUNDARY: 'set_boundary',
      SET_ENDED: 'set_ended',
      LINE_SHIFT: 'line_shift',
    });
    expect(Object.isFrozen(setBus.EVENTS)).toBe(true);
  });

  it('is one EventEmitter singleton across requires', () => {
    expect(setBus.bus).toBeInstanceOf(EventEmitter);
    expect(require('../app/services/set/setBus').bus).toBe(setBus.bus);
  });

  it('delivers the payload to every listener of that event, in order', () => {
    const seen = [];
    setBus.on(setBus.EVENTS.SET_BOUNDARY, (p) => seen.push(['a', p]));
    setBus.on(setBus.EVENTS.SET_BOUNDARY, (p) => seen.push(['b', p]));
    setBus.on(setBus.EVENTS.SET_ENDED, () => seen.push(['wrong']));
    const payload = { userId: 'u1', setId: 's1', toIndex: 4, msToEndKnown: true };
    expect(setBus.emit(setBus.EVENTS.SET_BOUNDARY, payload)).toBe(true);
    expect(seen).toEqual([['a', payload], ['b', payload]]);
  });

  it('a throwing listener is caught and reported; the emitter and the later listeners keep working', () => {
    const later = jest.fn();
    setBus.on(setBus.EVENTS.LINE_SHIFT, () => { throw new Error('boom'); });
    setBus.on(setBus.EVENTS.LINE_SHIFT, later);
    const payload = { userId: 'u1', setId: 's1', d: -1, src: 'hr', kind: 'offer_accepted', offerId: 'o1' };
    expect(() => setBus.emit(setBus.EVENTS.LINE_SHIFT, payload)).not.toThrow();
    expect(later).toHaveBeenCalledWith(payload);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    const [err, ctx] = mockCapture.mock.calls[0];
    expect(err).toBeInstanceOf(Error);
    expect(ctx).toEqual({ scope: 'setBus', event: 'line_shift' });
    // a second emit still reaches both
    setBus.emit(setBus.EVENTS.LINE_SHIFT, payload);
    expect(later).toHaveBeenCalledTimes(2);
  });

  it('a listener that rejects asynchronously is reported too, never an unhandled rejection', async () => {
    setBus.on(setBus.EVENTS.HR_SAMPLE, async () => { throw new Error('async boom'); });
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: 'u1', socketId: 'x', source: 'ble_strap', bpm: 70, sampleAt: 'now', settled: true });
    await new Promise((r) => setImmediate(r));
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCapture.mock.calls[0][1]).toEqual({ scope: 'setBus', event: 'hr_sample' });
  });

  it('never logs or reports a payload (T1)', () => {
    setBus.on(setBus.EVENTS.HR_SAMPLE, () => { throw new Error('boom'); });
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: 'secret-user', socketId: 'x', source: 'ble_strap', bpm: 187, sampleAt: 'now', settled: true });
    for (const spy of logSpies) expect(spy).not.toHaveBeenCalled();
    expect(JSON.stringify(mockCapture.mock.calls)).not.toMatch(/secret-user|187/);
  });

  it('refuses an event name outside the contract on both on() and emit()', () => {
    expect(() => setBus.on('hr_samples', () => {})).toThrow(/unknown setBus event/);
    expect(() => setBus.emit('mix_offer', {})).toThrow(/unknown setBus event/);
  });

  it('off() removes exactly the listener that on() added', () => {
    const fn = jest.fn();
    setBus.on(setBus.EVENTS.SET_PLAYING, fn);
    setBus.off(setBus.EVENTS.SET_PLAYING, fn);
    setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: 'u', setId: 's', plan: {} });
    expect(fn).not.toHaveBeenCalled();
    expect(setBus.bus.listenerCount('set_playing')).toBe(0);
  });
});
