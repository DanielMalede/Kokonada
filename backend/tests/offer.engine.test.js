'use strict';

// The offer engine (ADR-0021, S-09…S-16, BE-414). Two "instances" share one store and one bus, as two Railway
// replicas share Redis; each has its own sockets and its own held vitals. Fakes are stateful with the contract's
// real behaviour: the moment repository stores every row it is handed (RA-4: the engine, not the fake, keeps a withdrawn grant out) and erases by
// filter; the consent ledger answers the current grant from its own rows.

const {
  OFFER_MAX_PER_SET, OFFER_MIN_GAP_TRACKS, HR_TRIGGER, LOCAL_IDLE_EVICT_S,
} = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';
const G1 = 'g1';

function makeWorld({ flag = true } = {}) {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const advance = (ms) => { clock += ms; };
  const store = createMemoryStore({ now });
  const bus = createMemoryBus();
  const flags = { on: flag };

  const consent = {
    grants: new Map([[U, G1]]),
    async currentGrantId(userId) { return this.grants.get(userId) || null; },
  };

  const momentRepo = {
    rows: [],
    mirrors: new Map(),
    mirrorOwners: new Map(),
    // RA-4: writes whatever it is handed. A fake that refused a row for a withdrawn grant hid the engine's own race
    // (shadow.offerRowAfterWithdrawal.test.js); the engine alone must keep the ledger clean.
    async appendRow(row) { // one row per key in a moment, as momentRepo keeps it (RA-304)
      const there = row.key && this.rows.some((r) => r.key === row.key && r.momentId === row.momentId);
      if (!there) this.rows.push({ ...row, at: new Date(clock) });
    },
    async eraseHrRows({ userId, before }) {
      const keep = this.rows.filter((r) => !(r.userId === userId && r.src === 'hr' && (!before || r.at < before)));
      const deleted = this.rows.length - keep.length;
      this.rows = keep;
      return { deleted };
    },
    async mirrorOffers(owner, offers) {
      if (!owner || typeof owner !== 'object' || !('userId' in owner) || !('momentId' in owner)) throw new TypeError('mirrorOffers({ userId, momentId }, counters)');
      this.mirrors.set(owner.momentId, offers);
      this.mirrorOwners.set(owner.momentId, owner.userId);
    },
  };

  const lineShifts = [];
  let ids = 0;
  const instances = [];
  function instance(name) {
    const sockets = [];
    const engine = createOfferEngine({
      store,
      bus,
      momentRepo,
      consent,
      restingBpm: async () => 60,
      flags: { hrOffersEnabled: () => flags.on },
      deliverLocal: async (userId, event, payload) => {
        for (const s of sockets) if (s.userId === userId && s.wire >= 3) s.got.push({ event, payload });
      },
      emitLineShift: (p) => lineShifts.push(p),
      now,
      newId: () => `o${++ids}`,
    });
    const inst = {
      name, engine, sockets,
      socket(wire = 3, userId = U) { const s = { userId, wire, got: [] }; sockets.push(s); return s; },
    };
    instances.push(inst);
    return inst;
  }
  return { now, advance, store, bus, flags, consent, momentRepo, lineShifts, instance, instances };
}

const iso = (ms) => new Date(ms).toISOString();
const plan = (over = {}) => ({ consentGrantId: G1, setLenMin: 40, dir: 'auto', ...over });

async function startSet(w, inst, over = {}) {
  await inst.engine.onSetPlaying({ userId: U, setId: SET, plan: plan(over) });
  await inst.engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
}

// Feeds `n` settled strap samples at `bpm`, one per second.
async function feed(w, inst, bpm, n, { source = 'ble_strap', settled = true } = {}) {
  for (let i = 0; i < n; i += 1) {
    w.advance(1000);
    await inst.engine.onHrSample({ userId: U, source, bpm, sampleAt: iso(w.now()), settled });
  }
}

// Warm the trigger at 70, then rise until it fires.
async function riseUntilCandidate(w, inst) {
  await feed(w, inst, 70, HR_TRIGGER.minSamples);
  await feed(w, inst, 70 + HR_TRIGGER.k + 10, 3);
}

const events = (sock, name) => sock.got.filter((g) => g.event === name).map((g) => g.payload);
// The rows of the offers: every row but `hr_live`, which each set with a sample has once (pinned exactly below, MB-603).
const offerRows = (w) => w.momentRepo.rows.filter((r) => r.kind !== 'hr_live');
const lastCandidate = (sock) => events(sock, 'offer_candidate').at(-1);

describe('offer engine', () => {
  test('a sustained rise issues one mid candidate to wire-3 sockets only, isLast false', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const v3 = a.socket(3);
    const v2 = a.socket(2);
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const cands = events(v3, 'offer_candidate');
    expect(cands).toHaveLength(1);
    expect(cands[0]).toEqual({ v: 3, setId: SET, offerId: 'o1', kind: 'mid', dir: 'livelier', isLast: false });
    expect(events(v2, 'offer_candidate')).toHaveLength(0);
    expect(w.lineShifts).toEqual([]); // heart rate never changes the set by itself
  });

  test('flag off: no candidate, no offer state, whatever the heart rate does', async () => {
    const w = makeWorld({ flag: false });
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    await feed(w, a, 40, 20);
    expect(events(s, 'offer_candidate')).toEqual([]);
    expect((await w.store.get(U, SET))?.pending ?? null).toBeNull();
  });

  test('Garmin Connect (or any non-live source) never feeds an offer or the body word', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await feed(w, a, 70, HR_TRIGGER.minSamples, { source: 'garmin' });
    await feed(w, a, 100, 10, { source: 'garmin_connect' });
    expect(events(s, 'offer_candidate')).toEqual([]);
    expect(events(s, 'body_state')).toEqual([]);
  });

  test('a grant other than the set\'s, or none: no candidate', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a, { consentGrantId: 'g-old' });
    await riseUntilCandidate(w, a);
    expect(events(s, 'offer_candidate')).toEqual([]);
  });

  test('music paused: no candidate', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await a.engine.onPlayback({ userId: U, setId: SET, state: 'ext_paused' });
    await riseUntilCandidate(w, a);
    expect(events(s, 'offer_candidate')).toEqual([]);
  });

  test('an unshown candidate costs nothing: dropped at the boundary, not counted, not blocked, no row', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const c1 = lastCandidate(s);
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
    const st = await w.store.get(U, SET);
    expect(st.shownCount).toBe(0);
    expect(st.declinedDirs).toEqual([]);
    expect(st.pending).toBeNull();
    expect(offerRows(w)).toEqual([]);
    // A late "shown" for the dropped candidate is refused and never counts.
    expect(await a.engine.shown({ userId: U, setId: SET, offerId: c1.offerId, surface: 'card' }))
      .toEqual({ ok: false, code: 'OFFER_EXPIRED' });
    expect((await w.store.get(U, SET)).shownCount).toBe(0);
    // The next candidate is still not the last one: only shown moves the count.
    await riseUntilCandidate(w, a);
    expect(lastCandidate(s).isLast).toBe(false);
  });

  test('card and notification both report shown: counted once', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    const r1 = await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'card' });
    const r2 = await b.engine.shown({ userId: U, setId: SET, offerId, surface: 'notif' });
    expect(r1).toEqual({ ok: true, counted: true, isLast: false, duplicate: false });
    expect(r2).toEqual({ ok: true, counted: true, isLast: false, duplicate: true });
    expect((await w.store.get(U, SET)).shownCount).toBe(1);
    expect(w.momentRepo.mirrors.get(SET)).toEqual({ shownCount: 1, declinedDirs: [], lastShownAtTrack: 0 });
    expect(w.momentRepo.mirrorOwners.get(SET)).toBe(U); // SEC-379-3: the mirror names its owner
  });

  test('the cap holds at OFFER_MAX_PER_SET and isLast is exact on the last one', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    let track = 0;
    for (let n = 1; n <= OFFER_MAX_PER_SET; n += 1) {
      await riseUntilCandidate(w, a);
      const c = lastCandidate(s);
      expect(c.isLast).toBe(n === OFFER_MAX_PER_SET);
      const shown = await a.engine.shown({ userId: U, setId: SET, offerId: c.offerId, surface: 'card' });
      expect(shown.isLast).toBe(n === OFFER_MAX_PER_SET);
      await a.engine.answer({ userId: U, setId: SET, offerId: c.offerId, accept: true, surface: 'card', idemKey: `k${n}` });
      for (let i = 0; i < OFFER_MIN_GAP_TRACKS; i += 1) {
        track += 1;
        await a.engine.onBoundary({ userId: U, setId: SET, toIndex: track });
      }
    }
    const before = events(s, 'offer_candidate').length;
    await riseUntilCandidate(w, a);
    await feed(w, a, 40, 30);
    expect(events(s, 'offer_candidate').length).toBe(before);
    expect((await w.store.get(U, SET)).shownCount).toBe(OFFER_MAX_PER_SET);
  });

  test('first answer wins across surfaces; a second gets it back as duplicate; accept shifts the line once', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    const sa = a.socket();
    const sb = b.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(sa);
    // Lock-screen answer over HTTP on instance B, without a prior "shown": the answer implies it.
    const r1 = await b.engine.answer({ userId: U, setId: SET, offerId, accept: true, surface: 'lock', idemKey: 'i1' });
    const r2 = await a.engine.answer({ userId: U, setId: SET, offerId, accept: false, surface: 'card', idemKey: 'i2' });
    expect(r1).toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: false });
    expect(r2).toEqual({ ok: true, accept: true, appliesFrom: 'next', duplicate: true });
    expect((await w.store.get(U, SET)).shownCount).toBe(1);
    expect(w.lineShifts).toEqual([{ userId: U, setId: SET, d: 1, src: 'hr', kind: 'offer_accepted', offerId, appliesFrom: 'next' }]);
    expect(offerRows(w).map((r) => r.kind)).toEqual(['offer_accepted']);
    // The card on instance A learns the answer came another way (S-13).
    expect(events(sa, 'offer_answered')).toEqual([{ v: 3, setId: SET, offerId, accept: true, appliesFrom: 'next' }]);
    expect(events(sb, 'offer_answered')).toHaveLength(1);
  });

  test('a declined direction is never offered again in the set', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    await a.engine.answer({ userId: U, setId: SET, offerId, accept: false, surface: 'card', idemKey: 'd1' });
    expect(offerRows(w).map((r) => r.kind)).toEqual(['offer_declined']);
    for (let t = 1; t <= 8; t += 1) {
      await a.engine.onBoundary({ userId: U, setId: SET, toIndex: t });
      await riseUntilCandidate(w, a);
    }
    expect(events(s, 'offer_candidate').filter((c) => c.dir === 'livelier')).toHaveLength(1);
    expect(w.lineShifts).toEqual([]);
  });

  test('a shown, unanswered offer expires at the boundary: counted, row, direction blocked', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'card' });
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
    const st = await w.store.get(U, SET);
    expect(st.shownCount).toBe(1);
    expect(st.declinedDirs).toEqual(['livelier']);
    expect(offerRows(w).map((r) => r.kind)).toEqual(['offer_unanswered']);
    expect(events(s, 'offer_withdrawn').at(-1)).toEqual({ v: 3, setId: SET, offerId, reason: 'boundary' });
    expect(await a.engine.answer({ userId: U, setId: SET, offerId, accept: true, surface: 'notif', idemKey: 'late' }))
      .toEqual({ ok: false, code: 'OFFER_EXPIRED' });
  });

  test('a shown offer whose source went stale is withdrawn: counted, not blocked, source_lost row', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'notif' });
    w.advance(60_000);
    await a.engine.sweepSourceLoss();
    const st = await w.store.get(U, SET);
    expect(st.pending).toBeNull();
    expect(st.shownCount).toBe(1);
    expect(st.declinedDirs).toEqual([]);
    expect(offerRows(w).map((r) => r.kind)).toEqual(['source_lost']);
    expect(events(s, 'offer_withdrawn').at(-1).reason).toBe('source_lost');
  });

  test('a steer while shown withdraws it: counted, not blocked; while unshown: dropped uncounted', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const c1 = lastCandidate(s);
    await a.engine.onLineShift({ userId: U, setId: SET, src: 'user', kind: 'steer', d: -1 });
    let st = await w.store.get(U, SET);
    expect(st.shownCount).toBe(0);
    expect(st.pending).toBeNull();
    expect(events(s, 'offer_withdrawn').at(-1)).toEqual({ v: 3, setId: SET, offerId: c1.offerId, reason: 'steer' });

    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
    await riseUntilCandidate(w, a);
    const c2 = lastCandidate(s);
    await a.engine.shown({ userId: U, setId: SET, offerId: c2.offerId, surface: 'card' });
    await a.engine.onLineShift({ userId: U, setId: SET, src: 'user', kind: 'steer', d: 1 });
    st = await w.store.get(U, SET);
    expect(st.shownCount).toBe(1);
    expect(st.declinedDirs).toEqual([]);
    expect(offerRows(w)).toEqual([]);
  });

  test('the start offer: first track only, plan rising, body quiet; declining it also blocks softer', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a, { dir: 'up' });
    await feed(w, a, 60, 2); // resting 60 → quiet
    const c = lastCandidate(s);
    expect(c).toEqual({ v: 3, setId: SET, offerId: 'o1', kind: 'start', dir: 'slower_rise', isLast: false });
    await a.engine.answer({ userId: U, setId: SET, offerId: c.offerId, accept: false, surface: 'card', idemKey: 'x' });
    const st = await w.store.get(U, SET);
    expect(st.declinedDirs.sort()).toEqual(['slower_rise', 'softer']);
    expect(offerRows(w).map((r) => r.kind)).toEqual(['start_offer_declined']);
    // A fall on a later track would offer softer: blocked.
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 2 });
    await feed(w, a, 80, HR_TRIGGER.minSamples);
    await feed(w, a, 80 - HR_TRIGGER.k - 10, 4);
    expect(events(s, 'offer_candidate').filter((x) => x.dir === 'softer')).toEqual([]);
  });

  test('no start offer after the first boundary or when the plan does not rise', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a, { dir: 'up' });
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 1 });
    await feed(w, a, 60, 3);
    expect(events(s, 'offer_candidate').filter((x) => x.kind === 'start')).toEqual([]);

    const w2 = makeWorld();
    const a2 = w2.instance('A');
    const s2 = a2.socket();
    await startSet(w2, a2, { dir: 'down' });
    await feed(w2, a2, 60, 3);
    expect(events(s2, 'offer_candidate')).toEqual([]);
  });

  test('a withdrawal on instance B drops the candidate held on A, A\'s vitals, and refuses a later answer', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    const sa = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(sa);
    await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'card' });
    expect(await w.store.getSample(U, SET)).not.toBeNull();

    // The other phone withdraws through instance B: the ledger changes, then B publishes.
    w.consent.grants.delete(U);
    await b.engine.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });

    expect(events(sa, 'consent_withdrawn')).toEqual([{ v: 3, grantId: G1, at: iso(w.now()) }]);
    expect(events(sa, 'offer_withdrawn').at(-1)).toEqual({ v: 3, setId: SET, offerId, reason: 'consent' });
    expect((await w.store.get(U, SET)).pending).toBeNull();
    expect(await w.store.getSample(U, SET)).toBeNull();
    expect(a.engine.heldVitals(U)).toBe(false);
    expect(await a.engine.answer({ userId: U, setId: SET, offerId, accept: true, surface: 'lock', idemKey: 'z' }))
      .toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    expect(offerRows(w)).toEqual([]);
    expect(w.lineShifts).toEqual([]);
  });

  test('a queued withdrawal of an OLDER grant (newer grant kept) tells the sockets but keeps the live offer', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const sa = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(sa);
    await a.engine.publishConsentWithdrawn({ userId: U, grantId: 'g-old', at: iso(w.now()), scope: 'older' });
    expect(events(sa, 'consent_withdrawn')).toEqual([{ v: 3, grantId: 'g-old', at: iso(w.now()) }]);
    expect((await w.store.get(U, SET)).pending.offerId).toBe(offerId);
    expect(a.engine.heldVitals(U)).toBe(true);
  });

  test('set end drops the pending offer; a later answer is OFFER_EXPIRED', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    await a.engine.onSetEnded({ userId: U, setId: SET, reason: 'user_stopped' });
    expect(events(s, 'offer_withdrawn').at(-1).reason).toBe('set_ended');
    expect(await a.engine.answer({ userId: U, setId: SET, offerId, accept: true, surface: 'card', idemKey: 'e' }))
      .toEqual({ ok: false, code: 'SET_NOT_PLAYING' });
  });

  test('unknown offer and another user\'s set are refused', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    expect(await a.engine.shown({ userId: U, setId: SET, offerId: 'nope', surface: 'card' })).toEqual({ ok: false, code: 'OFFER_UNKNOWN' });
    // SEC-380-2: the set is keyed under its user, so another user's lookup finds nothing (no existence hint).
    expect(await a.engine.shown({ userId: 'u2', setId: SET, offerId: 'nope', surface: 'card' })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    expect(await a.engine.shown({ userId: U, setId: 'other', offerId: 'nope', surface: 'card' })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
  });

  test('body_state: the closed word, an estimate, on change only, with no bpm', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await feed(w, a, 60, 3);
    await feed(w, a, 100, 2);
    const words = events(s, 'body_state');
    expect(words.map((x) => x.bodyState)).toEqual(['quiet', 'brisk']);
    for (const p of words) {
      expect(p.estimate).toBe(true);
      expect(Object.keys(p).sort()).toEqual(['bodyState', 'estimate', 'sampleAt', 'source', 'v']);
    }
  });
});

describe('match my body now (BE-414)', () => {
  test('a tap reads the body now and shifts the direction through the offer path; never counted toward the cap', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await feed(w, a, 110, 3); // resting 60 → active → livelier
    const r = await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'lock', idemKey: 'm1' });
    expect(r).toEqual({ ok: true, applied: true, dir: 'livelier', bodyState: 'active', appliesFrom: 'next', duplicate: false });
    expect(w.lineShifts).toEqual([{ userId: U, setId: SET, d: 1, src: 'hr', kind: 'body_match', offerId: 'match:m1', appliesFrom: 'next' }]);
    expect((await w.store.get(U, SET)).shownCount).toBe(0);
    expect(events(s, 'body_matched')).toEqual([{ v: 3, setId: SET, dir: 'livelier', appliesFrom: 'next' }]);
    // The same tap again is a duplicate, not a second shift.
    expect((await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'lock', idemKey: 'm1' })).duplicate).toBe(true);
    expect(w.lineShifts).toHaveLength(1);
  });

  test('a body that reads "steady" changes nothing', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    await feed(w, a, 78, 3);
    const r = await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'm' });
    expect(r).toEqual({ ok: true, applied: false, dir: null, bodyState: 'steady', appliesFrom: null, duplicate: false });
    expect(w.lineShifts).toEqual([]);
  });

  test('refused when the flag is off, without a live source, without consent, or when music is paused', async () => {
    const off = makeWorld({ flag: false });
    const a0 = off.instance('A');
    await startSet(off, a0);
    await feed(off, a0, 105, 3);
    expect(await a0.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'a' })).toEqual({ ok: false, code: 'FEATURE_OFF' });

    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    expect(await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'b' })).toEqual({ ok: false, code: 'NO_LIVE_SOURCE' });
    await feed(w, a, 105, 3, { source: 'garmin' });
    expect(await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'c' })).toEqual({ ok: false, code: 'NO_LIVE_SOURCE' });
    await feed(w, a, 105, 3);
    await a.engine.onPlayback({ userId: U, setId: SET, state: 'paused' });
    expect(await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'd' })).toEqual({ ok: false, code: 'NOT_PLAYING' });
    await a.engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
    w.consent.grants.delete(U);
    expect(await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'e' })).toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    expect(w.lineShifts).toEqual([]);
  });

  test('it works from another instance (the lock-screen HTTP door) through the shared live sample', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    await startSet(w, a);
    await feed(w, a, 50, 3); // slowed → softer
    const r = await b.engine.matchBodyNow({ userId: U, setId: SET, surface: 'lock', idemKey: 'm', msToTrackEnd: 2000 });
    expect(r).toMatchObject({ ok: true, applied: true, dir: 'softer', appliesFrom: 'after_next' });
  });

  test('a tap withdraws a shown offer (counted, not blocked) and holds the next offer until the boundary', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'card' });
    await feed(w, a, 110, 1);
    expect((await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'k' })).applied).toBe(true);
    const st = await w.store.get(U, SET);
    expect(st.pending).toBeNull();
    expect(st.shownCount).toBe(1);
    expect(st.declinedDirs).toEqual([]);
  });
});

describe('the body block for /api/pulse/state (H-26)', () => {
  test('a live sample held on ANOTHER instance during a playing set gives the word here', async () => {
    const w = makeWorld();
    const a = w.instance('a');
    const b = w.instance('b');
    await startSet(w, a);
    await feed(w, a, 62, 3);
    const body = await b.engine.bodyNow(U);
    expect(body).toEqual({ v: 3, bodyState: 'quiet', estimate: true, source: 'ble_strap', sampleAt: expect.any(String), baseline: null });
  });

  test('no grant: no word, even with a sample held', async () => {
    const w = makeWorld();
    const a = w.instance('a');
    await startSet(w, a);
    await feed(w, a, 62, 3);
    w.consent.grants.delete(U);
    w.advance(6000); // past the grant cache
    expect((await a.engine.bodyNow(U)).bodyState).toBeNull();
  });

  test('a stale sample gives no word; nothing at all gives a null block', async () => {
    const w = makeWorld();
    const a = w.instance('a');
    await startSet(w, a);
    await feed(w, a, 62, 3);
    w.advance(60_000);
    expect((await a.engine.bodyNow(U)).bodyState).toBeNull();
    expect(await w.instance('c').engine.bodyNow('nobody')).toEqual({ v: 3, bodyState: null, estimate: true, source: null, sampleAt: null, baseline: null });
  });
});

// MB-603, UI-883: where the heart rate of a set came from, and the strap settling during it. The same rules against a real
// Mongo, consent ledger and HTTP are in moment.hrSource.integration.test.js.
describe('the source of a set\'s heart rate, and the strap settling (hr_live, strap_settled)', () => {
  const noted = (w) => w.momentRepo.rows.filter((r) => ['hr_live', 'strap_settled'].includes(r.kind)).map((r) => [r.kind, r.source ?? null, r.atTrack]);

  test('one hr_live row per source and one strap_settled row, whichever instance hears the samples', async () => {
    const w = makeWorld();
    const [a, b] = [w.instance('A'), w.instance('B')];
    await startSet(w, a);
    await feed(w, a, 70, 2, { settled: false });
    expect(noted(w)).toEqual([['hr_live', 'ble_strap', 0]]);
    await a.engine.onBoundary({ userId: U, setId: SET, toIndex: 2 });
    w.advance(1000);
    const s = { userId: U, source: 'ble_strap', bpm: 70, sampleAt: iso(w.now()), settled: true };
    await Promise.all([a.engine.onHrSample(s), b.engine.onHrSample(s)]);
    await feed(w, a, 70, 2, { settled: false });
    await feed(w, a, 70, 2);
    expect(noted(w)).toEqual([['hr_live', 'ble_strap', 0], ['strap_settled', null, 2]]);
    await feed(w, b, 70, 2, { source: 'health_connect' });
    expect(noted(w).at(-1)).toEqual(['hr_live', 'health_connect', 2]);
    expect(JSON.stringify(w.momentRepo.rows)).not.toMatch(/bpm|\b70\b/);
  });

  test('a write that threw is tried again; a set of another grant writes nothing; no set, no row', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await feed(w, a, 70, 1);
    expect(noted(w)).toEqual([]);
    const real = w.momentRepo.appendRow;
    w.momentRepo.appendRow = async () => { throw new Error('mongo down'); };
    await startSet(w, a);
    await feed(w, a, 70, 1, { settled: false });
    await feed(w, a, 70, 1);
    expect(noted(w)).toEqual([]);
    w.momentRepo.appendRow = real;
    await feed(w, a, 70, 1);
    expect(noted(w)).toEqual([['hr_live', 'ble_strap', 0], ['strap_settled', null, 0]]);

    const w2 = makeWorld();
    const c = w2.instance('C');
    await startSet(w2, c, { consentGrantId: 'an-older-grant' });
    await feed(w2, c, 70, 1, { settled: false });
    await feed(w2, c, 70, 1);
    expect(noted(w2)).toEqual([]);
  });

  test('a withdrawal that lands during the write leaves no row, and the live state forgets what was noted', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    const real = w.momentRepo.appendRow;
    w.momentRepo.appendRow = async function append(row) {
      await real.call(this, row);
      w.consent.grants.delete(U);
      await a.engine.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    };
    await feed(w, a, 70, 1);
    expect(w.momentRepo.rows).toEqual([]);
    const st = await w.store.get(U, SET);
    expect([st.hrSources, st.strap]).toEqual([[], null]);
  });
});

// Round 2 (security-auditor at b09ab81): SEC-380-1, -2, -3, -4 and -7.
describe('round 2: what the shared store holds, a withdrawal racing a sample, the order of the checks', () => {
  test('SEC-380-1: the shared live sample holds the body word and never a number; another instance reads the word', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    await startSet(w, a);
    await feed(w, a, 97, 3);
    const stored = await w.store.getSample(U, SET);
    expect(stored).toEqual({ source: 'ble_strap', sampleAt: expect.any(String), settled: true, bodyState: 'brisk', baselineCompare: null });
    expect(JSON.stringify(stored)).not.toMatch(/97|60|bpm/i);
    expect((await b.engine.bodyNow(U)).bodyState).toBe('brisk');
    expect(await b.engine.matchBodyNow({ userId: U, setId: SET, surface: 'lock', idemKey: 'k' })).toMatchObject({ ok: true, bodyState: 'brisk', dir: 'livelier' });
  });

  test('SEC-380-3: a withdrawal while a sample waits on the resting read leaves nothing held and nothing shared', async () => {
    const w = makeWorld();
    let release;
    let entered;
    const gate = new Promise((r) => { release = r; });
    const reached = new Promise((r) => { entered = r; });
    const a = w.instance('A');
    await startSet(w, a);
    // A fresh engine on the same world whose resting read pauses on its first call.
    const sockets = [];
    const { createOfferEngine: make } = require('../app/services/offers/offerEngine');
    const paused = make({
      store: w.store, bus: w.bus, momentRepo: w.momentRepo, consent: w.consent,
      restingBpm: async () => { entered(); await gate; return 60; },
      flags: { hrOffersEnabled: () => true },
      deliverLocal: async (userId, event, payload) => sockets.push({ event, payload }),
      emitLineShift: (p) => w.lineShifts.push(p),
      now: w.now,
    });
    const run = paused.onHrSample({ userId: U, source: 'ble_strap', bpm: 90, sampleAt: iso(w.now()), settled: true });
    await reached;
    w.consent.grants.delete(U);
    await paused.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    release();
    await run;
    expect(paused.heldVitals(U)).toBe(false);
    expect(await w.store.getSample(U, SET)).toBeNull();
    expect(sockets.filter((x) => x.event === 'body_state')).toEqual([]);
  });

  test('SEC-380-3: a withdrawal while a sample waits on the grant read caches no grant', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    let release;
    let entered;
    const gate = new Promise((r) => { release = r; });
    const reached = new Promise((r) => { entered = r; });
    const real = w.consent.currentGrantId.bind(w.consent);
    let first = true;
    w.consent.currentGrantId = async (userId) => {
      const g = await real(userId);
      if (first) { first = false; entered(); await gate; }
      return g;
    };
    const run = a.engine.onHrSample({ userId: U, source: 'ble_strap', bpm: 90, sampleAt: iso(w.now()), settled: true });
    await reached;
    w.consent.grants.delete(U);
    await a.engine.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
    release();
    await run;
    expect(a.engine.heldVitals(U)).toBe(false);
    expect(await w.store.getSample(U, SET)).toBeNull();
    // A next sample reads the ledger again (no stale grant cached by the raced read).
    await a.engine.onHrSample({ userId: U, source: 'ble_strap', bpm: 90, sampleAt: iso(w.now()), settled: true });
    expect(a.engine.heldVitals(U)).toBe(false);
  });

  test('SEC-380-4: a foreign or missing set never reads the consent ledger', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await startSet(w, a);
    const calls = [];
    const real = w.consent.currentGrantId.bind(w.consent);
    w.consent.currentGrantId = async (userId) => { calls.push(userId); return real(userId); };
    expect(await a.engine.answer({ userId: 'u2', setId: SET, offerId: 'o1', accept: true, surface: 'lock' })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    expect(await a.engine.answer({ userId: U, setId: 'none', offerId: 'o1', accept: true, surface: 'lock' })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    expect(await a.engine.matchBodyNow({ userId: 'u2', setId: SET, surface: 'lock', idemKey: 'k' })).toEqual({ ok: false, code: 'SET_NOT_FOUND' });
    expect(calls).toEqual([]);
  });

  test('SEC-380-7: with the flag off, shown, answer and match refuse FEATURE_OFF before anything else', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const s = a.socket();
    await startSet(w, a);
    await riseUntilCandidate(w, a);
    const { offerId } = lastCandidate(s);
    w.flags.on = false;
    expect(await a.engine.shown({ userId: U, setId: SET, offerId, surface: 'card' })).toEqual({ ok: false, code: 'FEATURE_OFF' });
    expect(await a.engine.answer({ userId: U, setId: SET, offerId, accept: true, surface: 'card' })).toEqual({ ok: false, code: 'FEATURE_OFF' });
    expect(await a.engine.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'k' })).toEqual({ ok: false, code: 'FEATURE_OFF' });
    expect((await w.store.get(U, SET)).shownCount).toBe(0);
    expect(w.lineShifts).toEqual([]);
  });

  test('SEC-380-2: an account erasure drops every instance\'s held vitals and every offer key of the user only', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    const b = w.instance('B');
    await startSet(w, a);
    await feed(w, a, 80, 3);
    await w.store.update('u2', 'x', () => ({ state: { n: 1 } }), { ttlSec: 60 });
    expect(a.engine.heldVitals(U)).toBe(true);
    await b.engine.publishAccountErased({ userId: U });
    expect(a.engine.heldVitals(U)).toBe(false);
    expect(w.store.keys().filter((k) => k.includes(`:${U}`))).toEqual([]);
    expect(w.store.keys()).toEqual(['offer:set:u2:x']);
  });

  test('SEC-380-2: an idle user\'s held state is evicted by the sweep', async () => {
    const w = makeWorld();
    const a = w.instance('A');
    await feed(w, a, 80, 3);
    expect(a.engine.heldVitals(U)).toBe(true);
    w.advance(LOCAL_IDLE_EVICT_S * 1000 + 1000);
    await a.engine.sweepSourceLoss();
    expect(a.engine.heldVitals(U)).toBe(false);
    expect(a.engine.localSize()).toBe(0);
  });
});
