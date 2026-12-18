'use strict';

process.env.NODE_ENV = 'test';

// Stateful fake Redis: a key map with real SCAN MATCH glob semantics.
jest.mock('../app/config/redis', () => {
  const keys = new Set();
  const globToRegex = (glob) =>
    new RegExp('^' + glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
  const fake = {
    __keys: keys,
    __failNext: { scan: false },
    scan: jest.fn(async (cursor, _m, pattern) => {
      if (fake.__failNext.scan) { fake.__failNext.scan = false; throw new Error('redis down'); }
      const rx = globToRegex(pattern);
      return ['0', [...keys].filter((k) => rx.test(k))];
    }),
    del: jest.fn(async (...args) => {
      let n = 0;
      args.forEach((k) => { if (keys.delete(k)) n += 1; });
      return n;
    }),
  };
  return { getRedis: jest.fn(() => fake), __fake: fake };
});

const { getRedis, __fake } = require('../app/config/redis');
const { purgeUserKeys, USER_KEY_NAMESPACES, patternsFor } = require('../app/utils/userRedisPurge');

const USER = 'u1';

beforeEach(() => {
  __fake.__keys.clear();
  __fake.__failNext.scan = false;
  getRedis.mockReturnValue(__fake);
  jest.clearAllMocks();
});

describe('purgeUserKeys (GDPR Redis erasure)', () => {
  it('deletes every user-scoped key class and nothing belonging to other users', async () => {
    const mine = [
      `ledger:${USER}:served`,
      `ledger:${USER}:mood:happy`,
      `ledger:${USER}:mood:bio:active:running`,
      `pool:${USER}:happy`,
      `buffer:${USER}:happy`,
      `buffer:${USER}:bio:active:running`,
      `bio:baseline:${USER}`,
      `disc:bio:${USER}`, // BE-231 RA-1: the heart branch's discovery cache
    ];
    const theirs = [
      'ledger:u2:served',
      'ledger:u2:mood:happy',
      'pool:u2:happy',
      'buffer:u2:happy',
      'bio:baseline:u2',
      'disc:bio:u2',
      'af:spotify:xyz', // global caches stay
      'revoked:jti:abc',
    ];
    [...mine, ...theirs].forEach((k) => __fake.__keys.add(k));

    const deleted = await purgeUserKeys(USER);

    expect(deleted).toBe(mine.length);
    mine.forEach((k) => expect(__fake.__keys.has(k)).toBe(false));
    theirs.forEach((k) => expect(__fake.__keys.has(k)).toBe(true));
  });

  it('no-ops gracefully without Redis', async () => {
    getRedis.mockReturnValue(null);
    await expect(purgeUserKeys(USER)).resolves.toBe(0);
  });

  it('never throws when Redis errors mid-purge (best effort — TTLs finish the job)', async () => {
    __fake.__keys.add(`pool:${USER}:happy`);
    __fake.__failNext.scan = true;
    await expect(purgeUserKeys(USER)).resolves.toBeDefined();
  });

  it('rejects blank userIds rather than scanning wildcard patterns', async () => {
    __fake.__keys.add('pool:u2:happy');
    await purgeUserKeys('');
    await purgeUserKeys(null);
    expect(__fake.__keys.has('pool:u2:happy')).toBe(true);
    expect(__fake.scan).not.toHaveBeenCalled();
  });

  it('purges the live-biometric buffer namespace (registry regression guard)', async () => {
    __fake.__keys.add(`buffer:${USER}:bio:calm:resting`);
    __fake.__keys.add('buffer:u2:bio:calm:resting');
    const deleted = await purgeUserKeys(USER);
    expect(deleted).toBe(1);
    expect(__fake.__keys.has(`buffer:${USER}:bio:calm:resting`)).toBe(false);
    expect(__fake.__keys.has('buffer:u2:bio:calm:resting')).toBe(true);
  });

  // SEC-379-2: track 3's idempotency records, pending sets and playing sets are user-scoped and go with the user.
  it('purges the set namespaces (idem, set:pending, set:live) of the user and of nobody else', async () => {
    const mine = [`idem:${USER}:set_start:4`, `idem:${USER}:http:moment_answers:abcdefgh`, `set:pending:${USER}:64b0000000000000000000aa`, `set:live:${USER}:64b0000000000000000000ab`];
    const theirs = ['idem:u2:set_start:4', 'set:pending:u2:64b0000000000000000000aa', 'set:live:u2:64b0000000000000000000ab'];
    for (const k of [...mine, ...theirs]) __fake.__keys.add(k);
    expect(await purgeUserKeys(USER)).toBe(mine.length);
    expect([...__fake.__keys].sort()).toEqual([...theirs].sort());
  });
});

describe('USER_KEY_NAMESPACES registry', () => {
  it('is a frozen, named registry every erasure iterates (no silent misses)', () => {
    expect(Object.isFrozen(USER_KEY_NAMESPACES)).toBe(true);
    const names = USER_KEY_NAMESPACES.map((ns) => ns.name);
    // The live-buffer namespace was previously absent from the purge — pin it here so a
    // future user-scoped namespace must register or fail this guard.
    expect(names).toEqual(expect.arrayContaining([
      'serve-ledger', 'candidate-pool', 'live-buffer', 'bio-baseline', 'discovery-cache', 'set-idem', 'set-pending', 'set-live',
    ]));
  });

  it('every registered pattern is user-scoped (embeds the userId — never a bare wildcard)', () => {
    for (const pattern of patternsFor(USER)) {
      expect(pattern).toContain(USER);
      expect(pattern.startsWith('*')).toBe(false);
    }
  });
});

// J2 round 1 (L2): the best-effort purge builds the same patterns, so a glob id is refused there too. It never
// throws (its contract), so it answers 0 and touches nothing.
describe('purgeUserKeys answers 0 for an id that holds a glob character', () => {
  it.each([['*'], ['a*'], ['?'], ['[ab]']])('%p: 0, and Redis is sent nothing', async (id) => {
    __fake.__keys.add('ledger:u1:served');
    __fake.__keys.add('pool:u2:calm');

    await expect(purgeUserKeys(id)).resolves.toBe(0);

    expect(__fake.scan).not.toHaveBeenCalled();
    expect(__fake.del).not.toHaveBeenCalled();
    expect([...__fake.__keys].sort()).toEqual(['ledger:u1:served', 'pool:u2:calm']);
  });
});

// J2 (resilience §7 on T12 v2): the strict purge builds SCAN patterns from the id. An id holding a glob
// character (`*`, `?`, `[`, `]`, `\`) would turn `ledger:<id>:*` into a pattern that reaches every user's keys,
// so it is refused before Redis is touched.
describe('purgeUserKeysStrict refuses an id that holds a glob character', () => {
  const { purgeUserKeysStrict } = require('../app/utils/userRedisPurge');

  it.each([['*'], ['a*'], ['?'], ['[ab]'], ['x]'], [String.raw`back\slash`]])('%p: throws, and sends Redis nothing', async (id) => {
    __fake.__keys.add('ledger:u1:served');
    __fake.__keys.add('pool:u2:calm');

    await expect(purgeUserKeysStrict(id)).rejects.toThrow(/glob/);

    expect(__fake.scan).not.toHaveBeenCalled();
    expect(__fake.del).not.toHaveBeenCalled();
    expect([...__fake.__keys].sort()).toEqual(['ledger:u1:served', 'pool:u2:calm']);
  });

  it('a plain id is still purged (not vacuous)', async () => {
    __fake.__keys.add('ledger:u1:served');
    __fake.__keys.add('pool:u2:calm');

    await expect(purgeUserKeysStrict('u1')).resolves.toBe(1);
    expect([...__fake.__keys]).toEqual(['pool:u2:calm']);
  });
});
