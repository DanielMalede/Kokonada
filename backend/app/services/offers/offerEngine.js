'use strict';

// The heart-rate offer engine (ADR-0021; socket.md S-09…S-16; BE-414 "match my body now").
//
// Heart rate never changes the music by itself (DEC-208). It may only OFFER a change; the music changes only on
// the user's tap (Spotify Developer Policy III.3). Three messages, one counter: the server issues a candidate,
// the phone reports "shown" (the server counts here, once per offerId), the first answer from any surface wins.
//
// Shared state (the counter, the pending offer, the declined directions, the latest live sample's word) is in the
// offer store (Redis, D-07), keyed under the user, so any instance answers the lock screen. The shared sample
// keeps its source, time, settled flag and body word, never a heart rate (SEC-380-1). What stays in this
// process: the CUSUM window, the latest sample and the last body word per user (the "held vitals" ADR-0021
// drops on every instance at a withdrawal, evicted after LOCAL_IDLE_EVICT_S without a sample), and a few-second
// cache of the current grant for the sample path.
//
// A withdrawal can arrive while a sample is between two awaits. Each user has a withdrawal epoch, raised by
// every withdrawal or erasure message; the sample path re-checks it after every await and writes nothing once it
// moved (SEC-380-3).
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
  LATE_CHANGE_CUTOFF_S_FALLBACK, MAX_IDEM_KEYS, LOCAL_IDLE_EVICT_S, RETRY_AFTER_MS,
} = require('./params');
const { emptyTrigger, stepTrigger, validBpm } = require('./hrTrigger');
const { serverGate, sourceGate } = require('./gate');
const { bodyStatePayload, wordPayload, baselineCompareOf, isFresh } = require('../body/bodyState');
const { CONSENT_CHANNEL, OFFERS_CHANNEL } = require('./instanceBus');
const { pendingOfferIn } = require('./offerStore');

// d of a direction: -1 softer, +1 livelier (D-03). A slower rise is the softer start (spec r18).
const DIR_D = Object.freeze({ softer: -1, livelier: 1, slower_rise: -1 });
// Declining (or leaving unanswered) a slower rise also blocks softer (spec r18).
const BLOCKS = Object.freeze({ softer: ['softer'], livelier: ['livelier'], slower_rise: ['slower_rise', 'softer'] });

const report = (err, step) => captureException(err instanceof Error ? err : new Error('offer engine step failed'),
  { scope: 'offers.engine', step });

const refuse = (code) => ({ ok: false, code });
const v3 = (payload) => ({ v: WIRE_VERSION, ...payload });
// RA-305: the set engine's answers after which an accepted change will never land; any other failure is tried again.
const FINAL_REFUSALS = Object.freeze(['STEER_LIMIT', 'SET_NOT_PLAYING']);
// What a refused change turns its stored answer (or body match) into.
const REFUSED = Object.freeze({ answers: { moved: false }, matches: { applied: false, appliesFrom: null } });
// The changes a set still owes, as [field, key, change]. They live inside `answers` and `matches`, so a withdrawal's
// scrub, which empties both, takes them too.
const owedIn = (st) => ['answers', 'matches'].flatMap((field) => Object.entries(st?.[field] || {})
  .filter(([, v]) => v && v.owed).map(([key, v]) => [field, key, v.owed]));
const withoutOwed = ({ owed: _owed, ...rest }) => rest;
const addBlocked = (declined, dir) => [...new Set([...(declined || []), ...BLOCKS[dir]])];
const trimKeys = (obj) => {
  const keys = Object.keys(obj);
  if (keys.length <= MAX_IDEM_KEYS) return obj;
  return Object.fromEntries(keys.slice(keys.length - MAX_IDEM_KEYS).map((k) => [k, obj[k]]));
};
const ttlFor = (st) => (Number(st?.setLenMin) || DEFAULT_SET_LEN_MIN) * 60 + OFFER_STATE_EXTRA_S;
// Every later write refreshes the key for the longest set (60 min) + 2 h: an upper bound for any set.
const TTL = Object.freeze({ ttlSec: DEFAULT_SET_LEN_MIN * 60 + OFFER_STATE_EXTRA_S });

// BE-727: the set's grant and context come from set_playing's own fields (the plan there is the phone's shape, which
// has neither); a plan that carries them is read as before.
function newSetState({ userId, setId, plan, consentGrantId, contextKey }) {
  const grant = consentGrantId !== undefined ? consentGrantId : plan?.consentGrantId;
  const ctx = contextKey !== undefined ? contextKey : plan?.contextKey;
  return {
    v: 1,
    userId: String(userId),
    setId: String(setId),
    setLenMin: isVocab('setLenMin', plan?.setLenMin) ? plan.setLenMin : DEFAULT_SET_LEN_MIN,
    planGrantId: grant ? String(grant) : null,
    planDir: isVocab('planDir', plan?.dir) ? plan.dir : 'auto',
    contextKey: isVocab('contextKey', ctx) ? ctx : null,
    status: 'playing',
    playback: 'playing', // BE-872: as the set engine starts it; the phone sends set_playback only when that changes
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
    hrSources: [], // the sources whose `hr_live` row this set has (MB-603)
    strap: null, // null | 'warming' | 'settled': the strap's warm-up as this set saw it (UI-883)
  };
}

// The strap's next state: `settled` is final for the set, so a strap that slips does not settle twice.
const strapAfter = (cur, sample) => {
  if (sample.source !== 'ble_strap' || cur === 'settled') return cur ?? null;
  return sample.settled ? 'settled' : 'warming';
};

function createOfferEngine({
  store, bus, momentRepo, consent, restingBpm, restingBaseline = async () => null, flags, deliverLocal, emitLineShift,
  now = Date.now, newId = () => crypto.randomUUID(), lateCutoffS = LATE_CHANGE_CUTOFF_S_FALLBACK,
}) {
  const local = new Map(); // userId -> { setId, trig, lastWord, sample, resting, baseline, seenAt }
  const grantCache = new Map(); // userId -> { grantId, exp }
  const epochs = new Map(); // userId -> the count of withdrawals and erasures this instance has heard
  const epochOf = (k) => epochs.get(k) || 0;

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
    const k = String(userId);
    const hit = grantCache.get(k);
    if (hit && hit.exp > now()) return hit.grantId;
    const ep = epochOf(k);
    const grantId = await freshGrant(k);
    // A read a withdrawal overtook is never cached: the next sample asks the ledger again.
    if (epochOf(k) === ep) grantCache.set(k, { grantId, exp: now() + GRANT_CACHE_MS });
    return grantId;
  }
  function localOf(userId) {
    const k = String(userId);
    if (!local.has(k)) {
      local.set(k, { setId: null, trig: emptyTrigger(), lastWord: undefined, sample: null, resting: undefined, baseline: undefined, seenAt: now() });
    }
    return local.get(k);
  }
  async function restingOf(loc, userId) {
    if (loc.resting === undefined) {
      try { loc.resting = await restingBpm(userId); } catch (err) { report(err, 'resting'); loc.resting = null; }
    }
    return loc.resting;
  }
  // MB-601: the person's own baseline ({ bpm, days }) or null; held with the rest of the user's vitals when `loc` is
  // there. A failed read is null for this answer only, and never fails the word.
  async function baselineOf(loc, userId) {
    if (loc && loc.baseline !== undefined) return loc.baseline;
    if (loc && now() < (loc.baselineRetryAt ?? 0)) return null; // RA-310: not again on every sample
    try {
      const b = await restingBaseline(userId);
      if (loc) loc.baseline = b;
      return b;
    } catch (err) {
      report(err, 'baseline');
      if (loc) loc.baselineRetryAt = now() + RETRY_AFTER_MS;
      return null;
    }
  }

  // RA-3: an HR row is written only while the set's grant is the user's current one, and the grant is read again
  // after the append. A withdrawal whose erase ran between the two would otherwise leave a src:'hr' row of a
  // withdrawn grant behind; the row is then erased with the rest of the user's HR rows (the grant is gone or was
  // replaced, and nothing may be kept for it). The real momentRepo refuses a late row only when its own read
  // happens after the withdrawal; this does not rely on that.
  // Returns true when the row was written and kept (RA-204 keeps that with the answer).
  async function writeRow(row, planGrantId) {
    try {
      const plan = planGrantId ? String(planGrantId) : null;
      if (!plan || (await freshGrant(row.userId)) !== plan) return false;
      if ((await momentRepo.appendRow({ src: 'hr', d: null, bodyState: null, ...row }))?.ok === false) return false; // SEC-BP-9: refused, not written
      if ((await freshGrant(row.userId)) !== plan) {
        await momentRepo.eraseHrRows({ userId: row.userId, before: null });
        return false;
      }
      return true;
    } catch (err) {
      report(err, 'appendRow');
      return false;
    }
  }
  // The counters are mirrored through track 3's owner-scoped door (SEC-379-3: never a bare momentId). SEC-380 S2:
  // only while the set's grant is current, and the grant is read again after the write: a withdrawal whose
  // 'moment-offers' erasure ran in between would otherwise get the counters back, so they are zeroed again.
  async function mirror(st) {
    const owner = { userId: String(st.userId), momentId: String(st.setId) };
    try {
      const plan = st.planGrantId ? String(st.planGrantId) : null;
      if (!plan || (await freshGrant(st.userId)) !== plan) return;
      await momentRepo.mirrorOffers(owner, {
        shownCount: st.shownCount, declinedDirs: st.declinedDirs, lastShownAtTrack: st.lastShownAtTrack,
      });
      if ((await freshGrant(st.userId)) !== plan) {
        await momentRepo.mirrorOffers(owner, { shownCount: 0, declinedDirs: [], lastShownAtTrack: null });
      }
    } catch (err) {
      report(err, 'mirrorOffers');
    }
  }

  // SEC-380 S2: an `src:'hr'` line shift goes to the set engine only while the set's grant is still current, read
  // after every write before it; nothing awaits between that read and the emit.
  // RA-305: resolves to what the set engine said: 'moved' (it holds the change), 'refused' (it never will: the line is
  // at its limit, or the set ended) or 'owed' (not known: it failed, or a grant read did). An emitter that answers
  // nothing counts as 'moved'. BE-869: with `changed`, whether the songs that follow changed, when the set engine says it.
  async function emitHrShift(planGrantId, payload) {
    try {
      const plan = planGrantId ? String(planGrantId) : null;
      if (!plan || (await freshGrant(payload.userId)) !== plan) return { outcome: 'owed' };
      const out = await emitLineShift(payload);
      if (!out || typeof out !== 'object' || out.code === 'DUPLICATE') return { outcome: 'moved' };
      if (out.ok) return { outcome: 'moved', ...(typeof out.changed === 'boolean' ? { changed: out.changed } : {}) };
      return { outcome: FINAL_REFUSALS.includes(out.code) ? 'refused' : 'owed' };
    } catch (err) { report(err, 'lineShift'); return { outcome: 'owed' }; }
  }

  // RA-204, RA-304, RA-305: an accepted change (an offer, a body match) is stored with its answer as `owed` before
  // anything acts on it, and stays until its row is written and the set engine holds the shift. Both steps are safe to
  // repeat: the row has one key per change and the set applies one change id once. So a repeated request, the next
  // samples and the next boundary run it again, whichever step a failure or a dead process lost. A withdrawal's scrub
  // drops it, and both steps check the grant themselves. A change the set refused for good leaves no row, and its
  // stored answer says so. Resolves to emitHrShift's answer; its `changed` is held with the change while the row is owed.
  async function settle(userId, setId, field, key, change, planGrantId, { again = false } = {}) {
    const uid = String(userId);
    const row = { userId: uid, momentId: String(setId), key: change.id };
    const rowed = await writeRow({ ...row, kind: change.rowKind, d: change.d, atTrack: change.atTrack }, planGrantId);
    const moved = await emitHrShift(planGrantId, {
      userId: uid, setId: String(setId), d: change.d, src: 'hr', kind: change.kind, offerId: change.id, appliesFrom: change.appliesFrom,
      ...(again ? { atTrack: change.atTrack } : {}),
    });
    const { outcome } = moved;
    if (outcome === 'owed') return moved;
    const changed = moved.changed ?? change.changed;
    const said = { outcome, ...(outcome === 'moved' && typeof changed === 'boolean' ? { changed } : {}) };
    try {
      if (outcome === 'refused') await momentRepo.dropHrRow(row);
      else if (rowed && changed) await momentRepo.markHrChanged({ userId: uid, momentId: String(setId), keys: [change.id] });
      await store.update(uid, setId, (st) => {
        const held = st?.[field]?.[key];
        if (!st || st.userId !== uid || !held?.owed) return { state: undefined, result: null };
        // the music moved and the row did not get written: only the row is tried again
        if (outcome === 'moved' && !rowed) {
          if (typeof changed !== 'boolean' || held.owed.changed === changed) return { state: undefined, result: null };
          return { state: { ...st, [field]: { ...st[field], [key]: { ...held, owed: { ...held.owed, changed } } } }, result: null };
        }
        const done = {
          ...withoutOwed(held), ...(outcome === 'refused' ? REFUSED[field] : {}), ...(field === 'answers' && 'changed' in said ? { changed: said.changed } : {}),
        };
        return { state: { ...st, [field]: { ...st[field], [key]: done } }, result: null };
      }, TTL);
    } catch (err) {
      report(err, 'settle');
      return outcome === 'refused' ? { outcome: 'owed' } : said; // tried again: both steps find their work done
    }
    return said;
  }

  // Everything a playing set still owes, tried once more. Never throws. A refusal found only now is told to the phone,
  // which was told the change applies.
  async function settleOwed(userId, setId) {
    if (!flagOn()) return;
    try {
      const st = await store.get(String(userId), setId);
      if (!st || st.userId !== String(userId) || st.status !== 'playing') return;
      for (const [field, key, change] of owedIn(st)) {
        const { outcome } = await settle(userId, setId, field, key, change, st.planGrantId, { again: true });
        if (outcome === 'refused' && field === 'answers') {
          await fanout(userId, 'offer_answered', v3({ setId: String(setId), offerId: key, accept: true, appliesFrom: change.appliesFrom, applied: false }));
        }
      }
    } catch (err) { report(err, 'settleOwed'); }
  }

  // Reads the set for a client request and applies the common refusals.
  function check(st, userId) {
    if (!st) return refuse('SET_NOT_FOUND');
    if (st.userId !== String(userId)) return refuse('NOT_OWNER');
    if (st.status !== 'playing') return refuse('SET_NOT_PLAYING');
    return null;
  }

  // ── setBus listeners ─────────────────────────────────────────────────────────────────────────────────

  async function onSetPlaying({ userId, setId, plan, consentGrantId, contextKey }) {
    if (!userId || !setId) return;
    const st = await store.update(String(userId), setId, (cur) => {
      if (cur) return { state: undefined, result: cur };
      const fresh = newSetState({ userId, setId, plan, consentGrantId, contextKey });
      return { state: fresh, result: fresh };
    }, { ttlSec: ttlFor({ setLenMin: plan?.setLenMin }) });
    await store.setUserSet(String(userId), String(setId), ttlFor(st));
    const loc = localOf(userId);
    loc.setId = String(setId);
    loc.trig = emptyTrigger();
    // The pebble's word at set start, as an HR row (D-03 kind body_state), when one is live and consent stands.
    if (loc.sample && loc.lastWord && (await cachedGrant(userId)) && sourceGate(loc.sample, now()).ok) {
      await writeRow({ userId: String(userId), momentId: String(setId), kind: 'body_state', atTrack: 0, bodyState: loc.lastWord }, st.planGrantId);
    }
  }

  async function onPlayback({ userId, setId, state }) {
    if (!isVocab('playback', state)) return;
    await store.update(String(userId), setId, (st) => (st && st.userId === String(userId)
      ? { state: { ...st, playback: state }, result: null }
      : { state: undefined, result: null }), TTL);
  }

  async function issue({ userId, setId, kind, dir, sample, grantId, epoch }) {
    const pending = await store.update(String(userId), setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      if (epochOf(String(userId)) !== epoch) return { state: undefined, result: null }; // a withdrawal overtook it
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

  // MB-603, UI-883: the set's first sample from a source writes its `hr_live` row, and the strap passing its warm-up
  // during the set writes `strap_settled` (while offers are on: it says offers can appear from here). RA-309: the row is
  // written first, under a key of its own (two instances, or a process that died right after it, still leave one row),
  // and noted in the shared set state after, under its lock and the set's own current grant; a row that was not kept
  // is not noted, and the next sample tries again.
  async function noteHeart({ userId, st, sample, grantId, epoch }) {
    if (!st.planGrantId || st.planGrantId !== grantId) return;
    if ((st.hrSources || []).includes(sample.source) && strapAfter(st.strap, sample) === (st.strap ?? null)) return;
    const row = { userId, momentId: String(st.setId), atTrack: st.trackIndex };
    const live = !(st.hrSources || []).includes(sample.source);
    const settled = flagOn() && st.strap === 'warming' && strapAfter(st.strap, sample) === 'settled';
    const liveOk = !live || await writeRow({ ...row, key: `hr_live:${sample.source}`, kind: 'hr_live', source: sample.source }, st.planGrantId);
    const settledOk = !settled || await writeRow({ ...row, key: 'strap_settled', kind: 'strap_settled' }, st.planGrantId);
    await store.update(userId, st.setId, async (cur) => {
      if (!cur || cur.userId !== userId || cur.status !== 'playing') return { state: undefined, result: null };
      if ((await freshGrant(userId)) !== cur.planGrantId || epochOf(userId) !== epoch) return { state: undefined, result: null };
      return {
        state: {
          ...cur,
          hrSources: liveOk ? [...new Set([...(cur.hrSources || []), sample.source])] : cur.hrSources || [],
          strap: settledOk ? strapAfter(cur.strap, sample) : cur.strap,
        },
        result: null,
      };
    }, TTL);
  }

  async function onHrSample({ userId, source, bpm, sampleAt, settled }) {
    if (!userId || !isVocab('hrSource', source) || !validBpm(bpm)) return; // Garmin Connect never arrives here
    const k = String(userId);
    const epoch = epochOf(k);
    const overtaken = () => epochOf(k) !== epoch;
    const grantId = await cachedGrant(k);
    if (overtaken()) return;
    if (!grantId) { local.delete(k); return; }

    const loc = localOf(k);
    // RA-13: a sample not newer than the held one (a replay, a reordered frame) is dropped: it must neither
    // replace the held sample nor step the trigger a second time.
    // RA-18: that guard must not let one wrong stamp freeze the held sample, so a sample stamped past its source's
    // freshness window, or one whose stamp cannot be read, is dropped first and never held.
    const at = Date.parse(sampleAt);
    if (!Number.isFinite(at) || at - now() > FRESH_S_BY_SOURCE[source] * 1000) return;
    const prevAt = Date.parse(loc.sample?.sampleAt);
    if (Number.isFinite(prevAt) && !(at > prevAt)) return;
    const sample = { source, bpm, sampleAt, settled: settled === true };
    loc.sample = sample;
    loc.seenAt = now();
    const stepped = stepTrigger(loc.trig, { bpm, settled: source === 'health_connect' ? true : settled === true });
    loc.trig = stepped.state;

    if (loc.setId === null) {
      const live = await store.getUserSet(k);
      if (overtaken()) return;
      loc.setId = live;
    }
    const st = loc.setId ? await store.get(k, loc.setId) : null;
    if (overtaken()) return;
    const contextKey = st?.contextKey ?? null;
    const resting = await restingOf(loc, k);
    if (overtaken()) return;
    const body = bodyStatePayload({ sample, restingBpm: resting, contextKey, grantCurrent: true, now: now() });
    if (body.bodyState !== loc.lastWord) {
      loc.lastWord = body.bodyState;
      await fanout(k, 'body_state', body);
      if (overtaken()) return;
    }
    if (!st || st.status !== 'playing') return;
    const compare = baselineCompareOf({ bpm, baselineBpm: (await baselineOf(loc, k))?.bpm });
    if (overtaken()) return;
    // SEC-380-1: the shared sample carries the words, computed here; never the bpm or a reference rate.
    await store.setSample(k, st.setId, {
      source: sample.source, sampleAt: sample.sampleAt, settled: sample.settled, bodyState: body.bodyState, baselineCompare: compare,
    }, FRESH_S_BY_SOURCE[source]);
    if (overtaken()) { await store.delSample(k, st.setId); return; }
    try { await noteHeart({ userId: k, st, sample, grantId, epoch }); } catch (err) { report(err, 'noteHeart'); }
    if (overtaken()) return;
    if (!flagOn()) return;
    if (owedIn(st).length && now() >= (loc.owedRetryAt ?? 0)) { // RA-305
      loc.owedRetryAt = now() + RETRY_AFTER_MS;
      await settleOwed(k, st.setId);
      if (overtaken()) return;
    }

    let proposal = null;
    if (st.trackIndex === 0 && !st.startOffered && st.planDir === START_OFFER_PLAN_DIR
      && START_OFFER_BODY_STATES.includes(body.bodyState)) {
      proposal = { kind: 'start', dir: 'slower_rise' };
    } else if (stepped.fired) {
      proposal = { kind: 'mid', dir: TRIGGER_DIR[stepped.fired] };
    }
    if (proposal) await issue({ userId: k, setId: st.setId, ...proposal, sample, grantId, epoch });
  }

  async function onBoundary({ userId, setId, toIndex }) {
    if (!Number.isInteger(toIndex) || toIndex < 0) return;
    const out = await store.update(String(userId), setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      // RA-7: a replay of the current index (a repeated frame) must neither expire a shown offer nor block its
      // direction. RA-17: any OTHER index is a boundary, a backward one too: S-05's `cause: previous` moves the
      // track back and expires a shown offer like a forward one.
      if (toIndex === st.trackIndex) return { state: undefined, result: null };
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
    await settleOwed(userId, setId); // RA-305: with no more samples, the track's end is the next chance
    if (!out) return;
    const p = out.expired || out.dropped;
    if (out.expired) {
      await writeRow({
        userId: String(userId), momentId: String(setId), kind: 'offer_unanswered', d: DIR_D[p.dir], atTrack: out.atTrack,
      }, out.st.planGrantId);
      await mirror(out.st);
    }
    await fanout(userId, 'offer_withdrawn', v3({ setId: String(setId), offerId: p.offerId, reason: 'boundary' }));
  }

  // Closes the pending offer without blocking its direction (a tap, a source loss, the set's end, a withdrawal).
  async function withdrawPending(userId, setId, reason, { markTap = false, onlyOfferId = null } = {}) {
    const out = await store.update(String(userId), setId, (st) => {
      if (!st || st.userId !== String(userId)) return { state: undefined, result: null };
      const next = markTap ? { ...st, steerAtTrack: st.trackIndex } : { ...st };
      const p = st.pending;
      if (!p || (onlyOfferId && p.offerId !== onlyOfferId)) return { state: markTap ? next : undefined, result: null };
      next.pending = null;
      next.closed = { ...st.closed, [p.offerId]: 'withdrawn' };
      return { state: next, result: { p, atTrack: st.trackIndex, planGrantId: st.planGrantId } };
    }, TTL);
    if (!out) return null;
    if (reason === 'source_lost' && out.p.shown) {
      await writeRow({ userId: String(userId), momentId: String(setId), kind: 'source_lost', atTrack: out.atTrack }, out.planGrantId);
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
    const owed = await store.update(String(userId), setId, (st) => (st && st.userId === String(userId)
      ? { state: { ...st, status: 'ended' }, result: owedIn(st) }
      : { state: undefined, result: null }), TTL);
    // RA-320: a change still owed is retried only while the set plays, so one owed at the end never changed the music;
    // the row that says it did goes (the key is the change's, as `settle` writes it).
    for (const [, , change] of owed || []) {
      try {
        await momentRepo.dropHrRow({ userId: String(userId), momentId: String(setId), key: change.id });
      } catch (err) { report(err, 'dropOwedRow'); }
    }
    await store.clearUserSet(String(userId), String(setId));
    await store.delSample(String(userId), String(setId));
    const loc = local.get(String(userId));
    if (loc && loc.setId === String(setId)) { loc.setId = null; loc.trig = emptyTrigger(); }
  }

  // ── client requests (S-10/H-20, S-11/H-21, body match) ───────────────────────────────────────────────

  async function shown({ userId, setId, offerId, surface }) {
    if (!flagOn()) return refuse('FEATURE_OFF'); // SEC-380-7: first, before any read
    if (!isVocab('offerSurface', surface) || typeof offerId !== 'string' || !offerId) return refuse('BAD_PAYLOAD');
    const out = await store.update(String(userId), setId, (st) => {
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
    if (!flagOn()) return refuse('FEATURE_OFF'); // SEC-380-7
    if (typeof accept !== 'boolean' || !isVocab('offerSurface', surface) || typeof offerId !== 'string' || !offerId
      || (idemKey !== undefined && (typeof idemKey !== 'string' || idemKey.length > 100))) return refuse('BAD_PAYLOAD');
    // SEC-380-4: the set and its owner first; only a request on the user's own set reads the consent ledger.
    const bad = check(await store.get(String(userId), setId), userId);
    if (bad) return bad;
    if ((await freshGrant(userId)) === null) return refuse('CONSENT_WITHDRAWN'); // no grant at all: refused early
    // SEC-380 S2: the grant is read again INSIDE the per-set lock, which a withdrawal's scrub also takes. The lock is
    // a lease (offerStore LOCK_MS): if this read outlives it, the store's fenced write refuses the update ('offer store
    // lock lost', SEC-380 S3 / RA-26) rather than letting it land after a scrub that took the lock in the meantime.
    const out = await store.update(String(userId), setId, async (st) => {
      const bad = check(st, userId);
      if (bad) return { state: undefined, result: bad };
      const grantId = await freshGrant(userId);
      if (!grantId || grantId !== st.planGrantId) return { state: undefined, result: refuse('CONSENT_WITHDRAWN') };
      const first = st.answers[offerId];
      if (first) {
        return { state: undefined, result: { ok: true, accept: first.accept, appliesFrom: first.appliesFrom, duplicate: true, first, planGrantId: st.planGrantId } };
      }
      const p = st.pending;
      if (!p || p.offerId !== offerId) return { state: undefined, result: refuse(st.closed[offerId] ? 'OFFER_EXPIRED' : 'OFFER_UNKNOWN') };
      const appliesFrom = accept ? appliesFromOf(msToTrackEnd) : null;
      const kindOf = p.kind === 'start' ? (accept ? 'start_offer_accepted' : 'start_offer_declined') : (accept ? 'offer_accepted' : 'offer_declined');
      const owed = accept
        ? { id: offerId, kind: kindOf, rowKind: kindOf, d: DIR_D[p.dir], appliesFrom, atTrack: st.trackIndex + (appliesFrom === 'after_next' ? 2 : 1) }
        : null;
      const answer = { accept, appliesFrom, ...(owed ? { owed } : {}) };
      const next = {
        ...st,
        pending: null,
        answers: trimKeys({ ...st.answers, [offerId]: answer }),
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
        result: { ok: true, accept, appliesFrom, duplicate: false, p, st: next, owed, kindOf, atTrack: st.trackIndex },
      };
    }, TTL);
    if (!out.ok) return out;
    // RA-305: `applied: false` only when the set refused the accepted change for good; no field means as before.
    // BE-869: `changed` says whether the songs that follow are other songs, when the set said so.
    const told = ({ outcome, changed }) => (outcome === 'refused' ? { applied: false } : { ...(typeof changed === 'boolean' ? { changed } : {}) });
    if (out.duplicate) {
      const { first } = out;
      const said = first.owed
        ? await settle(userId, setId, 'answers', offerId, first.owed, out.planGrantId, { again: true })
        : { outcome: first.moved === false ? 'refused' : 'moved', changed: first.changed };
      return { ok: true, accept: out.accept, appliesFrom: out.appliesFrom, duplicate: true, ...told(said) };
    }

    const { p, st, owed, kindOf, atTrack } = out;
    let said = {};
    // RA-203: the set applies the change where the phone and the row say it lands
    if (owed) said = await settle(userId, setId, 'answers', offerId, owed, st.planGrantId);
    else await writeRow({ userId: String(userId), momentId: String(setId), kind: kindOf, d: DIR_D[p.dir], atTrack }, st.planGrantId);
    await mirror(st);
    await fanout(userId, 'offer_answered', v3({ setId: String(setId), offerId, accept, appliesFrom: out.appliesFrom, ...told(said) }));
    return { ok: true, accept, appliesFrom: out.appliesFrom, duplicate: false, ...told(said) };
  }

  // RA-305: a repeated body match answers as the first did, after sending again what that one still owes.
  async function matchAgain(userId, setId, idemKey, held, planGrantId) {
    const refused = !!held.owed
      && (await settle(userId, setId, 'matches', idemKey, held.owed, planGrantId, { again: true })).outcome === 'refused';
    return { ...withoutOwed(held), ...(refused ? REFUSED.matches : {}), duplicate: true };
  }

  async function matchBodyNow({ userId, setId, surface, idemKey, msToTrackEnd }) {
    if (!isVocab('offerSurface', surface) || typeof idemKey !== 'string' || !idemKey || idemKey.length > 100) {
      return refuse('BAD_PAYLOAD');
    }
    if (!flagOn()) return refuse('FEATURE_OFF');
    const pre = await store.get(String(userId), setId);
    const bad = check(pre, userId);
    if (bad) return bad;
    if (pre.matches[idemKey]) return matchAgain(userId, setId, idemKey, pre.matches[idemKey], pre.planGrantId);
    const grantId = await freshGrant(userId);
    if (!grantId || grantId !== pre.planGrantId) return refuse('CONSENT_WITHDRAWN');
    if (pre.playback !== 'playing') return refuse('NOT_PLAYING');
    const sample = await store.getSample(String(userId), setId);
    if (!sourceGate(sample, now()).ok) return refuse('NO_LIVE_SOURCE');
    // The word the sample path computed when it stored the sample (SEC-380-1: no rate is shared).
    const word = isVocab('bodyState', sample.bodyState) ? sample.bodyState : null;
    if (!word) return refuse('NO_LIVE_SOURCE');
    const dir = BODY_MATCH_DIR[word] ?? null;
    const appliesFrom = dir ? appliesFromOf(msToTrackEnd) : null;
    const result = { ok: true, applied: !!dir, dir, bodyState: word, appliesFrom };

    const out = await store.update(String(userId), setId, async (st) => {
      const again = check(st, userId);
      if (again) return { state: undefined, result: again };
      if (st.matches[idemKey]) return { state: undefined, result: { ok: true, held: st.matches[idemKey], planGrantId: st.planGrantId } };
      // SEC-380 S2: the grant again, inside the lock the withdrawal's scrub takes (the body word is health data); a
      // read that outlives the lease fails the fenced write instead of landing after the scrub (SEC-380 S3 / RA-26).
      const held = await freshGrant(userId);
      if (!held || held !== st.planGrantId) return { state: undefined, result: refuse('CONSENT_WITHDRAWN') };
      const owed = dir
        ? { id: `match:${idemKey}`, kind: 'body_match', rowKind: BODY_MATCH_ROW_KIND, d: DIR_D[dir], appliesFrom, atTrack: st.trackIndex + (appliesFrom === 'after_next' ? 2 : 1) }
        : null;
      const next = { ...st, matches: trimKeys({ ...st.matches, [idemKey]: { ...result, ...(owed ? { owed } : {}) } }) };
      let withdrawn = null;
      if (dir) {
        next.steerAtTrack = st.trackIndex;
        if (st.pending) {
          withdrawn = st.pending;
          next.pending = null;
          next.closed = { ...st.closed, [withdrawn.offerId]: 'withdrawn' };
        }
      }
      return { state: next, result: { ok: true, withdrawn, owed } };
    }, TTL);
    if (!out.ok) return out;
    if (out.held) return matchAgain(userId, setId, idemKey, out.held, out.planGrantId);

    const { withdrawn, owed } = out;
    const refused = !!owed && (await settle(userId, setId, 'matches', idemKey, owed, pre.planGrantId)).outcome === 'refused';
    if (dir && !refused) await fanout(userId, 'body_matched', v3({ setId: String(setId), dir, appliesFrom }));
    if (withdrawn) await fanout(userId, 'offer_withdrawn', v3({ setId: String(setId), offerId: withdrawn.offerId, reason: 'steer' }));
    return { ...result, ...(refused ? REFUSED.matches : {}), duplicate: false };
  }

  // ── source loss and withdrawal ───────────────────────────────────────────────────────────────────────

  // Withdraws a pending offer whose live source went stale or dropped (counted if shown, direction not blocked).
  // Then evicts a user's held state once no sample has arrived for LOCAL_IDLE_EVICT_S, and expired grant reads.
  async function sweepSourceLoss() {
    for (const [userId, loc] of local) {
      if (loc.setId) {
        try {
          const st = await store.get(userId, loc.setId);
          if (st?.pending) {
            const sample = await store.getSample(userId, loc.setId);
            if (!sourceGate(sample, now()).ok) {
              await withdrawPending(userId, loc.setId, 'source_lost', { onlyOfferId: st.pending.offerId });
            }
          }
        } catch (err) {
          report(err, 'sweep');
        }
      }
      if (now() - loc.seenAt > LOCAL_IDLE_EVICT_S * 1000 && local.get(userId) === loc) local.delete(userId);
    }
    for (const [userId, hit] of grantCache) if (hit.exp <= now()) grantCache.delete(userId);
  }

  // Every instance: drop this user's held vitals and cached grant, tell this instance's sockets (S-16), close the
  // pending offer, erase the live samples and scrub every set state of the user (BE-567). The HR rows themselves are erased by the consent service.
  // scope 'older': a queued withdrawal of a grant a newer grant already replaced (OPEN-07) — the sockets are told
  // (the phone drops that grant's rows from the screen) but the live set, which runs under the newer grant, stays.
  // scope 'erase': the account is being erased (SEC-380-2) — every offer key of the user goes, nobody is told.
  // message ids this instance already applied (RA-10: it applies its own before it publishes), with the time it did.
  // RA-23: an id is forgotten by AGE, never by count: a count cap let a burst of other withdrawals push an id out
  // while its echo was still in flight, and the echo was then applied a second time.
  const HANDLED_TTL_MS = 10 * 60 * 1000;
  const handled = new Map();
  async function onConsentMessage({ userId, grantId, at, scope, mid }) {
    if (!userId) return;
    if (mid) {
      const t = now();
      for (const [id, at] of handled) { if (t - at > HANDLED_TTL_MS) handled.delete(id); else break; } // oldest first
      if (handled.has(mid)) return;
      handled.set(mid, t);
    }
    const k = String(userId);
    if (scope !== 'older') {
      epochs.set(k, epochOf(k) + 1);
      local.delete(k);
      grantCache.delete(k);
    }
    if (scope === 'erase') { await store.purgeUser(k); return; }
    await deliverLocal(k, 'consent_withdrawn', v3({ grantId: grantId ?? null, at: at ?? null }));
    if (scope === 'older') return;
    const setId = await store.getUserSet(k);
    if (setId) {
      await store.delSample(k, setId);
      await withdrawPending(k, setId, 'consent');
    }
    // BE-567 (owner ruling 2026-12-22): every heart-rate-derived trace goes, in every set of the user, on every
    // instance that hears the withdrawal (an offer another instance issued on a stale grant read is caught too).
    await store.scrubUser(k);
  }

  const SCOPES = ['current', 'older', 'erase'];
  // RA-10: this instance applies the message to itself BEFORE it publishes: the held vitals, the epoch, the cached
  // grant and (on erasure) the user's offer keys go whether or not the bus is reachable. A failed publish still
  // rejects, so the caller records the other instances' half as owed (their state self-expires, ADR-0021).
  async function publishConsentWithdrawn({ userId, grantId, at, scope = 'current' }) {
    const msg = {
      userId: String(userId), grantId: grantId ? String(grantId) : null, at, scope: SCOPES.includes(scope) ? scope : 'current',
      mid: crypto.randomUUID(),
    };
    // RA-19: a local half that throws (the store timing out) must not keep the OTHER instances from hearing the
    // withdrawal: the publish always runs, and the local error is rethrown after it.
    let localErr;
    try { await onConsentMessage(msg); } catch (err) { localErr = err; }
    await bus.publish(CONSENT_CHANNEL, msg);
    if (localErr) throw localErr;
  }

  /**
   * BE-567: the consent service's own scrub step (the offer state of every set of the user, through this store).
   * BE-672 / ARCH-2 Gap A: `{ grantId }` limits it to the sets built under that grant (a replaced grant withdrawn).
   */
  function scrubOfferState(userId, opts) {
    return store.scrubUser(String(userId), opts);
  }

  /** BE-647: the pending offer id of one of the user's sets, or null; never throws (track 3's set view injects it). */
  function pendingOfferOf(args) {
    return pendingOfferIn(store, args || {});
  }

  /** Account erasure: every instance drops the user's held state and the user's offer keys go (SEC-380-2). */
  function publishAccountErased({ userId, at = new Date(now()).toISOString() }) {
    return publishConsentWithdrawn({ userId, grantId: null, at, scope: 'erase' });
  }

  // H-26: the body block /api/pulse/state serves. The freshest live sample this instance holds or the playing
  // set's shared one (another replica may hold the strap's socket); no current grant or no fresh sample is a
  // null word. Never a number, never a state.
  // RA-11: it only READS this instance's held state (`local.get`, never `localOf`: a Pulse open creates none), and
  // a withdrawal that lands while it reads (the epoch moved) gets the null word. RA-6: a store error degrades to
  // the null word too, reported by scope only: a Redis blip must never fail H-26.
  // MB-601: `baseline` is the person's own, { bpm, days, compare }, or null (no current grant, too few days, a failed
  // read); its health read happens only under a current grant, and `compare` needs a fresh sample.
  async function bodyNow(userId) {
    const k = String(userId);
    const ep = epochOf(k);
    const empty = () => ({ ...wordPayload({ sample: null, word: null, grantCurrent: false, now: now() }), baseline: null });
    try {
      const loc = local.get(k);
      const held = loc?.sample ?? null;
      let shared = null;
      let contextKey = null;
      const setId = await store.getUserSet(k);
      if (setId) {
        contextKey = (await store.get(k, setId))?.contextKey ?? null;
        shared = await store.getSample(k, setId);
      }
      const grantCurrent = !!(await freshGrant(k));
      const own = grantCurrent ? await baselineOf(loc, k) : null;
      if (epochOf(k) !== ep) return empty();
      const baselineWith = (sample, compare) => (own ? { ...own, compare: isFresh(sample, now()) ? compare ?? null : null } : null);
      if (shared && (!held || Date.parse(shared.sampleAt) > Date.parse(held.sampleAt))) {
        return { ...wordPayload({ sample: shared, word: shared.bodyState, grantCurrent, now: now() }), baseline: baselineWith(shared, shared.baselineCompare) };
      }
      const restingBpmNow = held && loc && grantCurrent ? await restingOf(loc, k) : null; // BE-833: under a current grant only
      if (epochOf(k) !== ep) return empty();
      return {
        ...bodyStatePayload({ sample: held, restingBpm: restingBpmNow, contextKey, grantCurrent, now: now() }),
        baseline: baselineWith(held, baselineCompareOf({ bpm: held?.bpm, baselineBpm: own?.bpm })),
      };
    } catch (err) {
      report(err, 'bodyNow');
      return empty();
    }
  }

  /** True while this process holds any heart-rate state for the user (test and audit seam). */
  function heldVitals(userId) {
    const loc = local.get(String(userId));
    return !!loc && (loc.sample !== null || loc.trig.win.length > 0 || loc.lastWord !== undefined || loc.resting !== undefined || loc.baseline !== undefined);
  }

  bus.subscribe(OFFERS_CHANNEL, ({ userId, event, payload }) => deliverLocal(userId, event, payload));
  bus.subscribe(CONSENT_CHANNEL, onConsentMessage);

  return {
    onSetPlaying, onPlayback, onHrSample, onBoundary, onLineShift, onSetEnded,
    shown, answer, matchBodyNow, sweepSourceLoss, publishConsentWithdrawn, publishAccountErased, scrubOfferState, pendingOfferOf,
    heldVitals, bodyNow,
    localSize: () => local.size,
  };
}

module.exports = { createOfferEngine, DIR_D, BLOCKS };
