'use strict';

// RA-9 (resilience audit of #380 at 2720e83): the per-socket request budget (SEC-380-4) was pinned only for its
// cap. This pins the window: spent at the cap, still refused one millisecond before the window ends, and
// refilled once it has passed.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, createConnection: () => { throw new Error('no redis'); } }));
const { OFFER_SOCKET_RATE } = require('../app/services/offers/params');
const runtime = require('../app/services/offers');
const handlers = require('../app/sockets/handlers.d/offers');

function fakeSocket() {
  const on = new Map();
  return {
    data: { user: { _id: 'u1' }, wire: 3 },
    on(event, fn) { on.set(event, fn); },
    call(event, payload) { return new Promise((resolve) => { on.get(event)(payload, resolve); }); },
  };
}

afterEach(() => jest.useRealTimers());
afterAll(() => runtime.shutdownOfferRuntime());

test('RA-9: the per-socket budget refills once the window has passed, not before', async () => {
  jest.useFakeTimers({ now: Date.parse('2026-12-17T10:00:00.000Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  runtime.useOfferEngine({ matchBodyNow: async () => ({ ok: false, code: 'NO_LIVE_SOURCE' }) });
  const s = fakeSocket();
  for (const r of handlers) r(s, { io: null });
  const body = (k) => ({ v: 3, setId: 's1', surface: 'card', idemKey: `k${k}` });
  for (let i = 0; i < OFFER_SOCKET_RATE.max; i += 1) expect((await s.call('body_match', body(i))).code).toBe('NO_LIVE_SOURCE');
  expect(await s.call('body_match', body('x'))).toEqual({ ok: false, code: 'RATE_LIMITED' });
  jest.setSystemTime(Date.now() + OFFER_SOCKET_RATE.windowMs - 1);
  expect(await s.call('body_match', body('y'))).toEqual({ ok: false, code: 'RATE_LIMITED' });
  jest.setSystemTime(Date.now() + 2);
  expect((await s.call('body_match', body('z'))).code).toBe('NO_LIVE_SOURCE');
});

test('RA-9: a request exactly one window after the budget was spent is admitted (the window is half-open)', async () => {
  jest.useFakeTimers({ now: Date.parse('2026-12-17T10:00:00.000Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  runtime.useOfferEngine({ matchBodyNow: async () => ({ ok: false, code: 'NO_LIVE_SOURCE' }) });
  const s = fakeSocket();
  for (const r of handlers) r(s, { io: null });
  const body = (k) => ({ v: 3, setId: 's1', surface: 'card', idemKey: `k${k}` });
  for (let i = 0; i < OFFER_SOCKET_RATE.max; i += 1) await s.call('body_match', body(i));
  jest.setSystemTime(Date.now() + OFFER_SOCKET_RATE.windowMs);
  expect((await s.call('body_match', body('edge'))).code).toBe('NO_LIVE_SOURCE');
});
