// Dialog / Confirm (F10 group B; P5 §0.4, RA-99, RA-135, RA-150; CMP-078; P6 §5 and §7, P9 §5): a decision over the page,
// for a disclosure (Continue / Not now), a disconnect, a withdrawal or a deletion.
//
//   · Its own window: hosted in a transparent React Native Modal (no animation of its own, under the status and navigation
//     bars), as #329's Sheet. On Android that is a separate window, so TalkBack's swipe order stays inside the Dialog and
//     never reaches the page beneath. Nothing here is iOS-only (accessibilityViewIsModal is not relied on).
//   · Scrim: color.scrim (the ground at α0.72). Surface: surface1, a 1 dp line.control keyline (topBar.hairline, the
//     reader's 1 dp, until a dialog hairline token lands, UI-511), dialog.radius (radius.l), spacing.7 padding, the
//     column's width (≤ content.maxWidth) inside the gutter, centred between the insets.
//   · Maximum height: the window minus the insets minus spacing.10 (48). The title (ui.title, start, a header) and the
//     actions are pinned; the body (ui.body, text.primary, paragraphGap between paragraphs) scrolls between them, its
//     scrollbar always shown (persistentScrollbar), with a 1 dp line.control line under the title while it is scrolled.
//     So at font 2.0, on 320 dp and on a landscape phone, both actions stay on screen and in the accessibility tree.
//   · Actions stacked, full width: the confirm on top (ink, at least cta.height), spacing.3, the way out (text, at least
//     target.min). A destructive confirm (destructive) carries the erase glyph at icon.s before its label, in the label's
//     onInk colour: never red (R4), hidden from TalkBack. Back and a tap on the scrim are the way out: they never confirm and never count as consent (CMP-078).
//   · Open guard (RA-135, RA-150): until the open fade ends plus DIALOG_GUARD_MS, both actions and the scrim ignore
//     presses, so the press that opened a Dialog can never confirm it. One decision per open: once an action, back or the
//     scrim has run, nothing else runs until the next open, so a confirm runs at most once.
//   · Tap-through guard: when visible goes false the layer is inert at once (no touch, out of the accessibility tree); after
//     the close fade the window stays up, inert, for DIALOG_GUARD_MS, so the screen beneath takes no tap; then it closes
//     and onClosed fires once, after the commit that removed the window: the page returns focus to its opener there. An
//     interrupted close (a reopen) never fires it.
//   · Focus waits for the window (#329's RA-12): the title takes TalkBack's focus when Android has shown the Modal (its
//     onShow), and again when the Dialog is reopened while the window is still up. Order: title, body, actions.
//   · Back is only asked of a visible Dialog (#329's RA-14): once closing, the back request does nothing.
//   · Busy (P5 §0.4, P9 §5 "deleting"): the body and the actions give way to the caller's ProgressText line in place; no
//     buttons, and back and the scrim are ignored. "In place" (D352-3): the panel holds the height it last had while not
//     busy (its minHeight while busy), so the centred panel neither shrinks nor moves its title; the hold ends with busy. The bound is the page's (P5 §0.7). When the busy line clears (the
//     request failed and the page shows the actions again) the Dialog takes one decision again (RA-1), after the same
//     DIALOG_GUARD_MS guard an open has (RA-11). The page's contract: a decision that succeeds clears busy in the same
//     render that sets visible to false, or keeps busy until then; it never shows the actions of a finished decision.
//   · It fades in and out over motion.respond, or motion.fadeReduced at the still tier, on the native driver, with no
//     scale (P6 §6). No haptic. It mirrors with the page. Every word is the caller's.

import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import type { MotionTier } from '../../motion/useMotionPolicy.ts';
import { useTokens } from '../../tokens/useTokens.ts';
import { FocusRing, useFocused } from '../Button/FocusRing.tsx';
import { Icon, type IconName } from '../Icon/Icon.tsx';
import { readerSpace } from '../LegalReader/readerSpace.ts';
import { ProgressText } from '../ProgressText/ProgressText.tsx';
import { textStyle, type TextScript } from '../Text/Text.tsx';

/** The open and the tap-through guard (P5 §0.4: "the close guard's constant"), after the fade: a named constant, DEC-087 style. */
export const DIALOG_GUARD_MS = 300;

export interface DialogAction {
  readonly label: string;
  readonly onPress: () => void;
  readonly hint?: string;
}

export interface DialogProps {
  readonly visible: boolean;
  readonly title: string;
  /** The body's paragraphs, in order (P9's age Dialog: its lead, then the delete confirm's body). */
  readonly body: readonly string[];
  /** The confirming action (Button ink). */
  readonly confirm: DialogAction;
  /** The way out (Button text). Back and the scrim call it. */
  readonly dismiss: DialogAction;
  /** A destructive confirm (a disconnect, a withdrawal, a deletion): the erase glyph on the confirming action. */
  readonly destructive?: boolean;
  /** While set, the ProgressText line shown in place of the body and the actions. */
  readonly busy?: string;
  /** Once, after a finished close has removed the window: where the page returns focus to the opener. */
  readonly onClosed?: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  /** The top system inset, measured by the composition root (0 when absent). */
  readonly topInset?: number;
  /** The bottom system inset, measured by the composition root (0 when absent). */
  readonly bottomInset?: number;
  readonly testID?: string;
}

export function Dialog({ visible, title, body, confirm, dismiss, destructive = false, busy, onClosed, script, tier, topInset = 0, bottomInset = 0, testID = 'dialog' }: DialogProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [shown, setShown] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  // D352-3: the panel's height as last laid out while not busy, held as its minHeight while busy.
  const [restHeight, setRestHeight] = useState<number | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  // A reopen while the window is still up: its onShow will not fire again, so focus is asked for here (in the render that
  // opens it, so the first commit already carries it).
  const [was, setWas] = useState(visible);
  if (visible !== was) {
    setWas(visible);
    if (visible && mounted && shown) setFocusTick((n) => n + 1);
  }
  const armed = useRef(false);
  const decided = useRef(false);
  // RA-1 (#342's audit): a busy line that clears (the request failed, so the page shows the actions again) frees the
  // decision. RA-11 (its delta re-audit): the returning actions are guarded as an open is, so a tap already in motion never
  // lands on a reappearing confirm: the guard closes in the render that clears busy, and reopens DIALOG_GUARD_MS later.
  const [wasBusy, setWasBusy] = useState(busy !== undefined);
  const rearm = useRef(false);
  if ((busy !== undefined) !== wasBusy) {
    setWasBusy(busy !== undefined);
    if (busy === undefined) {
      decided.current = false;
      armed.current = false;
      rearm.current = true;
    }
  }
  const ended = useRef(false);
  const titleNode = useRef<React.ComponentRef<typeof Text>>(null);
  const closed = useRef(onClosed);
  closed.current = onClosed;

  // Whether this open's fade and its guard have run (RA-13): until then arming is the open fade's alone.
  const opened = useRef(false);
  useEffect(() => {
    if (!visible) return;
    armed.current = false;
    decided.current = false;
    opened.current = false;
  }, [visible]);

  // RA-11: re-arm DIALOG_GUARD_MS after a busy line cleared; a close or a reopen drops the pending re-arm (the open fade
  // arms a reopened Dialog itself). RA-13 (the second delta re-audit): a busy line cleared during the open fade never arms
  // the actions early; the re-arm arms only once the open fade's guard has run, and otherwise leaves arming to it.
  const busyNow = busy !== undefined;
  useEffect(() => {
    if (!visible) {
      rearm.current = false;
      return;
    }
    if (busyNow || !rearm.current) return;
    const guard = setTimeout(() => {
      rearm.current = false;
      if (opened.current) armed.current = true;
    }, DIALOG_GUARD_MS);
    return () => clearTimeout(guard);
  }, [busyNow, visible]);

  useEffect(() => {
    if (visible) setMounted(true);
    const fade = tier === 'still' ? base.motion.fadeReduced : base.motion.respond;
    const [x1, y1, x2, y2] = fade.easing;
    let guard: ReturnType<typeof setTimeout> | null = null;
    const run = Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: fade.duration, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: true });
    run.start(({ finished }) => {
      if (!finished) return;
      guard = setTimeout(() => {
        guard = null;
        if (visible) {
          opened.current = true;
          armed.current = true;
          return;
        }
        ended.current = true;
        setShown(false);
        setMounted(false);
      }, DIALOG_GUARD_MS);
    });
    return () => {
      run.stop();
      if (guard !== null) clearTimeout(guard);
    };
  }, [visible, tier, base.motion, opacity]);

  // After the commit that removed the window, once per finished close.
  useEffect(() => {
    if (mounted || !ended.current) return;
    ended.current = false;
    closed.current?.();
  }, [mounted]);

  useEffect(() => {
    if (focusTick === 0 || titleNode.current === null) return;
    AccessibilityInfo.sendAccessibilityEvent(titleNode.current as never, 'focus');
  }, [focusTick]);

  if (!mounted && !visible) return null;

  const isBusy = busy !== undefined;
  const decide = (action: DialogAction) => {
    if (!visible || isBusy || !armed.current || decided.current) return;
    decided.current = true;
    action.onPress();
  };
  const back = () => {
    if (!visible || isBusy || decided.current) return;
    decided.current = true;
    dismiss.onPress();
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setScrolled(e.nativeEvent.contentOffset.y > 0);
  const onPanelLayout = (e: LayoutChangeEvent) => {
    if (isBusy) return;
    const h = e.nativeEvent.layout.height;
    setRestHeight((prev) => (prev === h ? prev : h));
  };
  const space = readerSpace(tokens);
  const hairline = base.topBar.hairline;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={() => {
        setShown(true);
        if (visible) setFocusTick((n) => n + 1);
      }}
      onRequestClose={back}
    >
      <Animated.View
        testID={testID}
        pointerEvents={visible ? 'auto' : 'none'}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
        style={[StyleSheet.absoluteFill, styles.layer, { paddingTop: topInset, paddingBottom: bottomInset, paddingHorizontal: direction.layout.gutter, opacity }]}
      >
        <Pressable testID={`${testID}.scrimTouch`} accessible={false} importantForAccessibility="no" onPress={() => decide(dismiss)} style={StyleSheet.absoluteFill}>
          <View testID={`${testID}.scrim`} style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim.hex, opacity: color.scrim.alpha }]} />
        </Pressable>
        <View
          testID={`${testID}.panel`}
          onLayout={onPanelLayout}
          style={[
            styles.panel,
            {
              maxWidth: base.content.maxWidth,
              maxHeight: height - topInset - bottomInset - base.spacing['10'],
              backgroundColor: color.surface1.hex,
              borderWidth: hairline,
              borderColor: color.line.control.hex,
              borderRadius: direction.dialog.radius,
              padding: base.spacing['7'],
            },
            isBusy && restHeight !== null ? { minHeight: restHeight } : undefined,
          ]}
        >
          <Text ref={titleNode} testID={`${testID}.title`} accessibilityRole="header" style={[styles.start, textStyle(tokens, 'title', script, 'primary')]}>
            {title}
          </Text>
          <View
            testID={`${testID}.titleLine`}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{ marginTop: base.spacing['3'], height: hairline, backgroundColor: scrolled ? color.line.control.hex : 'transparent' }}
          />
          {isBusy ? (
            <View testID={`${testID}.busy`} style={{ marginTop: base.spacing['5'] }}>
              <ProgressText label={busy} script={script} tier={tier} align="start" testID={`${testID}.busy.text`} />
            </View>
          ) : (
            <>
              <ScrollView
                testID={`${testID}.body`}
                persistentScrollbar
                onScroll={onScroll}
                scrollEventThrottle={16}
                style={styles.body}
                // D352-2: the always-on scrollbar draws on the end edge; the body keeps a spacing.3 gutter there.
                contentContainerStyle={{ paddingEnd: base.spacing['3'] }}
              >
                {body.map((paragraph, i) => (
                  <Text
                    key={i}
                    testID={`${testID}.body.paragraph`}
                    style={[styles.start, textStyle(tokens, 'body', script, 'primary'), i > 0 ? { marginTop: space.paragraphGap } : undefined]}
                  >
                    {paragraph}
                  </Text>
                ))}
              </ScrollView>
              <View testID={`${testID}.actions`} style={[styles.stack, { gap: base.spacing['3'], marginTop: base.spacing['7'] }]}>
                <Action action={confirm} kind="ink" glyph={destructive ? 'erase' : undefined} onPress={() => decide(confirm)} script={script} tier={tier} testID={`${testID}.confirm`} />
                <Action action={dismiss} kind="text" onPress={() => decide(dismiss)} script={script} tier={tier} testID={`${testID}.dismiss`} />
              </View>
            </>
          )}
        </View>
      </Animated.View>
    </Modal>
  );
}

interface ActionProps {
  readonly action: DialogAction;
  readonly kind: 'ink' | 'text';
  /** A glyph before the label, in the label's colour. */
  readonly glyph?: IconName;
  readonly onPress: () => void;
  readonly script: TextScript;
  readonly tier: MotionTier;
  readonly testID: string;
}

/** One of the Dialog's two actions, full width: Button's ink or text look (P5 §0.4), in the column. */
function Action({ action, kind, glyph, onPress, script, tier, testID }: ActionProps) {
  const tokens = useTokens();
  const { base, direction, color } = tokens;
  const { focused, onFocus, onBlur } = useFocused();
  const [scale] = useState(() => new Animated.Value(1));
  const press = (toValue: number) => {
    if (tier === 'still') return;
    const e = base.motion.press.easing;
    Animated.timing(scale, { toValue, duration: base.motion.press.duration, easing: Easing.bezier(e[0], e[1], e[2], e[3]), useNativeDriver: true }).start();
  };
  const ink = kind === 'ink';
  const shape = ink
    ? { minHeight: base.cta.height, borderRadius: base.cta.radius, paddingHorizontal: base.spacing['7'], paddingVertical: base.spacing['5'], backgroundColor: color.text.primary.hex }
    : { minHeight: base.target.min, borderRadius: direction.radius.xs, paddingHorizontal: base.spacing['3'] };
  return (
    <Animated.View style={[styles.wide, { transform: [{ scale }] }]}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={() => press(direction.cta.pressScale)}
        onPressOut={() => press(1)}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        accessibilityHint={action.hint}
        style={[styles.wide, styles.centre, shape]}
      >
        <View testID={`${testID}.content`} style={[styles.content, { gap: base.spacing['3'] }]}>
          {glyph !== undefined && (
            <View testID={`${testID}.glyph`} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Icon name={glyph} size="s" tone={ink ? 'onInk' : 'primary'} testID={`${testID}.glyph.icon`} />
            </View>
          )}
          <Text testID={`${testID}.label`} style={[styles.label, styles.shrink, textStyle(tokens, ink ? 'cta' : 'body', script, ink ? 'onInk' : 'primary')]}>
            {action.label}
          </Text>
        </View>
        <FocusRing visible={focused} radius={shape.borderRadius} testID={`${testID}.focusRing`} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { justifyContent: 'center', alignItems: 'center' },
  panel: { width: '100%', flexShrink: 1 },
  body: { flexGrow: 0, flexShrink: 1 },
  stack: { flexDirection: 'column' },
  wide: { alignSelf: 'stretch' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
  content: { flexDirection: 'row', alignItems: 'center' },
  shrink: { flexShrink: 1 },
  // React Native lays 'left' at the paragraph's start, the right under RTL (as the LegalReader).
  start: { textAlign: 'left' },
});
