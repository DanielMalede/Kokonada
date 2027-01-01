// The Generate screen orchestration — where the HOT lane (radial wheel gesture)
// hands committed taps to the COLD store, the CTA decides between "Generate" and
// "Listen to your heart", and submit fires the right socket request. Attack #3
// targets the hot→cold handoff: rapid taps racing a submit must never swallow or
// misalign a coordinate.

import { configureStore } from '@reduxjs/toolkit';
import emotionReducer, { setActivity, setTextPrompt } from '../../../state/cold/emotionSlice';
import { createWarmStore } from '../../../state/warm/warmStore';
import { GenerateController, type SocketApi } from '../generateController';

function makeStore() { return configureStore({ reducer: { emotion: emotionReducer } }); }

function build() {
  const store = makeStore();
  const warm = createWarmStore();
  const socket: SocketApi = {
    requestPlaylist: jest.fn(() => 1),
    requestHeartPlaylist: jest.fn(() => 2),
  };
  const controller = new GenerateController({ store, warmStore: warm, socket, now: () => 0, minGapMs: 0 });
  return { store, warm, socket, controller };
}

describe('GenerateController — hot→cold commit', () => {
  it('commitTap dispatches a clamped tap into the cold store', () => {
    const { store, controller } = build();
    controller.commitTap({ x: 0.4, y: -0.3 });
    expect(store.getState().emotion.taps).toEqual([{ x: 0.4, y: -0.3 }]);
  });

  it('clamps an out-of-disc commit before it reaches the store', () => {
    const { store, controller } = build();
    controller.commitTap({ x: 3, y: 4 }); // radius 5
    const tap = store.getState().emotion.taps[0];
    expect(Math.hypot(tap.x, tap.y)).toBeCloseTo(1, 6);
  });
});

describe('GenerateController — CTA mode', () => {
  it('is disabled with no input and no heart rate', () => {
    const { controller } = build();
    expect(controller.ctaMode()).toBe('disabled');
  });

  it('offers "listen to your heart" when only a live HR is present', () => {
    const { warm, controller } = build();
    warm.getState().setLiveHr(78);
    expect(controller.ctaMode()).toBe('listen-to-heart');
  });

  it('is "generate" whenever any emotion input (a tap or a chip) exists, even with a live HR', () => {
    const { store, warm, controller } = build();
    warm.getState().setLiveHr(78);
    controller.commitTap({ x: 0.2, y: 0.2 });
    expect(controller.ctaMode()).toBe('generate');

    const b = build();
    b.store.dispatch(setActivity('running'));
    expect(b.controller.ctaMode()).toBe('generate');

    const c = build();
    c.store.dispatch(setTextPrompt('rainy')); // MB-491: typed text is no emotion input
    expect(c.controller.ctaMode()).toBe('disabled');
    void store;
  });
});

describe('GenerateController — submit', () => {
  it('generate mode requests a playlist and returns the reqId', () => {
    const { controller, socket } = build();
    controller.commitTap({ x: 0.5, y: 0.5 });
    const result = controller.submit();
    expect(socket.requestPlaylist).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ mode: 'generate', reqId: 1 });
  });

  // RA-3 (#340): the reading's monotonic stamp rides along, so a re-send judges the reading's age.
  it('heart mode requests a heart playlist with the live HR and the stamp it was read at', () => {
    const { warm, controller, socket } = build();
    warm.getState().setLiveHr(82);
    const at = warm.getState().liveHrAt;
    expect(typeof at).toBe('number');
    const result = controller.submit();
    expect(socket.requestHeartPlaylist).toHaveBeenCalledWith(82, at);
    expect(result).toEqual({ mode: 'listen-to-heart', reqId: 2 });
  });

  it('disabled mode does nothing and fires no socket request', () => {
    const { controller, socket } = build();
    expect(controller.submit()).toBeNull();
    expect(socket.requestPlaylist).not.toHaveBeenCalled();
    expect(socket.requestHeartPlaylist).not.toHaveBeenCalled();
  });
});

describe('GenerateController — live-tuned (Part 2b: Live mode yields the manual CTA)', () => {
  function buildLive(isLiveMode: () => boolean) {
    const store = makeStore();
    const warm = createWarmStore();
    const socket: SocketApi = {
      requestPlaylist: jest.fn(() => 1),
      requestHeartPlaylist: jest.fn(() => 2),
    };
    const controller = new GenerateController({ store, warmStore: warm, socket, isLiveMode });
    return { store, warm, socket, controller };
  }

  it('ctaMode is "live-tuned" when Live mode is on, even with emotion input present', () => {
    const { store, controller } = buildLive(() => true);
    store.dispatch(setActivity('running')); // manual input exists, but Live mode owns the queue
    expect(controller.ctaMode()).toBe('live-tuned');
  });

  it('ctaMode falls back to the normal manual states when Live mode is off', () => {
    const { store, controller } = buildLive(() => false);
    store.dispatch(setActivity('running'));
    expect(controller.ctaMode()).toBe('generate');
  });

  it('submit in live-tuned mode does nothing and fires NO socket request (both cannot drive the queue)', () => {
    const { store, warm, socket, controller } = buildLive(() => true);
    warm.getState().setLiveHr(80);
    store.dispatch(setActivity('running'));
    expect(controller.submit()).toBeNull();
    expect(socket.requestPlaylist).not.toHaveBeenCalled();
    expect(socket.requestHeartPlaylist).not.toHaveBeenCalled();
  });
});

describe('GenerateController — undo / clear passthroughs (§5, zero new socket traffic)', () => {
  it('undoTap removes the most-recent committed tap from the cold store', () => {
    const { store, controller } = build();
    controller.commitTap({ x: 0.2, y: 0.2 });
    controller.commitTap({ x: 0.5, y: -0.3 });
    controller.undoTap();
    expect(store.getState().emotion.taps).toEqual([{ x: 0.2, y: 0.2 }]);
  });

  it('clearTaps empties the taps but preserves the activity + prompt (not resetEmotion)', () => {
    const { store, controller } = build();
    store.dispatch(setActivity('running'));
    store.dispatch(setTextPrompt('rainy'));
    controller.commitTap({ x: 0.4, y: 0.4 });
    controller.clearTaps();
    expect(store.getState().emotion.taps).toEqual([]);
    expect(store.getState().emotion.activity).toBe('running');
    expect(store.getState().emotion.textPrompt).toBe('rainy');
  });

  it('undo / clear fire NO socket request — they touch local state only', () => {
    const { controller, socket } = build();
    controller.commitTap({ x: 0.4, y: 0.4 });
    controller.undoTap();
    controller.clearTaps();
    expect(socket.requestPlaylist).not.toHaveBeenCalled();
    expect(socket.requestHeartPlaylist).not.toHaveBeenCalled();
  });

  it('typed text alone never enables GENERATE: it affects nothing, so it is not an intent (MB-491)', () => {
    const { store, controller, socket } = build();
    store.dispatch(setTextPrompt('rainy sunday'));
    expect(controller.ctaMode()).toBe('disabled');
    expect(controller.submit()).toBeNull();
    expect(socket.requestPlaylist).not.toHaveBeenCalled();
    controller.commitTap({ x: 0.4, y: 0.4 });
    expect(controller.ctaMode()).toBe('generate');
  });

  it('ctaMode reflects the reduced input — clearTaps of the only input returns to disabled', () => {
    const { controller } = build();
    controller.commitTap({ x: 0.4, y: 0.4 });
    expect(controller.ctaMode()).toBe('generate');
    controller.clearTaps();
    expect(controller.ctaMode()).toBe('disabled');
  });
});

describe('GenerateController — hot→cold race (attack #3)', () => {
  it('a burst of rapid taps racing a submit swallows NO coordinate and misaligns none', () => {
    const { store, controller } = build();
    // 10 distinct in-disc taps fired as fast as gesture-ends can arrive
    const pts = Array.from({ length: 10 }, (_, i) => ({ x: (i - 5) / 10, y: (5 - i) / 10 }));
    pts.forEach((p) => controller.commitTap(p));

    // the store holds exactly the last 3, in order, byte-for-byte
    expect(store.getState().emotion.taps).toEqual(pts.slice(-3));

    // submit fires immediately after the last commit — payload reflects those taps
    const result = controller.submit();
    expect(result?.mode).toBe('generate');
    expect(store.getState().emotion.taps).toEqual(pts.slice(-3)); // unchanged by submit
  });

  it('a tap committed AFTER submit is not lost — it lands in the store for the next request', () => {
    const { store, controller } = build();
    controller.commitTap({ x: 0.1, y: 0.1 });
    controller.submit();
    controller.commitTap({ x: 0.9, y: 0 }); // late gesture-end after submit fired
    expect(store.getState().emotion.taps).toEqual([{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0 }]);
  });
});
