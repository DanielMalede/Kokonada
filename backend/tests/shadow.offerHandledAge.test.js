'use strict';

// RA-23 (resilience audit of #380 at bb1d9bd): the applied-message ids were a 256-entry FIFO, so after 256 other
// withdrawals the echo of an old one was applied a second time (a second consent_withdrawn to the user's sockets).
// An id is now forgotten by age, never by count.

const { createMemoryStore } = require('../app/services/offers/offerStore');
const { createOfferEngine } = require('../app/services/offers/offerEngine');

test('RA-23: after 300 other withdrawals the first one\'s echo is still not applied twice', async () => {
  const clock = Date.parse('2026-12-17T10:00:00.000Z');
  const now = () => clock;
  const published = [];
  const handlers = {};
  const bus = {
    kind: 'test',
    async publish(channel, msg) { published.push(msg); },
    subscribe(channel, h) { handlers[channel] = h; },
  };
  const delivered = [];
  const engine = createOfferEngine({
    store: createMemoryStore({ now }), bus,
    momentRepo: { async appendRow() {}, async eraseHrRows() { return { deleted: 0 }; }, async mirrorOffers() {} },
    consent: { async currentGrantId() { return 'g1'; } }, restingBpm: async () => 60,
    flags: { hrOffersEnabled: () => true }, deliverLocal: async (u, event) => { delivered.push([u, event]); },
    emitLineShift: () => {}, now, newId: () => 'o1',
  });
  for (let i = 0; i < 300; i += 1) await engine.publishConsentWithdrawn({ userId: `u${i}`, grantId: 'g1' });
  expect(delivered).toHaveLength(300);
  expect(published).toHaveLength(300);
  await handlers['kokonada:consent'](published[0]); // the first one's echo arrives late
  expect(delivered).toHaveLength(300);
});
