'use strict';

// BE-915 (P-47): the shared Redis client gives up on a command after a few seconds, so nothing that waits by design, and nothing that
// walks a whole data set in one command, may go through it. This list is every command the server sends on it, read from the source: a
// new one fails here and is weighed first. The workers, the queues and the subscribers use createConnection, which has no such limit.

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '../app');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return files(p);
  return e.name.endsWith('.js') ? [p] : [];
});
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const sources = files(APP).map((p) => ({ rel: path.relative(APP, p).split(path.sep).join('/'), src: strip(fs.readFileSync(p, 'utf8')) }));

// One key, or one page of at most 500 names (scan), or a script of at most two reads and one write (eval).
const SHORT = new Set([
  'get', 'set', 'setex', 'mget', 'del', 'exists', 'expire', 'pexpire', 'pttl', 'incrby', 'decrby', 'hgetall', 'zadd', 'zrangebyscore',
  'zremrangebyscore', 'renamenx', 'scan', 'eval', 'publish', 'multi',
]);
const WAITS = /\.(b[lrz]\w*pop\w*|blmove|brpoplpush|xread\w*|wait|waitaof|subscribe|psubscribe|ssubscribe|monitor|keys|flushall|flushdb|sort|debug)\(/i;

it('every command on the shared client is a short one', () => {
  const seen = new Set();
  for (const { rel, src } of sources) {
    if (!/\bgetRedis\(/.test(src) && !/offerStore\.js$|sharedBudget\.js$/.test(rel)) continue;
    // `redis` everywhere, and `r` in the live store
    for (const m of src.matchAll(/\b(?:redis|getRedis\(\)\??)\.(\w+)\(/g)) if (m[1] !== 'call') seen.add(m[1]);
    if (rel === 'services/set/liveStore.js') for (const m of src.matchAll(/\br\.(\w+)\(/g)) seen.add(m[1]);
  }
  expect(seen.size).toBeGreaterThanOrEqual(15); // not vacuous
  expect([...seen].filter((c) => !SHORT.has(c))).toEqual([]);
});

it('a command that waits, or that walks everything, is on no connection but a subscriber\'s own', () => {
  const found = sources.flatMap(({ rel, src }) => src.split('\n').filter((l) => WAITS.test(l) && /redis|sub(scriber)?\.|client|conn/i.test(l)).map(() => rel));
  expect([...new Set(found)].sort()).toEqual(['services/auth/authChannel.js', 'services/offers/instanceBus.js']);
});

// BE-929: whatever the client is called there, and after a multi() too. The names a list or a database also has (sort, keys) are the test above's.
it('a file that takes the shared client names no command that waits', () => {
  const BLOCKS = /\.(b[lrz]\w*pop\w*|blmove|brpoplpush|xread\w*|waitaof|psubscribe|ssubscribe|monitor|flushall|flushdb)\(/i;
  const takers = sources.filter(({ src }) => /\bgetRedis\(/.test(src));
  expect(takers.length).toBeGreaterThanOrEqual(20);
  expect(takers.filter(({ src }) => BLOCKS.test(src)).map(({ rel }) => rel)).toEqual([]);
});

it('the queues, the workers and the subscribers never take the shared client', () => {
  for (const rel of ['queues/queue.js', 'queues/stateVectorJob.js', 'queues/userJobPurge.js', 'workers/index.js']) {
    const { src } = sources.find((s) => s.rel === rel);
    expect([rel, /createConnection\(/.test(src), /getRedis/.test(src)]).toEqual([rel, true, false]);
  }
  for (const rel of ['services/auth/authChannel.js', 'services/offers/index.js']) {
    expect([rel, /subscriber = createConnection\(/.test(sources.find((s) => s.rel === rel).src)]).toEqual([rel, true]);
  }
  const { src } = sources.find((s) => s.rel === 'config/redis.js');
  expect(src.slice(src.indexOf('function createConnection'))).not.toMatch(/commandTimeout: /);
});
