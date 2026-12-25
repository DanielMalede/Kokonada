'use strict';

// RA-3 / RA-4 (resilience audit of #380 at 2720e83): an answer reads the grant, then appends the HR row. A
// withdrawal that lands between the two erases the rows first and the late row then survives it: a src:'hr' row
// of a withdrawn grant. The real momentRepo refuses a row for a grant that is no longer current only when its
// own read happens after the withdrawal, which is exactly the window; this fake momentRepo therefore writes
// whatever it is handed (RA-4), so the engine alone has to keep the ledger clean.

const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';
const G1 = 'g1';

function deferredBus() {
  const subs = new Map();
  const queue = [];
  return {
    kind: 'deferred',
    async publish(channel, msg) { queue.push([channel, JSON.parse(JSON.stringify(msg))]); },
    subscribe(channel, handler) { if (!subs.has(channel)) subs.set(channel, []); subs.get(channel).push(handler); },
    async flush() {
      while (queue.length) {
        const [channel, msg] = queue.shift();
        for (const h of subs.get(channel) || []) await h(msg);
      }
    },
  };
}

function world() {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const store = createMemoryStore({ now });
  const bus = deferredBus();
  const consent = { grants: new Map([[U, G1]]), async currentGrantId(id) { return this.grants.get(id) || null; } };
  const repo = {
    rows: [],
    async appendRow(row) { this.rows.push({ ...row }); },
    async eraseHrRows({ userId }) {
      const n = this.rows.length;
      this.rows = this.rows.filter((r) => !(r.userId === userId && r.src === 'hr'));
      return { deleted: n - this.rows.length };
    },
    async mirrorOffers() {},
  };
  let ids = 0;
  const make = () => createOfferEngine({
    store, bus, momentRepo: repo, consent, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => `o${++ids}`,
  });
  return { store, bus, consent, repo, make, now, advance: (ms) => { clock += ms; } };
}

async function feed(w, engine, bpm, n) {
  for (let i = 0; i < n; i += 1) {
    w.advance(1000);
    await engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt: new Date(w.now()).toISOString(), settled: true });
  }
}

test('RA-3: an answer whose grant read a withdrawal overtook leaves no src:hr row after the erase', async () => {
  const w = world();
  const a = w.make();
  const b = w.make();
  await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
  await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
  await feed(w, a, 70, HR_TRIGGER.minSamples);
  await feed(w, a, 70 + HR_TRIGGER.k + 10, 3);
  await w.bus.flush();
  const { pending } = await w.store.get(U, SET);
  expect(pending).not.toBeNull();
  await a.shown({ userId: U, setId: SET, offerId: pending.offerId, surface: 'card' });

  // The answer reads the grant (still G1) and pauses; the withdrawal and its erase run; then the answer resumes.
  let release;
  let entered;
  const gate = new Promise((r) => { release = r; });
  const reached = new Promise((r) => { entered = r; });
  const real = w.consent.currentGrantId;
  w.consent.currentGrantId = async function paused(id) {
    const g = await real.call(this, id);
    this.currentGrantId = real;
    entered();
    await gate;
    return g;
  };
  const answering = a.answer({ userId: U, setId: SET, offerId: pending.offerId, accept: true, surface: 'lock', idemKey: 'k1' });
  await reached;
  w.consent.grants.delete(U);
  await b.publishConsentWithdrawn({ userId: U, grantId: G1 });
  await w.repo.eraseHrRows({ userId: U, before: null });
  release();
  await answering;
  await w.bus.flush();
  expect(w.repo.rows.filter((r) => r.userId === U && r.src === 'hr')).toEqual([]);
});

test('RA-3: a boundary that expires a shown offer after the withdrawal writes no row either', async () => {
  const w = world();
  const a = w.make();
  await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
  await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
  await feed(w, a, 70, HR_TRIGGER.minSamples);
  await feed(w, a, 70 + HR_TRIGGER.k + 10, 3);
  const { pending } = await w.store.get(U, SET);
  await a.shown({ userId: U, setId: SET, offerId: pending.offerId, surface: 'card' });
  // The withdrawal has landed in the ledger, but this instance has not heard it yet (the message is in flight).
  w.repo.rows = []; // the set's own hr_live row (MB-603), written under the grant
  w.consent.grants.delete(U);
  await a.onBoundary({ userId: U, setId: SET, toIndex: 1 });
  expect(w.repo.rows.filter((r) => r.userId === U && r.src === 'hr')).toEqual([]);
});

test('RA-3: a withdrawal that lands while the row is being appended erases that row (the re-read after the write)', async () => {
  const w = world();
  const a = w.make();
  await a.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: G1, setLenMin: 40, dir: 'auto' } });
  await a.onPlayback({ userId: U, setId: SET, state: 'playing' });
  await feed(w, a, 70, HR_TRIGGER.minSamples);
  await feed(w, a, 70 + HR_TRIGGER.k + 10, 3);
  const { pending } = await w.store.get(U, SET);
  await a.shown({ userId: U, setId: SET, offerId: pending.offerId, surface: 'card' });
  const realAppend = w.repo.appendRow.bind(w.repo);
  w.repo.appendRow = async (row) => { await realAppend(row); w.consent.grants.delete(U); }; // the withdrawal lands mid-write
  const out = await a.answer({ userId: U, setId: SET, offerId: pending.offerId, accept: true, surface: 'lock', idemKey: 'k1' });
  expect(out.ok).toBe(true); // the answer itself was lawful when it was taken
  expect(w.repo.rows.filter((r) => r.userId === U && r.src === 'hr')).toEqual([]);
});

test('RA-4: the fake momentRepo here refuses nothing (a row for a withdrawn grant is stored if the engine hands it over)', async () => {
  const w = world();
  await w.repo.appendRow({ userId: U, src: 'hr', kind: 'offer_accepted' });
  expect(w.repo.rows).toHaveLength(1);
});
