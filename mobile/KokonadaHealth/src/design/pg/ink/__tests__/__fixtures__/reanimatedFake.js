// A stateful stand-in for react-native-reanimated, for tests that count how often a derived value runs. It behaves as
// Reanimated does where a frame budget depends on it:
//   - a shared value keeps its value across renders, and every assignment wakes the derived values that read it, equal value
//     or not (Reanimated does not compare), so a new object each frame wakes them each frame;
//   - a derived value runs once while its component renders, on the JS thread, then once more on the UI thread when it is mounted
//     (useDerivedValueCommon.ts: initialUpdaterRun, then startMapper), and there again each time a shared value it read is assigned;
//   - code on the UI thread sees the runtime kind Worklets sets there (global.__RUNTIME_KIND, 2; the JS thread is 1);
//   - a frame callback runs only while active, and its first frame after (re)activation has no previous time.
// `__frame(dtMs)` plays one display frame.
const React = require('react');

const UI = 2;
/** Runs `fn` as the UI thread would. */
function onUI(fn) {
  const kind = global.__RUNTIME_KIND;
  global.__RUNTIME_KIND = UI;
  try { return fn(); } finally { global.__RUNTIME_KIND = kind; }
}

let reading = null;
const registry = new Map();
let nextId = 1;

function makeShared(initial) {
  let current = initial;
  const listeners = new Set();
  const shared = {
    _isReanimatedSharedValue: true, // what Skia's own recorder looks for before it reads a prop
    get value() { if (reading) reading.add(shared); return current; },
    set value(next) { current = next; [...listeners].forEach((l) => l()); },
    __listeners: listeners,
  };
  return shared;
}

function useSharedValue(initial) {
  const ref = React.useRef(null);
  if (ref.current === null) ref.current = makeShared(initial);
  return ref.current;
}

function useDerivedValue(fn) {
  const ref = React.useRef(null);
  if (ref.current === null) {
    const derived = makeShared(undefined);
    const self = { derived, fn, watching: new Set(), wake: () => onUI(run) };
    const run = () => {
      const seen = new Set();
      const outer = reading;
      reading = seen;
      let result;
      try { result = self.fn(); } finally { reading = outer; }
      self.watching.forEach((s) => s.__listeners.delete(self.wake));
      seen.forEach((s) => s.__listeners.add(self.wake));
      self.watching = seen;
      derived.value = result;
    };
    ref.current = self;
    run();
  }
  ref.current.fn = fn;
  React.useEffect(() => { ref.current.wake(); }, []);
  return ref.current.derived;
}

function useFrameCallback(fn, autostart = true) {
  const ref = React.useRef(null);
  if (ref.current === null) {
    const handle = {
      isActive: autostart,
      callbackId: -1,
      setActive(active) {
        const entry = registry.get(handle.callbackId);
        if (entry) { if (active && !entry.active) entry.fresh = true; entry.active = active; }
        handle.isActive = active;
      },
    };
    ref.current = handle;
  }
  React.useEffect(() => {
    const handle = ref.current;
    const id = nextId;
    nextId += 1;
    registry.set(id, { fn: (info) => ref.current.__fn(info), active: false, fresh: true });
    handle.callbackId = id;
    handle.setActive(handle.isActive);
    return () => { registry.delete(id); handle.callbackId = -1; };
  }, []);
  ref.current.__fn = fn;
  return ref.current;
}

module.exports = {
  makeShared,
  useSharedValue,
  useDerivedValue,
  useFrameCallback,
  useAnimatedStyle: (fn) => fn(),
  withTiming: (v) => v,
  withDelay: (_ms, v) => v,
  runOnJS: (fn) => fn,
  __frame(dtMs) {
    for (const entry of registry.values()) {
      if (!entry.active) continue;
      const timeSincePreviousFrame = entry.fresh ? null : dtMs;
      entry.fresh = false;
      onUI(() => entry.fn({ timestamp: 0, timeSincePreviousFrame, timeSinceFirstFrame: 0 }));
    }
  },
  __reset() { registry.clear(); },
};
