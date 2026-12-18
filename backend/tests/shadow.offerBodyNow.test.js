'use strict';

// RA-11 and RA-13 (resilience audit of #380 at 2720e83).
// RA-11: bodyNow built a local entry for every user who opened the Pulse screen (`localOf`), cached a resting
//   read on it that heldVitals did not count, and re-created the entry after a withdrawal dropped it.
// RA-13: a heart-rate sample older than the held one (a replay, a reordered socket frame) replaced the held
//   sample and stepped the trigger a second time.

const { HR_TRIGGER } = require('../app/services/offers/params');
const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createMemoryBus } = require('../app/services/offers/instanceBus');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

const U = 'u1';
const SET = 's1';

function world({ restingBpm = async () => 60, storeOver = () => ({}) } = {}) {
  let clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const real = createMemoryStore({ now });
  const store = { ...real, ...storeOver(real) };
  const bus = createMemoryBus();
  const engine = createOfferEngine({
    store, bus,
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async () => {}, emitLineShift: () => {}, now, newId: () => 'o1',
  });
  const at = (ms) => new Date(Date.parse('2026-12-17T10:00:00.000Z') + ms).toISOString();
  const send = (bpm, sampleAt) => engine.onHrSample({ userId: U, source: 'ble_strap', bpm, sampleAt, settled: true });
  const start = async () => {
    await engine.onSetPlaying({ userId: U, setId: SET, plan: { consentGrantId: 'g1', setLenMin: 40, dir: 'auto' } });
    await engine.onPlayback({ userId: U, setId: SET, state: 'playing' });
  };
  return { engine, store, bus, send, start, at, advance: (ms) => { clock += ms; } };
}

describe('RA-11: bodyNow holds nothing and honours a withdrawal', () => {
  test('a Pulse open by a user with no stream creates no held state on this instance', async () => {
    const w = world();
    await w.engine.bodyNow('someone-who-never-streamed');
    expect(w.engine.localSize()).toBe(0);
    expect(w.engine.heldVitals('someone-who-never-streamed')).toBe(false);
  });

  test('a withdrawal that lands while bodyNow reads gets the null word and no re-created local entry', async () => {
    let release; let entered; let armed = false;
    const gate = new Promise((r) => { release = r; });
    const reached = new Promise((r) => { entered = r; });
    const w = world({
      storeOver: (real) => ({
        async getUserSet(...a) {
          const out = await real.getUserSet(...a);
          if (armed) { armed = false; entered(); await gate; }
          return out;
        },
      }),
    });
    await w.start();
    w.advance(1000); await w.send(80, w.at(1000));
    expect(w.engine.heldVitals(U)).toBe(true);
    armed = true;
    const asking = w.engine.bodyNow(U);
    await reached;
    await w.engine.publishConsentWithdrawn({ userId: U, grantId: 'g1' });
    release();
    const body = await asking;
    expect(body.bodyState).toBeNull();
    expect(body.sampleAt).toBeNull();
    expect(w.engine.heldVitals(U)).toBe(false);
    expect(w.engine.localSize()).toBe(0);
  });
});

describe('RA-13: a sample not newer than the held one is dropped', () => {
  test('an older sample after a newer one changes neither the held word nor the shared sample', async () => {
    const w = world();
    await w.start();
    w.advance(5000);
    await w.send(125, w.at(5000)); // active against a resting 60 (65 above it)
    expect((await w.store.getSample(U, SET)).bodyState).toBe('active');
    await w.send(58, w.at(1000)); // a replayed older frame
    const shared = await w.store.getSample(U, SET);
    expect(shared.sampleAt).toBe(w.at(5000));
    expect(shared.bodyState).toBe('active');
    expect((await w.engine.bodyNow(U)).bodyState).toBe('active');
  });

  test('a repeat of the same sampleAt does not step the trigger twice', async () => {
    const w = world();
    await w.start();
    w.advance(1000);
    for (let i = 0; i < HR_TRIGGER.minSamples + 3; i += 1) await w.send(70, w.at(1000)); // one sample, replayed
    for (let i = 0; i < 6; i += 1) await w.send(70 + HR_TRIGGER.k + 10, w.at(2000)); // one high sample, replayed
    expect((await w.store.get(U, SET)).pending).toBeNull();
  });
});
