'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// Seam SM-2 — sockets/handlers.d (docs/contracts/README.md SM-2; socket.md § Versioning, § Handshake). One file
// per track — set (track 3), offers (track 4), account (track 6) — each an array of register(socket, deps),
// required by a literal path and registered on every connection in that order, after the existing biometric
// handler and behind the same per-packet token-expiry gate. The handshake reads auth.wire into socket.data.wire
// (2 when absent or invalid: today's clients). A real socket.io server and client; the user lookup is a fake
// that answers like the model.

const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const Client = require('socket.io-client');

const mockCapture = jest.fn();
jest.mock('../app/config/sentry', () => ({ captureException: (...a) => mockCapture(...a) }));
jest.mock('../app/utils/tokenDenylist', () => ({ isRevoked: async () => false, revoke: async () => true }));
const mockBiometric = jest.fn();
jest.mock('../app/sockets/biometricHandler', () => ({ registerBiometricHandler: (...a) => mockBiometric(...a) }));
jest.mock('../app/models/User', () => ({
  findById: jest.fn((id) => ({ select: async () => (id === 'user-1' ? { _id: 'user-1', deletedAt: null } : null) })),
}));

const { createSocketServer, loadHandlers, parseWire, HANDLER_GROUPS } = require('../app/sockets/index');

const HANDLERS_DIR = path.join(__dirname, '..', 'app', 'sockets', 'handlers.d');
const signAccess = (opts = { expiresIn: '1h' }) => jwt.sign({ userId: 'user-1' }, process.env.JWT_SECRET, { ...opts, jwtid: crypto.randomUUID() });

// A register function that records its order and answers `whoami_<tag>` with what it saw.
const order = [];
let currentIo = null;
const handler = (tag) => (socket, deps) => {
  order.push(tag);
  socket.on(`whoami_${tag}`, (_p, ack) => ack({
    tag,
    wire: socket.data.wire,
    user: String(socket.data.user._id),
    depsIsIo: deps.io === currentIo,
    depsFrozen: Object.isFrozen(deps),
  }));
};

const servers = [];
const clients = [];
async function serve(opts) {
  const httpServer = http.createServer();
  const io = createSocketServer(httpServer, opts);
  currentIo = io;
  await new Promise((r) => httpServer.listen(0, r));
  servers.push({ io, httpServer });
  return httpServer.address().port;
}
function connect(port, auth) {
  const s = Client(`http://127.0.0.1:${port}`, { auth, transports: ['websocket'], reconnection: false, timeout: 3000 });
  clients.push(s);
  return s;
}
const once = (s, ev) => new Promise((r) => s.once(ev, r));
const ask = (s, ev) => new Promise((resolve, reject) => s.timeout(2000).emit(ev, {}, (err, res) => (err ? reject(err) : resolve(res))));

afterEach(async () => {
  clients.splice(0).forEach((s) => s.close());
  for (const { io, httpServer } of servers.splice(0)) { io.close(); await new Promise((r) => httpServer.close(r)); }
  mockCapture.mockClear();
  mockBiometric.mockClear();
  order.length = 0;
});

describe('SM-2 the real handlers.d', () => {
  // The shape, not the content: each track fills its own file with register(socket, deps) functions.
  it('holds exactly the three track files, each an array of register functions, in the order set, offers, account', () => {
    expect(fs.readdirSync(HANDLERS_DIR).sort()).toEqual(['account.js', 'offers.js', 'set.js']);
    expect(HANDLER_GROUPS.map((g) => g.file)).toEqual(['set', 'offers', 'account']);
    for (const g of HANDLER_GROUPS) {
      expect(g.handlers).toBe(require(path.join(HANDLERS_DIR, g.file)));
      expect(Array.isArray(g.handlers)).toBe(true);
      for (const register of g.handlers) expect(typeof register).toBe('function');
    }
    // Track 4: offers.js registers the offer doors (S-10, S-11, S-19) through one function.
    expect(HANDLER_GROUPS[1].handlers.map((h) => h.name)).toEqual(['registerOffers']);
    // Track 6: account.js holds one handler, the epoch guard (S-17, P-28).
    expect(HANDLER_GROUPS[2].handlers).toHaveLength(1);
    const loaded = loadHandlers(HANDLER_GROUPS);
    expect(loaded).toEqual(HANDLER_GROUPS.flatMap((g) => g.handlers.map((register) => ({ file: g.file, register }))));
  });

  it('sockets/index.js requires each of them by a literal path', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'sockets', 'index.js'), 'utf8');
    for (const f of ['set', 'offers', 'account']) expect(src).toContain(`require('./handlers.d/${f}')`);
  });

  it('the default server still registers the biometric handler and nothing else', async () => {
    const port = await serve();
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    await new Promise((r) => setTimeout(r, 50));
    expect(mockBiometric).toHaveBeenCalledTimes(1);
    expect(order).toEqual([]);
  });
});

describe('SM-2 handlers registered from the track groups', () => {
  it('registers every function in group then array order, after the biometric handler, with frozen deps.io', async () => {
    const port = await serve({ handlerGroups: [
      { file: 'set', handlers: [handler('a'), handler('b')] },
      { file: 'offers', handlers: [] },
      { file: 'account', handlers: [handler('c')] },
    ] });
    const s = connect(port, { token: signAccess(), wire: 3 });
    await once(s, 'connect');
    expect(await ask(s, 'whoami_a')).toEqual({ tag: 'a', wire: 3, user: 'user-1', depsIsIo: true, depsFrozen: true });
    expect(await ask(s, 'whoami_c')).toMatchObject({ tag: 'c', wire: 3 });
    expect(order).toEqual(['a', 'b', 'c']);
    expect(mockBiometric).toHaveBeenCalledTimes(1);
  });

  it('a register that throws is reported with its file name; the socket and the later handlers live on', async () => {
    const port = await serve({ handlerGroups: [
      { file: 'set', handlers: [() => { throw new Error('boom'); }] },
      { file: 'offers', handlers: [handler('ok')] },
    ] });
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    expect(await ask(s, 'whoami_ok')).toMatchObject({ tag: 'ok' });
    expect(s.connected).toBe(true);
    expect(mockCapture).toHaveBeenCalledWith(expect.any(Error), { scope: 'socket.handlers', file: 'set' });
  });

  it('a register that rejects asynchronously is reported too', async () => {
    const port = await serve({ handlerGroups: [{ file: 'offers', handlers: [async () => { throw new Error('later'); }] }] });
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    await new Promise((r) => setTimeout(r, 50));
    expect(mockCapture).toHaveBeenCalledWith(expect.any(Error), { scope: 'socket.handlers', file: 'offers' });
  });

  it.each([
    ['an export that is not an array', () => {}, /handlers\.d\/set\.js must export an array/],
    ['an entry that is not a function', [1], /handlers\.d\/set\.js\[0\]/],
    ['a bad second entry', [() => {}, { register: () => {} }], /handlers\.d\/set\.js\[1\]/],
  ])('refuses to start the server on %s, naming the file and entry', (_l, handlers, msg) => {
    expect(() => createSocketServer(http.createServer(), { handlerGroups: [{ file: 'set', handlers }] })).toThrow(msg);
  });

  it('a handlers.d event after the handshake token expired is refused like any other (auth_expired)', async () => {
    const port = await serve({ handlerGroups: [{ file: 'set', handlers: [handler('a')] }] });
    const s = connect(port, { token: signAccess({ expiresIn: 3 }), wire: 3 });
    await once(s, 'connect');
    expect((await ask(s, 'whoami_a')).tag).toBe('a'); // registered and answering while the token lives
    await new Promise((r) => setTimeout(r, 3100));
    const expired = once(s, 'auth_expired');
    s.emit('whoami_a', {}, () => { throw new Error('a handler answered after expiry'); });
    await expired;
  });
});

describe('SM-2 handshake auth.wire', () => {
  it.each([
    [3, 3], [2, 2], [1, 1], [4, 4],
    [undefined, 2], [null, 2], ['3', 2], [0, 2], [-1, 2], [3.5, 2], [NaN, 2], [1e9, 2], [{}, 2],
  ])('auth.wire %p → socket.data.wire %p', (input, expected) => {
    expect(parseWire(input)).toBe(expected);
  });

  it('reaches socket.data.wire through a real handshake; absent means 2', async () => {
    const port = await serve({ handlerGroups: [{ file: 'set', handlers: [handler('a')] }] });
    const v3 = connect(port, { token: signAccess(), wire: 3 });
    const legacy = connect(port, { token: signAccess() });
    await Promise.all([once(v3, 'connect'), once(legacy, 'connect')]);
    expect((await ask(v3, 'whoami_a')).wire).toBe(3);
    expect((await ask(legacy, 'whoami_a')).wire).toBe(2);
  });
});
