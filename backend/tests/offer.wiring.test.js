'use strict';

// The engine on the REAL setBus (seam SM-3): track 3 emits set_playing / set_playback / set_boundary / set_ended /
// line_shift / hr_sample; the engine's own accepted offer goes back out as line_shift src:'hr' and must not be
// read as the user's steer. Samples are processed in arrival order per user even though setBus does not await.

const setBus = require('../app/services/set/setBus');
const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const { attachToSetBus } = require('../app/services/offers/wiring');

const U = 'u1';
const SET = 's1';

function world() {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const store = createMemoryStore({ now: () => clock });
  const got = [];
  const rows = [];
  const engine = createOfferEngine({
    store,
    bus: createMemoryBus(),
    momentRepo: { async appendRow(r) { rows.push(r); }, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => { got.push({ event, payload }); },
    emitLineShift: (p) => setBus.emit(setBus.EVENTS.LINE_SHIFT, p),
    now: () => clock,
    newId: (() => { let i = 0; return () => `o${++i}`; })(),
  });
  const wired = attachToSetBus(engine, setBus);
  const tick = (ms) => { clock += ms; return clock; };
  return { store, got, rows, engine, wired, tick, now: () => clock };
}

let w;
afterEach(() => w?.wired.detach());

test('setBus drives the engine; its own src:hr shift is not a steer; a user steer withdraws', async () => {
  w = world();
  setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  setBus.emit(setBus.EVENTS.SET_PLAYBACK, { userId: U, setId: SET, state: 'playing', at: new Date(w.now()).toISOString() });
  await w.wired.idle();
  // Emitted synchronously, back to back: order must hold.
  for (let i = 0; i < HR_TRIGGER.minSamples; i += 1) {
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: U, socketId: 'x', source: 'ble_strap', bpm: 70, sampleAt: new Date(w.tick(1000)).toISOString(), settled: true });
  }
  for (let i = 0; i < 3; i += 1) {
    setBus.emit(setBus.EVENTS.HR_SAMPLE, { userId: U, socketId: 'x', source: 'ble_strap', bpm: 70 + HR_TRIGGER.k + 10, sampleAt: new Date(w.tick(1000)).toISOString(), settled: true });
  }
  await w.wired.idle();
  const cand = w.got.filter((g) => g.event === 'offer_candidate');
  expect(cand).toHaveLength(1);

  const shifts = [];
  const spy = (p) => shifts.push(p);
  setBus.on(setBus.EVENTS.LINE_SHIFT, spy);
  await w.engine.answer({ userId: U, setId: SET, offerId: cand[0].payload.offerId, accept: true, surface: 'card', idemKey: 'k' });
  await w.wired.idle();
  setBus.off(setBus.EVENTS.LINE_SHIFT, spy);
  expect(shifts).toEqual([{ userId: U, setId: SET, d: 1, src: 'hr', kind: 'offer_accepted', offerId: 'o1', appliesFrom: 'next' }]);
  expect((await w.store.get(U, SET)).steerAtTrack).toBeNull();

  setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId: U, setId: SET, d: -1, src: 'user', kind: 'steer' });
  await w.wired.idle();
  expect((await w.store.get(U, SET)).steerAtTrack).toBe(0);

  setBus.emit(setBus.EVENTS.SET_BOUNDARY, { userId: U, setId: SET, toIndex: 1, msToEndKnown: true });
  setBus.emit(setBus.EVENTS.SET_ENDED, { userId: U, setId: SET, reason: 'completed' });
  await w.wired.idle();
  const st = await w.store.get(U, SET);
  expect(st.trackIndex).toBe(1);
  expect(st.status).toBe('ended');
});

test('detach stops every listener', async () => {
  w = world();
  w.wired.detach();
  setBus.emit(setBus.EVENTS.SET_PLAYING, { userId: U, setId: SET, plan: { consentGrantId: 'g1' } });
  await w.wired.idle();
  expect(await w.store.get(U, SET)).toBeNull();
});
