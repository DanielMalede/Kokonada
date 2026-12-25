'use strict';

// A set that plays, with its songs (BE-417): real Mongo, the real engine and the real in-process live store. Callers
// jest.mock config/redis and config/sentry first. The reserve is appended through the engine's own doors.

const engine = require('../../app/services/set/setEngine');
const live = require('../../app/services/set/liveStore');
const notify = require('../../app/services/set/notify');
const tailReserve = require('../../app/services/set/tailReserve');
const { many } = require('./tailFixtures');

let req = 0;
const deps = { resolveProvider: async () => 'spotify' };

/** Records what the user's v3 sockets would get. */
function phones() {
  const sent = [];
  jest.spyOn(notify, 'v3Notifier').mockImplementation((userId) => async (event, payload) => { sent.push({ userId, event, payload: JSON.parse(JSON.stringify(payload)) }); });
  return { sent, tails: () => sent.filter((s) => s.event === 'set_tail').map((s) => s.payload) };
}

async function start(userId, { n = 12, built = {}, contextUri = null, tracks = many('b', n), styles = null } = {}) {
  const s = await engine.start({ userId, payload: { v: 3, reqId: ++req, from: { kind: 'next', planVersion: 0 }, taps: [{ x: 0.35, y: 0.25 }], contextKey: null, lang: 'he' }, deps });
  if (!s.ok) throw new Error(s.code);
  const ready = { trigger: 'emotion', mode: 'live', familiar: 0, discovery: n, aims: null, ...(contextUri ? { contextUri } : {}) };
  await engine.recordBuilt(userId, s.setId, tracks.map(({ id, uri, title, artist, art }) => ({ id, uri, title, artist, art })), ready,
    { mode: 'level', moodKey: 'focus', activity: null, hasTaste: false, allowGenres: [], excludeGenres: [], sources: tracks, ...built, ...(styles ? { styles } : {}) });
  return s.setId;
}
const play = async (userId, setId) => { const a = await engine.playing({ userId, payload: { v: 3, setId } }); if (!a.ok) throw new Error(a.code); return setId; };
const playing = async (userId, opts) => play(userId, await start(userId, opts));

/** The reserve as tailReserve lands it. */
async function reserve(userId, setId, { softer = 8, livelier = 8 } = {}) {
  await tailReserve._drain(); // the set's own fetch is over (no Spotify is linked here)
  await live.update(engine.keyOf.live(userId, setId), (c) => { const next = { ...c }; delete next.reserve; return next; }, 3600);
  if (!(await engine.claimReserve(userId, setId))) throw new Error('claimed already');
  await engine.storeReserve(userId, setId, [...many('s', softer, { side: -1, level: 0.1 }), ...many('l', livelier, { side: 1, level: 0.6 })]);
  await engine.landReserve(userId, setId);
}
const state = (userId, setId) => live.get(engine.keyOf.live(userId, setId));
const pool = (userId, setId) => live.get(engine.keyOf.livePool(userId, setId));
const press = (userId, setId, dir, over = {}) => engine.steer({ userId, payload: { v: 3, setId, dir, reqId: `p${++req}`, msToTrackEnd: 60000, ...over } });
const boundary = (userId, setId, toIndex, over = {}) => engine.boundary({ userId, payload: { v: 3, setId, toIndex, cause: 'natural', ...over } });
const sides = (tracks) => tracks.map((t) => ({ s: -1, b: 0, l: 1 })[t.title.replace('Song ', '')[0]]);

module.exports = { phones, start, play, playing, reserve, state, pool, press, boundary, sides, drain: () => engine._drain() };
