'use strict';

// The heart-rate offer engine (ADR-0021; socket.md S-09…S-16; BE-414 "match my body now").
//
// Heart rate never changes the music by itself (DEC-208). It may only OFFER a change; the music changes only on
// the user's tap (Spotify Developer Policy III.3). Three messages, one counter: the server issues a candidate,
// the phone reports "shown" (the server counts here, once per offerId), the first answer from any surface wins.
//
// Shared state (the counter, the pending offer, the declined directions, the latest live sample) is in the
// offer store (Redis, D-07), so any instance answers the lock screen. What stays in this process: the CUSUM
// window and the last body word per user (the "held vitals" ADR-0021 drops on every instance at a withdrawal),
// and a few-second cache of the current grant for the sample path.
//
// Every port is injected: the store, the cross-instance bus, track 3's momentRepo (HR rows are written only
// through it), the consent read, the resting heart rate, the flag, local socket delivery and the line-shift
// emitter (setBus). Nothing here logs a value: errors go to Sentry by scope only (T1).

const crypto = require('crypto');
const { isVocab, WIRE_VERSION } = require('../../contracts/wire');
const { captureException } = require('../../config/sentry');
const {
  OFFER_MAX_PER_SET, FRESH_S_BY_SOURCE, TRIGGER_DIR, START_OFFER_PLAN_DIR, START_OFFER_BODY_STATES,
  OFFER_STATE_EXTRA_S, DEFAULT_SET_LEN_MIN, BODY_MATCH_DIR, BODY_MATCH_ROW_KIND, GRANT_CACHE_MS,
  LATE_CHANGE_CUTOFF_S_FALLBACK, MAX_IDEM_KEYS,
} = require('./params');
const { emptyTrigger, stepTrigger, referenceBpm, validBpm } = require('./hrTrigger');
const { serverGate, sourceGate } = require('./gate');
const { bodyStateOf, bodyStatePayload } = require('../body/bodyState');
const { CONSENT_CHANNEL, OFFERS_CHANNEL } = require('./instanceBus');

// d of a direction: -1 softer, +1 livelier (D-03). A slower rise is the softer start (spec r18).
const DIR_D = Object.freeze({ softer: -1, livelier: 1, slower_rise: -1 });
// Declining (or leaving unanswered) a slower rise also blocks softer (spec r18).
const BLOCKS = Object.freeze({ softer: ['softer'], livelier: ['livelier'], slower_rise: ['slower_rise', 'softer'] });

const report = (err, step) => captureException(err instanceof Error ? err : new Error('offer engine step failed'),
  { scope: 'offers.engine', step });

const refuse = (code) => ({ ok: false, code });
const v3 = (payload) => ({ v: WIRE_VERSION, ...payload });
const addBlocked = (declined, dir) => [...new Set([...(declined || []), ...BLOCKS[dir]])];
const trimKeys = (obj) => {
  const keys = Object.keys(obj);
  if (keys.length <= MAX_IDEM_KEYS) return obj;
  return Object.fromEntries(keys.slice(keys.length - MAX_IDEM_KEYS).map((k) => [k, obj[k]]));
};
const ttlFor = (st) => (Number(st?.setLenMin) || DEFAULT_SET_LEN_MIN) * 60 + OFFER_STATE_EXTRA_S;
// Every later write refreshes the key for the longest set (60 min) + 2 h: an upper bound for any set.
const TTL = Object.freeze({ ttlSec: DEFAULT_SET_LEN_MIN * 60 + OFFER_STATE_EXTRA_S });

function newSetState({ userId, setId, plan }) {
  return {
    v: 1,
    userId: String(userId),
    setId: String(setId),
    setLenMin: isVocab('setLenMin', plan?.setLenMin) ? plan.setLenMin : DEFAULT_SET_LEN_MIN,
    planGrantId: plan?.consentGrantId ? String(plan.consentGrantId) : null,
    planDir: isVocab('planDir', plan?.dir) ? plan.dir : 'auto',
    contextKey: isVocab('contextKey', plan?.contextKey) ? plan.contextKey : null,
    status: 'playing',
    playback: null,
    trackIndex: 0,
    pending: null,
    shownCount: 0,
    declinedDirs: [],
    lastShownAtTrack: null,
    steerAtTrack: null,
    shown: {},
    answers: {},
    closed: {},
    matches: {},
    startOffered: false,
  };
}

function createOfferEngine({
  store, bus, momentRepo, consent, restingBpm, flags, deliverLocal, emitLineShift,
  now = Date.now, newId = () => crypto.randomUUID(), lateCutoffS = LATE_CHANGE_CUTOFF_S_FALLBACK,
}) {
  const local = new Map(); // userId -> { setId, trig, lastWord, sample, resting }
  const grantCache = new Map(); // userId -> { grantId, exp }

  const flagOn = () => flags.hrOffersEnabled() === true;
  const appliesFromOf = (msToTrackEnd) => (
    typeof msToTrackEnd === 'number' && Number.isFinite(msToTrackEnd) && msToTrackEnd < lateCutoffS * 1000 ? 'after_next' : 'next'
  );
  const fanout = (userId, event, payload) => bus.publish(OFFERS_CHANNEL, { userId: String(userId), event, payload })
    .catch((err) => report(err, 'fanout'));

  async function freshGrant(userId) {
    const g = await consent.currentGrantId(userId);
    return g ? String(g) : null;
  }
  async function cachedGrant(userId) {
    const hit = grantCache.get(String(userId));
    if (hit && hit.exp > now()) return hit.grantId;
    const grantId = await freshGrant(userId);
    grantCache.set(String(userId), { grantId, exp: now() + GRANT_CACHE_MS });
    return grantId;
  }
  function localOf(userId) {
    const k = String(userId);
    if (!local.has(k)) local.set(k, { setId: null, trig: emptyTrigger(), lastWord: undefined, sample: null, resting: undefined });
    return local.get(k);
  }
  async function restingOf(loc, userId) {
    if (loc.resting === undefined) {
      try { loc.resting = await restingBpm(userId); } catch (err) { report(err, 'resting'); loc.resting = null; }
    }
    return loc.resting;
  }

  async function writeRow(row) {
    try {
      await momentRepo.appendRow({ src: 'hr', d: null, bodyState: null, ...row });
    } catch (err) {
      report(err, 'appendRow');
    }
  }
  async function mirror(st) {
    try {
      await momentRepo.mirrorOffers(st.setId, {
        shownCount: st.shownCount, declinedDirs: st.declinedDirs, lastShownAtTrack: st.lastShownAtTrack,
      });
    } catch (err) {
      report(err, 'mirrorOffers');
    }
  }

  // Reads the set for a client request and applies the common refusals.
  function check(st, userId) {
    if (!st) return refuse('SET_NOT_FOUND');
    if (st.userId !== String(userId)) return refuse('NOT_OWNER');
    if (st.status !== 'playing') return refuse('SET_NOT_PLAYING');
    return null;
  }

  // ── setBus listeners ─────────────────────────────────────────────────────────────────────────────────

  async function onSetPlaying({ userId, setId, plan }) {
    if (!userId || !setId) return;
    const st = await store.update(setId, (cur) => {
      if (cur) return { state: undefined, result: cur };
      const fresh = newSetState({ userId, setId, plan });
      return { state: fresh, result: fresh };
    }, { ttlSec: ttlFor({ setLenMin: plan?.setLenMin }) });
    await store.setUserSet(String(userId), String(setId), ttlFor(st));
    const loc = localOf(userId);
    loc.setId = String(setId);
    loc.trig = emptyTrigger();
    // The pebble's word at set start, as an HR row (D-03 kind body_state), when one is live and consent stands.
    if (loc.sample && loc.lastWord && (await cachedGrant(userId)) && sourceGate(loc.sample, now()).ok) {
      await writeRow({ userId: String(userId), momentId: String(setId), kind: 'body_state', atTrack: 0, bodyState: loc.lastWord });
    }
  }

  async function onPlayback({ userId, setId, state }) {
    if (!isVocab('playback', state)) return;
    await store.update(setId, (st) => (st && st.userId === String(userId)
      ? { state: { ...st, playback: state }, result: null }
      : { state: undefined, result: null }), TTL);
  }

  async function issue({ userId, setId, kind, dir, sample, grantId }) {
    const pending = await store.update(setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      const g = serverGate({
        flagOn: flagOn(),
        currentGrantId: grantId,
        planGrantId: st.planGrantId,
        sample,
        now: now(),
        setStatus: st.status,
        playback: st.playback,
        trackIndex: st.trackIndex,
        state: st,
        kind,
        dir,
      });
      if (!g.ok) return { state: undefined, result: null };
      const p = {
        offerId: newId(), kind, dir, isLast: st.shownCount === OFFER_MAX_PER_SET - 1, issuedAtTrack: st.trackIndex, shown: false,
      };
      return { state: { ...st, pending: p, startOffered: st.startOffered || kind === 'start' }, result: p };
    }, TTL);
    if (pending) {
      await fanout(userId, 'offer_candidate', v3({
        setId: String(setId), offerId: pending.offerId, kind: pending.kind, dir: pending.dir, isLast: pending.isLast,
      }));
    }
  }

  async function onHrSample({ userId, source, bpm, sampleAt, settled }) {
    if (!userId || !isVocab('hrSource', source) || !validBpm(bpm)) return; // Garmin Connect never arrives here
    const grantId = await cachedGrant(userId);
    if (!grantId) { local.delete(String(userId)); return; }

    const loc = localOf(userId);
    const sample = { source, bpm, sampleAt, settled: settled === true };
    loc.sample = sample;
    const stepped = stepTrigger(loc.trig, { bpm, settled: source === 'health_connect' ? true : settled === true });
    loc.trig = stepped.state;

    if (loc.setId === null) loc.setId = await store.getUserSet(String(userId));
    const st = loc.setId ? await store.get(loc.setId) : null;
    const contextKey = st?.contextKey ?? null;
    const body = bodyStatePayload({ sample, restingBpm: await restingOf(loc, userId), contextKey, grantCurrent: true, now: now() });
    if (body.bodyState !== loc.lastWord) {
      loc.lastWord = body.bodyState;
      await fanout(userId, 'body_state', body);
    }
    if (!st || st.status !== 'playing') return;
    await store.setSample(st.setId, { ...sample, refBpm: referenceBpm(loc.trig), bodyState: body.bodyState }, FRESH_S_BY_SOURCE[source]);
    if (!flagOn()) return;

    let proposal = null;
    if (st.trackIndex === 0 && !st.startOffered && st.planDir === START_OFFER_PLAN_DIR
      && START_OFFER_BODY_STATES.includes(body.bodyState)) {
      proposal = { kind: 'start', dir: 'slower_rise' };
    } else if (stepped.fired) {
      proposal = { kind: 'mid', dir: TRIGGER_DIR[stepped.fired] };
    }
    if (proposal) await issue({ userId, setId: st.setId, ...proposal, sample, grantId });
  }

  async function onBoundary({ userId, setId, toIndex }) {
    if (!Number.isInteger(toIndex) || toIndex < 0) return;
    const out = await store.update(setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      const next = { ...st, trackIndex: toIndex, pending: null };
      const p = st.pending;
      if (!p) return { state: next, result: null };
      if (p.shown) {
        next.closed = { ...st.closed, [p.offerId]: 'expired' };
        next.declinedDirs = addBlocked(st.declinedDirs, p.dir);
        return { state: next, result: { expired: p, st: next, atTrack: st.trackIndex } };
      }
      next.closed = { ...st.closed, [p.offerId]: 'dropped' };
      return { state: next, result: { dropped: p } };
    }, TTL);
    if (!out) return;
    const p = out.expired || out.dropped;
    if (out.expired) {
      await writeRow({
        userId: String(userId), momentId: String(setId), kind: 'offer_unanswered', d: DIR_D[p.dir], atTrack: out.atTrack,
      });
      await mirror(out.st);
    }
    await fanout(userId, 'offer_withdrawn', v3({ setId: String(setId), offerId: p.offerId, reason: 'boundary' }));
  }

  // Closes the pending offer without blocking its direction (a tap, a source loss, the set's end, a withdrawal).
  async function withdrawPending(userId, setId, reason, { markTap = false, onlyOfferId = null } = {}) {
    const out = await store.update(setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      const next = markTap ? { ...st, steerAtTrack: st.trackIndex } : { ...st };
      const p = st.pending;
      if (!p || (onlyOfferId && p.offerId !== onlyOfferId)) return { state: markTap ? next : undefined, result: null };
      next.pending = null;
      next.closed = { ...st.closed, [p.offerId]: 'withdrawn' };
      return { state: next, result: { p, atTrack: st.trackIndex } };
    }, TTL);
    if (!out) return null;
    if (reason === 'source_lost' && out.p.shown) {
      await writeRow({ userId: String(userId), momentId: String(setId), kind: 'source_lost', atTrack: out.atTrack });
    }
    await fanout(userId, 'offer_withdrawn', v3({ setId: String(setId), offerId: out.p.offerId, reason }));
    return out.p;
  }

  async function onLineShift({ userId, setId, src }) {
    if (src !== 'user') return; // our own accepted offers come back as src:'hr'
    await withdrawPending(userId, setId, 'steer', { markTap: true });
  }

  async function onSetEnded({ userId, setId }) {
    await withdrawPending(userId, setId, 'set_ended');
    await store.update(setId, (st) => (st && st.userId === String(userId)
      ? { state: { ...st, status: 'ended' }, result: null }
      : { state: undefined, result: null }), TTL);
    await store.clearUserSet(String(userId), String(setId));
    await store.delSample(String(setId));
    const loc = local.get(String(userId));
    if (loc && loc.setId === String(setId)) { loc.setId = null; loc.trig = emptyTrigger(); }
  }

  // ── client requests (S-10/H-20, S-11/H-21, body match) ───────────────────────────────────────────────

  async function shown({ userId, setId, offerId, surface }) {
    if (!isVocab('offerSurface', surface) || typeof offerId !== 'string' || !offerId) return refuse('BAD_PAYLOAD');
    const out = await store.update(setId, (st) => {
      const bad = check(st, userId);
      if (bad) return { state: undefined, result: bad };
      if (Object.prototype.hasOwnProperty.call(st.shown, offerId)) {
        return { state: undefined, result: { ok: true, counted: true, isLast: st.shown[offerId], duplicate: true } };
      }
      if (st.pending?.offerId === offerId) {
        const next = {
          ...st,
          shownCount: st.shownCount + 1,
          lastShownAtTrack: st.trackIndex,
          pending: { ...st.pending, shown: true },
          shown: { ...st.shown, [offerId]: st.pending.isLast },
        };
        return { state: next, result: { ok: true, counted: true, isLast: st.pending.isLast, duplicate: false, st: next } };
      }
      return { state: undefined, result: refuse(st.closed[offerId] ? 'OFFER_EXPIRED' : 'OFFER_UNKNOWN') };
    }, TTL);
    if (out.st) { await mirror(out.st); delete out.st; }
    return out;
  }

  async function answer({ userId, setId, offerId, accept, surface, idemKey, msToTrackEnd }) {
    if (typeof accept !== 'boolean' || !isVocab('offerSurface', surface) || typeof offerId !== 'string' || !offerId
      || (idemKey !== undefined && (typeof idemKey !== 'string' || idemKey.length > 100))) return refuse('BAD_PAYLOAD');
    const grantId = await freshGrant(userId);
    const out = await store.update(setId, (st) => {
      const bad = check(st, userId);
      if (bad) return { state: undefined, result: bad };
      if (!grantId || grantId !== st.planGrantId) return { state: undefined, result: refuse('CONSENT_WITHDRAWN') };
      const first = st.answers[offerId];
      if (first) return { state: undefined, result: { ok: true, accept: first.accept, appliesFrom: first.appliesFrom, duplicate: true } };
      const p = st.pending;
      if (!p || p.offerId !== offerId) return { state: undefined, result: refuse(st.closed[offerId] ? 'OFFER_EXPIRED' : 'OFFER_UNKNOWN') };
      const appliesFrom = accept ? appliesFromOf(msToTrackEnd) : null;
      const next = {
        ...st,
        pending: null,
        answers: trimKeys({ ...st.answers, [offerId]: { accept, appliesFrom } }),
        closed: { ...st.closed, [offerId]: 'answered' },
      };
      if (!p.shown) { // an answer implies it was shown
        next.shownCount = st.shownCount + 1;
        next.lastShownAtTrack = st.trackIndex;
        next.shown = { ...st.shown, [offerId]: p.isLast };
      }
      if (!accept) next.declinedDirs = addBlocked(st.declinedDirs, p.dir);
      return {
        state: next,
        result: { ok: true, accept, appliesFrom, duplicate: false, p, st: next, atTrack: st.trackIndex },
      };
    }, TTL);
    if (!out.ok || out.duplicate) return out;

    const { p, st, atTrack } = out;
    const kind = p.kind === 'start'
      ? (accept ? 'start_offer_accepted' : 'start_offer_declined')
      : (accept ? 'offer_accepted' : 'offer_declined');
    const from = accept ? atTrack + (out.appliesFrom === 'after_next' ? 2 : 1) : atTrack;
    await writeRow({ userId: String(userId), momentId: String(setId), kind, d: DIR_D[p.dir], atTrack: from });
    if (accept) {
      try {
        emitLineShift({ userId: String(userId), setId: String(setId), d: DIR_D[p.dir], src: 'hr', kind, offerId });
      } catch (err) { report(err, 'lineShift'); }
    }
    await mirror(st);
    await fanout(userId, 'offer_answered', v3({ setId: String(setId), offerId, accept, appliesFrom: out.appliesFrom }));
    return { ok: true, accept, appliesFrom: out.appliesFrom, duplicate: false };
  }

  async function matchBodyNow({ userId, setId, surface, idemKey, msToTrackEnd }) {
    if (!isVocab('offerSurface', surface) || typeof idemKey !== 'string' || !idemKey || idemKey.length > 100) {
      return refuse('BAD_PAYLOAD');
    }
    if (!flagOn()) return refuse('FEATURE_OFF');
    const pre = await store.get(setId);
    const bad = check(pre, userId);
    if (bad) return bad;
    if (pre.matches[idemKey]) return { ...pre.matches[idemKey], duplicate: true };
    const grantId = await freshGrant(userId);
    if (!grantId || grantId !== pre.planGrantId) return refuse('CONSENT_WITHDRAWN');
    if (pre.playback !== 'playing') return refuse('NOT_PLAYING');
    const sample = await store.getSample(setId);
    if (!sourceGate(sample, now()).ok) return refuse('NO_LIVE_SOURCE');

    const loc = localOf(userId);
    const word = bodyStateOf({ bpm: sample.bpm, restingBpm: await restingOf(loc, userId), contextKey: pre.contextKey });
    const dir = BODY_MATCH_DIR[word] ?? null;
    const appliesFrom = dir ? appliesFromOf(msToTrackEnd) : null;
    const result = { ok: true, applied: !!dir, dir, bodyState: word, appliesFrom };

    const out = await store.update(setId, (st) => {
      const again = check(st, userId);
      if (again) return { state: undefined, result: again };
      if (st.matches[idemKey]) return { state: undefined, result: { ...st.matches[idemKey], duplicate: true } };
      const next = { ...st, matches: trimKeys({ ...st.matches, [idemKey]: result }) };
      let withdrawn = null;
      if (dir) {
        next.steerAtTrack = st.trackIndex;
        if (st.pending) {
          withdrawn = st.pending;
          next.pending = null;
          next.closed = { ...st.closed, [withdrawn.offerId]: 'withdrawn' };
        }
      }
      return { state: next, result: { ...result, duplicate: false, withdrawn, atTrack: st.trackIndex } };
    }, TTL);
    if (!out.ok || out.duplicate) return out;

    const { withdrawn, atTrack } = out;
    delete out.withdrawn;
    delete out.atTrack;
    if (dir) {
      const from = atTrack + (appliesFrom === 'after_next' ? 2 : 1);
      await writeRow({ userId: String(userId), momentId: String(setId), kind: BODY_MATCH_ROW_KIND, d: DIR_D[dir], atTrack: from });
      try {
        emitLineShift({ userId: String(userId), setId: String(setId), d: DIR_D[dir], src: 'hr', kind: 'body_match' });
      } catch (err) { report(err, 'lineShift'); }
      await fanout(userId, 'body_matched', v3({ setId: String(setId), dir, appliesFrom }));
    }
    if (withdrawn) await fanout(userId, 'offer_withdrawn', v3({ setId: String(setId), offerId: withdrawn.offerId, reason: 'steer' }));
    return out;
  }

  // ── source loss and withdrawal ───────────────────────────────────────────────────────────────────────

  // Withdraws a pending offer whose live source went stale or dropped (counted if shown, direction not blocked).
  async function sweepSourceLoss() {
    for (const [userId, loc] of local) {
      if (!loc.setId) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        const st = await store.get(loc.setId);
        if (!st?.pending) continue;
        // eslint-disable-next-line no-await-in-loop
        const sample = await store.getSample(loc.setId);
        if (sourceGate(sample, now()).ok) continue;
        // eslint-disable-next-line no-await-in-loop
        await withdrawPending(userId, loc.setId, 'source_lost', { onlyOfferId: st.pending.offerId });
      } catch (err) {
        report(err, 'sweep');
      }
    }
  }

  // Every instance: drop this user's held vitals and cached grant, tell this instance's sockets (S-16), close the
  // pending offer and erase the live sample. The HR rows themselves are erased by the consent service.
  // scope 'older': a queued withdrawal of a grant a newer grant already replaced (OPEN-07) — the sockets are told
  // (the phone drops that grant's rows from the screen) but the live set, which runs under the newer grant, stays.
  async function onConsentMessage({ userId, grantId, at, scope }) {
    if (!userId) return;
    const k = String(userId);
    if (scope !== 'older') {
      local.delete(k);
      grantCache.delete(k);
    }
    await deliverLocal(k, 'consent_withdrawn', v3({ grantId: grantId ?? null, at: at ?? null }));
    if (scope === 'older') return;
    const setId = await store.getUserSet(k);
    if (!setId) return;
    await store.delSample(setId);
    await withdrawPending(k, setId, 'consent');
  }

  function publishConsentWithdrawn({ userId, grantId, at, scope = 'current' }) {
    return bus.publish(CONSENT_CHANNEL, {
      userId: String(userId), grantId: grantId ? String(grantId) : null, at, scope: scope === 'older' ? 'older' : 'current',
    });
  }

  /** True while this process holds any heart-rate state for the user (test and audit seam). */
  // H-26: the body block /api/pulse/state serves. The freshest live sample this instance holds or the playing
  // set's shared one (another replica may hold the strap's socket); no current grant or no fresh sample is a
  // null word. Never a number, never a state.
  async function bodyNow(userId) {
    const k = String(userId);
    let sample = local.get(k)?.sample ?? null;
    let contextKey = null;
    const setId = await store.getUserSet(k);
    if (setId) {
      contextKey = (await store.get(setId))?.contextKey ?? null;
      const shared = await store.getSample(setId);
      if (shared && (!sample || Date.parse(shared.sampleAt) > Date.parse(sample.sampleAt))) sample = shared;
    }
    const grantCurrent = !!(await freshGrant(k));
    const restingBpmNow = sample ? await restingOf(localOf(k), k) : null;
    return bodyStatePayload({ sample, restingBpm: restingBpmNow, contextKey, grantCurrent, now: now() });
  }

  function heldVitals(userId) {
    const loc = local.get(String(userId));
    return !!loc && (loc.sample !== null || loc.trig.win.length > 0);
  }

  bus.subscribe(OFFERS_CHANNEL, ({ userId, event, payload }) => deliverLocal(userId, event, payload));
  bus.subscribe(CONSENT_CHANNEL, onConsentMessage);

  return {
    onSetPlaying, onPlayback, onHrSample, onBoundary, onLineShift, onSetEnded,
    shown, answer, matchBodyNow, sweepSourceLoss, publishConsentWithdrawn, heldVitals, bodyNow,
  };
}

module.exports = { createOfferEngine, DIR_D, BLOCKS };
