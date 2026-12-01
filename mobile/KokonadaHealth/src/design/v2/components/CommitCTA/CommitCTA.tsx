// CommitCTA (F10 group A): Button variant "commit", the only tinted control (R3; DEC-174, DSN-018). It draws
// DEC-174's machine (ctaState.ts) at the present moment: the opacity and the branded PlacementTint. While a ramp
// runs it re-renders once per frame, and at rest it asks for no frame (zero frame work).
//
// No disabled state (R9, L9): while the machine says it may not be pressed (hidden, or hiding) it is out of touch
// and out of TalkBack, and the Well says why. A press commits only when the machine allows it at that moment, and
// P2's busy latch (after a commit) ignores presses and reports busy, with no visual change. The pill is ui.cta in the
// script the caller names (UI-341), on a minimum of cta.height at cta.radius (radius.pill, so it stays a pill at every
// font scale, UI-337), as wide as its column, the label centred and never capped (R6, QA-013). A press scales it
// to cta.pressScale over motion.press with no colour change, and not at all under reduced motion. No elevation, no
// keyline in Abyss (cta.keyline 0), no spinner (R5, R9). Haptics are the page's (P2's commit only, L12).

import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text } from 'react-native';
import { modeFor } from '../../field/fieldDriver.ts';
import { admittedLive, emptyLedger, ledgerConfig, mountedLive, needsFrames, reconcile, stillLive, type Ledger, type Tap } from '../../field/placementLedger.ts';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens, type Tokens } from '../../tokens/useTokens.ts';
import { fontFace } from '../../typeface/faces.ts';
import { ctaInitial, ctaReduce, ctaState, type CtaMachine, type CtaMode, type CtaPaint, type CtaPlacement } from './ctaState.ts';

/** The scripts the label is set for: the keys of ui.cta (LEDGER §5.4). */
export type CtaScript = keyof Tokens['base']['type']['ui']['cta'];

export interface CommitCTAProps {
  /** DEC-174's machine, owned by the page (useCtaMachine). */
  readonly machine: CtaMachine;
  /** The label, resolved (onboarding.continue, onboarding.begin, session.commit). */
  readonly label: string;
  /** The script the label is set in, for its metrics (UI-341): the caller's, as for the Well, never read from the letters. */
  readonly script: CtaScript;
  readonly onCommit: () => void;
  readonly tier: MotionTier;
  /** P2's latch after a commit: presses ignored, TalkBack hears busy, nothing looks different. */
  readonly busy?: boolean;
}

const now = () => performance.now();

export function CommitCTA({ machine, label, script, onCommit, tier, busy = false }: CommitCTAProps) {
  const { id, face, base, direction } = useTokens();
  const paint: CtaPaint = { id, face };
  const view = ctaState(machine, now(), paint);

  // One frame at a time while a ramp runs; none at rest.
  const [, frame] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!view.animating) return undefined;
    const handle = requestAnimationFrame(() => frame());
    return () => cancelAnimationFrame(handle);
  });

  const [scale] = useState(() => new Animated.Value(1));
  const press = (toValue: number) => {
    if (tier === 'still') return;
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration: base.motion.press.duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };
  const onPress = () => {
    if (!busy && ctaState(machine, now(), paint).pressable) onCommit();
  };

  const type = base.type.ui.cta[script];
  return (
    <Animated.View
      testID="cta.root"
      pointerEvents={view.pressable ? 'auto' : 'none'}
      importantForAccessibility={view.accessible ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!view.accessible}
      style={[styles.root, { opacity: view.opacity, transform: [{ scale }] }]}
    >
      <Pressable
        testID="hero.cta"
        accessible={view.accessible}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={busy ? { busy: true } : undefined}
        onPress={onPress}
        onPressIn={() => press(direction.cta.pressScale)}
        onPressOut={() => press(1)}
        style={[
          styles.pill,
          { minHeight: base.cta.height, borderRadius: base.cta.radius, paddingHorizontal: base.spacing['7'], paddingVertical: base.spacing['5'], backgroundColor: view.tint?.fill },
        ]}
      >
        <Text
          testID="hero.cta.label"
          style={[styles.label, { color: view.tint?.label, ...fontFace(base.type.face.ui, type.weight), fontSize: type.size, lineHeight: type.lineHeight, letterSpacing: type.tracking * type.size }]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * The page's DEC-174 machine: the store's tap count and the field's admitted starts, stamped on the JS clock. It starts
 * from what a FieldView mounted with the same taps shows (mountedLive: shown and settled, under the ids the field's
 * fresh ledger gives them). A new direction or face is a remount of FieldView with a fresh ledger (F8), so the machine
 * starts again from mountedLive of the taps at that moment, in the render that sees the change, so no frame shows the
 * old one. `start` takes onStart's shape and keeps its identity, so a page binds `onStart={cta.start}` directly.
 *
 * The store's count is read from `taps` in the render that carries it (C-P2-5, RA-58b), never only from an effect: a
 * FieldView drawing its fallback runs its ledger on JS in its own effect, which React runs before the page's, so a
 * first placement's start reached a machine that still counted 0 taps and was dropped. `store` stays for a caller
 * that tells the count itself; telling the same count again changes nothing.
 *
 * fieldOff (C-P2-5): the page mounts no FieldView, so nothing else admits a start. The hook then runs the field's own
 * ledger on JS (placementLedger's reconcile, as FieldView's fallback runs it): one step at each change of the taps or
 * the tier, then one per animation frame only while the ledger needs frames, none at rest. Its starts keep the field's
 * spacing (motion.settle apart) and reach the machine as FieldView's do (admittedLive, then stillLive). Turning the
 * field off or on is a fresh ledger on either side, so the machine starts again from mountedLive, as at a remount.
 */
export function useCtaMachine(paint: CtaPaint, tier: MotionTier, taps: readonly Tap[], fieldOff = false) {
  const made = (p: CtaPaint) => ({ machine: ctaInitial(p, mountedLive(taps), taps.length, now()), id: p.id, face: p.face, fieldOff, count: taps.length });
  const [held, setHeld] = useState(() => made(paint));
  let current = held;
  if (held.id !== paint.id || held.face !== paint.face || held.fieldOff !== fieldOff) {
    current = made(paint);
    setHeld(current);
  } else if (held.count !== taps.length) {
    // A count the machine already heard (through store) changes nothing; any other is the store's event.
    const mode: CtaMode = tier === 'still' ? 'reduced' : 'settle';
    const machine = held.machine.taps === taps.length ? held.machine : ctaReduce(held.machine, { kind: 'store', taps: taps.length }, now(), mode, paint);
    current = { ...held, count: taps.length, machine };
    setHeld(current);
  }
  const context = useRef({ paint, mode: (tier === 'still' ? 'reduced' : 'settle') as CtaMode });
  context.current = { paint, mode: tier === 'still' ? 'reduced' : 'settle' };
  const store = useCallback((count: number) => {
    const t = now();
    setHeld((h) => ({ ...h, machine: ctaReduce(h.machine, { kind: 'store', taps: count }, t, context.current.mode, context.current.paint) }));
  }, []);
  const start = useCallback((_admitted: number, live: readonly CtaPlacement[]) => {
    const t = now();
    setHeld((h) => ({ ...h, machine: ctaReduce(h.machine, { kind: 'start', live }, t, context.current.mode, context.current.paint) }));
  }, []);

  // fieldOff: the field's ledger on JS, keyed like FieldView (direction and face). It lives only while the field is off:
  // a render with the field on drops it, so turning the field off again starts a fresh ledger whose first input is a
  // reset (mountedLive's ids), never a start against taps it saw before (RA-1).
  const ledgerKey = `${paint.id}|${paint.face}`;
  const ledger = useRef<{ key: string; ledger: Ledger; seq: number; taps: readonly Tap[] } | null>(null);
  if (!fieldOff) ledger.current = null;
  else if (ledger.current === null || ledger.current.key !== ledgerKey) {
    ledger.current = { key: ledgerKey, ledger: emptyLedger(ledgerConfig(paint.id, [], { radiusPx: 1, pxPerDp: 1 })), seq: 0, taps };
  }
  useEffect(() => {
    const own = ledger.current;
    if (!fieldOff || own === null) return undefined;
    if (own.taps !== taps) {
      own.taps = taps;
      own.seq += 1;
    }
    let handle: ReturnType<typeof requestAnimationFrame> | null = null;
    const step = () => {
      handle = null;
      const prev = own.ledger;
      const next = reconcile(prev, { seq: own.seq, taps: own.taps }, now(), modeFor(tier));
      own.ledger = next;
      if (next.starts > prev.starts) start(next.admitted, stillLive(admittedLive(next), own.taps));
      if (needsFrames(next)) handle = requestAnimationFrame(step);
    };
    step();
    return () => {
      if (handle !== null) cancelAnimationFrame(handle);
    };
  }, [fieldOff, taps, tier, ledgerKey, start]);

  return { machine: current.machine, store, start };
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  pill: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
