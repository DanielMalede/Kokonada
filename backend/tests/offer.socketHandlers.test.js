'use strict';

// handlers.d/offers.js (seam SM-2): the v3 socket doors to the offer engine. offer_shown (S-10) is the card's
// only reporter, so a socket report for `notif` or `lock` is refused (one writer per surface). Every request
// carries v:3; the user comes from the authenticated socket, never the payload. Real engine, in-process ports.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));

const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');
const runtime = require('../app/services/offers');
const handlers = require('../app/sockets/handlers.d/offers');

const U = 'u1';
const SET = 's1';

function fakeSocket(userId = U) {
  const on = new Map();
  return {
    data: { user: { _id: userId }, wire: 3 },
    on(event, fn) { on.set(event, fn); },
    call(event, payload) {
      return new Promise((resolve) => { on.get(event)(payload, resolve); });
    },
    has: (event) => on.has(event),
    fire(event, payload) { return on.get(event)(payload); },
  };
}

let clock;
let engine;
let got;
beforeEach(async () => {
  clock = Date.parse('2026-12-17T10:00:00.000Z');
  got = [];
  engine = createOfferEngine({
    store: createMemoryStore({ now: () => clock }),
    bus: createMemoryBus(),
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } },
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => got.push({ event, payload }),
    emitLineShift: () => {},
    now: () => clock,
    newId: () => 'o1',
  });
  runtime.useOfferEngine(engine);
  await engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
  await engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
});
afterAll(() => runtime.shutdownOfferRuntime());

async function candidate() {
  const feed = async (bpm, n) => {
    for (let i = 0; i < n; i += 1) {
      clock += 1000;
      // eslint-disable-next-line no-await-in-loop
      await engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: new Date(clock).toISOString(), settled: true });
    }
  };
  await feed(70, HR_TRIGGER.minSamples);
  await feed(70 + HR_TRIGGER.k + 10, 3);
  return got.find((g) => g.event === 'offer_candidate').payload;
}

const register = (socket) => { for (const r of handlers) r(socket, { io: null }); };

test('the file registers the three v3 offer events', () => {
  expect(Array.isArray(handlers)).toBe(true);
  const s = fakeSocket();
  register(s);
  for (const e of ['offer_shown', 'offer_answer', 'body_match']) expect(s.has(e)).toBe(true);
});

test('offer_shown counts a card; a socket report for notif/lock is refused', async () => {
  const s = fakeSocket();
  register(s);
  const c = await candidate();
  expect(await s.call('offer_shown', { v: 3, setId: SET, offerId: c.offerId, surface: 'notif' })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  expect(await s.call('offer_shown', { v: 3, setId: SET, offerId: c.offerId, surface: 'card' }))
    .toEqual({ ok: true, counted: true, isLast: false, duplicate: false });
});

test('a missing or other v → UNSUPPORTED_VERSION; a malformed payload → BAD_PAYLOAD', async () => {
  const s = fakeSocket();
  register(s);
  expect(await s.call('offer_answer', { setId: SET, offerId: 'o1', accept: true, surface: 'card' })).toEqual({ ok: false, code: 'UNSUPPORTED_VERSION' });
  expect(await s.call('offer_answer', { v: 2, setId: SET, offerId: 'o1', accept: true, surface: 'card' })).toEqual({ ok: false, code: 'UNSUPPORTED_VERSION' });
  expect(await s.call('offer_answer', null)).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  expect(await s.call('offer_answer', { v: 3, setId: 7, offerId: 'o1', accept: true, surface: 'card' })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
  expect(await s.call('body_match', { v: 3, setId: SET, surface: 'card' })).toEqual({ ok: false, code: 'BAD_PAYLOAD' });
});

test('offer_answer and body_match act for the socket\'s user only', async () => {
  const intruder = fakeSocket('u2');
  register(intruder);
  const c = await candidate();
  expect(await intruder.call('offer_answer', { v: 3, setId: SET, offerId: c.offerId, accept: true, surface: 'card', idemKey: 'k' }))
    .toEqual({ ok: false, code: 'NOT_OWNER' });
  const owner = fakeSocket();
  register(owner);
  expect(await owner.call('offer_answer', { v: 3, setId: SET, offerId: c.offerId, accept: true, surface: 'card', idemKey: 'k' }))
    .toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: false });
  expect(await owner.call('body_match', { v: 3, setId: SET, surface: 'card', idemKey: 'm' }))
    .toMatchObject({ ok: true, applied: false, bodyState: 'steady' });
  expect(await intruder.call('body_match', { v: 3, setId: SET, surface: 'card', idemKey: 'm2' })).toEqual({ ok: false, code: 'NOT_OWNER' });
});

test('an engine failure answers SERVER_ERROR and never leaks its message', async () => {
  runtime.useOfferEngine({ shown: async () => { throw new Error('secret detail 72 bpm'); } });
  const s = fakeSocket();
  register(s);
  expect(await s.call('offer_shown', { v: 3, setId: SET, offerId: 'o1', surface: 'card' })).toEqual({ ok: false, code: 'SERVER_ERROR' });
});

test('a call without an ack function is ignored, not thrown, and does nothing', async () => {
  const s = fakeSocket();
  register(s);
  const c = await candidate();
  await expect(Promise.resolve(s.fire('offer_shown', { v: 3, setId: SET, offerId: c.offerId, surface: 'card' }))).resolves.toBeUndefined();
  const owner = fakeSocket();
  register(owner);
  expect(await owner.call('offer_shown', { v: 3, setId: SET, offerId: c.offerId, surface: 'card' })).toMatchObject({ duplicate: false });
});
