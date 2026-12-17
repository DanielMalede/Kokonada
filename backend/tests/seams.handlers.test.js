'use strict';

process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.JWT_SECRET = 'test-jwt-secret-for-tests-only';
process.env.NODE_ENV = 'test';

// Seam SM-2 — sockets/handlers.d/ (docs/contracts/README.md SM-2; socket.md § Versioning, § Handshake). Each
// handlers.d/*.js exports register(socket, deps) and is registered on every connection in filename order,
// after the existing biometric handler and behind the same per-packet token-expiry gate. The handshake reads
// auth.wire into socket.data.wire (2 when absent or invalid: today's clients). A real socket.io server and
// client; the user lookup is a fake that answers like the model.

const fs = require('fs');
const os = require('os');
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

const { createSocketServer, loadHandlers, parseWire } = require('../app/sockets/index');

const HANDLERS_DIR = path.join(__dirname, '..', 'app', 'sockets', 'handlers.d');
const signAccess = (opts = { expiresIn: '1h' }) => jwt.sign({ userId: 'user-1' }, process.env.JWT_SECRET, { ...opts, jwtid: crypto.randomUUID() });

function tmpDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handlers-d-'));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
  return dir;
}

// A handler module that records its registration order on a global and answers `whoami` with what it saw.
const handlerFile = (tag) => `
  module.exports.register = (socket, deps) => {
    (globalThis.__seamOrder = globalThis.__seamOrder || []).push(${JSON.stringify(tag)});
    socket.on('whoami_${tag}', (_p, ack) => ack({
      tag: ${JSON.stringify(tag)},
      wire: socket.data.wire,
      user: String(socket.data.user._id),
      depsIsIo: deps.io === globalThis.__seamIo,
      depsFrozen: Object.isFrozen(deps),
    }));
  };
`;

const servers = [];
const clients = [];
async function serve(opts) {
  const httpServer = http.createServer();
  const io = createSocketServer(httpServer, opts);
  globalThis.__seamIo = io;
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
  delete globalThis.__seamOrder;
});

describe('SM-2 the real handlers.d', () => {
  it('exists and holds no handler module yet (only the placeholder)', () => {
    expect(fs.existsSync(HANDLERS_DIR)).toBe(true);
    expect(loadHandlers(HANDLERS_DIR)).toEqual([]);
  });

  it('the default server still registers the biometric handler and nothing else', async () => {
    const port = await serve();
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    await new Promise((r) => setTimeout(r, 50));
    expect(mockBiometric).toHaveBeenCalledTimes(1);
    expect(globalThis.__seamOrder).toBeUndefined();
  });
});

describe('SM-2 handlers registered from a directory', () => {
  it('registers every *.js in filename order after the biometric handler, with deps.io, skipping placeholders', async () => {
    const dir = tmpDir({
      '20-b.js': handlerFile('b'),
      '10-a.js': handlerFile('a'),
      '_shared.js': 'throw new Error("must not load")',
      '.hidden.js': 'throw new Error("must not load")',
      '.gitkeep': '',
      'README.md': '# no',
    });
    expect(loadHandlers(dir).map((h) => h.file)).toEqual(['10-a.js', '20-b.js']);
    const port = await serve({ handlersDir: dir });
    const s = connect(port, { token: signAccess(), wire: 3 });
    await once(s, 'connect');
    expect(await ask(s, 'whoami_a')).toEqual({ tag: 'a', wire: 3, user: 'user-1', depsIsIo: true, depsFrozen: true });
    expect(await ask(s, 'whoami_b')).toMatchObject({ tag: 'b', wire: 3 });
    expect(globalThis.__seamOrder).toEqual(['a', 'b']);
    expect(mockBiometric).toHaveBeenCalledTimes(1);
  });

  it('a register that throws is reported with its file name; the socket and the later handlers live on', async () => {
    const dir = tmpDir({
      '10-boom.js': 'module.exports.register = () => { throw new Error("boom"); };',
      '20-ok.js': handlerFile('ok'),
    });
    const port = await serve({ handlersDir: dir });
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    expect(await ask(s, 'whoami_ok')).toMatchObject({ tag: 'ok' });
    expect(s.connected).toBe(true);
    expect(mockCapture).toHaveBeenCalledWith(expect.any(Error), { scope: 'socket.handlers', file: '10-boom.js' });
  });

  it('a register that rejects asynchronously is reported too', async () => {
    const dir = tmpDir({ '10-async.js': 'module.exports.register = async () => { throw new Error("later"); };' });
    const port = await serve({ handlersDir: dir });
    const s = connect(port, { token: signAccess() });
    await once(s, 'connect');
    await new Promise((r) => setTimeout(r, 50));
    expect(mockCapture).toHaveBeenCalledWith(expect.any(Error), { scope: 'socket.handlers', file: '10-async.js' });
  });

  it.each([
    ['no register', 'module.exports = {};'],
    ['a register that is not a function', 'module.exports = { register: 1 };'],
  ])('refuses to start the server on a module with %s, naming the file', (_l, body) => {
    const dir = tmpDir({ '30-bad.js': body });
    expect(() => createSocketServer(http.createServer(), { handlersDir: dir })).toThrow(/handlers\.d\/30-bad\.js/);
  });

  it('a missing directory registers nothing', () => {
    expect(loadHandlers(path.join(os.tmpdir(), 'no-such-handlers-d-dir'))).toEqual([]);
  });

  it('a handlers.d event after the handshake token expired is refused like any other (auth_expired)', async () => {
    const dir = tmpDir({ '10-a.js': handlerFile('a') });
    const port = await serve({ handlersDir: dir });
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
    const dir = tmpDir({ '10-a.js': handlerFile('a') });
    const port = await serve({ handlersDir: dir });
    const v3 = connect(port, { token: signAccess(), wire: 3 });
    const legacy = connect(port, { token: signAccess() });
    await Promise.all([once(v3, 'connect'), once(legacy, 'connect')]);
    expect((await ask(v3, 'whoami_a')).wire).toBe(3);
    expect((await ask(legacy, 'whoami_a')).wire).toBe(2);
  });
});
