'use strict';

process.env.NODE_ENV = 'test';

jest.mock('../app/config/redis', () => ({ getRedis: jest.fn() }));
const { getRedis } = require('../app/config/redis');
const repo = require('../app/repositories/shadowBufferRepo');
const { QUEUES, QUEUE_NAMES } = require('../app/queues/definitions');

beforeEach(() => jest.clearAllMocks());

describe('queue registration', () => {
  it('registers the biometric-buffer queue', () => {
    expect(QUEUES.BIOMETRIC_BUFFER).toBe('biometric-buffer');
    expect(QUEUE_NAMES.has('biometric-buffer')).toBe(true);
  });
});

describe('shadowBufferRepo', () => {
  it('stores a playlist under buffer:{user}:{bioMoodKey} with the 30-min TTL', async () => {
    const set = jest.fn().mockResolvedValue('OK');
    getRedis.mockReturnValue({ set, get: jest.fn() });

    const ok = await repo.setBuffer('u1', 'bio:peak:running', { tracks: [{ uri: 'spotify:track:x' }] });

    expect(ok).toBe(true);
    const [key, val, mode, ttl] = set.mock.calls[0];
    expect(key).toBe('buffer:u1:bio:peak:running');
    expect(JSON.parse(val).tracks[0].uri).toBe('spotify:track:x');
    expect(mode).toBe('EX');
    expect(ttl).toBe(1800);
  });

  it('reads back a stored buffer, parsed', async () => {
    getRedis.mockReturnValue({ get: jest.fn().mockResolvedValue(JSON.stringify({ v: repo.BUFFER_SCHEMA, tracks: [1, 2] })), set: jest.fn() });
    const b = await repo.getBuffer('u1', 'bio:active:none');
    expect(b.tracks).toEqual([1, 2]);
  });

  it('returns null on a cold buffer (miss)', async () => {
    getRedis.mockReturnValue({ get: jest.fn().mockResolvedValue(null), set: jest.fn() });
    expect(await repo.getBuffer('u1', 'bio:resting:none')).toBeNull();
  });

  it('degrades safely without Redis and never throws', async () => {
    getRedis.mockReturnValue(null);
    expect(await repo.setBuffer('u1', 'k', {})).toBe(false);
    expect(await repo.getBuffer('u1', 'k')).toBeNull();
  });

  it('a corrupt cached blob yields null, not a crash', async () => {
    getRedis.mockReturnValue({ get: jest.fn().mockResolvedValue('{not json'), set: jest.fn() });
    expect(await repo.getBuffer('u1', 'k')).toBeNull();
  });
});

// OPS-587 (AR322-1, CA322-5): a buffer stored before the Spotify taste model went off can carry the
// old receipt codes for up to its 30-min TTL. Every entry carries the schema version it was written
// under, and a read rejects any entry without the current one, the same pattern as the candidate
// pool's POOL_SCHEMA. The fake store below keeps what set wrote, so the round trip is the real one.
describe('shadowBufferRepo — schema version (OPS-587)', () => {
  function fakeRedis() {
    const store = new Map();
    return {
      store,
      set: jest.fn(async (k, v) => { store.set(k, v); return 'OK'; }),
      get: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    };
  }

  it('accepts an entry it wrote under the current schema', async () => {
    const redis = fakeRedis();
    getRedis.mockReturnValue(redis);
    await repo.setBuffer('u1', 'bio:peak:running', { tracks: [{ uri: 'spotify:track:x' }], familiar: 0, discovery: 1 });
    expect(JSON.parse(redis.store.get('buffer:u1:bio:peak:running')).v).toBe(repo.BUFFER_SCHEMA);
    const b = await repo.getBuffer('u1', 'bio:peak:running');
    expect(b.tracks).toEqual([{ uri: 'spotify:track:x' }]);
  });

  it('rejects a pre-deploy entry with no schema version as a cold miss', async () => {
    const redis = fakeRedis();
    getRedis.mockReturnValue(redis);
    redis.store.set('buffer:u1:bio:peak:running', JSON.stringify({
      tracks: [{ uri: 'spotify:track:x', receipt: { label: 'Familiar favorite', detail: 'From your favorites' } }],
      familiar: 1, discovery: 0,
    }));
    expect(await repo.getBuffer('u1', 'bio:peak:running')).toBeNull();
  });

  it('rejects an entry written under an older schema version', async () => {
    const redis = fakeRedis();
    getRedis.mockReturnValue(redis);
    redis.store.set('buffer:u1:k', JSON.stringify({ v: repo.BUFFER_SCHEMA - 1, tracks: [{ uri: 'spotify:track:x' }] }));
    expect(await repo.getBuffer('u1', 'k')).toBeNull();
  });
});
