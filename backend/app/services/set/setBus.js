'use strict';

// The in-process set bus (seam SM-3; docs/contracts/socket.md § setBus). Not on the wire. Track 3 owns it,
// track 4 subscribes. Payloads:
//   hr_sample    { userId, socketId, source, bpm, sampleAt, settled }
//   set_playing  { userId, setId, plan, consentGrantId, contextKey }  (plan is the phone's shape; the grant and the
//                context are in-process only, BE-727)
//   set_playback { userId, setId, state, at }
//   set_boundary { userId, setId, toIndex, msToEndKnown }  (toIndex is the set's own position after it, RA-213)
//   set_ended    { userId, setId, reason }
//   line_shift   { userId, setId, d, src: 'user'|'hr', kind, offerId?, appliesFrom? }  (appliesFrom on src:'hr': when
//                the phone and the row were told the change lands, 'next' | 'after_next', RA-203; the offer engine hands
//                its own src:'hr' shifts to setEngine.applyHrShift through offers/setPort.js, RA-305)
// A listener that throws (or rejects) is caught and reported with the event name only; it never breaks the
// emitter or the listeners after it. No payload is ever logged or reported (T1).

const { EventEmitter } = require('events');
const { captureException } = require('../../config/sentry');

const EVENTS = Object.freeze({
  HR_SAMPLE: 'hr_sample',
  SET_PLAYING: 'set_playing',
  SET_PLAYBACK: 'set_playback',
  SET_BOUNDARY: 'set_boundary',
  SET_ENDED: 'set_ended',
  LINE_SHIFT: 'line_shift',
});
const KNOWN = new Set(Object.values(EVENTS));

const bus = new EventEmitter();
// Every subscriber across tracks hangs off this one emitter; the default cap of 10 would warn spuriously.
bus.setMaxListeners(50);

// listener -> event -> wrappers added for it, so off() removes the wrapper on() registered.
const wrappers = new WeakMap();

function assertKnown(event) {
  if (!KNOWN.has(event)) throw new Error(`unknown setBus event: ${String(event)}`);
}

function report(err, event) {
  captureException(err instanceof Error ? err : new Error('setBus listener failed'), { scope: 'setBus', event });
}

function on(event, listener) {
  assertKnown(event);
  const wrapped = (payload) => {
    try {
      const out = listener(payload);
      if (out && typeof out.then === 'function') out.then(undefined, (err) => report(err, event));
    } catch (err) {
      report(err, event);
    }
  };
  let byEvent = wrappers.get(listener);
  if (!byEvent) { byEvent = new Map(); wrappers.set(listener, byEvent); }
  if (!byEvent.has(event)) byEvent.set(event, []);
  byEvent.get(event).push(wrapped);
  bus.on(event, wrapped);
  return listener;
}

function off(event, listener) {
  assertKnown(event);
  const list = wrappers.get(listener)?.get(event);
  const wrapped = list && list.pop();
  if (wrapped) bus.off(event, wrapped);
}

function emit(event, payload) {
  assertKnown(event);
  return bus.emit(event, payload);
}

module.exports = { EVENTS, bus, on, off, emit };
