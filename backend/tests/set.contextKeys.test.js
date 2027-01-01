'use strict';

process.env.NODE_ENV = 'test';

// R-25 (spec r20, OPEN-25): the context list is resting, walking, running, workout, commuting. The chip list the
// legacy door admits is the same closed list as the v3 contextKey vocabulary, so "winding down" is neither offered
// nor admitted: an installed older build that sends it gets no activity, exactly like the retired Working and Focus.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const { CHIP_ACTIVITY_KEYS } = require('../app/services/chipActivities');
const { VOCAB } = require('../app/contracts/wire');
const handler = require('../app/sockets/biometricHandler');

afterEach(() => handler._resetDebounceState());

test('the chip list is exactly the v3 context vocabulary', () => {
  expect([...CHIP_ACTIVITY_KEYS].sort()).toEqual([...VOCAB.contextKey].sort());
  expect(CHIP_ACTIVITY_KEYS).not.toContain('winding down');
});

test('the legacy door drops "winding down" and keeps an offered context', () => {
  const handlers = new Map();
  const socket = { id: 'sock-ctx', data: { user: { _id: 'u-ctx' } }, on: (e, f) => handlers.set(e, f), emit: () => {} };
  handler.registerBiometricHandler(socket);
  handlers.get('emotion_update')({ taps: [{ x: 0, y: 0 }], activity: 'winding down' });
  expect(handler._debounceMap.get('sock-ctx').lastActivity).toBeNull();
  handlers.get('emotion_update')({ taps: [{ x: 0, y: 0 }], activity: 'Commuting' });
  expect(handler._debounceMap.get('sock-ctx').lastActivity).toBe('commuting');
});
