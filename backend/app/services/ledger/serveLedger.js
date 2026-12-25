'use strict';

const ServeEvent = require('../../models/ServeEvent');
const { getRedis } = require('../../config/redis');
const { SERVE_EVENT_TTL_DAYS } = require('../../config/retention');
const pendingWrites = require('./pendingWrites');

// The global serve ledger — single source of truth for track exposure.
//   Hot path:  per-user Redis ZSETs (member = canonicalKey, score = servedAt ms)
//              `ledger:{userId}:served` and `ledger:{userId}:mood:{moodKey}`,
//              pruned on write and TTL'd, lazily rebuilt from Mongo on miss.
//   Durable:   ServeEvent rows (deleted by the daily job at 29d; TTL 30d backstop) —
//              survive Redis flushes and feed the exposure-decay scorer via getExposure().
// Redis failures never lose data (Mongo writes first) and never throw upward.

const HOUR = 3_600_000;
const HOT_DAYS       = () => parseInt(process.env.LEDGER_HOT_DAYS || '8', 10);
const GLOBAL_HOURS   = () => parseInt(process.env.LEDGER_GLOBAL_EXCLUDE_HOURS || '8', 10);
const MOOD_HOURS     = () => parseInt(process.env.LEDGER_MOOD_EXCLUDE_HOURS || '72', 10);
// Bounded by the ServeEvent TTL: a longer window would lean on rows the retention promise says
// are gone, visible only between TTL sweeps.
const EXPOSURE_DAYS  = () => {
  const n = parseInt(process.env.LEDGER_EXPOSURE_DAYS || String(SERVE_EVENT_TTL_DAYS), 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, SERVE_EVENT_TTL_DAYS) : SERVE_EVENT_TTL_DAYS;
};

const REBUILD_CHUNK = 500;
const _servedKey = (userId) => `ledger:${userId}:served`;
const _moodHotKey = (userId, moodKey) => `ledger:${userId}:mood:${moodKey}`;

// BE-899 / BE-901: the registry of the account's writes still running is pendingWrites.js: a read waits for them, with a ceiling.
const _afterWrites = (userId, read) => {
  const w = pendingWrites.waitFor(userId);
  return w ? w.then(read) : read();
};

async function recordServes(args, now = Date.now()) {
  const p = _recordServes(args, now);
  pendingWrites.track(args?.userId, p);
  return p;
}

// BE-900: a key that is not there (a Redis flush, an eviction, the TTL) is filled from Mongo BEFORE the first write to it. Written to
// directly it would be created holding the new songs alone, `exists` would then say the window is whole, and the history Mongo holds
// would never be loaded. Mongo already holds the new rows (the durable write comes first). If Mongo cannot be read the key is not
// created at all: the next read rebuilds it from Mongo, and a half window is worse than none.
async function _writeKey(redis, userId, key, members, moodKey, now) {
  if (!(await redis.exists(key))) {
    try {
      await _putRows(redis, key, await _rowsOf(userId, moodKey, now));
    } catch (e) {
      console.error('[serveLedger] redis hot-window rebuild before write failed, key left unwritten:', e.message);
      return;
    }
  }
  await redis.zadd(key, ...members);
}

async function _recordServes({ userId, sessionId = null, entries = [] }, now = Date.now()) {
  const servedAt = new Date(now);
  // A keyless entry would reject the whole durable batch (required field) and
  // pollute the ZSETs with a shared "null" member — skip them at the boundary.
  entries = entries.filter((e) => e?.canonicalKey);
  const docs = entries.map((e) => ({
    userId,
    canonicalKey: e.canonicalKey,
    moodKey: e.moodKey ?? null,
    bioState: {
      tempoBand: e.bioState?.tempoBand ?? null,
      activity:  e.bioState?.activity ?? null,
    },
    sessionId,
    servedAt,
  }));
  if (!docs.length) return { recorded: 0 };

  await ServeEvent.insertMany(docs, { ordered: false });

  const redis = getRedis();
  if (redis) {
    try {
      const pruneBefore = now - HOT_DAYS() * 24 * HOUR;
      const ttlSeconds = HOT_DAYS() * 24 * 3600;
      // One zadd per key, with every song: the window goes from what it was to what it is in one command, so a reader never sees half
      // of a set (R-5). The keys are written together, then pruned and given their TTL together.
      const servedMembers = [];
      const byMood = new Map();
      for (const e of entries) {
        servedMembers.push(now, e.canonicalKey);
        if (e.moodKey) {
          if (!byMood.has(e.moodKey)) byMood.set(e.moodKey, []);
          byMood.get(e.moodKey).push(now, e.canonicalKey);
        }
      }
      await Promise.all([
        _writeKey(redis, userId, _servedKey(userId), servedMembers, null, now),
        ...[...byMood].map(([mk, members]) => _writeKey(redis, userId, _moodHotKey(userId, mk), members, mk, now)),
      ]);
      const keys = [_servedKey(userId), ...[...byMood.keys()].map((mk) => _moodHotKey(userId, mk))];
      await Promise.all(keys.flatMap((k) => [redis.zremrangebyscore(k, '-inf', pruneBefore), redis.expire(k, ttlSeconds)]));
    } catch (e) {
      console.error('[serveLedger] redis hot-window write failed:', e.message);
    }
  }
  return { recorded: docs.length };
}

// The rows of the hot window in Mongo, the account's own (a mood's when one is named).
const _rowsOf = (userId, moodKey, now) => ServeEvent.find({
  userId,
  ...(moodKey ? { moodKey } : {}),
  servedAt: { $gte: new Date(now - HOT_DAYS() * 24 * HOUR) },
}).lean();

// In chunks of one zadd each (never song by song: a key that exists is read as it stands, R-5). No TTL here: callers set it.
async function _putRows(redis, key, rows) {
  for (let i = 0; i < rows.length; i += REBUILD_CHUNK) {
    await redis.zadd(key, ...rows.slice(i, i + REBUILD_CHUNK).flatMap((row) => [new Date(row.servedAt).getTime(), row.canonicalKey]));
  }
}

// Shared hot-window read: Redis when available (lazy Mongo rebuild on missing
// key), plain Mongo otherwise.
async function _hotWindow({ userId, key, sinceMs, now, moodKey = null }) {
  const rebuild = async () => _rowsOf(userId, moodKey, now);

  const redis = getRedis();
  if (redis) {
    try {
      if (!(await redis.exists(key))) {
        // Rebuild: answer from the Mongo rows DIRECTLY — never round-trip through
        // Redis writes that might silently fail (OOM eviction, write-dropped
        // replicas) and lie an empty window back. Population is best-effort.
        const rows = await rebuild();
        await _putRows(redis, key, rows);
        await redis.expire(key, HOT_DAYS() * 24 * 3600);
        return new Set(
          rows.filter(r => new Date(r.servedAt).getTime() >= sinceMs).map(r => r.canonicalKey)
        );
      }
      return new Set(await redis.zrangebyscore(key, sinceMs, '+inf'));
    } catch (e) {
      console.error('[serveLedger] redis hot-window read failed, degrading to Mongo:', e.message);
    }
  }

  const rows = await rebuild();
  return new Set(
    rows.filter(r => new Date(r.servedAt).getTime() >= sinceMs).map(r => r.canonicalKey)
  );
}

// Tracks served under ANY mood inside the global window — hard-excluded everywhere.
function hardExcluded(userId, now = Date.now()) {
  return _afterWrites(userId, () => _hotWindow({ userId, key: _servedKey(userId), sinceMs: now - GLOBAL_HOURS() * HOUR, now }));
}

// Tracks served under THIS mood inside the per-mood window.
function moodExcluded(userId, moodKey, now = Date.now()) {
  return _afterWrites(userId, () => _hotWindow({
    userId,
    key: _moodHotKey(userId, moodKey),
    sinceMs: now - MOOD_HOURS() * HOUR,
    now,
    moodKey,
  }));
}

// Durable per-track serve history for the exposure-decay scorer.
async function getExposure(userId, canonicalKeys = [], now = Date.now()) {
  const out = new Map();
  if (!canonicalKeys.length) return out;
  const rows = await ServeEvent.find({
    userId,
    canonicalKey: { $in: canonicalKeys },
    servedAt: { $gte: new Date(now - EXPOSURE_DAYS() * 24 * HOUR) },
  }).lean();
  for (const row of rows) {
    if (!out.has(row.canonicalKey)) out.set(row.canonicalKey, []);
    out.get(row.canonicalKey).push({ moodKey: row.moodKey, servedAt: row.servedAt });
  }
  return out;
}

// Test hooks: the ceiling of the wait, and a way to forget the writes a test left hanging.
const _setWriteWaitMs = pendingWrites._setWaitMs;
const _forgetWrites = pendingWrites._forget;

module.exports = { recordServes, hardExcluded, moodExcluded, getExposure, _setWriteWaitMs, _forgetWrites };
