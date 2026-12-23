'use strict';

process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';

// DEC-208 / R-03 (and socket.md § Events that leave or change for v3): "Listen to your heart" is gone. The
// event is not registered, so the server answers nothing to it; live_mode, track_skipped and playback_event
// are accepted and ignored for one release; the recalibration progress events have no emitter left.

jest.mock('../app/config/redis', () => ({ getRedis: () => null, connectRedis: async () => {} }));
jest.mock('../app/config/sentry', () => ({ captureException: jest.fn(), initSentry: jest.fn() }));

const fs = require('fs');
const path = require('path');
const handler = require('../app/sockets/biometricHandler');

afterEach(() => handler._resetDebounceState());

function fakeSocket() {
  const handlers = new Map();
  const emitted = [];
  const socket = { id: 'sock-gone', data: { user: { _id: 'u-gone' }, wire: 3 }, on: (ev, fn) => handlers.set(ev, fn), emit: (ev, p) => emitted.push([ev, p]) };
  handler.registerBiometricHandler(socket);
  return { handlers, emitted };
}

test('request_heart_playlist is not registered; the legacy feedback and live doors are no-ops', async () => {
  const { handlers, emitted } = fakeSocket();
  expect(handlers.has('request_heart_playlist')).toBe(false);
  for (const ev of ['live_mode', 'track_skipped', 'playback_event']) expect(handlers.has(ev)).toBe(true);
  handlers.get('live_mode')({ enabled: true });
  for (let i = 0; i < 5; i += 1) handlers.get('track_skipped')();
  handlers.get('playback_event')({ type: 'skip', positionMs: 1000, trackKey: 'isrc:X' });
  await new Promise((r) => setTimeout(r, 30));
  expect(emitted).toEqual([]);
});

test('no code path emits the HR-driven events any more', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'sockets', 'biometricHandler.js'), 'utf8');
  for (const gone of ["'request_heart_playlist'", "'recalibration_pending'", "'recalibration_cancelled'", "'skip_loop'", 'adjustBiometricPlaylist', 'resolveBiometricContext(']) {
    expect(src).not.toContain(gone);
  }
});
