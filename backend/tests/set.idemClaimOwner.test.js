'use strict';

process.env.NODE_ENV = 'test';
delete process.env.REDIS_URL;

// BE-926 (RA-333): a claim whose SET NX ran on the server and whose answer was lost stood for its 30 s with nobody behind it, and the
// same press waited and was refused. A claim says who holds it now, so its owner can take back what it cannot know it has.

const mockStore = new Map();
let mockAfterSet = null;
const mockRedis = {
  async get(k) { return mockStore.has(k) ? mockStore.get(k) : null; },
  async set(k, v, ...opts) {
    const took = !(opts.includes('NX') && mockStore.has(k));
    if (took) mockStore.set(k, v);
    if (mockAfterSet) { const f = mockAfterSet; mockAfterSet = null; f(k); throw new Error('Command timed out'); }
    return took ? 'OK' : null;
  },
  async del(...ks) { return ks.filter((k) => mockStore.delete(k)).length; },
  async eval(script, _n, k, value) {
    expect(script).toBe(require('../app/services/set/liveStore').DEL_IF_SCRIPT);
    return mockStore.get(k) === value && mockStore.delete(k) ? 1 : 0;
  },
};
jest.mock('../app/config/redis', () => ({ getRedis: () => mockRedis }));

const { once } = require('../app/services/set/idemClaim');

const KEY = 'idem:u:steer_set:s:1';
beforeEach(() => { mockStore.clear(); mockAfterSet = null; });

it('a claim that was made and timed out is taken back: the same key acts at once, and once', async () => {
  let acted = 0;
  const compute = async () => { acted += 1; return { ok: true }; };
  mockAfterSet = () => {};
  await expect(once(KEY, 60, compute)).rejects.toThrow('Command timed out');
  expect(acted).toBe(0);
  const t0 = Date.now();
  expect(await once(KEY, 60, compute)).toEqual({ first: true, out: { ok: true } });
  expect([acted, Date.now() - t0 < 500]).toEqual([1, true]);
});

it('another delivery\'s claim is left alone', async () => {
  let release;
  const first = once(KEY, 60, () => new Promise((r) => { release = r; }));
  await new Promise((r) => { setImmediate(r); });
  const held = mockStore.get(KEY);
  mockAfterSet = () => {};
  await expect(once(KEY, 60, async () => ({ ok: 'second' }))).rejects.toThrow('Command timed out');
  expect(mockStore.get(KEY)).toBe(held);
  release({ ok: true });
  expect(await first).toEqual({ first: true, out: { ok: true } });
});

it('a record that was stored and timed out is kept: the repeat is answered from it and does not act', async () => {
  let acted = 0;
  const compute = async () => { acted += 1; mockAfterSet = () => {}; return { ok: true }; };
  await expect(once(KEY, 60, compute)).rejects.toThrow('Command timed out');
  expect(await once(KEY, 60, compute)).toEqual({ first: false, stored: { ok: true } });
  expect(acted).toBe(1);
});
