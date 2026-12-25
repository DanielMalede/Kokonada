'use strict';

// BE-417: the set's playlist on Spotify follows a tail the person's own presses changed: one full replace per change, the
// same songs up to the playing one. Best effort: the phone's own list is already right, so nothing here is awaited by an
// ack, nothing is retried, and a failure logs its operation and status only.
//
// One write at a time per user; what is written is read just before the write, so presses that come together are one write
// of the newest order. A 429 holds every write of this process for the time Spotify asked for; it never sets the shared
// discovery pause. `hasContext` decides (set at the build, dropped with the first accepted offer, RULING-2 item 2): a tail
// that began with a heart rate, and the one after its withdrawal, never reach Spotify.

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
  if (!s || s.status !== 'playing' || s.hasContext !== true || s.provider !== 'spotify' || !(s.rev > 0)) return null;
  const pool = await live.get(`${keyOf(uid, setId)}:pool`);
  if (!pool) return null;
  const uris = s.order.map((i) => pool.tracks[i]?.uri).filter((u) => typeof u === 'string' && u.startsWith('spotify:track:'));
  return uris.length >= 2 ? uris : null;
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
    if (status === 429) holdUntil = Date.now() + Math.min(HOLD_MAX_MS, parseRetryAfterMs(e.response?.headers) ?? HOLD_DEFAULT_MS);
    console.warn(`[tailPlaylist] rewrite failed op=${e?.op ?? '?'} status=${status ?? ''}`);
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
        await writeOnce(uid, job.setId);
      }
    } catch {
      console.warn('[tailPlaylist] rewrite skipped');
    } finally {
      jobs.delete(uid);
    }
  })();
  return job.done;
}

module.exports = { schedule, _reset: () => { holdUntil = 0; jobs.clear(); }, _drain: () => Promise.all([...jobs.values()].map((j) => j.done)) };
