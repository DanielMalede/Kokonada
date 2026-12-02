import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { EXTENSIONS } from '../../../tokens/tokens.extensions.generated.ts';
import { BASE, type DirectionId } from '../../../tokens/tokens.generated.ts';
import type { FieldStatics } from '../../../field/fieldFrame.ts';
import { staticsFor } from '../../../field/statics.ts';
import type { MotionTier } from '../../../motion/useMotionPolicy.ts';
import type { Tap } from '../../../field/placementLedger.ts';

// C-P2-5 (P2 charter §2; DEC-174's clarification, RA-58, RA-58b): the CTA is pressable within one show ramp of a
// placement in every field state the page can be in, from an empty store and from a restored one (process death, a
// remount). E6 over {full, low, still, fallback, fieldOff, a mid-life switch to the fallback} × {empty, restored}.
//
// Each case mounts the real parts a page composes: FieldView (its UI-thread ledger, and the same ledger on JS once the
// fallback draws), useCtaMachine and CommitCTA, wired as P2 wires them (onStart={cta.start}, the store's count through
// cta.store). Only the platform is faked: Reanimated's frame loop (stateful: SharedValues persist and every crossing to JS
// runs), Skia (draws nothing) and the shader effect. In fieldOff the page mounts no FieldView, so nothing but the hook's
// own JS ledger can admit a start: before C-P2-5 a placement there never showed the CTA.
//
//   restored: the store holds taps at the mount: shown, settled and pressable on the first render, before any frame;
//             a further placement keeps it pressable;
//   empty:    a first placement shows it at its first admitted start and has it fully shown by that start plus one
//             show ramp (motion.settle, or motion.fadeReduced at the still tier), and a press then commits.
// The mid-life switch: the field draws, then its builder throws on a frame (the fault FieldView meets in the field), the
// fallback takes over with the same ledger, and the next placement still shows the CTA within one show ramp.

const ui = { timestamp: 0 };
jest.mock('react-native-reanimated', () => {
  const { useEffect: useEff, useRef } = require('react');
  const registry = new Map<number, { fn: (info: unknown) => void; active: boolean }>();
  let nextId = 1;
  return {
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null as null | { value: unknown });
      if (ref.current === null) ref.current = { value: initial };
      return ref.current;
    },
    useDerivedValue: (fn: () => unknown) => ({ get value() { return fn(); } }),
    runOnJS: (fn: (...args: unknown[]) => void) => (...args: unknown[]) => fn(...args),
    useFrameCallback: (fn: (info: unknown) => void, autostart = true) => {
      const ref = useRef(null as null | { isActive: boolean; callbackId: number; setActive: (a: boolean) => void });
      if (ref.current === null) {
        const handle = {
          isActive: autostart,
          callbackId: -1,
          setActive(a: boolean) {
            const entry = registry.get(handle.callbackId);
            if (entry) entry.active = a;
            handle.isActive = a;
          },
        };
        ref.current = handle;
      }
      useEff(() => {
        const handle = ref.current!;
        const id = nextId;
        nextId += 1;
        registry.set(id, { fn, active: false });
        handle.callbackId = id;
        handle.setActive(handle.isActive);
        return () => { registry.delete(id); handle.callbackId = -1; };
      }, [fn, autostart]);
      return ref.current;
    },
    __frame: (dt: number) => {
      ui.timestamp += dt;
      for (const entry of [...registry.values()]) if (entry.active) entry.fn({ timestamp: ui.timestamp, timeSincePreviousFrame: dt, timeSinceFirstFrame: 0 });
    },
  };
});
const reanimated = require('react-native-reanimated') as { __frame(dt: number): void };

jest.mock('@shopify/react-native-skia', () => {
  const inert: unknown = new Proxy(function stub() {}, { get: () => inert, apply: () => inert });
  return {
    Canvas: ({ children }: { children?: React.ReactNode }) => children ?? null,
    Image: () => null,
    Picture: () => null,
    FilterMode: { Nearest: 0, Linear: 1 },
    MipmapMode: { None: 0, Nearest: 1, Linear: 2 },
    ClipOp: { Difference: 0, Intersect: 1 },
    TileMode: { Clamp: 0, Repeat: 1, Mirror: 2, Decal: 3 },
    Skia: inert,
  };
});

// The effect: ready, or the fallback effect.ts gives when the shader cannot draw (the 'fallback' state from the mount).
const effectState: { status: 'ready' | 'fallback' } = { status: 'ready' };
jest.mock('../../../field/effect.ts', () => ({
  fieldEffect: () => (effectState.status === 'ready'
    ? { status: 'ready', effect: { name: 'effect' }, blueNoise: {}, blueNoiseShader: { name: 'noise' } }
    : { status: 'fallback', reason: 'the field shader did not compile' }),
}));

// The real builder, which a mid-life case makes throw from a chosen frame on (the fault the field meets on a device).
const builder = { throwing: false };
jest.mock('../../../field/fieldFrame.ts', () => {
  const actual = jest.requireActual('../../../field/fieldFrame.ts');
  return {
    ...actual,
    buildFieldFrame: (...args: unknown[]) => {
      if (builder.throwing) throw new Error('planted: the frame could not be built');
      return actual.buildFieldFrame(...args);
    },
  };
});

import { DirectionProvider } from '../../../tokens/DirectionProvider.tsx';
import { FieldFallback } from '../../../field/FieldFallback.tsx';
import { FieldView } from '../../../field/FieldView.tsx';
import { CommitCTA, useCtaMachine } from '../CommitCTA.tsx';
import type { CtaPaint } from '../ctaState.ts';

jest.useFakeTimers();
afterAll(() => jest.useRealTimers());

const ID = 'abyss' as DirectionId;
const STATICS: FieldStatics = staticsFor(ID, EXTENSIONS as never);
const PAINT: CtaPaint = { id: ID, face: 'dark' };
const J: Tap = { x: 0.6, y: 0.6 };
const R: Tap = { x: -0.6, y: -0.6 };
const C: Tap = { x: 0.6, y: -0.6 };
const FRAME = 16;
const clock = { t: { value: 3000 } };

type FieldState = 'full' | 'low' | 'still' | 'fallback' | 'fieldOff' | 'midFallback';
const STATES: readonly FieldState[] = ['full', 'low', 'still', 'fallback', 'fieldOff', 'midFallback'];
const tierOf = (s: FieldState): MotionTier => (s === 'low' ? 'low' : s === 'still' ? 'still' : 'full');
const showRamp = (tier: MotionTier) => (tier === 'still' ? BASE.motion.fadeReduced.duration : BASE.motion.settle.duration);

interface PageProps {
  readonly state: FieldState;
  readonly taps: readonly Tap[];
  readonly onCommit: () => void;
}

/** What P2 composes: the field (unless it is off), DEC-174's machine with the field's starts and the store's count, the CTA. */
function Page({ state, taps, onCommit }: PageProps) {
  const tier = tierOf(state);
  const fieldOff = state === 'fieldOff';
  const cta = useCtaMachine(PAINT, tier, taps, fieldOff);
  const { store } = cta;
  useEffect(() => store(taps.length), [store, taps]);
  return (
    <DirectionProvider direction={ID} face={PAINT.face}>
      {fieldOff ? null : (
        <FieldView
          direction={ID}
          face={PAINT.face}
          scene="session"
          statics={STATICS}
          taps={taps}
          layout={{ width: 360, height: 640, centre: [180, 300], radius: 160, fontScale: 1 }}
          pxPerDp={2.625}
          tier={tier}
          stress={0}
          confidence={1}
          genesis={false}
          clock={clock as never}
          onStart={cta.start}
        />
      )}
      <CommitCTA machine={cta.machine} label="Play" script="latin" onCommit={onCommit} tier={tier} />
    </DirectionProvider>
  );
}

const mounts: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  for (const m of mounts.splice(0)) act(() => m.unmount());
  builder.throwing = false;
  effectState.status = 'ready';
});

function mountPage(state: FieldState, taps: readonly Tap[]) {
  const onCommit = jest.fn();
  if (state === 'fallback') effectState.status = 'fallback';
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<Page state={state} taps={taps} onCommit={onCommit} />);
  });
  mounts.push(r);
  const place = (next: readonly Tap[]) => act(() => r.update(<Page state={state} taps={next} onCommit={onCommit} />));
  const frame = () => act(() => {
    jest.advanceTimersByTime(FRAME);
    reanimated.__frame(FRAME);
  });
  const root = () => r.root.findByProps({ testID: 'cta.root' });
  const cta = () => {
    const style = StyleSheet.flatten(root().props.style);
    return { opacity: style.opacity as number, pressable: root().props.pointerEvents === 'auto', accessible: r.root.findByProps({ testID: 'hero.cta' }).props.accessible as boolean };
  };
  const press = () => act(() => r.root.findByProps({ testID: 'hero.cta' }).props.onPress());
  const fallbackDrawn = () => r.root.findAllByType(FieldFallback).length === 1;
  return { onCommit, place, frame, cta, press, fallbackDrawn };
}

/** Frames until the CTA is first pressable after a placement (at most `limit`), then until one show ramp has passed. */
function showsWithinOneRamp(page: ReturnType<typeof mountPage>, tier: MotionTier) {
  let framesToPressable = -1;
  for (let i = 1; i <= 4 && framesToPressable < 0; i++) {
    page.frame();
    if (page.cta().pressable) framesToPressable = i;
  }
  const ramp = showRamp(tier);
  for (let elapsed = 0; elapsed < ramp; elapsed += FRAME) page.frame();
  return { framesToPressable, ...page.cta() };
}

describe('C-P2-5: the CTA is pressable within one show ramp in every field state (E6 × {empty, restored})', () => {
  it.each(STATES)('%s, restored: shown, settled and pressable at the mount, before any frame; a press commits; a new placement keeps it', (state) => {
    const tier = tierOf(state);
    const page = mountPage(state, [J, R]);
    expect(page.cta()).toEqual({ opacity: 1, pressable: true, accessible: true });
    page.press();
    expect(page.onCommit).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 3; i++) page.frame();
    if (state === 'midFallback') {
      builder.throwing = true;
      page.frame();
      expect(page.fallbackDrawn()).toBe(true);
    }
    page.place([J, R, C]);
    const after = showsWithinOneRamp(page, tier);
    expect(after).toEqual({ framesToPressable: 1, opacity: 1, pressable: true, accessible: true });
    page.press();
    expect(page.onCommit).toHaveBeenCalledTimes(2);
  });

  it.each(STATES)('%s, empty: hidden until a placement; its first admitted start shows it, fully by one show ramp, and a press commits', (state) => {
    const tier = tierOf(state);
    const page = mountPage(state, []);
    expect(page.cta()).toEqual({ opacity: 0, pressable: false, accessible: false });
    for (let i = 0; i < 3; i++) page.frame();
    if (state === 'midFallback') {
      builder.throwing = true;
      page.frame();
      expect(page.fallbackDrawn()).toBe(true);
    }
    if (state === 'fallback') expect(page.fallbackDrawn()).toBe(true);
    page.press();
    expect(page.onCommit).not.toHaveBeenCalled();
    page.place([J]);
    const after = showsWithinOneRamp(page, tier);
    expect(after).toEqual({ framesToPressable: 1, opacity: 1, pressable: true, accessible: true });
    page.press();
    expect(page.onCommit).toHaveBeenCalledTimes(1);
  });

  it('fieldOff: starts stay at least motion.settle apart, as the field’s ledger keeps them (the JS ledger, not a shortcut)', () => {
    const page = mountPage('fieldOff', []);
    page.place([J]);
    page.frame();
    expect(page.cta().pressable).toBe(true);
    page.place([]);
    page.frame();
    expect(page.cta().pressable).toBe(false);
    page.place([C]);
    // The hide latches until the next admitted start, and that start waits for motion.settle after the last one.
    let frames = 1;
    page.frame();
    while (!page.cta().pressable && frames < 100) {
      page.frame();
      frames += 1;
    }
    expect(frames * FRAME).toBeGreaterThanOrEqual(BASE.motion.settle.duration - 2 * FRAME);
    expect(frames * FRAME).toBeLessThanOrEqual(BASE.motion.settle.duration + 2 * FRAME);
  });
});
