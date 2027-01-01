'use strict';

// BE-417: the set's playlist on Spotify follows a tail the person's own presses changed: one full replace per change, the
// same songs up to the playing one. Best effort: the phone's own list is already right, so nothing here is awaited by an
// ack, nothing is retried, and a failure logs its operation and status only.
//
// One write at a time per user; what is written is read just before the write, so presses that come together are one write
// of the newest order. A 429 holds every write of this process for the time Spotify asked for; it never sets the shared
// discovery pause. `playlistFrozen` decides (set with the first accepted offer and with any withdrawal, RULING-2 item 2,
// BE-877): a tail that began with a heart rate, and the one after its withdrawal, never reach Spotify.

const live = require('./liveStore');
const erasing = require('./erasing');
const { parseRetryAfterMs } = require('../../utils/retry');

const HOLD_DEFAULT_MS = 3_600_000;
const HOLD_MAX_MS = 86_400_000;
let holdUntil = 0;
const jobs = new Map(); // userId -> { again: boolean, done: Promise }

const keyOf = (uid, setId) => `set:live:${uid}:${setId}`;

async function urisOf(uid, setId) {
  const s = await live.get(keyOf(uid, setId));
  if (!s || s.status !== 'playing' || s.hasContext !== true || s.playlistFrozen || s.provider !== 'spotify' || !(s.rev > 0)) return null;
  const pool = await live.get(`${keyOf(uid, setId)}:pool`);
  if (!pool) return null;
  const uris = s.order.map((i) => pool.tracks[i]?.uri).filter((u) => typeof u === 'string' && u.startsWith('spotify:track:'));
  return uris.length >= 2 ? uris : null;
}

// BE-882: one account has one session playlist, written by a build and by this rewrite. They take turns, so a rewrite in flight
// lands before the next set's songs, never on top of them. BE-908: a turn holds the line for TURN_MAX_MS at most (a Spotify call
// is cut at 8 s by itself), so one that hangs never stops the writes after it.
const TURN_MAX_MS = 10_000;
/** `p`, or nothing after TURN_MAX_MS. */
function capped(p) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(resolve, TURN_MAX_MS); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}
const turns = new Map(); // userId -> the last write in line
function inTurn(userId, fn) {
  const uid = String(userId);
  const before = turns.get(uid) ?? Promise.resolve();
  const mine = before.then(fn);
  const over = before.then(() => capped(mine)).catch(() => {});
  turns.set(uid, over);
  over.then(() => { if (turns.get(uid) === over) turns.delete(uid); });
  return mine;
}

async function writeOnce(uid, setId) {
  if (Date.now() < holdUntil) return;
  if (await erasing.isErasing(uid)) return;
  // eslint-disable-next-line global-require
  const user = await require('../../models/User').findById(uid);
  if (!user || !user.spotifyToken || !user.spotifySessionPlaylistId) return;
  const uris = await urisOf(uid, setId); // last, so it is the newest order
  if (!uris) return;
  try {
    // eslint-disable-next-line global-require
    await require('../spotifySessionPlaylist').rewriteSessionPlaylist(user, uris);
  } catch (e) {
    const status = e?.statusCode ?? e?.response?.status ?? null;
    let held = ''; // F-17: a 429's hold is said with it
    if (status === 429) {
      const ms = Math.min(HOLD_MAX_MS, parseRetryAfterMs(e.response?.headers) ?? HOLD_DEFAULT_MS);
      holdUntil = Date.now() + ms;
      held = ` held=${Math.ceil(ms / 1000)}s retry-after=${e.response?.headers?.['retry-after'] === undefined ? 'no' : 'yes'}`;
    }
    console.warn(`[tailPlaylist] rewrite failed op=${e?.op ?? '?'} status=${status ?? ''}${held}`);
  }
}

/** Asks for a rewrite of the playing set's playlist. Never throws; resolves when the writes it caused are over. */
function schedule(userId, setId) {
  const uid = String(userId);
  const running = jobs.get(uid);
  if (running) {
    running.setId = setId;
    running.again = true;
    return running.done;
  }
  const job = { again: true, setId, done: null };
  jobs.set(uid, job);
  job.done = (async () => {
    try {
      while (job.again) {
        job.again = false;
        const { setId: now } = job;
        await inTurn(uid, () => capped(writeOnce(uid, now)));
      }
    } catch {
      console.warn('[tailPlaylist] rewrite skipped');
    } finally {
      jobs.delete(uid);
    }
  })();
  return job.done;
}

module.exports = { schedule, inTurn, _reset: () => { holdUntil = 0; jobs.clear(); turns.clear(); }, _drain: () => Promise.all([...jobs.values()].map((j) => j.done)) };
