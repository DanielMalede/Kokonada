// P10 · Onboarding (B1 P10 charter; spec.md v4): three calm steps on the real plate. Reached only with an active session
// and the account's onboarding unseen; Begin and Skip mark it seen through the flags port (DEC-195 CTA wiring), and P1
// resolves the next route.
//
//   · Ports, never singletons (B1 §0.1): the page reads OnboardingPortsContext, which the composition root provides
//     (src/app/AppRoot.tsx over src/app/adapters/onboardingAdapter.ts and the shell's motion and lifecycle ports); the
//     lab and the tests provide fakes. It imports no adapter, no auth, no storage and no legalCopy.ts.
//   · The frame, top to bottom (spec §1): the top row (Skip at the end), the AI line (held R slot, read before the
//     plate, never a live region), then the viewport holding [step line, plate] centred, then the Well, then the
//     pager. The column is at most content.maxWidth wide. The Well is pinned under the viewport and never scrolls, so
//     Continue is always on screen; the plate is sized to the viewport's room at the current font scale (E2E #87), and
//     only a viewport shorter than the plate's floor scrolls (font 2.0 on a short phone).
//   · The field (charter §3): FieldView under everything, abyss, the face, stress 0, confidence null, genesis false, the
//     page's taps; the plate's centre and radius and the quiet rects are the measured boxes (slot order: top row, AI
//     line, pager, step line, Well). `active = focused && appActive` (RA-151): blurred or backgrounded draws nothing.
//     At the still tier the clock stands at t* (STILL_TIME_MS).
//   · The plate (sacred, visual only): taps are page-local, at most 3, never emitted or persisted (RA-39); every
//     placing touch goes through screenToCircumplex; the list path (PlateEntry → EmotionListSheet) places through the
//     same reducer and cap (RA-128).
//   · CommitCTA with onStart={cta.start} directly; it starts in fallback too (RA-150), FieldView's JS ledger feeding it.
//   · Back (RA-153): the sheet first, then the previous step; on step 1 the system's default (the app exits).
//   · A failed seen-write shows nothing: C8 completes in memory, and the onboarding shows again next launch.
//   · R copy stays held: the AI line, the step lines and the plate node's label and hint resolve through the copy port
//     and render held while the port has no text for them.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, PixelRatio, ScrollView, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent, type LayoutRectangle, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { screenToCircumplex } from '../../experience/wheel/wheelGeometry.ts';
import type { OnboardingPort } from '../../app/ports/onboarding.ts';
import type { LifecyclePort } from '../../app/ports/shell.ts';
import { AiDisclosure, type AiDisclosureKey } from '../../design/v2/components/AiDisclosure/AiDisclosure.tsx';
import { BeadLayer } from '../../design/v2/components/Bead/BeadLayer.tsx';
import { useBeadPresence } from '../../design/v2/components/Bead/useBeadPresence.ts';
import { Button } from '../../design/v2/components/Button/Button.tsx';
import { CommitCTA, useCtaMachine } from '../../design/v2/components/CommitCTA/CommitCTA.tsx';
import { EmotionListSheet, type EmotionListItem } from '../../design/v2/components/EmotionListSheet/EmotionListSheet.tsx';
import { PagerDots } from '../../design/v2/components/PagerDots/PagerDots.tsx';
import { plateGeometry, type PlatePoint } from '../../design/v2/components/Plate/geometry.ts';
import { Plate } from '../../design/v2/components/Plate/Plate.tsx';
import { PlateEntry, type PlateEntryHandle } from '../../design/v2/components/PlateTouch/PlateEntry.tsx';
import { PlateTouch } from '../../design/v2/components/PlateTouch/PlateTouch.tsx';
import { useLabMode } from '../../design/v2/components/ReservedSlot/labMode.tsx';
import { ReservedSlot } from '../../design/v2/components/ReservedSlot/ReservedSlot.tsx';
import { RimLabels, type RimWords } from '../../design/v2/components/RimLabels/RimLabels.tsx';
import type { TextScript } from '../../design/v2/components/Text/Text.tsx';
import { Well } from '../../design/v2/components/Well/Well.tsx';
import { useRealtimeFieldClock, type FieldClock } from '../../design/v2/clock/fieldClock.ts';
import { CopyError, type CopyPort } from '../../design/v2/copy/CopyPort.ts';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import type { FieldLayout, LayoutRect } from '../../design/v2/field/fieldDriver.ts';
import { FieldView } from '../../design/v2/field/FieldView.tsx';
import { staticsFor } from '../../design/v2/field/statics.ts';
import { SystemInsetsContext } from '../../design/v2/insets/systemInsets.ts';
import type { MotionPorts } from '../../design/v2/motion/ports.ts';
import { useMotionPolicy } from '../../design/v2/motion/useMotionPolicy.ts';
import { EXTENSIONS } from '../../design/v2/tokens/tokens.extensions.generated.ts';
import { BASE } from '../../design/v2/tokens/tokens.generated.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import type { P10Spec } from './copy/keys.ts';
import { OnboardingPanel } from './OnboardingPanel.tsx';
import {
  LIST_PLACES,
  STEP_COUNT,
  STILL_TIME_MS,
  ctaKey,
  fieldActive,
  exceedsSlop,
  hapticForPlacement,
  onboardingInitial,
  onboardingReduce,
  plateDiameterFit,
  plateRoom,
  stepLineKey,
  type OnboardingAction,
  type OnboardingState,
} from './onboardingModel.ts';

/** What the page needs from the composition root: the onboarding port, and the shell's motion and lifecycle ports. */
export interface OnboardingPagePorts {
  readonly onboarding: OnboardingPort;
  readonly motion: MotionPorts;
  readonly lifecycle: LifecyclePort;
}

/** Provided by the composition root (or the lab, or a test) above the P10 route; null fails closed. */
export const OnboardingPortsContext = createContext<OnboardingPagePorts | null>(null);

function useOnboardingPorts(): OnboardingPagePorts {
  const ports = useContext(OnboardingPortsContext);
  if (ports === null) throw new Error('OnboardingPage was rendered with no OnboardingPortsContext above it (the composition root provides it)');
  return ports;
}

/** The field's statics, once per direction (FieldView's contract: memoised by the root). */
const STATICS = staticsFor('abyss', EXTENSIONS as never);
/** The scene key FieldView mounts its ledger under. */
const FIELD_SCENE = 'P10.onboarding';
/** The rim words and their screen-reader names are P2's plate.rim.* family (R): resolved as P2 does, plain while held. */
const RIM_KEYS = { top: 'plate.rim.top', right: 'plate.rim.right', bottom: 'plate.rim.bottom', left: 'plate.rim.left' } as const;
const RIM_A11Y_KEYS = { top: 'plate.rim.a11y.top', right: 'plate.rim.a11y.right', bottom: 'plate.rim.a11y.bottom', left: 'plate.rim.a11y.left' } as const;
const NO_INSETS = { top: 0, bottom: 0, start: 0, end: 0, keyboard: 0 };

/**
 * A key's approved text, or null while it is held: an R key resolves reserved, and a key the app's spec does not yet
 * declare (a family the serial copy owner words later, UI-361) reads as held too, never as a guess.
 */
function heldText(copy: CopyPort<P10Spec>, key: string): string | null {
  try {
    const r = (copy as unknown as CopyPort).resolve(key);
    return r.kind === 'text' ? r.text : null;
  } catch (e) {
    if (e instanceof CopyError && e.code === 'missing-key') return null;
    throw e;
  }
}

const scriptOf = (locale: string): TextScript => (locale.startsWith('he') ? 'hebrew' : 'latin');

type BoxName = 'root' | 'column' | 'topRow' | 'aiLine' | 'middle' | 'stepLine' | 'plateBox' | 'well' | 'pager';
type Boxes = Partial<Record<BoxName, LayoutRectangle>>;

const rect = (r: LayoutRectangle, dx: number, dy: number): LayoutRect => ({ x: r.x + dx, y: r.y + dy, width: r.width, height: r.height });

/** The field's layout from the measured boxes, or null until every one is measured (spec §1, ruling 6b). */
function fieldLayoutOf(b: Boxes, scrollY: number, diameter: number, fontScale: number): FieldLayout | null {
  const { root, column, topRow, aiLine, middle, stepLine, plateBox, well, pager } = b;
  if (!root || !column || !topRow || !aiLine || !middle || !stepLine || !plateBox || !well || !pager) return null;
  const mx = column.x + middle.x;
  const my = column.y + middle.y - scrollY;
  const plate = rect(plateBox, mx, my);
  return {
    width: root.width,
    height: root.height,
    centre: [plate.x + plate.width / 2, plate.y + plate.height / 2],
    radius: diameter / 2,
    fontScale,
    // QUIET_ZONE's slot order: 0 the top row, 1 the AI line, 2 the pager, 3 the step line, 4 the Well. The Well is pinned
    // under the viewport: its box is in the column's coordinates, the step line's in the scrolled content's.
    quietRects: [rect(topRow, column.x, column.y), rect(aiLine, column.x, column.y), rect(pager, column.x, column.y), rect(stepLine, mx, my), rect(well, column.x, column.y)],
  };
}

export interface OnboardingPageProps {
  /** The lab's consent-place dial (DEC-066, items 74 and 75): shown only in the lab, on step 1. Default off. */
  readonly labConsentPlace?: boolean;
}

export function OnboardingPage({ labConsentPlace = false }: OnboardingPageProps = {}) {
  const ports = useOnboardingPorts();
  const tokens = useTokens();
  const copy = useCopy<P10Spec>();
  const script = scriptOf(copy.locale);
  const insets = useContext(SystemInsetsContext) ?? NO_INSETS;
  const lab = useLabMode();

  const focused = useScreenFocus();
  const appActive = useSyncExternalStore(ports.lifecycle.subscribe, ports.lifecycle.active);
  const tier = useMotionPolicy(ports.motion);
  const active = fieldActive(focused, appActive);

  // The reducer's state, with the latest kept so two callbacks of one gesture each see the other's.
  const latest = useRef<OnboardingState>(onboardingInitial());
  const [state, setState] = useState<OnboardingState>(latest.current);
  const flags = ports.onboarding.flags;
  const dispatch = useCallback((action: OnboardingAction): boolean => {
    const result = onboardingReduce(latest.current, action);
    if (result.state !== latest.current) {
      latest.current = result.state;
      setState(result.state);
    }
    // A failed write completes in memory (C8) and draws nothing; a rejection is the same.
    if (result.effect === 'markSeen') flags.markOnboardingSeen().catch(() => undefined);
    return result.handled;
  }, [flags]);

  // Back (RA-153): while focused, the page's handler runs before the navigator's.
  useEffect(() => {
    if (!focused) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => dispatch({ kind: 'back' }));
    return () => sub.remove();
  }, [focused, dispatch]);

  // The field clock: real time while the field runs, the still at t* at the still tier.
  const realtime = useRealtimeFieldClock(BASE.field.clock.T, active && tier !== 'still');
  const stillT = useSharedValue(STILL_TIME_MS);
  const still = useMemo<FieldClock>(() => ({ t: stillT }), [stillT]);
  const clock = tier === 'still' ? still : realtime;

  // Measured boxes.
  const [boxes, setBoxes] = useState<Boxes>({});
  const [scrollY, setScrollY] = useState(0);
  const measure = useMemo(() => {
    const one = (name: BoxName) => (e: LayoutChangeEvent) => {
      const l = e.nativeEvent.layout;
      setBoxes((b) => {
        const was = b[name];
        if (was && was.x === l.x && was.y === l.y && was.width === l.width && was.height === l.height) return b;
        return { ...b, [name]: l };
      });
    };
    return {
      root: one('root'), column: one('column'), topRow: one('topRow'), aiLine: one('aiLine'), middle: one('middle'),
      stepLine: one('stepLine'), plateBox: one('plateBox'), well: one('well'), pager: one('pager'),
    } satisfies Record<BoxName, (e: LayoutChangeEvent) => void>;
  }, []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => setScrollY(e.nativeEvent.contentOffset.y), []);

  const fontScale = PixelRatio.getFontScale();
  const root = boxes.root;
  // The plate is sized to the room the viewport leaves after the step line and the gaps (E2E #87); until both are
  // measured it takes the law's size, hidden, so the first frame never shows a plate that is about to shrink.
  const gap = tokens.direction.layout.gap;
  const room = boxes.middle && boxes.stepLine ? plateRoom(boxes.middle.height, boxes.stepLine.height, gap) : null;
  const diameter = root ? plateDiameterFit(Math.min(root.width, root.height), fontScale, room ?? Number.POSITIVE_INFINITY).diameter : null;
  const layout = diameter === null ? null : fieldLayoutOf(boxes, scrollY, diameter, fontScale);

  // The CTA (DEC-174): its machine hears the taps, and FieldView's starts reach it directly.
  const paint = useMemo(() => ({ id: tokens.id, face: tokens.face }), [tokens.id, tokens.face]);
  const cta = useCtaMachine(paint, tier, state.taps);
  const actionShown = cta.machine.opacity !== null && cta.machine.opacity.kind === 'show';

  const presence = useBeadPresence(state.taps, tier);
  const entry = useRef<PlateEntryHandle>(null);
  const haptics = ports.onboarding.haptics;

  // A touch is a tap only while it stays inside the platform slop (E2E #87: a swipe read as a tap placed a point, since
  // PlateTouch places a drag at its release). The plate's box watches the touches without ever taking one.
  const touch = useRef<{ from: { x: number; y: number }; dragged: boolean } | null>(null);
  const onTouchStart = useCallback((e: GestureResponderEvent) => {
    touch.current = { from: { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }, dragged: false };
    return false;
  }, []);
  const onTouchMove = useCallback((e: GestureResponderEvent) => {
    const t = touch.current;
    if (t !== null && !t.dragged && exceedsSlop(t.from, { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })) t.dragged = true;
    return false;
  }, []);
  const onPlace = useCallback((point: PlatePoint) => {
    if (touch.current?.dragged === true) return;
    dispatch({ kind: 'place', point });
  }, [dispatch]);
  const onRemoveLatest = useCallback(() => dispatch({ kind: 'removeLatest' }), [dispatch]);
  const onListPlace = useCallback((point: PlatePoint) => {
    if (latest.current.exit !== null) return;
    haptics.fire(hapticForPlacement(latest.current.taps.length));
    dispatch({ kind: 'place', point });
  }, [dispatch, haptics]);
  const onOpenList = useCallback(() => dispatch({ kind: 'openSheet' }), [dispatch]);
  const onCloseList = useCallback(() => dispatch({ kind: 'closeSheet' }), [dispatch]);
  // Once the sheet's fade-out has unmounted its window, the plate node takes the focus back (designer B1 P10), unless
  // the page is leaving.
  const onListClosed = useCallback(() => {
    if (latest.current.exit === null) entry.current?.focus();
  }, []);
  const onCommit = useCallback(() => dispatch({ kind: 'commit' }), [dispatch]);
  const onSkip = useCallback(() => dispatch({ kind: 'skip' }), [dispatch]);
  const onEntryFocus = useCallback(() => undefined, []);

  const aiCopy = useCallback((key: AiDisclosureKey) => heldText(copy, key), [copy]);
  const items = useMemo<EmotionListItem[]>(
    () => LIST_PLACES.map((p) => ({ key: p.key, label: heldText(copy, p.key) ?? '', point: p.point })),
    [copy],
  );

  const rimWords = useMemo<RimWords>(() => ({
    top: heldText(copy, RIM_KEYS.top) ?? '', right: heldText(copy, RIM_KEYS.right) ?? '', bottom: heldText(copy, RIM_KEYS.bottom) ?? '', left: heldText(copy, RIM_KEYS.left) ?? '',
  }), [copy]);
  const rimA11y = useMemo<RimWords>(() => ({
    top: heldText(copy, RIM_A11Y_KEYS.top) ?? '', right: heldText(copy, RIM_A11Y_KEYS.right) ?? '', bottom: heldText(copy, RIM_A11Y_KEYS.bottom) ?? '', left: heldText(copy, RIM_A11Y_KEYS.left) ?? '',
  }), [copy]);

  const consentShown = lab && labConsentPlace && state.step === 1;
  const step = state.step;
  const plate = diameter === null ? null : plateGeometry(tokens, diameter, fontScale);

  return (
    <View testID="P10.root" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]} onLayout={measure.root}>
      {layout !== null && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <FieldView
          direction={tokens.id}
          face={tokens.face}
          scene={FIELD_SCENE}
          statics={STATICS}
          taps={state.taps}
          layout={layout}
          pxPerDp={PixelRatio.get()}
          tier={tier}
          stress={0}
          confidence={null}
          genesis={false}
          clock={clock}
          onStart={cta.start}
          active={active}
        />
        </View>
      )}
      {root !== undefined && diameter !== null && plate !== null && (
        <View
          testID="P10.column"
          onLayout={measure.column}
          style={[styles.column, { maxWidth: tokens.base.content.maxWidth, paddingTop: insets.top, paddingBottom: insets.bottom }]}
        >
          <View testID="P10.topRow" onLayout={measure.topRow} style={[styles.topRow, { height: tokens.base.topBar.height, paddingHorizontal: tokens.direction.layout.gutter }]}>
            <Button testID="onboarding.skip" variant="text" label={copy.text('onboarding.skip')} script={script} tier={tier} onPress={onSkip} />
          </View>
          <View testID="P10.aiLine" onLayout={measure.aiLine} style={{ paddingHorizontal: tokens.direction.layout.gutter }}>
            <AiDisclosure testID="hero.aiLine" copy={aiCopy} script={script} />
          </View>
          <ScrollView
            testID="P10.middle"
            onLayout={measure.middle}
            onScroll={onScroll}
            scrollEventThrottle={16}
            overScrollMode="never"
            style={styles.fill}
            contentContainerStyle={[styles.middle, { paddingTop: gap.aiToVoice, paddingBottom: gap.plateToWell }]}
          >
            <View testID="P10.stepLine" onLayout={measure.stepLine} style={{ paddingHorizontal: tokens.direction.layout.gutter }}>
              <OnboardingPanel step={step} line={heldText(copy, stepLineKey(step))} script={script} tier={tier} />
            </View>
            <View
              testID="P10.plateBox"
              onLayout={measure.plateBox}
              collapsable={false}
              onStartShouldSetResponderCapture={onTouchStart}
              onMoveShouldSetResponderCapture={onTouchMove}
              style={[styles.plateBox, { width: diameter, height: diameter, marginTop: gap.voiceToPlate, opacity: room === null ? 0 : 1 }]}
            >
              <Plate diameter={diameter} fontScale={fontScale}>
                <PlateEntry
                  ref={entry}
                  plate={plate}
                  label={heldText(copy, 'plate.a11y.label') ?? ''}
                  hint={heldText(copy, 'plate.a11y.hint') ?? ''}
                  onOpenList={onOpenList}
                  onFocusChange={onEntryFocus}
                  inert={consentShown}
                />
                <RimLabels diameter={diameter} fontScale={fontScale} words={rimWords} a11y={rimA11y} script={script} beads={presence.beads} looks={presence.looks} />
                <BeadLayer beads={presence.beads} plate={plate} looks={presence.looks} />
                <PlateTouch
                  plate={plate}
                  taps={state.taps}
                  toPoint={screenToCircumplex}
                  onPlace={onPlace}
                  onRemoveLatest={onRemoveLatest}
                  haptics={haptics}
                  inert={consentShown}
                  entry={entry}
                  latestLabel={heldText(copy, 'bead.latest.label') ?? ''}
                  removeLabel={heldText(copy, 'bead.latest.remove') ?? ''}
                />
              </Plate>
            </View>
          </ScrollView>
          <View
            testID="P10.well"
            onLayout={measure.well}
            style={[styles.well, { minHeight: consentShown ? tokens.base.well.consentSlotHeight : tokens.base.well.height, marginBottom: gap.wellToNav, paddingHorizontal: tokens.direction.layout.gutter }]}
          >
            {consentShown ? (
              <ReservedSlot kind="reservedPlace" id="onboarding.consentPlace" tag="RESERVED · not final" minHeight={tokens.base.well.consentSlotHeight} />
            ) : (
              <Well
                actionShown={actionShown}
                hint={copy.text('onboarding.plate.hint')}
                hintAccessibilityLabel={copy.text('onboarding.plate.hint.a11y')}
                script={script}
                tier={tier}
                host="commit"
                hintAlign="center"
              >
                <CommitCTA machine={cta.machine} label={copy.text(ctaKey(step))} script={script} onCommit={onCommit} tier={tier} />
              </Well>
            )}
          </View>
          <View testID="P10.pager" onLayout={measure.pager}>
            <PagerDots testID="onboarding.pager" count={STEP_COUNT} index={step - 1} label={copy.text('onboarding.pager.a11y', { n: step, m: STEP_COUNT })} tier={tier} />
          </View>
        </View>
      )}
      <EmotionListSheet
        visible={state.sheetOpen}
        title={copy.text('list.title')}
        closeLabel={copy.text('list.close')}
        items={items}
        onPlace={onListPlace}
        onClose={onCloseList}
        onClosed={onListClosed}
        script={script}
        tier={tier}
        topInset={insets.top}
        bottomInset={insets.bottom}
        testID="P10.list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { flex: 1, alignSelf: 'center', width: '100%' },
  topRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  middle: { flexGrow: 1, justifyContent: 'center' },
  // The plate never mirrors (R7, QA-088): its box is laid out left to right in every locale.
  plateBox: { alignSelf: 'center', direction: 'ltr', overflow: 'visible' },
  well: { overflow: 'visible', justifyContent: 'center' },
});
