'use strict';

// SEC-380 re-review at af0689b (S2): answer() and matchBodyNow() read the consent ledger BEFORE they take the
// per-set lock. A withdrawal whose scrub runs between that read and the lock must leave nothing behind: the
// locked write re-reads the grant and refuses CONSENT_WITHDRAWN. And a withdrawal that lands after the locked
// write must get no `src:'hr'` line shift and no mirrored counter: both are sent only while the grant still holds
// after the write (the shape writeRow uses), and a mirror the withdrawal overtook is zeroed again.
//
// Two instances on one store and one bus (Redis in production). The consent ledger is a stateful fake whose
// read can run the withdrawal at a chosen moment; the moment repository keeps its rows and its mirrored counters
// with track 3's owner-scoped `mirrorOffers({ userId, momentId }, counters)`.

const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';
const G1 = 'g1';

function makeWorld() {
  let clock = Date.parse('2026-12-22T10:00:00.000Z');
  const now = () => clock;
  const advance = (ms) => { clock += ms; };
  const store = createMemoryStore({ now });
  const bus = createMemoryBus();
  const hooks = { onRead: null, afterSample: null }; // each runs once: inside the next consent read / sample read
  const getSample = store.getSample.bind(store);
  store.getSample = async (...args) => {
    const sample = await getSample(...args);
    const hook = hooks.afterSample;
    if (hook) { hooks.afterSample = null; await hook(); }
    return sample; // what the store held when it was read: the withdrawal lands after the read
  };
  const consent = {
    grants: new Map([[U, G1]]),
    async currentGrantId(userId) {
      const answer = this.grants.get(userId) || null;
      const hook = hooks.onRead;
      if (hook) { hooks.onRead = null; await hook(); }
      return answer; // what the ledger said when it was read: the withdrawal may land after the read
    },
  };
  const momentRepo = {
    rows: [],
    mirrors: new Map(),
    mirrorCalls: 0,
    afterAppend: null,
    async appendRow(row) { // one row per key in a moment, as momentRepo keeps it (RA-304)
      const there = row.key && this.rows.some((r) => r.key === row.key && r.momentId === row.momentId);
      if (!there) this.rows.push({ ...row, at: new Date(clock) });
      const hook = this.afterAppend;
      if (hook) { this.afterAppend = null; await hook(); }
    },
    async eraseHrRows({ userId }) {
      this.rows = this.rows.filter((r) => !(r.userId === userId && r.src === 'hr'));
      return { deleted: 0 };
    },
    async mirrorOffers(owner, counters) {
      if (!owner || typeof owner !== 'object' || !('userId' in owner) || !('momentId' in owner)) {
        throw new TypeError('mirrorOffers({ userId, momentId }, counters)');
      }
      this.mirrorCalls += 1;
      this.mirrors.set(`${owner.userId}:${owner.momentId}`, counters);
      return { matched: 1 };
    },
  };
  const lineShifts = [];
  let ids = 0;
  const sockets = [];
  const instance = () => createOfferEngine({
    store, bus, momentRepo, consent,
    restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true },
    deliverLocal: async (userId, event, payload) => { for (const s of sockets) if (s.userId === userId) s.got.push({ event, payload }); },
    emitLineShift: (p) => lineShifts.push(p),
    now,
    newId: () => `o${++ids}`,
  });
  const socket = () => { const s = { userId: U, got: [] }; sockets.push(s); return s; };
  return { now, advance, store, consent, hooks, momentRepo, lineShifts, instance, socket };
}

const iso = (ms) => new Date(ms).toISOString();
async function feed(w, engine, bpm, n) {
  for (let i = 0; i < n; i += 1) {
    w.advance(1000);
    await engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: iso(w.now()), settled: true });
  }
}

// A playing set with a shown offer pending (and a live sample holding a body word that moves the music).
async function shownOffer(w, a, sock) {
  await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
  await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
  await feed(w, a, 70, HR_TRIGGER.minSamples);
  await feed(w, a, 70 + HR_TRIGGER.k + 10, 3);
  const cand = sock.got.filter((g) => g.event === 'offer_candidate').at(-1).payload;
  await a.shown({ userId: U, setId: SET, offerId: cand.offerId, surface: 'card' });
  w.momentRepo.rows = []; // the set's own hr_live row (MB-603), lawful until the withdrawal: only a late row may show below
  return cand;
}

// The other phone's withdrawal, through instance B: the ledger changes, every instance scrubs, and the consent
// service zeroes the moment's mirrored counters (its 'moment-offers' step, momentPort.eraseOffers).
const withdrawVia = (w, b) => async () => {
  w.consent.grants.delete(U);
  await b.publishConsentWithdrawn({ userId: U, grantId: G1, at: iso(w.now()) });
  w.momentRepo.mirrors.set(`${U}:${SET}`, { shownCount: 0, declinedDirs: [], lastShownAtTrack: null });
};

const NOTHING_LEFT = { answers: {}, declinedDirs: [], matches: {}, shownCount: 0 };
const hrShifts = (w) => w.lineShifts.filter((s) => s.src === 'hr');

describe('answer(): a withdrawal between the grant read and the lock', () => {
  test.each([true, false])('accept=%p: the locked write refuses; no answer, block, row, hr shift or mirror survives', async (accept) => {
    const w = makeWorld();
    const a = w.instance();
    const b = w.instance();
    const sock = w.socket();
    const cand = await shownOffer(w, a, sock);
    const mirrorsBefore = w.momentRepo.mirrorCalls;
    w.hooks.onRead = withdrawVia(w, b); // the read answers G1; the scrub runs before the lock is taken

    const r = await a.answer({ userId: U, setId: SET, offerId: cand.offerId, accept, surface: 'lock', idemKey: 'k' });

    expect(r).toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    expect(await w.store.get(U, SET)).toMatchObject(NOTHING_LEFT);
    expect(w.momentRepo.rows.filter((x) => x.src === 'hr')).toEqual([]);
    expect(hrShifts(w)).toEqual([]);
    expect(w.momentRepo.mirrorCalls).toBe(mirrorsBefore);
  });
});

describe('answer(): a withdrawal right after the locked write', () => {
  test('no hr line shift is sent and the mirrored counters end at zero', async () => {
    const w = makeWorld();
    const a = w.instance();
    const b = w.instance();
    const sock = w.socket();
    const cand = await shownOffer(w, a, sock);
    w.momentRepo.afterAppend = withdrawVia(w, b); // lands between the row write and the shift

    await a.answer({ userId: U, setId: SET, offerId: cand.offerId, accept: true, surface: 'lock', idemKey: 'k' });

    expect(hrShifts(w)).toEqual([]);
    expect(await w.store.get(U, SET)).toMatchObject(NOTHING_LEFT);
    expect(w.momentRepo.rows.filter((x) => x.src === 'hr')).toEqual([]);
    expect(w.momentRepo.mirrors.get(`${U}:${SET}`)).toEqual({ shownCount: 0, declinedDirs: [], lastShownAtTrack: null });
  });
});

describe('matchBodyNow(): a withdrawal between the grant read and the lock', () => {
  test('the locked write refuses; no match (no body word), no row, no hr shift', async () => {
    const w = makeWorld();
    const a = w.instance();
    const b = w.instance();
    await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
    await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
    await feed(w, a, 105, 3); // a brisk body: the match moves the music
    w.momentRepo.rows = []; // as in shownOffer
    w.hooks.afterSample = withdrawVia(w, b); // after the grant and sample reads, before the lock

    const r = await a.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'm1' });

    expect(r).toEqual({ ok: false, code: 'CONSENT_WITHDRAWN' });
    expect((await w.store.get(U, SET)).matches).toEqual({});
    expect(w.momentRepo.rows.filter((x) => x.src === 'hr')).toEqual([]);
    expect(hrShifts(w)).toEqual([]);
  });

  test('a withdrawal right after the locked write: no hr line shift', async () => {
    const w = makeWorld();
    const a = w.instance();
    const b = w.instance();
    await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
    await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
    await feed(w, a, 105, 3);
    w.momentRepo.afterAppend = withdrawVia(w, b);

    await a.matchBodyNow({ userId: U, setId: SET, surface: 'card', idemKey: 'm2' });

    expect(w.momentRepo.afterAppend).toBeNull(); // the row was written and the withdrawal ran right after it
    expect(hrShifts(w)).toEqual([]);
    expect((await w.store.get(U, SET)).matches).toEqual({});
    expect(w.momentRepo.rows.filter((x) => x.src === 'hr')).toEqual([]);
  });
});

test('S3: the counters are mirrored through the owner-scoped form, never a bare set id', async () => {
  const w = makeWorld();
  const a = w.instance();
  const sock = w.socket();
  await shownOffer(w, a, sock);
  expect(w.momentRepo.mirrors.get(`${U}:${SET}`)).toEqual({ shownCount: 1, declinedDirs: [], lastShownAtTrack: 0 });
});

test('RA-304: a second accept while the first is still writing leaves one row', async () => {
  const w = makeWorld();
  const a = w.instance();
  const sock = w.socket();
  const cand = await shownOffer(w, a, sock);
  const accept = (surface, idemKey) => a.answer({ userId: U, setId: SET, offerId: cand.offerId, accept: true, surface, idemKey });
  let second;
  w.momentRepo.afterAppend = async () => { second = await accept('card', 'k2'); }; // after the row, before the change is closed
  await accept('lock', 'k1');
  expect(second).toMatchObject({ ok: true, accept: true, duplicate: true });
  expect(w.momentRepo.rows.filter((r) => r.kind === 'offer_accepted')).toHaveLength(1);
  expect(new Set(hrShifts(w).map((s) => s.offerId)).size).toBe(1); // however often it is sent, one id: the set applies it once
});
