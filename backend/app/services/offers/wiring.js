'use strict';

// Subscribes the offer engine to the set bus (seam SM-3). setBus does not await its listeners, so every event
// for one user runs on that user's own promise chain, in emit order: a burst of heart-rate samples steps the
// trigger in order, and a set_playing emitted before them is applied first. `idle()` resolves when every chain
// has drained (tests, shutdown). A failure is reported by scope only and never breaks the chain. `ready` (RA-308), a
// promise that never rejects, is waited for before the first event of each chain: the carry-over of the playing sets.

const { captureException } = require('../../config/sentry');

function attachToSetBus(engine, setBus, { ready = Promise.resolve() } = {}) {
  const { EVENTS } = setBus;
  const chains = new Map(); // userId -> tail promise

  const run = (fn) => (payload) => {
    const key = String(payload?.userId ?? '');
    if (!key) return undefined;
    const prev = chains.get(key) || ready;
    const next = prev.then(() => fn(payload)).catch((err) => {
      captureException(err instanceof Error ? err : new Error('offer wiring step failed'), { scope: 'offers.wiring' });
    });
    chains.set(key, next);
    next.then(() => { if (chains.get(key) === next) chains.delete(key); });
    return next;
  };

  const listeners = [
    [EVENTS.SET_PLAYING, run((p) => engine.onSetPlaying(p))],
    [EVENTS.SET_PLAYBACK, run((p) => engine.onPlayback(p))],
    [EVENTS.HR_SAMPLE, run((p) => engine.onHrSample(p))],
    [EVENTS.SET_BOUNDARY, run((p) => engine.onBoundary(p))],
    [EVENTS.SET_ENDED, run((p) => engine.onSetEnded(p))],
    [EVENTS.LINE_SHIFT, run((p) => engine.onLineShift(p))],
  ];
  for (const [event, l] of listeners) setBus.on(event, l);

  return {
    detach() { for (const [event, l] of listeners) setBus.off(event, l); },
    async idle() {
      await ready;
      while (chains.size) {
        await Promise.all([...chains.values()]);
      }
    },
  };
}

module.exports = { attachToSetBus };
