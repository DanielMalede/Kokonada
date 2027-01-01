'use strict';

// The set engine (S-01…S-08; DEC-208, DEC-209, DEC-213). Socket-agnostic: the handlers in sockets/handlers.d/set.js
// call these with the authenticated userId and the raw payload, and send back what they return as the ack.
//
// What it reads to build a set: the NextPlan draft (or a past moment's plan for a repeat), the taps, the context,
// and the learning ledger's fold over those same choices. It reads NO heart rate, body word or offer: there is no
// parameter for one, and the engine does not subscribe to hr_sample (DEC-208). An accepted HR offer reaches it only
// as a line_shift that the user accepted (track 4), which moves the rest of the line like one press. BE-583: the
// learning tap (services/learning/hrLearnTap.js, installed below) holds a track's samples in process and hands this
// engine one follow value per track (recordHrFollow), kept in the live state's hrLearn {sum, n}; the playing set's
// line, shifts and tracks never read it.
//
// Live state is in the live store (D-07): set:pending:<userId>:<setId> between set_start and set_playing,
// set:live:<userId>:<setId> while it plays, and idem:<userId>:<event>:<key> for repeated requests (first ack wins).
// Every key starts with its owner's id, so the erasure registry (utils/userRedisPurge.js) finds them all and
// another user's set is simply not there (SEC-379-2, SEC-379-8).

const mongoose = require('mongoose');
const P = require('./params');
const line = require('./line');
const live = require('./liveStore');
const idemClaim = require('./idemClaim');
const erasing = require('./erasing');
const setBus = require('./setBus');
const tailPool = require('./tailPool');
const tailPick = require('./tailPick');
const tailPlaylist = require('./tailPlaylist');
const notifier = require('./notify');
const { buildPlanSnapshot, buildRepeatSnapshot, publicPlan } = require('./planSnapshot');
const { zoneOf } = require('../../utils/timeZone');
const { isVocab, VOCAB } = require('../../contracts/wire');
const nextPlanRepo = require('../../repositories/nextPlanRepo');
const momentRepo = require('../../repositories/momentRepo');
const ledger = require('../learning/ledger');
const facets = require('../learning/facets');
const features = require('../../config/features');
const hrResponse = require('../learning/hrResponse');
const hrLearnTap = require('../learning/hrLearnTap');
const { captureException } = require('../../config/sentry');

const pendingKey = (userId, setId) => `set:pending:${userId}:${setId}`;
const liveKey = (userId, setId) => `set:live:${userId}:${setId}`;
// BE-417: the songs a press can choose from, beside the set they belong to (tailPool.js).
const poolKeyOf = (setKey) => `${setKey}:pool`;
const idemKey = (userId, event, key) => `idem:${userId}:${event}:${key}`;
// RA-5 (#379): the user's set index, { pending, live } setIds, so a door reads exact keys and never SCANs the
// keyspace. Written by the same doors that write the sets; an id in it whose key is gone counts for nothing.
const curKey = (userId) => `set:cur:${userId}`;
const CUR_TTL_S = P.IDEM_TTL_S; // outlives the longest playing set (60 min + 2 h); refreshed at every write

const fail = (code) => ({ ok: false, code });
const liveTtl = (setLenMin) => setLenMin * 60 + P.LIVE_SET_GRACE_S;
// BE-417 (compliance, condition 2c-4): the songs held for a press live one set length, counted from the start and from
// each song that starts, with none of the live state's grace.
const poolTtl = (setLenMin) => setLenMin * 60;

/** Whether the account holds a Spotify link now (BE-878). */
// eslint-disable-next-line global-require
const spotifyLinked = async (uid) => !!(await require('../../models/User').exists({ _id: uid, 'spotifyToken.blob': { $type: 'string' } }));

function validV(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'BAD_PAYLOAD';
  if (payload.v !== 3) return 'UNSUPPORTED_VERSION';
  return null;
}

const isAxis = (n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1;
function cleanTaps(taps) {
  if (!Array.isArray(taps) || taps.length < 1 || taps.length > 3) return null;
  const out = [];
  for (const t of taps) {
    if (!t || !isAxis(t.x) || !isAxis(t.y)) return null;
    out.push({ x: t.x, y: t.y });
  }
  return out;
}
const isSetId = (v) => typeof v === 'string' && momentRepo.isId(v);
const isReqKey = (v) => (typeof v === 'string' && v.length > 0 && v.length <= 64) || (Number.isSafeInteger(v) && v >= 0);

/**
 * First ack wins, claimed first (RA-3): a repeat that arrives while the first is still running waits for its ack
 * and replays it. `record(ack)` is what is stored (default: the ack); `replay(stored)` rebuilds a repeat's ack from
 * it (default: the stored ack), so a secret such as the offer token is never stored and is re-derived instead.
 * A refusal is not stored. A repeat whose first never finished in time answers SERVER_ERROR.
 */
async function replayOr(key, ttl, compute, { record = (a) => a, replay = async (r) => r } = {}) {
  let r;
  try {
    r = await idemClaim.once(key, ttl, compute, { keep: (ack) => !!(ack && ack.ok), record });
  } catch (err) {
    if (err instanceof idemClaim.IdemWaitTimeout) return fail('SERVER_ERROR');
    throw err;
  }
  if (r.first) return r.out;
  return { ...(await replay(r.stored)), duplicate: true };
}

// A set's key goes first and its pool after it, so whatever is still on its way (the reserve) finds no set to write for.
async function dropSet(key) {
  await live.del(key);
  await live.del(poolKeyOf(key));
}

async function curOf(uid) {
  const c = await live.get(curKey(uid));
  return { pending: c?.pending ?? null, live: c?.live ?? null };
}

/** The setId of the user's playing set, or null. */
async function playingSetOf(uid) {
  const { live: setId } = await curOf(uid);
  if (!setId) return null;
  const s = await live.get(liveKey(uid, setId));
  return s && s.userId === uid && s.status === 'playing' ? setId : null;
}

/**
 * RA-24: renews the index's TTL while it names `setId` as live, so a set kept alive (set_playback, set_boundary
 * renew its live key) never outlives the index that blocks a second set.
 */
async function touchCur(uid, setId) {
  await live.update(curKey(uid), (c) => (c && c.live === setId ? c : undefined), CUR_TTL_S);
}

/** Clears `field` of the index when it still names `setId`. */
async function clearCur(uid, field, setId) {
  await live.update(curKey(uid), (c) => (c && c[field] === setId ? { ...c, [field]: null } : undefined), CUR_TTL_S);
}

/**
 * True while `setId` holds the live claim: it plays (its live key says so), or its set_playing is still on its way
 * there (its pending key is still there: set_playing deletes it only after the live key is written).
 */
async function holdsLive(uid, setId) {
  const s = await live.get(liveKey(uid, setId));
  if (s && s.userId === uid && s.status === 'playing') return true;
  const p = await live.get(pendingKey(uid, setId));
  return !!(p && p.userId === uid);
}

/**
 * RA-9, RA-17: the one-playing-set rule, claimed at set_playing. Sets the index's `live` to `setId` only while the
 * set it names (if another) no longer holds the claim (holdsLive), compare-and-set on what was read. A claim is
 * held from the moment it is taken, before its live key exists, so two set_playing calls of two pending sets can
 * never both win; a set_playing that fails after the claim releases it (playing). True when this set holds it.
 */
async function claimLive(uid, setId) {
  for (let i = 0; i < 8; i += 1) {
    const seen = (await curOf(uid)).live;
    if (seen && seen !== setId && (await holdsLive(uid, seen))) return false;
    let moved = false;
    await live.update(curKey(uid), (c) => {
      if ((c?.live ?? null) !== seen) { moved = true; return undefined; }
      return { pending: c?.pending === setId ? null : (c?.pending ?? null), live: setId };
    }, CUR_TTL_S);
    if (!moved) return true;
  }
  const err = new Error('set: the live claim did not settle');
  err.code = 'SERVER_ERROR';
  throw err;
}

async function currentGrantId(userId) {
  const g = await currentGrant(userId);
  return g ? g.id : null;
}

/** The user's current health grant, { id, grantedAt }, or null (the same reading as currentGrantId; SEC-379-T3-11). */
async function currentGrant(userId) {
  try {
    // Read through the module objects at call time (healthConsentGate's own rule), never destructured.
    // eslint-disable-next-line global-require
    const gate = require('../privacy/healthConsentGate');
    if (!(await gate.admitHealthProcessing(userId))) return null;
    // eslint-disable-next-line global-require
    const ConsentRecord = require('../../models/ConsentRecord');
    // eslint-disable-next-line global-require
    const { HEALTH_CONSENT_PURPOSE } = require('../privacy/consent');
    const latest = await ConsentRecord.latestFor(userId, HEALTH_CONSENT_PURPOSE);
    return latest && latest.status === 'granted' ? { id: String(latest._id), grantedAt: latest.grantedAt ?? null } : null;
  } catch {
    // Fail closed: no grant, no offers in this set. RA-31 (architect ruling 4, accepted in writing): a store error
    // counts as no grant everywhere this is read, so a read that fails after a heart-rate write takes the set's
    // heart-rate shifts out with it (the user's presses stay). Unknown means no.
    return null;
  }
}

// ── S-01 ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * set_start. deps.resolveProvider(userId) → 'spotify' | 'youtube' | null; deps.providerDown(provider) → { retryAfterSec } | null. Builds the frozen snapshot into a
 * pending set. Creates no Moment and consumes nothing: a failed build leaves the draft as it was.
 */
async function start({ userId, payload, deps = {} }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { reqId, from, contextKey = null, lang = 'he' } = payload;
  if (!Number.isSafeInteger(reqId) || reqId < 0) return fail('BAD_PAYLOAD');
  if (!from || (from.kind !== 'next' && from.kind !== 'repeat')) return fail('BAD_PAYLOAD');
  if (contextKey !== null && !isVocab('contextKey', contextKey)) return fail('BAD_PAYLOAD');
  if (lang !== 'he' && lang !== 'en') return fail('BAD_PAYLOAD');
  const tz = zoneOf(payload.tz); // not a known zone: null, and the set still starts (S-01)

  return replayOr(idemKey(userId, 'set_start', reqId), P.PENDING_SET_TTL_S, async () => {
    const uid = String(userId);
    // RA-4: no set starts while the account is being erased (the cascade's tombstone).
    if (await erasing.isErasing(uid)) return fail('SERVER_ERROR');
    // One set at a time (SEC-379-4): none while one plays; a newer pending set replaces an older one below, so a
    // build that failed never locks the user out ("לנסות שוב" is a new set_start). set_playing holds the rule (RA-9).
    if (await playingSetOf(uid)) return fail('SET_ALREADY_PLAYING');
    const provider = await (deps.resolveProvider ? deps.resolveProvider(userId) : null);
    if (!provider) return fail('NO_PROVIDER');
    const linked = provider === 'spotify' && (await spotifyLinked(uid)); // BE-878: read again once the set plays
    const down = deps.providerDown ? deps.providerDown(provider) : null; // BE-860: { retryAfterSec } while Spotify fails everyone
    if (down) return { ...fail('PROVIDER_DOWN'), retryAfterSec: down.retryAfterSec };

    let snapshot;
    let taps;
    let built;
    // BE-583 (owner C2): the heart-rate part of the learned start, held apart from the plan line, in the pending and
    // the live state only. Read only with the switch on and under a current grant (the one this set is built with).
    let hrBias = 0;
    const now = deps.now ? deps.now() : new Date();
    const consentGrantId = await currentGrantId(userId);

    if (from.kind === 'next') {
      taps = cleanTaps(payload.taps);
      if (!taps) return fail('BAD_PAYLOAD');
      const draft = await nextPlanRepo.getOrCreate(userId);
      if (from.planVersion !== draft.planVersion) return fail('PLAN_VERSION_CONFLICT');
      const styles = draft.oneShot.styles ?? draft.persistent.styles;
      const conds = facets.condsOf({ taps, contextKey, styles, createdAt: now });
      const learned = await ledger.energyBias({ userId, conds, now, hr: features.hrLearningEnabled() && !!consentGrantId });
      hrBias = learned.hrBias;
      const fitAskDrawn = await ledger.drawFitAsk({ userId, noLearn: draft.oneShot.noLearn, rng: deps.rng, now });
      snapshot = buildPlanSnapshot({ nextPlan: draft, taps, contextKey, lang, consentGrantId, fitAskDrawn, learnedBias: learned.bias, now });
      built = { styles: draft.oneShot.styles, noLearn: draft.oneShot.noLearn };
    } else {
      const m = await momentRepo.findOwned(userId, from.momentId);
      if (!m || !m.plan) return fail('NOT_FOUND');
      taps = payload.taps === undefined ? m.tapsList() : cleanTaps(payload.taps);
      if (!taps) return fail('BAD_PAYLOAD');
      const fitAskDrawn = await ledger.drawFitAsk({ userId, noLearn: false, rng: deps.rng, now });
      snapshot = buildRepeatSnapshot({ plan: m.plan.toObject ? m.plan.toObject() : m.plan, momentId: String(m._id), lang, consentGrantId, fitAskDrawn, now });
      built = { styles: null, noLearn: false };
    }

    const setId = new mongoose.Types.ObjectId().toString();
    await live.set(pendingKey(uid, setId), {
      userId: String(userId), reqId, plan: snapshot, taps, contextKey, tz, provider, linked, built, tracks: null, hrBias,
    }, P.PENDING_SET_TTL_S);
    let replaced = null;
    await live.update(curKey(uid), (c) => {
      replaced = c?.pending ?? null;
      return { pending: setId, live: c?.live ?? null };
    }, CUR_TTL_S);
    if (replaced && replaced !== setId) await dropSet(pendingKey(uid, replaced));
    // RA-38 / SEC-379-T3-9: an erasure that ran between the grant read above and this write found no pending id.
    // Read the grant again now the pending set is findable: when it moved, the hrBias goes.
    if (hrBias !== 0 && (await currentGrantId(userId)) !== consentGrantId) {
      await live.update(pendingKey(uid, setId), (p) => (p && p.userId === uid ? { ...p, hrBias: 0 } : undefined), P.PENDING_SET_TTL_S);
    }
    return { ok: true, setId, plan: publicPlan(snapshot) };
  });
}

/** The full (internal) snapshot of a pending set, for the generation. Null when it expired or is not the user's. */
async function pendingOf(userId, setId) {
  const p = await live.get(pendingKey(String(userId), setId));
  return p && p.userId === String(userId) ? p : null;
}

// BE-807: what of a playlist_ready is held for a repeat; its tracks and plan are the pending set's own. Aims a reading had
// a part in are left out (a repeat then carries none), so a withdrawal has nothing to erase here.
const READY_HELD = ['trigger', 'mode', 'familiar', 'discovery', 'fallback', 'fallbackTier', 'contextUri'];
function heldReady(ready) {
  const held = {};
  for (const k of READY_HELD) if (ready[k] !== undefined) held[k] = ready[k];
  const { aims } = ready;
  held.aims = aims && aims.shapedByReadings === false && aims.confidenceWord == null ? aims : null;
  return held;
}

/**
 * The build's playable tracks, held with the pending set until set_playing stores them (D-04), and with `ready` the rest
 * of its playlist_ready (BE-807). Called again once the context is attached: the later call only adds. BE-417: `built` is
 * what the generation knows of the songs (tailPool.buildPool); the pool it makes is held beside the pending set, and never
 * without it.
 */
async function recordBuilt(userId, setId, tracks, ready = null, built = null) {
  const uid = String(userId);
  const key = pendingKey(uid, setId);
  const pending = await live.get(key);
  if (!pending) return;
  const pool = tailPool.buildPool({ plan: pending.plan, tracks, built });
  if (built) await live.set(poolKeyOf(key), pool, P.PENDING_SET_TTL_S);
  else await live.setNX(poolKeyOf(key), pool, P.PENDING_SET_TTL_S);
  const held = await live.update(key, (p) => (p ? {
    ...p, tracks: (tracks || []).slice(0, 50), ...(ready ? { ready: { ...p.ready, ...heldReady(ready) } } : {}),
  } : undefined), P.PENDING_SET_TTL_S);
  if (!held) await live.del(poolKeyOf(key));
}

/** BE-807: the playlist_ready of a built pending set, to send again under `reqId`; null when none is held. */
function readyOf(pending, setId, reqId) {
  if (!pending || !pending.ready || !pending.tracks) return null;
  return { ...pending.ready, reqId, tracks: pending.tracks, setId, plan: publicPlan(pending.plan) };
}

// ── S-03 ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * No pending set under this user. A setId is an ObjectId the server minted at set_start, so its own timestamp says
 * whether a pending set could still be alive: older than the pending window → SET_EXPIRED, else SET_NOT_FOUND.
 * Another user's set reads exactly like an id that names no set (SEC-379-8): the answer depends on the id alone.
 */
function pendingGone(setId) {
  const born = new mongoose.Types.ObjectId(setId).getTimestamp().getTime();
  return Date.now() - born > P.PENDING_SET_TTL_S * 1000 ? 'SET_EXPIRED' : 'SET_NOT_FOUND';
}

function mintOfferToken(userId, setId, plan, grantId, session = {}) {
  if (!features.hrOffersEnabled() || !plan.consentGrantId || grantId !== plan.consentGrantId) return { offerToken: null, offerTokenExp: null };
  // eslint-disable-next-line global-require
  const { signTyped } = require('../auth/typedTokens');
  const ttl = (plan.setLenMin + 30) * 60; // P-22
  // signTyped mints the jti; BE-855: the session's ep and did ride along (http.md § Tokens), or requireToken refuses it.
  const offerToken = signTyped('offer', { userId: String(userId), ep: Number.isInteger(session.ep) ? session.ep : 0, did: session.did ?? null, sid: setId }, ttl);
  return { offerToken, offerTokenExp: new Date(Date.now() + ttl * 1000).toISOString() };
}

async function playing({ userId, payload, session }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { setId } = payload;
  if (!isSetId(setId)) return fail('BAD_PAYLOAD');
  const uid = String(userId);
  return replayOr(idemKey(uid, 'set_playing', setId), P.IDEM_TTL_S, async () => {
    if (await erasing.isErasing(uid)) return fail('SERVER_ERROR'); // RA-4
    const pending = await live.get(pendingKey(uid, setId));
    if (!pending || pending.userId !== uid) return fail(pendingGone(setId));
    if (!(await claimLive(uid, setId))) return fail('SET_ALREADY_PLAYING');
    const { plan } = pending;
    // RA-17: until the live key is written, a refusal or a throw gives the claim back.
    let made;
    let consumed;
    let planVersion;
    try {
      made = await momentRepo.createSetMoment({
        setId, userId: uid, plan, taps: pending.taps, contextKey: pending.contextKey, provider: pending.provider, tz: pending.tz ?? null, createdAt: new Date(),
      });
      if (made.moment) {
        // RA-38 / SEC-379-T3-9: the pending set's hrBias is not copied here. Nothing reads it in the live state (the
        // build reads the pending set's), and a copy written after an erasure that ran during this call would stay.
        const pool = await live.get(poolKeyOf(pendingKey(uid, setId)));
        if (pool) await live.set(poolKeyOf(liveKey(uid, setId)), pool, poolTtl(plan.setLenMin));
        await live.set(liveKey(uid, setId), {
          userId: uid, status: 'playing', trackIndex: 0, lineShift: 0, hrFolded: 0, hrLearn: { sum: 0, n: 0 },
          pendingShifts: [], playback: 'playing',
          did: session?.did ?? null, // BE-871: the phone that plays it (otherPhoneSet.js)
          setLenMin: plan.setLenMin, noLearn: plan.noLearn, fitAskDrawn: plan.fitAskDrawn, provider: pending.provider ?? null,
          ...(pool ? firstTail(pool, pending) : {}),
        }, liveTtl(plan.setLenMin));
      }
    } catch (err) {
      await clearCur(uid, 'live', setId).catch(() => {});
      throw err;
    }
    if (!made.moment) {
      await clearCur(uid, 'live', setId);
      return fail('SET_NOT_FOUND'); // the id is another user's moment: nothing of theirs is touched
    }
    if (pending.tracks) {
      await momentRepo.saveTracks({ userId: uid, momentId: setId, provider: pending.provider, tracks: pending.tracks })
        .catch((err) => captureException(err, { scope: 'set.saveTracks' }));
    }
    // BE-878: a disconnect that ran during this call found no playing set to end and no songs to delete. The link this set
    // began with is read again now that both can be found; when it is gone, so is the set, and nobody heard it: its moment, its
    // songs and any learning go (BE-904). The pending set goes last, so a step that failed is done again by a repeat (BE-907).
    if (pending.linked && !(await spotifyLinked(uid))) {
      await serverEnd({ userId: uid, setId, reason: 'session_revoked', learn: false });
      await ledger.forgetMoment({ userId: uid, momentId: setId }); // the disconnect may have ended it with learning
      await momentRepo.deleteMoment(uid, setId);
      await dropSet(pendingKey(uid, setId));
      return fail(pendingGone(setId));
    }
    // BE-904: the one-time choices are spent only by a set that plays. When that cannot be written, the set does not play yet:
    // its live state goes, and the pending set stays for a repeat.
    try {
      ({ consumed, planVersion } = await nextPlanRepo.consumeOneShot(uid, pending.built));
    } catch (err) {
      await dropSet(liveKey(uid, setId)).catch(() => {});
      await clearCur(uid, 'live', setId).catch(() => {});
      throw err;
    }
    await dropSet(pendingKey(uid, setId));
    const grantId = plan.consentGrantId ? await currentGrantId(uid) : null;
    const token = mintOfferToken(uid, setId, plan, grantId, session);
    // BE-727 (S2-1): the in-process event carries the set's own grant and context beside the phone's plan shape;
    // the offer engine needs both, and publicPlan (what the phone sees) never holds either.
    setBus.emit(setBus.EVENTS.SET_PLAYING, {
      userId: uid, setId, plan: publicPlan(plan),
      consentGrantId: plan.consentGrantId ? String(plan.consentGrantId) : null, contextKey: pending.contextKey ?? null,
    });
    return { ok: true, momentId: setId, planVersion, consumed, ...token };
  }, {
    // SEC-379-9: the record never holds the offer token. A repeat gets a fresh one only while the set plays under
    // the grant it was built with; after a withdrawal (or once the set ended) it gets null.
    record: (ack) => {
      const rec = { ...ack };
      delete rec.offerToken;
      delete rec.offerTokenExp;
      return rec;
    },
    replay: async (rec) => ({ ...rec, ...(await reMintOfferToken(uid, setId, session)) }),
  });
}

async function reMintOfferToken(uid, setId, session) {
  const none = { offerToken: null, offerTokenExp: null };
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid || s.status !== 'playing') return none;
  const m = await momentRepo.findOwned(uid, setId);
  const plan = m && m.plan ? (m.plan.toObject ? m.plan.toObject() : m.plan) : null;
  if (!plan || !plan.consentGrantId) return none;
  const grantId = await currentGrantId(uid);
  return mintOfferToken(uid, setId, { ...plan, consentGrantId: String(plan.consentGrantId) }, grantId, session);
}

// ── S-04, S-05, S-06 ──────────────────────────────────────────────────────────────────────────────────

async function livePlaying(uid, setId) {
  const s = await live.get(liveKey(uid, setId));
  // Keys are per user, so another user's set is simply not here: SET_NOT_FOUND, never NOT_OWNER (SEC-379-8).
  if (!s || s.userId !== uid) return { err: (await momentRepo.findOwned(uid, setId)) ? 'SET_NOT_PLAYING' : 'SET_NOT_FOUND' };
  if (s.status !== 'playing') return { err: 'SET_NOT_PLAYING' };
  return { s };
}

async function playback({ userId, payload }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { setId, state, at } = payload;
  if (!isSetId(setId) || !isVocab('playback', state)) return fail('BAD_PAYLOAD');
  const uid = String(userId);
  const { s, err } = await livePlaying(uid, setId);
  if (err) return fail(err);
  await live.update(liveKey(uid, setId), (cur) => (cur ? { ...cur, playback: state } : undefined), liveTtl(s.setLenMin));
  await touchCur(uid, setId);
  setBus.emit(setBus.EVENTS.SET_PLAYBACK, { userId: uid, setId, state, at: typeof at === 'string' ? at : new Date().toISOString() });
  return { ok: true };
}

// ── BE-417: the songs after a press ───────────────────────────────────────────────────────────────────
//
// The live set holds `order` (pool indexes), `rev` (0 at the build, one more with every change), `heard` (the indexes that
// played, in order), `poolSize` (how much of the pool this state has taken in), `hasContext` (the build made a playlist on
// Spotify), `playlistFrozen` (it follows the tail no more: BE-877), `reserve` (absent, 'fetching', 'ready') and `noSide` (the
// sides no press can reach). A press, an
// accepted offer, a withdrawal, a boundary and the reserve change them inside one compare-and-set with the shifts.

/** The tail of a set that starts: the built order, as it is. */
function firstTail(pool, pending) {
  const n = (pending.tracks || []).length;
  const order = Array.from({ length: Math.min(n, pool.tracks.length) }, (_, i) => i);
  return {
    order, rev: 0, heard: order.length ? [0] : [], poolSize: pool.tracks.length, hasContext: !!pending.ready?.contextUri,
    noSide: tailPick.missingSides(pool, pool.tracks.length, order, false),
  };
}

const hasTail = (s) => Array.isArray(s?.order) && s.order.length > 0;

/**
 * live.update on a set, with its pool. The pool is read first; when the state already counts songs that read did not have
 * (the reserve landed between), it is read again.
 */
async function updateWithPool(uid, setId, ttl, fn) {
  for (let i = 0; i < 4; i += 1) {
    const pool = await live.get(poolKeyOf(liveKey(uid, setId)));
    let behind = false;
    await live.update(liveKey(uid, setId), (cur) => {
      behind = !!pool && hasTail(cur) && cur.poolSize > pool.tracks.length;
      return behind ? undefined : fn(cur, hasTail(cur) ? pool : null);
    }, ttl);
    if (!behind) return;
  }
  throw Object.assign(new Error('set: the pool did not settle'), { code: 'SERVER_ERROR' });
}

/** The state with the songs from `from` on chosen for the shifts in force. */
function retail(cur, pool, from, dir = 0, { restore = false } = {}) {
  // Without its pool (it expired in a long pause) only a withdrawal touches the order: back to the built songs.
  if (!hasTail(cur) || (!pool && !restore)) return { cur, changed: false, refused: false };
  const shiftAt = (i) => cur.pendingShifts.reduce((a, p) => (p.fromIndex <= i ? a + p.delta : a), cur.lineShift);
  const r = tailPick.pickTail({ pool, size: cur.poolSize, order: cur.order, heard: cur.heard, from: Math.max(from, cur.trackIndex + 1), shiftAt, dir });
  return r.changed ? { cur: { ...cur, order: r.order, rev: cur.rev + 1 }, changed: true, refused: false } : { cur, changed: false, refused: r.refused };
}

/** On songs without features: how many presses that way can act (the sides are few, so more would only pile up). */
const roomFor = (cur, d) => ((cur.noSide || []).includes(d) ? 0 : P.STEER_LEVEL_MAX_PRESSES);

/** The stored presses, cut to the room each side has: the newest waiting ones first, then the part already on the line. */
function clampShifts(cur) {
  const next = { ...cur, pendingShifts: [...cur.pendingShifts] };
  for (const d of [-1, 1]) {
    let over = tailPick.presses(totalShift(next)) * d - roomFor(next, d);
    for (let i = next.pendingShifts.length - 1; i >= 0 && over > 0; i -= 1) {
      if (Math.sign(next.pendingShifts[i].delta) !== d) continue;
      next.pendingShifts.splice(i, 1);
      over -= 1;
    }
    if (over > 0) {
      const cut = over * P.STEER_STEP * d;
      const hr = (next.hrFolded ?? 0) * d > 0 ? d * Math.min(Math.abs(cut), Math.abs(next.hrFolded)) : 0;
      next.hrFolded = round3((next.hrFolded ?? 0) - hr);
      next.lineShift = round3(next.lineShift - cut);
    }
  }
  return next;
}

/** S-20 and H-03: the songs after the one that plays, or null while they are the built ones. */
async function tailOf(uid, setId, state = null) {
  const s = state ?? await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid || s.status !== 'playing' || !hasTail(s) || !(s.rev > 0)) return null;
  const pool = await live.get(poolKeyOf(liveKey(uid, setId)));
  const fromIndex = s.trackIndex + 1;
  const ahead = s.order.slice(fromIndex);
  if (!pool) {
    const tracks = await builtTail(uid, setId, s, ahead);
    return tracks && { rev: s.rev, fromIndex, tracks };
  }
  return { rev: s.rev, fromIndex, tracks: ahead.map((i) => pool.tracks[i]).filter(Boolean).map(tailPool.wireTrack) };
}

/**
 * BE-870: the songs held for a press expire in a long pause, and a withdrawal after it goes back to the built songs. Their
 * ids are still the moment's own list (D-04), so the phone, which holds their titles by id, is told. Null when one of the
 * songs ahead is not a built one, or the list is gone.
 */
async function builtTail(uid, setId, s, ahead) {
  const built = (await momentRepo.tracksOf(uid, setId))?.tracks ?? [];
  if (built.length !== s.order.length || ahead.some((i) => i >= built.length)) return null;
  return ahead.map((i) => ({ id: built[i].id, uri: `spotify:track:${bareId(built[i].id)}`, title: null, artist: null, art: null }));
}

/** Tells the user's v3 sockets of a new tail. Never awaited by an ack, never fails a press; carries no cause. */
function sendTail(uid, setId) {
  return track((async () => {
    const tail = await tailOf(uid, setId);
    if (tail && tail.tracks.length) await notifier.v3Notifier(uid)('set_tail', { v: 3, setId, ...tail });
  })().catch((err) => captureException(err, { scope: 'set.tail' })));
}

/** After a change the person's own press made: the phones, then the playlist on Spotify. */
function tailChanged(uid, setId) {
  sendTail(uid, setId);
  track(tailPlaylist.schedule(uid, setId));
}

const totalShift = (s) => s.lineShift + s.pendingShifts.reduce((a, p) => a + p.delta, 0);
const round3 = (n) => Math.round(n * 1000) / 1000;

/**
 * A shift of the rest of the line (a steer press, or an accepted offer): capped at STEER_MAX_CUM from the
 * planned line; lands from the next track, or the one after inside the late cutoff.
 */
// RA-203: `appliesFrom` ('next' | 'after_next'), when the caller already told the user when the change lands (an
// accepted offer), is used as given; otherwise it is read from msToTrackEnd.
// RA-204: an offer's change (`offerId`) applies once: a re-send of one already applied changes nothing.
const MAX_HR_OFFER_IDS = 50;
// BE-925: a person's press (`pressId`, its reqId) acts once too. The store command that kept it, or its answer, can run and then
// time out, so the phone sends it again. The set keeps its last presses with their answers, written with the change itself: a
// repeat changes nothing and gets the first answer. `goneBy`: a later press replaced it, so its row does not come back.
const MAX_STEERS = 20;
function rememberPress(cur, next, pressId, r) {
  const mark = (p) => (r.replaced.length && !p.goneBy && p.shift === -r.shift && p.fromIndex > cur.trackIndex ? { ...p, goneBy: pressId } : p);
  const { appliesFrom, shift, fromIndex, entry, replaced, trackIndex, rev, changed } = r;
  const mine = { id: pressId, appliesFrom, shift, fromIndex, entry, replaced, trackIndex, rev, changed };
  return { ...next, steers: [...(cur.steers || []).map(mark), mine].slice(-MAX_STEERS) };
}
// BE-417: the songs are chosen in the same compare-and-set. A user press the other way, before the first one landed,
// replaces it (`replaced`). A user press that can never act (its side is used up or not held, or no measured song would
// answer it) stores no shift and answers changed:false; an accepted offer that can never act is STEER_LIMIT.
async function shiftLine(uid, setId, { dir, step, msToTrackEnd, src, setLenMin, appliesFrom: given = null, offerId = null, atTrack = null, pressId = null }) {
  let result;
  await updateWithPool(uid, setId, liveTtl(setLenMin), (cur, pool) => {
    if (!cur || cur.status !== 'playing') { result = fail('SET_NOT_PLAYING'); return undefined; }
    if (offerId && (cur.hrOfferIds || []).includes(offerId)) { result = fail('DUPLICATE'); return undefined; }
    const sent = pressId === null ? undefined : (cur.steers || []).find((p) => p.id === pressId);
    if (sent) { result = { ...sent, ok: true, repeat: true }; return undefined; }
    const d = dir === 'softer' ? -1 : 1;
    let replaced = src === 'user' ? cur.pendingShifts.filter((p) => p.src === 'user' && Math.sign(p.delta) === -d) : [];
    let base = replaced.length ? { ...cur, pendingShifts: cur.pendingShifts.filter((p) => !replaced.includes(p)) } : cur;
    const appliesFrom = given === 'next' || given === 'after_next' ? given : line.appliesFrom(msToTrackEnd);
    // RA-305: a change sent again names the track it was told to land on; past that, it lands on the next one.
    const fromIndex = Number.isInteger(atTrack) ? Math.max(cur.trackIndex + 1, atTrack) : cur.trackIndex + (appliesFrom === 'next' ? 1 : 2);
    const answer = (entry, t) => {
      result = { ok: true, appliesFrom, shift: d, fromIndex, entry, replaced, trackIndex: cur.trackIndex, rev: t.cur.rev ?? 0, changed: t.changed, was: cur.order };
      const next = entry || replaced.length ? t.cur : undefined;
      return pressId === null ? next : rememberPress(cur, next ?? cur, pressId, result);
    };
    const kept = () => (src === 'hr' ? ((result = fail('STEER_LIMIT')), undefined) : answer(null, retail(base, pool, fromIndex)));
    if (!pool && hasTail(cur)) {
      // The songs are no longer held: nothing can answer it. BE-884: only a press that undoes the whole change can, with
      // the built songs; else the waiting press stays, as its songs do.
      if (replaced.length && tailPick.presses(totalShift(base)) === 0) return answer(null, retail(base, null, fromIndex, 0, { restore: true }));
      replaced = [];
      base = cur;
      return kept();
    }
    if (pool?.mode === 'level' && tailPick.presses(totalShift(base)) * d >= roomFor(base, d)) return kept();
    const r = line.applySteer(totalShift(base), dir, step);
    if (!r.ok) { result = r; return undefined; }
    const entry = { delta: r.d * step, fromIndex, src };
    const next = { ...base, pendingShifts: [...base.pendingShifts, entry] };
    if (offerId) next.hrOfferIds = [...(cur.hrOfferIds || []), offerId].slice(-MAX_HR_OFFER_IDS);
    // RULING-2 item 2: from the first accepted offer on, this set's playlist on Spotify stays as it is.
    if (src === 'hr') next.playlistFrozen = true;
    const t = retail(next, pool, fromIndex, d);
    return t.refused ? kept() : answer(entry, t);
  });
  return result || fail('SET_NOT_PLAYING');
}

// RA-205: takes back what shiftLine just did (its entry, or the presses it replaced), when what had to follow it failed.
// Equal entries are interchangeable: the newest such entry goes.
async function unshiftLine(uid, setId, pressId, { entry, replaced = [], fromIndex, changed = false, rev = 0, was = null }, setLenMin) {
  await updateWithPool(uid, setId, liveTtl(setLenMin), (cur, pool) => {
    if (!cur || cur.userId !== uid) return undefined;
    const pendingShifts = [...cur.pendingShifts];
    if (entry) {
      const i = pendingShifts.map((p) => p.delta === entry.delta && p.fromIndex === entry.fromIndex && p.src === entry.src).lastIndexOf(true);
      if (i < 0) return undefined;
      pendingShifts.splice(i, 1);
    }
    const landed = replaced.filter((p) => p.fromIndex <= cur.trackIndex);
    pendingShifts.push(...replaced.filter((p) => p.fromIndex > cur.trackIndex));
    const back = { ...cur, pendingShifts, lineShift: round3(cur.lineShift + landed.reduce((a, p) => a + p.delta, 0)) };
    // BE-925: taken back with what it did, so the same press sent again acts
    back.steers = (cur.steers || []).filter((p) => p.id !== pressId).map(({ goneBy, ...p }) => (goneBy && goneBy !== pressId ? { ...p, goneBy } : p));
    // Without the songs nothing can be chosen again: the order it had comes back, when nothing changed it since.
    if (!pool) return changed && was && cur.rev === rev ? { ...back, order: was, rev: rev + 1 } : back;
    return retail(back, pool, fromIndex).cur;
  });
}

// One user's presses, one after the other in this process (a phone holds one socket): a press that replaces an earlier one
// finds the earlier one's row written.
const pressing = new Map();
async function inTurn(uid, fn) {
  const before = pressing.get(uid) ?? Promise.resolve();
  const mine = before.catch(() => {}).then(fn);
  pressing.set(uid, mine);
  try { return await mine; } finally { if (pressing.get(uid) === mine) pressing.delete(uid); }
}

async function steer({ userId, payload }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { setId, dir, reqId, msToTrackEnd } = payload;
  if (!isSetId(setId) || !isVocab('steerDir', dir) || !isReqKey(reqId)) return fail('BAD_PAYLOAD');
  if (msToTrackEnd !== undefined && !(Number.isFinite(msToTrackEnd) && msToTrackEnd >= 0)) return fail('BAD_PAYLOAD');
  const uid = String(userId);
  return replayOr(idemKey(uid, 'steer_set', `${setId}:${reqId}`), P.IDEM_TTL_S, () => inTurn(uid, async () => {
    const { s, err } = await livePlaying(uid, setId);
    if (err) return fail(err);
    const r = await shiftLine(uid, setId, { dir, step: P.STEER_STEP, msToTrackEnd, src: 'user', setLenMin: s.setLenMin, pressId: reqId });
    if (!r.ok) return r;
    let row = null;
    // RA-205: a press whose row cannot be written is taken back before the error goes out, so the press the user
    // makes next is the only change, never a second one on top of a change nobody recorded.
    try {
      // BE-925: one row a press, whatever is sent again
      if (!r.goneBy) row = await momentRepo.appendRow({ userId: uid, momentId: setId, src: 'user', kind: 'steer', d: r.shift, atTrack: r.fromIndex, changed: r.changed, key: `steer:${reqId}` });
    } catch (rowErr) {
      await unshiftLine(uid, setId, reqId, r, s.setLenMin).catch(() => {});
      if (r.changed) sendTail(uid, setId); // BE-883: whatever the server holds now, taken back or not, is what the phones play
      throw rowErr;
    }
    // The press this one replaced is gone from the line, so its row goes too: it is neither shown nor learned.
    if (r.replaced.length && !r.goneBy) {
      await momentRepo.dropWaitingSteers({ userId: uid, momentId: setId, d: -r.shift, after: r.trackIndex })
        .catch((dropErr) => captureException(dropErr, { scope: 'set.replacedPress' }));
    }
    // Track 4 withdraws a shown offer (and drops an unshown candidate) on the user's own steer (S-06).
    // A repeat whose row was there had all of this told the first time; the songs are told again, in case that did not go out.
    if (r.repeat && (r.goneBy || row?.duplicate)) {
      if (r.changed) sendTail(uid, setId);
    } else {
      setBus.emit(setBus.EVENTS.LINE_SHIFT, { userId: uid, setId, d: r.shift, src: 'user', kind: 'steer' });
      if (r.changed) tailChanged(uid, setId);
    }
    return { ok: true, appliesFrom: r.appliesFrom, shift: r.shift, rev: r.rev, fromIndex: r.fromIndex, changed: r.changed, ...(r.repeat ? { duplicate: true } : {}) };
  }));
}

const bareId = (v) => String(v ?? '').split(':').pop();
const indexOfTrack = (pool, size, trackId) => pool.tracks.slice(0, size).findIndex((t) => t.id != null && bareId(t.id) === bareId(trackId));

async function recordStarted(uid, setId, keys) {
  try {
    if (await erasing.isErasing(uid)) return;
    const pool = await live.get(poolKeyOf(liveKey(uid, setId)));
    if (!pool) return; // the set is gone: an erasure may have run
    // eslint-disable-next-line global-require
    await require('../ledger/serveLedger').recordServes({
      userId: uid, sessionId: setId, entries: keys.map((canonicalKey) => ({ canonicalKey, moodKey: pool.moodKey, bioState: null })),
    });
  } catch (err) {
    captureException(err, { scope: 'set.recordStarted' });
  }
}

async function boundary({ userId, payload }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { setId, toIndex, cause, trackId } = payload;
  // `cause` is validated and then dropped: it is never stored and never learned (DEC-213). It decides only whether
  // the position may move back (RA-213).
  if (!isSetId(setId) || !Number.isSafeInteger(toIndex) || toIndex < 0 || !isVocab('boundaryCause', cause)) return fail('BAD_PAYLOAD');
  const uid = String(userId);
  const { s, err } = await livePlaying(uid, setId);
  if (err) return fail(err);
  let applied = 0;
  let at = s.trackIndex;
  let moved = false;
  let started = [];
  await updateWithPool(uid, setId, liveTtl(s.setLenMin), (cur, pool) => {
    if (!cur) return undefined;
    const due = cur.pendingShifts.filter((p) => p.fromIndex <= toIndex);
    applied = due.length;
    // RA-7: a boundary that arrives late (an older one after a newer one) never moves the position back. RA-213: a
    // "previous" press does, so the set and the offer engine read the same track.
    at = cause === 'previous' ? toIndex : Math.max(cur.trackIndex, toIndex);
    return {
      ...cur,
      trackIndex: at,
      boundaryAt: Date.now(), // BE-808: no end is taken from before it (endTimeOf)
      lineShift: round3(cur.lineShift + due.reduce((a, p) => a + p.delta, 0)),
      // BE-567: the heart-rate part of lineShift, so a withdrawal can take it out and leave the user's presses.
      hrFolded: round3((cur.hrFolded ?? 0) + due.filter((p) => p.src === 'hr').reduce((a, p) => a + p.delta, 0)),
      pendingShifts: cur.pendingShifts.filter((p) => p.fromIndex > toIndex),
      ...tailAt(),
    };

    // BE-417: the song that really plays, and the ones heard. A song between two boundaries (one was lost) was heard too.
    function tailAt() {
      if (!hasTail(cur)) return {};
      const order = [...cur.order];
      const planned = order[at];
      let other = false;
      moved = false;
      if (pool && at === toIndex && at < order.length && typeof trackId === 'string') {
        const real = indexOfTrack(pool, cur.poolSize, trackId);
        other = real !== planned;
        if (real >= 0 && real !== order[at]) {
          const later = order.indexOf(real, at + 1);
          if (later >= 0) order[later] = order[at];
          order[at] = real;
          moved = later >= 0;
        }
      }
      // BE-881: when the phone names another song than the server's own, it was not playing the server's list on the way, so
      // only this position counts.
      const heard = [...cur.heard];
      for (let i = other ? at : Math.min(at, cur.trackIndex + 1); i <= at; i += 1) if (order[i] !== undefined && !heard.includes(order[i])) heard.push(order[i]);
      // A reserve song counts as served when it starts, never when it is chosen; the built ones were recorded at the build.
      started = pool ? heard.slice(cur.heard.length).filter((i) => i >= order.length).map((i) => pool.tracks[i].canonicalKey) : [];
      return { order, heard, rev: cur.rev + (moved ? 1 : 0) };
    }
  });
  await touchCur(uid, setId);
  await live.update(poolKeyOf(liveKey(uid, setId)), (p) => p ?? undefined, poolTtl(s.setLenMin));
  // BE-901: the record is announced to the ledger now, before it has asked `isErasing` or read the pool, so a read of this account waits for it.
  if (started.length) track(require('../ledger/pendingWrites').track(uid, recordStarted(uid, setId, started))); // eslint-disable-line global-require
  if (moved) tailChanged(uid, setId);
  // RA-213: the event carries the set's own position after this boundary, so every listener follows the same index.
  setBus.emit(setBus.EVENTS.SET_BOUNDARY, { userId: uid, setId, toIndex: at, msToEndKnown: false });
  return { ok: true, appliedShifts: applied };
}

// ── S-07, S-08 ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * RA-8: the learning is written BEFORE the live state goes, and idempotently (writeSetEnd replaces the moment's plan
 * and steer rows), so a ledger write that fails leaves the set playing and endable, and the retry learns once.
 * RA-15: an H-08 delete can land between the read of the moment and the insert of its rows; when the moment is gone
 * after the insert, its rows go too.
 * RA-19 (SEC-379-T3-5): a withdrawal (with its own hr erasure) can land between hrValueAtEnd's grant read and the
 * insert of the hr rows. When the set carried an hr value, the grant is read again after the write; if it is no
 * longer the set's, the moment's hr rows go.
 */
async function finish(uid, setId, reason, at) {
  const s = await live.get(liveKey(uid, setId));
  const m = await momentRepo.endMoment(uid, setId, await endTimeOf(uid, setId, at, s));
  if (m && !(m.plan && m.plan.noLearn)) {
    const rows = await momentRepo.rowsOf(uid, setId);
    const hr = await hrValueAtEnd(uid, s, m);
    await ledger.writeSetEnd({ moment: m, rows, hr });
    if (hr != null && (await currentGrantId(uid)) !== String(m.plan.consentGrantId)) {
      await ledger.forgetHrOfMoment({ userId: uid, momentId: setId });
    }
    if (!(await momentRepo.findOwned(uid, setId))) await ledger.forgetMoment({ userId: uid, momentId: setId });
  }
  await keepHeard(uid, setId, s);
  await dropSet(liveKey(uid, setId));
  await clearCur(uid, 'live', setId);
  setBus.emit(setBus.EVENTS.SET_ENDED, { userId: uid, setId, reason });
  return m;
}

/** BE-417 (D-04): the moment's songs become the ones that were heard, in order. The built list stays when they are not known. */
async function keepHeard(uid, setId, s) {
  if (!s || s.userId !== uid || !hasTail(s) || !(s.heard || []).length) return;
  try {
    const pool = await live.get(poolKeyOf(liveKey(uid, setId)));
    if (pool) await momentRepo.replaceTracks({ userId: uid, momentId: setId, tracks: s.heard.map((i) => pool.tracks[i]).filter(Boolean) });
  } catch (err) {
    captureException(err, { scope: 'set.keepHeard' });
  }
}

const ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/;
/**
 * BE-808 (MB-707): when the set ended. A phone's end can reach the server hours late, with its own time (S-07 `at`).
 * It is taken only between the set's start (or its last boundary) and this clock; anything else, and no time, is now.
 * BE-809: a set whose live state is gone stopped long before this, so without a usable time it ended when its length ran
 * out, or now when that is still ahead.
 */
async function endTimeOf(uid, setId, at, s) {
  const now = new Date();
  const given = typeof at === 'string' && ISO_TIME.test(at) ? new Date(at).getTime() : NaN;
  if (Number.isNaN(given) && s) return now;
  const m = await momentRepo.findOwned(uid, setId);
  if (!m) return now;
  const from = Math.max(m.createdAt.getTime(), s?.boundaryAt ?? 0);
  if (given >= from && given <= now.getTime()) return new Date(given); // NaN fails both
  const ranOut = s ? NaN : m.createdAt.getTime() + (m.plan?.setLenMin ?? NaN) * 60000;
  return ranOut < now.getTime() ? new Date(ranOut) : now;
}

/**
 * BE-583: the set's heart-rate value for the ledger (hrResponse.setValue of its hrLearn), or null: the switch is off,
 * too few tracks told anything, or the user's current grant is not the one the set was built with (a withdrawal, a
 * newer grant, a grant on an older consent version: T0).
 */
async function hrValueAtEnd(uid, s, m) {
  if (!features.hrLearningEnabled() || !s || s.userId !== uid) return null;
  const value = hrResponse.setValue(s.hrLearn);
  if (value == null) return null;
  const built = m?.plan?.consentGrantId ?? null;
  if (!built || (await currentGrantId(uid)) !== String(built)) return null;
  return value;
}

async function end({ userId, payload }) {
  const bad = validV(payload);
  if (bad) return fail(bad);
  const { setId, reason, at } = payload;
  if (!isSetId(setId) || !VOCAB.setEndReasonPhone.includes(reason)) return fail('BAD_PAYLOAD');
  const uid = String(userId);
  return replayOr(idemKey(uid, 'set_end', setId), P.IDEM_TTL_S, async () => {
    const { err } = await livePlaying(uid, setId);
    if (err) {
      // RA-8: the live state expired (or a failed end left the Moment playing with no live key): the Moment still
      // says it plays, so it is ended from the Moment.
      const owned = err === 'SET_NOT_PLAYING' ? await momentRepo.findOwned(uid, setId) : null;
      if (!owned || owned.status !== 'playing') return fail(err);
    }
    const m = await finish(uid, setId, reason, at);
    return { ok: true, momentId: setId, fitAsk: !!(m && m.plan && m.plan.fitAskDrawn) };
  });
}

/**
 * An end the phone did not ask for (S-08): another phone, a revoked session, a deleted account, or the moment
 * deleted while it plays. `notify(event, payload)` reaches the user's v3 sockets. Writes no learning for a moment
 * that is being deleted (`learn: false`).
 */
async function serverEnd({ userId, setId, reason, notify = null, learn = true }) {
  if (!VOCAB.setEndReasonServer.includes(reason)) throw new Error('serverEnd: unknown reason');
  const uid = String(userId);
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid) return { ended: false };
  if (learn) await finish(uid, setId, reason);
  else {
    await dropSet(liveKey(uid, setId));
    await clearCur(uid, 'live', setId);
    setBus.emit(setBus.EVENTS.SET_ENDED, { userId: uid, setId, reason });
  }
  if (notify) notify('set_ended', { v: 3, setId, reason });
  return { ended: true };
}

/**
 * H-08 on the playing moment: the set stops, and nothing is learned from a moment that is being deleted. The
 * contract has no S-08 reason for this case (socket.md S-08 lists other_phone, session_revoked, account_deleted),
 * so no set_ended reaches the phone; its next set event is refused (SET_NOT_FOUND). setBus carries
 * 'user_stopped', which is what happened.
 */
async function stopForDeletion({ userId, setId }) {
  const uid = String(userId);
  // The owner is checked before anything is deleted (SEC-379-10); the keys are the owner's own as well.
  const p = await live.get(pendingKey(uid, setId));
  if (p && p.userId === uid) {
    await dropSet(pendingKey(uid, setId));
    await clearCur(uid, 'pending', setId);
  }
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid) return { stopped: false };
  await dropSet(liveKey(uid, setId));
  await clearCur(uid, 'live', setId);
  setBus.emit(setBus.EVENTS.SET_ENDED, { userId: uid, setId, reason: 'user_stopped' });
  return { stopped: true };
}

/** H-03: pending | playing | ended, with the frozen plan, the position, the change rows and the offer counter. */
async function getSetView({ userId, setId, hrRowsVisible = null }) {
  const uid = String(userId);
  if (!isSetId(setId)) return null;
  const pending = await pendingOf(uid, setId);
  if (pending) {
    return { setId, status: 'pending', plan: publicPlan(pending.plan), trackIndex: 0, shifts: [], offers: { shownCount: 0, pendingOfferId: null }, tail: null };
  }
  const m = await momentRepo.findOwned(uid, setId);
  if (!m) return null;
  const s = await live.get(liveKey(uid, setId));
  const status = s && s.status === 'playing' ? 'playing' : 'ended';
  const plan = m.plan.toObject ? m.plan.toObject() : m.plan;
  // RA-202 / S3-5: a set's heart-rate rows show only while the user's current grant is the one the set was built
  // under (the rule every other heart-rate path of the set follows), never under any grant.
  const built = plan?.consentGrantId ? String(plan.consentGrantId) : null;
  const showHr = hrRowsVisible ?? (!!built && (await currentGrantId(uid)) === built);
  const rows = (await momentRepo.rowsOf(uid, setId)).filter((r) => r.src === 'user' || showHr);
  // The pending offer through track 4's own reader (its key is per user and set; it never throws, null otherwise).
  // Lazy: the offer channel is track 4's, and this module loads before it.
  const pendingOfferId = await require('../offers/consentChannel').pendingOfferOf({ userId: uid, setId }).catch(() => null);
  return {
    setId,
    status,
    plan: publicPlan({ ...plan, line: { ...plan.line } }),
    trackIndex: s ? s.trackIndex : null,
    shifts: rows.map((r) => ({ src: r.src, kind: r.kind, d: r.d, atTrack: r.atTrack, at: r.at, ...(r.changed ? { changed: true } : {}) })),
    offers: { shownCount: m.offers?.shownCount ?? 0, pendingOfferId: pendingOfferId ?? null },
    tail: status === 'playing' ? await tailOf(uid, setId, s) : null,
  };
}

// ── setBus: an accepted HR offer moves the line like one press (track 4 emits, track 3 applies) ──────────

const inflight = new Set();
function track(p) {
  inflight.add(p);
  // SEC-379-T3-3: the setBus wrapper reports the rejection; this chain only keeps count, and must not raise it again.
  p.finally(() => inflight.delete(p)).catch(() => {});
  return p;
}

const isHrShift = (e) => !!e && e.src === 'hr' && (e.d === 1 || e.d === -1) && isSetId(e.setId);
setBus.on(setBus.EVENTS.LINE_SHIFT, (e) => (isHrShift(e) ? track(applyHrShift(e)) : undefined));

/**
 * RA-305: applies one accepted heart-rate change and answers: { ok: true, ... } when the live state holds it, else
 * { ok: false, code }: DUPLICATE (it already does), STEER_LIMIT, SET_NOT_PLAYING, CONSENT_WITHDRAWN (or a grant that
 * could not be read), BAD_PAYLOAD. A store failure throws. The offer engine calls it through services/offers/setPort.js.
 */
async function applyHrShift(e) {
  if (!isHrShift(e)) return fail('BAD_PAYLOAD');
  const uid = String(e.userId);
  const s = await live.get(liveKey(uid, e.setId));
  if (!s || s.userId !== uid || s.status !== 'playing') return fail('SET_NOT_PLAYING');
  // security-auditor on track 4 (BE-567): a heart-rate shift applies only while the user's current health grant is
  // the one the set was built under, read from the same source as the set's offer token (currentGrantId). A late
  // offer after a withdrawal or a new grant moves nothing; the user's own presses never pass here.
  const built = (await momentRepo.findOwned(uid, e.setId))?.plan?.consentGrantId ?? null;
  if (!built || (await currentGrantId(uid)) !== String(built)) return fail('CONSENT_WITHDRAWN');
  const r = await shiftLine(uid, e.setId, {
    dir: e.d < 0 ? 'softer' : 'livelier', step: P.OFFER_STEP, msToTrackEnd: undefined, src: 'hr', setLenMin: s.setLenMin,
    appliesFrom: e.appliesFrom, offerId: typeof e.offerId === 'string' && e.offerId ? e.offerId.slice(0, 120) : null, atTrack: e.atTrack,
  });
  // SEC-379-T3-6: a withdrawal (and its erasure) can land between the check above and the write. Read the grant
  // again; if it moved, the set's heart-rate shifts go, as the withdrawal's own erasure takes them (RA-10's rule).
  // RA-31: a failed read counts as moved (currentGrantId answers null), so it takes them too.
  if (r.ok && (await currentGrantId(uid)) !== String(built)) {
    await dropHrShifts(uid, e.setId, s.setLenMin);
    return fail('CONSENT_WITHDRAWN');
  }
  if (r.ok && r.changed) sendTail(uid, e.setId); // never the playlist on Spotify (RULING-2 item 2)
  return r;
}

/**
 * BE-583 T3: one track's heart-rate follow (hrResponse.trackFollow, in [-1, 1]) folded into the playing set's
 * hrLearn {sum, n}. Only with HR_LEARNING_ENABLED, only while the set plays, and only while the user's current
 * health grant is the one the set was built with (plan.consentGrantId; BE-579's rule): a follow after a withdrawal,
 * a newer grant or a grant on an older consent version is dropped. Returns { recorded: 0 | 1 }.
 */
async function recordHrFollow({ userId, setId, follow }) {
  const none = { recorded: 0 };
  const uid = String(userId);
  if (!features.hrLearningEnabled() || !isSetId(setId) || typeof follow !== 'number' || !Number.isFinite(follow) || follow < -1 || follow > 1) return none;
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid || s.status !== 'playing') return none;
  const built = (await momentRepo.findOwned(uid, setId))?.plan?.consentGrantId ?? null;
  if (!built || (await currentGrantId(uid)) !== String(built)) return none;
  let recorded = 0;
  await live.update(liveKey(uid, setId), (cur) => {
    if (!cur || cur.userId !== uid || cur.status !== 'playing') return undefined;
    recorded = 1;
    return { ...cur, hrLearn: hrResponse.add(cur.hrLearn, follow) };
  }, liveTtl(s.setLenMin));
  // RA-10: a withdrawal can land between the check above and the write. Read the grant again; if it moved, the set's
  // heart-rate learning so far goes (the withdrawal's own erasure may already have run before this write).
  if (recorded && (await currentGrantId(uid)) !== String(built)) {
    await live.update(liveKey(uid, setId), (cur) => (cur && cur.userId === uid ? { ...cur, hrLearn: { sum: 0, n: 0 } } : undefined), liveTtl(s.setLenMin));
    return none;
  }
  return { recorded };
}

// ── BE-417: the reserve's doors (tailReserve.js) ──────────────────────────────────────────────────────

/** One fetch a set, on whichever server asks first: absent to 'fetching'. */
async function claimReserve(uid, setId) {
  const s = await live.get(liveKey(uid, setId));
  let mine = false;
  await live.update(liveKey(uid, setId), (cur) => {
    mine = !!cur && cur.userId === uid && cur.status === 'playing' && hasTail(cur) && cur.reserve === undefined;
    return mine ? { ...cur, reserve: 'fetching' } : undefined;
  }, liveTtl(s?.setLenMin ?? 0));
  return mine;
}

/** Appends the reserve to the pool, only while the pool is there: a set that ended or was erased gets nothing back. */
async function storeReserve(uid, setId, tracks) {
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.status !== 'playing') return;
  await live.update(poolKeyOf(liveKey(uid, setId)), (p) => (p ? { ...p, tracks: [...p.tracks, ...tracks] } : undefined), poolTtl(s.setLenMin));
}

/** The reserve is settled, with whatever it got: the sides are known, and a press that waited for it changes the songs now. */
async function landReserve(uid, setId) {
  const s = await live.get(liveKey(uid, setId));
  if (!s) return;
  let changed = false;
  let own = 0;
  let heart = null;
  await updateWithPool(uid, setId, liveTtl(s.setLenMin), (cur, pool) => {
    changed = false;
    if (!cur || cur.userId !== uid || cur.status !== 'playing' || cur.reserve !== 'fetching') return undefined;
    if (!pool) return { ...cur, reserve: 'ready' };
    const poolSize = pool.tracks.length;
    let next = { ...cur, reserve: 'ready', poolSize, noSide: tailPick.missingSides(pool, poolSize, cur.order, true) };
    if (pool.mode === 'level') next = clampShifts(next);
    if (next.lineShift === 0 && next.pendingShifts.length === 0) return next;
    const t = retail(next, pool, cur.trackIndex + 1);
    changed = t.changed;
    own = tailPick.presses(totalShift({ ...next, lineShift: next.lineShift - (next.hrFolded ?? 0), pendingShifts: next.pendingShifts.filter((p) => p.src === 'user') }));
    heart = { d: Math.sign(tailPick.presses(totalShift(next)) - own), keys: next.hrOfferIds || [] };
    return t.cur;
  });
  if (!changed) return;
  tailChanged(uid, setId);
  // MB-763, BE-869: the presses and the accepted offers that waited have changed the songs now
  if (own !== 0) await momentRepo.markSteersChanged({ userId: uid, momentId: setId, d: Math.sign(own), count: Math.abs(own) });
  if (heart.d !== 0 && heart.keys.length) await momentRepo.markHrChanged({ userId: uid, momentId: setId, keys: heart.keys, d: heart.d });
}

/**
 * A provider was disconnected: the songs held for its sets go at once, also when ending the set failed (then the set is
 * ended by the next try, and plays no other song meanwhile).
 */
async function dropPools({ userId, provider }) {
  const uid = String(userId);
  if (!ID_RE.test(uid)) throw new Error('dropPools: not a user id');
  const { pending, live: setId } = await curOf(uid);
  for (const key of [pending && pendingKey(uid, pending), setId && liveKey(uid, setId)]) {
    if (key && ((await live.get(key))?.provider ?? provider) === provider) await live.del(poolKeyOf(key));
  }
}

// ── Account deletion (S-08 account_deleted; SEC-379-2) ─────────────────────────────────────────────────

const ID_RE = /^[0-9a-fA-F]{24}$/;

/**
 * The user's playing set ends through serverEnd with `reason` (S-08). With `provider`, only a set that plays on that
 * provider ends (RA-18: a Spotify disconnect never ends a YouTube set): the live state's provider, or the Moment's for
 * a set whose live state predates it. Returns { ended }.
 */
async function endUserSets({ userId, reason, notify = null, learn = true, provider = null }) {
  const uid = String(userId);
  if (!ID_RE.test(uid)) throw new Error('endUserSets: not a user id');
  // The index names the playing set (RA-5): no SCAN. set_playing allows one at a time (RA-9).
  const { live: setId } = await curOf(uid);
  if (!setId) return { ended: 0 };
  if (provider) {
    const s = await live.get(liveKey(uid, setId));
    const on = s && s.provider !== undefined ? s.provider : (await momentRepo.findOwned(uid, setId))?.provider ?? null;
    if (on !== provider) return { ended: 0 };
  }
  const r = await serverEnd({ userId: uid, setId, reason, notify, learn });
  return { ended: r.ended ? 1 : 0 };
}

/**
 * SEC-379-R3-1: the user's pending set is dropped when it was built for `provider` (a Spotify build holds Spotify
 * track ids, titles and artists), so a set_playing after a disconnect finds nothing and stores no tracks.
 */
async function dropPendingSet({ userId, provider }) {
  const uid = String(userId);
  if (!ID_RE.test(uid)) throw new Error('dropPendingSet: not a user id');
  const { pending } = await curOf(uid);
  if (!pending) return { dropped: 0 };
  const p = await live.get(pendingKey(uid, pending));
  if (!p || p.userId !== uid || p.provider !== provider) return { dropped: 0 };
  await dropSet(pendingKey(uid, pending));
  await clearCur(uid, 'pending', pending);
  return { dropped: 1 };
}

/**
 * The account is being deleted: its playing set ends with `account_deleted` (no learning: the ledger goes with the
 * account), told through `notify`; its pending set and its idempotency records are dropped. Works on Redis and
 * on the in-process store alike; the Redis registry purge that follows is the backstop.
 */
async function eraseUser({ userId, notify = null }) {
  const uid = String(userId);
  if (!ID_RE.test(uid)) throw new Error('eraseUser: not a user id');
  hrLearnTap.forgetUser(uid); // BE-730 (S3-3): the in-process heart-rate window goes first, before the set ends
  const { ended } = await endUserSets({ userId: uid, reason: 'account_deleted', notify, learn: false });
  const { pending } = await curOf(uid);
  if (pending) await dropSet(pendingKey(uid, pending));
  // The idempotency records have no index: a SCAN of this user's prefix, on an account erasure only.
  for (const k of await live.keys(`idem:${uid}:`)) await live.del(k);
  await live.del(curKey(uid));
  return { ended };
}

/**
 * BE-417: a live state without its heart-rate shifts: the user's own presses stay, and the songs not yet played are chosen
 * again for them alone (without the pool, the built ones). `cleared` is what else goes. The songs heard stay, and nothing
 * says why they were chosen.
 */
function withoutHr(cur, pool, cleared) {
  const had = (cur.hrFolded ?? 0) !== 0 || cur.pendingShifts.some((p) => p.src === 'hr');
  const own = {
    ...cur, lineShift: round3(cur.lineShift - (cur.hrFolded ?? 0)), hrFolded: 0, pendingShifts: cur.pendingShifts.filter((p) => p.src !== 'hr'), ...cleared,
  };
  if (!had) return { cur: own, changed: false };
  return retail(pool?.mode === 'level' ? clampShifts(own) : own, pool, cur.trackIndex + 1, 0, { restore: true });
}

// The live set's heart-rate shifts, pending and folded; the user's own presses stay. 1 when there was one, else 0.
async function dropHrShifts(uid, setId, setLenMin) {
  let erased = 0;
  let changed = false;
  await updateWithPool(uid, setId, liveTtl(setLenMin), (cur, pool) => {
    if (!cur || cur.userId !== uid) return undefined;
    const hrFolded = cur.hrFolded ?? 0;
    const pendingShifts = cur.pendingShifts.filter((p) => p.src !== 'hr');
    if (hrFolded === 0 && pendingShifts.length === cur.pendingShifts.length) return undefined;
    erased = 1;
    // RA-305: the ids go with the shifts, so a change taken out because a grant read failed can be sent again
    const t = withoutHr(cur, pool, { hrOfferIds: [] });
    changed = t.changed;
    return t.cur;
  });
  if (changed) sendTail(uid, setId);
  return erased;
}

/**
 * BE-567 (owner ruling 2026-12-22): a health-consent withdrawal erases every heart-rate trace, so the user's playing
 * set loses its accepted-offer shifts: the pending ones (`src:'hr'`) and the part already folded into `lineShift`
 * (`hrFolded`). The user's own presses stay as they were, and the set plays on. Called by track 4's
 * services/offers/setPort.js in this signature, `eraseHrShifts({ userId, grantId? }) → { erased }`, where `erased` is 1 when a
 * set held a heart-rate trace (one set plays at a time) and 0 otherwise. A failure throws, for the caller to record.
 * BE-583: the traces are also the in-process window of the learning tap, the playing set's hrLearn and hrBias, and a
 * pending set's hrBias. BE-806: so are the ids of the changes it applied (hrOfferIds). Without them nothing applies twice:
 * applyHrShift takes a change only under the grant the set was built with, and that grant is the one that is gone.
 * The `hr` learning rows go through learningRepo.deleteHr (the withdrawal's `hr-learning` step).
 */
async function eraseHrShifts({ userId, grantId = null }) {
  const uid = typeof userId === 'string' || userId instanceof mongoose.Types.ObjectId ? String(userId) : '';
  if (!ID_RE.test(uid)) throw new Error('eraseHrShifts: not a user id');
  // ARCH-2: with a grantId, the traces of a set built under that grant (a withdrawal of a grant a newer one
  // replaced); without it, every heart-rate trace of the user, as before. SEC-379-T3-10: compared lower-case, and a
  // plan or Moment that cannot be read counts as built under it (fail toward erasure).
  let only = null;
  if (grantId != null) {
    only = typeof grantId === 'string' || grantId instanceof mongoose.Types.ObjectId ? String(grantId).toLowerCase() : '';
    if (!ID_RE.test(only)) throw new Error('eraseHrShifts: not a grant id');
  }
  const builtUnder = (plan) => only == null || !plan || typeof plan !== 'object' || String(plan.consentGrantId ?? '').toLowerCase() === only;
  // BE-583: the in-process heart-rate window goes first, before any await; with a grantId only a window of a set
  // built under that grant (RA-42: a newer grant's set that opens meanwhile keeps its own).
  hrLearnTap.forgetUser(uid, only == null ? {} : { grantId: only });
  const { live: setId, pending: pendingId } = await curOf(uid);
  let erased = 0;
  // BE-583: a pending set's hrBias goes too, so the build that follows selects without it. SEC-379-T3-8: whatever
  // the pending set's grant: hrBias is learned from `hr` rows, which the erased grant's sets may have written.
  if (pendingId) {
    await live.update(pendingKey(uid, pendingId), (p) => {
      if (!p || p.userId !== uid || !p.hrBias) return undefined;
      if (builtUnder(p.plan)) erased = 1;
      return { ...p, hrBias: 0 };
    }, P.PENDING_SET_TTL_S);
  }
  if (!setId) return { erased };
  const s = await live.get(liveKey(uid, setId));
  if (!s || s.userId !== uid) return { erased };
  let mine = true;
  if (only != null) {
    let m = null;
    try {
      m = await momentRepo.findOwned(uid, setId);
    } catch {
      m = null; // unreadable: counts as built under the erased grant
    }
    mine = builtUnder(m ? m.plan : null);
  }
  let changed = false;
  await updateWithPool(uid, setId, liveTtl(s.setLenMin), (cur, pool) => {
    if (!cur || cur.userId !== uid) return undefined;
    // SEC-379-T3-8: a set built under another grant keeps its shifts and hrLearn; only an hrBias goes (a live state
    // written before RA-38 may still hold one)
    // BE-877: any withdrawal freezes the playlist, so a frozen one says nothing of an accepted offer.
    const frozen = cur.playlistFrozen === true;
    if (!mine) return cur.hrBias || !frozen ? { ...cur, hrBias: 0, playlistFrozen: true } : undefined;
    const hrFolded = cur.hrFolded ?? 0;
    const pendingShifts = cur.pendingShifts.filter((p) => p.src !== 'hr');
    const learnt = !!(cur.hrLearn && cur.hrLearn.n) || !!cur.hrBias;
    const ids = (cur.hrOfferIds || []).length > 0;
    if (hrFolded === 0 && pendingShifts.length === cur.pendingShifts.length && !learnt && !ids) return frozen ? undefined : { ...cur, playlistFrozen: true };
    erased = 1;
    const t = withoutHr(cur, pool, { hrOfferIds: [], hrLearn: { sum: 0, n: 0 }, hrBias: 0, playlistFrozen: true });
    changed = t.changed;
    return t.cur;
  });
  if (changed) sendTail(uid, setId);
  return { erased };
}

/** SEC-379-T3-12: a heart-rate push refused for lack of consent drops the user's in-process samples (the tap's window). */
function forgetHeldHeartRate(userId) {
  hrLearnTap.forgetUser(String(userId));
}

/** RA-10: the id of the song the user's playing set is on, or null. For the next build's replay; nothing else of the set. */
async function currentSongOf(userId) {
  const uid = String(userId);
  const setId = await playingSetOf(uid);
  if (!setId) return null;
  const s = await live.get(liveKey(uid, setId));
  if (!hasTail(s)) return null;
  const pool = await live.get(poolKeyOf(liveKey(uid, setId)));
  return pool?.tracks[s.order[s.trackIndex]]?.id ?? null;
}

module.exports = {
  start, pendingOf, recordBuilt, readyOf, playing, playback, boundary, steer, end, serverEnd, stopForDeletion, getSetView, currentSongOf,
  eraseUser, endUserSets, dropPendingSet, eraseHrShifts, applyHrShift, forgetHeldHeartRate, recordHrFollow, currentGrantId, currentGrant,
  claimReserve, storeReserve, landReserve, dropPools,
  keyOf: Object.freeze({ pending: pendingKey, live: liveKey, cur: curKey, pendingPool: (u, id) => poolKeyOf(pendingKey(u, id)), livePool: (u, id) => poolKeyOf(liveKey(u, id)) }),
  _drain: () => Promise.all([...inflight]),
};

// BE-583: the heart-rate learning tap listens on setBus wherever the engine runs (it is off unless HR_LEARNING_ENABLED).
hrLearnTap.install();
// BE-417: the reserve of softer and livelier songs is fetched after a set starts.
require('./tailReserve').install();
