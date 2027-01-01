// What every layer over a screen is made of, so there is one sheet and one dialog in the app: the scrim that fades in (:79),
// the panel that rises from the bottom edge and can be pulled down (:80), the card that pops (:81), the bar its buttons stand
// on (:154-157), and the fall of a sheet that has already gone from the tree. Track 1's Sheet and ErasureDialog and the v3
// screens' Sheet, Dialog and ErasureDialog (src/app/ui) are thin wrappers over these.
import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps } from 'react-native';
import { rgbaString } from '../color/colour';
import { FrostHoldContext, type FrostHold, type KeptFrost } from '../glass/FrostLayer';
import { frostLayerPresent } from '../glass/frostCopyPolicy';
import { FROST_CEILING_MS, FrostGateContext, useFrostFirst, usePopOnFrost } from '../glass/frostFirst';
import { GlassPanel } from '../glass/GlassPanel';
import { LayerHeadingContext, useLayerFocus } from '../surface/layerFocus';
import { QuietTextContext } from '../surface/quietText';
import { KeptLiftContext, useKeyboardLift } from './keyboard';
import { useInkCover } from '../ink/inkSignals';
import { onceDrawn, popStyle, run } from '../motion/anim';
import { EASE } from '../motion/motion';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PrimaryScope } from './Buttons';
import { MORE_BELOW, SYSTEM_SHEET } from './paint';
import { actionBarLook } from './glassStyle';
import { BORDER_DP, HUGE_TEXT, LARGE_TEXT, SPACE, SQUARE_CORNER, navLift } from './metrics';

const S = PEBBLE.spacing.sheet;
const HANDLE = PEBBLE.components.sheet.handle;
const MAX_FRACTION = parseFloat(PEBBLE.components.sheet.maxHeight) / 100;
const CLOSE_PULL_DP = PEBBLE.layout.touchTargetMin * 2; // a pull of two touch targets closes it
const CLOSE_FLICK_VY = 1;

/** Pulled down far enough, or flicked fast enough: close. Anything else snaps back. */
export function dragDecision(dy: number, vy: number): 'close' | 'stay' {
  if (dy <= 0) return 'stay';
  return dy >= CLOSE_PULL_DP || vy >= CLOSE_FLICK_VY ? 'close' : 'stay';
}

type SetOff = {
  /** The scrim's fade: run when the layer sets off, or at once if it has. */
  onGo(go: () => void): () => void;
  /** The layer sets off now. Only the first one counts. */
  go(): void;
  /** The scrim, once it is there: out with the layer that falls, and in again with one that comes back. */
  scrim: { current: ((to: 0 | 1, ms: number, curve: readonly number[]) => void) | null };
};
const SetOffContext = createContext<SetOff | null>(null);

/**
 * Round a scrim and its layer: the two set off in one frame, as the prototype's do (:81, :82). The layer may wait a moment for its
 * frost (frostFirst.ts); a scrim that did not wait with it stood dark over the screen with nothing on it (T-1).
 */
export function LayerSetOff({ children }: { children: React.ReactNode }) {
  const setOff = useMemo<SetOff>(() => {
    let gone = false;
    const waiting = new Set<() => void>();
    return {
      scrim: { current: null },
      onGo: (fn) => { if (gone) fn(); else waiting.add(fn); return () => { waiting.delete(fn); }; },
      go: () => { if (gone) return; gone = true; waiting.forEach((fn) => fn()); waiting.clear(); },
    };
  }, []);
  return <SetOffContext.Provider value={setOff}>{children}</SetOffContext.Provider>;
}

/** The veil between the screen and the layer. `onPress` undefined: a tap on it does nothing. */
export function Scrim({ onPress, testID, opacity }: { onPress?: () => void; testID?: string; opacity?: Animated.Value }) {
  const { t, motion } = usePG();
  const setOff = useContext(SetOffContext);
  const fadeMs = opacity ? 0 : motion.scrimFadeMs;
  const fade = useRef(new Animated.Value(fadeMs === 0 ? 1 : 0)).current;
  useEffect(() => {
    const start = () => run(fade, 1, fadeMs);
    const off = fadeMs === 0 ? undefined : setOff ? setOff.onGo(start) : start();
    if (setOff && !opacity) setOff.scrim.current = (to, ms, curve) => run(fade, to, ms, curve);
    return () => { off?.(); fade.stopAnimation(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one fade per mount
  }, []);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: opacity ?? fade }]}>
      <Pressable testID={testID} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onPress} style={[StyleSheet.absoluteFill, { backgroundColor: rgbaString(t.scrim) }]} />
    </Animated.View>
  );
}

/** The bar a layer's buttons stand on: the layer's ground comes up under them, so the text that scrolls below fades out. */
export function ActionBar({ children, padX, padTop, padBottom, overlap = 0, more = false, clear = false, where, testID }: { where: 'sheet' | 'dialog'; children?: React.ReactNode; padX: number; padTop: number; padBottom: number; /** How far it reaches over the body above it. */ overlap?: number; /** There is more of the body under it (.morebelow :206): a hairline, and 24dp of shade over it. */ more?: boolean; /** The body fades by itself above it (.scroll.morebelow + * :207): no ground and no shade, only the hairline. */ clear?: boolean; testID?: string }) {
  const { t, theme } = usePG();
  if (clear) {
    return (
      <View testID={testID} style={{ marginTop: S.gapDp, paddingHorizontal: padX, paddingTop: padTop, paddingBottom: padBottom }}>
        {more ? <View testID="more-below" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.clearLine, { left: padX, right: padX, backgroundColor: rgbaString(t.hairline) }]} /> : null}
        {children}
      </View>
    );
  }
  return (
    <View testID={testID} style={{ marginTop: -overlap, paddingHorizontal: padX, paddingTop: padTop + overlap, paddingBottom: padBottom, ...actionBarLook(t, where) }}>
      {more ? <View testID="more-below" pointerEvents="none" style={[styles.more, { borderBottomColor: rgbaString(t.hairline), experimental_backgroundImage: `linear-gradient(to bottom, ${MORE_BELOW[theme].from}, ${MORE_BELOW[theme].to})` }]} /> : null}
      {children}
    </View>
  );
}

/** Whether more than 4dp of a scrolling body is still below its edge (MORECUE :1421). It changes state only when the answer does. */
export function useMoreBelow(onScrollY?: (y: number) => void) {
  const [more, setMore] = useState(false);
  const at = useRef({ content: 0, view: 0, y: 0 }).current;
  const look = () => setMore(at.view > 0 && at.content - at.view - at.y > MORE_THRESHOLD_DP);
  return {
    more,
    scroll: {
      onContentSizeChange: (_w: number, h: number) => { at.content = h; look(); },
      onLayout: (e: LayoutChangeEvent) => { at.view = e.nativeEvent.layout.height; look(); },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { at.y = e.nativeEvent.contentOffset.y; onScrollY?.(at.y); look(); },
      scrollEventThrottle: SCROLL_THROTTLE_MS,
    },
  };
}

/** Android's own fading edge at a list's end: the content itself goes clear over its last 24dp, so it is right over any glass, and
 *  only that strip is drawn apart. Its strength is fixed, so it is asked for only while there is more below. */
const fadeWhile = (more: boolean) => ({ start: 0, end: more ? MORE_SHADE_DP : 0 });

/** A list that scrolls inside a sheet or a card (.scroll :207): it fades at its end while there is more below. */
export const InnerScroll = React.forwardRef<React.ComponentRef<typeof ScrollView>, Omit<ScrollViewProps, 'fadingEdgeLength' | 'onContentSizeChange' | 'onScroll' | 'scrollEventThrottle'>>(function InnerScrollView({ onLayout, ...props }, ref) {
  const { more, scroll } = useMoreBelow();
  return <ScrollView nestedScrollEnabled {...props} {...scroll} ref={ref} onLayout={(e) => { scroll.onLayout(e); onLayout?.(e); }} fadingEdgeLength={fadeWhile(more)} />;
});

// ---- the sheet ----

type SheetFrameProps = {
  children?: React.ReactNode;
  /** Above the scrolling body, in the area that drags. */
  head?: React.ReactNode;
  actions?: React.ReactNode;
  actionsTestID?: string;
  full?: boolean;
  /** A sheet of 86% whatever is in it; from 130% text it takes the whole screen (.fsL :212). */
  tall?: boolean;
  /** How much of the screen it may take, where that is not the token's 88% (the shared moment's 94%, :664). */
  maxFraction?: number;
  /** The body fades at its end over the buttons, in place of the bar's shade (.scroll in a sheet: the consent :517, the screen-off question :1047). */
  fadeBody?: boolean;
  /** No `testID` of its own. */
  testID?: string;
  dragHandlers?: object;
  onScrollY?: (y: number) => void;
  startAtY?: number;
  /** The drawing of one of Android's own sheets (SYS :1043): a plain ground, 24 corners, no handle and no glass. */
  system?: boolean;
  /** The grab handle (default drawn). A sheet nothing can swipe away has none (the terms change, :946), and no finger moves it. */
  handle?: boolean;
};

/** Whether a sheet takes the whole screen, with square corners. */
const takesScreen = (full: boolean, tall: boolean, fontScale: number): boolean => full || (tall && fontScale >= LARGE_TEXT);

/** The sheet's glass, its handle, its scrolling body and its bar: no motion. */
export function SheetFrame({ children, head, actions, actionsTestID, full: asked = false, tall = false, maxFraction = MAX_FRACTION, fadeBody = false, testID, dragHandlers, onScrollY, startAtY, system = false, handle = true }: SheetFrameProps) {
  const env = usePG();
  const { t, insets } = env;
  const window = useWindowDimensions();
  const keyboard = useKeyboardLift();
  const full = takesScreen(asked, tall, env.fontScale);
  // At 200% a sheet may take the whole screen (.fs2 :212); over a keyboard, what the keyboard leaves of it.
  const most = window.height * (full || env.fontScale >= HUGE_TEXT ? 1 : maxFraction);
  const room = Math.min(most, keyboard > 0 ? window.height - keyboard - insets.top : most);
  const corner = full ? SQUARE_CORNER : PEBBLE.radius.sheetTop;
  const id = (part: string) => (testID ? `${testID}.${part}` : undefined);
  const bottom = S.padBottomDp + navLift(insets.bottom);
  const { more, scroll } = useMoreBelow(onScrollY);
  if (system) {
    return (
      <View testID={id('panel')} style={[styles.system, { backgroundColor: SYSTEM_SHEET[env.theme].ground, maxHeight: window.height * MAX_FRACTION, direction: env.direction }]}>
        <ScrollView style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.systemContent, { paddingBottom: bottom }]}>{children}</ScrollView>
      </View>
    );
  }
  return (
    <GlassPanel
      usage="sheets"
      radius={PEBBLE.radius.sheetTop}
      testID={id('panel')}
      style={[styles.panel, { borderTopLeftRadius: corner, borderTopRightRadius: corner, borderBottomLeftRadius: SQUARE_CORNER, borderBottomRightRadius: SQUARE_CORNER, maxHeight: room, direction: env.direction }, full ? { height: room } : tall ? { height: Math.min(room, window.height * TALL_FRACTION) } : null]}
    >
      <PrimaryScope>
        <View {...dragHandlers} testID={id('dragArea')} accessible={false} style={[styles.dragArea, full ? { paddingTop: S.padTopDp + insets.top } : null]}>
          {handle ? <View testID={id('handle')} style={[styles.handle, { backgroundColor: rgbaString(t.text[3]) }]} /> : null}
          {head}
        </View>
        <ScrollView
          style={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          {...scroll}
          {...(fadeBody ? { fadingEdgeLength: fadeWhile(more) } : null)}
          contentOffset={startAtY ? { x: 0, y: startAtY } : undefined}
          contentContainerStyle={[styles.bodyContent, { paddingBottom: actions ? BODY_END_DP[fadeBody ? 'fades' : 'shaded'] : bottom }]}
        >
          {children}
        </ScrollView>
        {actions ? <ActionBar where="sheet" testID={actionsTestID ?? id('actionBar')} padX={S.padXDp} padTop={0} padBottom={bottom} overlap={BAR_OVERLAP_DP} more={more} clear={fadeBody}><View style={styles.actions}>{actions}</View></ActionBar> : null}
      </PrimaryScope>
    </GlassPanel>
  );
}

/** Where a sheet stands, how far it has scrolled, how high it is, the keyboard it stands on and the frosted picture in it: what its fall starts from. */
export type Standing = { y: number; scroll: number; height?: number; lift?: number; frost?: KeptFrost | null; /** It has not set off yet: nobody has seen it; or it has fallen by itself: no copy of it falls. */ unseen?: () => boolean };

/** A hold for the frost of an open layer: what is kept is written where the layer's last picture is taken from. */
function holdIn(ref: { current: { frost?: KeptFrost | null } } | undefined): FrostHold | null {
  if (!ref) return null;
  return { leaving: false, get kept() { return ref.current.frost ?? null; }, set kept(v) { ref.current.frost = v; } };
}

/**
 * The keyboard a layer stands on. It is put away as the layer closes, and the layer goes from where it stood: one that followed it dropped
 * to the bottom edge in the middle of its way, and its frosted picture, taken for the place above, was the wrong piece of the screen.
 * `follow`: the layer stays after all, and stands where the keyboard is now.
 */
function useStandingLift(leaves: () => boolean): { lift: number; follow(): void } {
  const now = useKeyboardLift();
  const lift = useRef(now);
  const [, again] = useState(0);
  if (!leaves()) lift.current = now;
  return { lift: lift.current, follow: () => again((n) => n + 1) };
}

/** When a layer that comes in for `ms` is surely up: its frost may hold it for the ceiling first. */
const upMs = (ms: number): number => (ms === 0 ? 0 : ms + FROST_CEILING_MS);

/** Rises on mount by its own height (translateY(100%) :94), so a short sheet is as calm as a tall one, once its glass is on it (frostFirst.ts); follows a finger on its handle; `closing` drops it from where it stands and then calls `onGone`. */
export function RisingSheet({ onPull, closing = false, onGone, from, closes = false, ...frame }: Omit<SheetFrameProps, 'dragHandlers' | 'onScrollY' | 'startAtY'> & {
  /** The handle was pulled far enough or flicked: the owner decides whether to close. */
  onPull: () => void; closing?: boolean; onGone?: () => void;
  /** The person can close it: it then falls as it stands, and what closes it hears when it is down (useLeaveLayer). */
  closes?: boolean;
  /** Reports where it stands, for a fall drawn after it has gone. */
  from?: React.MutableRefObject<Standing>;
}) {
  const { motion, fontScale } = usePG();
  const window = useWindowDimensions();
  const y = useRef(new Animated.Value(motion.sheet.riseMs === 0 ? 0 : window.height)).current;
  const drag = useRef(new Animated.Value(0)).current;
  /** Its own height, once it has been laid out: until then it waits under the window's edge. */
  const height = useRef<number | null>(null);
  // Only a sheet over the whole screen hides the ink, and only while no finger pulls it down (UI-1069). Over a strip, or beside a round
  // corner, the ink is seen and goes on, as the prototype's does.
  const whole = takesScreen(frame.full === true, frame.tall === true, fontScale);
  const [standing, setStanding] = useState(0);
  const [pulled, setPulled] = useState(false);
  useInkCover(whole && !closing && !pulled ? standing : 0);
  // Where the two stand now, kept by listeners (an Animated.Value cannot be read synchronously): a fall folds the drag into y.
  const where = useRef({ y: motion.sheet.riseMs === 0 ? 0 : window.height, drag: 0 });
  useEffect(() => {
    const note = () => { if (from) from.current.y = where.current.y + where.current.drag; };
    const a = y.addListener(({ value }) => { where.current.y = value; note(); });
    const b = drag.addListener(({ value }) => { where.current.drag = value; if (whole) setPulled(value > 0); note(); });
    return () => { y.removeListener(a); drag.removeListener(b); };
  }, [y, drag, from, whole]);

  const frost = useFrostFirst(motion.sheet.riseMs > 0);
  const setOff = useContext(SetOffContext);
  const fall = useFall(closes, motion.sheet.fallMs, {
    fall: (done) => {
      if (motion.sheet.fallMs === 0 || height.current === null || frost.gate?.waiting()) { frost.forget(); return false; }
      drop(done);
      setOff?.scrim.current?.(0, motion.sheet.fallMs, motion.sheet.easing);
      if (whole) setPulled(true); // the ink behind it is seen again (UI-1069)
      return true;
    },
    back: () => {
      setPulled(false);
      follow();
      setOff?.scrim.current?.(1, motion.scrimFadeMs, EASE);
      run(y, 0, motion.sheet.riseMs, motion.sheet.easing);
    },
  });
  const { lift, follow } = useStandingLift(() => closing || fall.left());
  if (from) from.current.lift = lift;
  if (from) from.current.unseen = () => fall.left() || (frost.gate?.waiting() ?? false);
  /** From where it stands. The finger may have left it pulled down: not from the top (y plus the drag, then the drag is spent). */
  const drop = (done: () => void) => {
    y.setValue(where.current.y + where.current.drag);
    drag.setValue(0);
    run(y, height.current === null ? window.height : height.current + lift, motion.sheet.fallMs, motion.sheet.easing, 0, (finished) => { if (finished) done(); });
  };
  // One turn of JS: both runs reach the UI thread together and start in one frame.
  const rise = () => { setOff?.go(); run(y, 0, motion.sheet.riseMs, motion.sheet.easing); };
  useEffect(() => {
    if (!closing) {
      drag.setValue(0);
      if (motion.sheet.riseMs === 0) rise();
      else if (height.current !== null) frost.after(rise);
      return;
    }
    frost.forget();
    drop(() => onGoneRef.current?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of `closing` starts a rise or a fall
  }, [closing]);
  const laidOut = (e: LayoutChangeEvent) => {
    const first = height.current === null;
    height.current = e.nativeEvent.layout.height;
    if (whole) setStanding(height.current);
    if (from) from.current.height = height.current;
    if (closing || motion.sheet.riseMs === 0 || !(first || frost.gate?.waiting())) return;
    y.setValue(height.current);
    frost.after(rise);
  };
  const onGoneRef = useRef(onGone);
  onGoneRef.current = onGone;
  const onPullRef = useRef(onPull);
  onPullRef.current = onPull;

  const hold = useMemo(() => holdIn(from), [from]);
  const heading = useLayerFocus(!closing, upMs(motion.sheet.riseMs));
  const back = motion.sheet;
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 2,
    onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_e, g) => {
      if (dragDecision(g.dy, g.vy) === 'close') onPullRef.current();
      run(drag, 0, back.fallMs, back.easing);
    },
    onPanResponderTerminate: () => run(drag, 0, back.fallMs, back.easing),
  }), [drag, back]);

  return (
    <Animated.View onStartShouldSetResponderCapture={fall.left} style={[styles.dock, { bottom: lift, transform: [{ translateY: Animated.add(y, drag) }] }]} pointerEvents="box-none">
      <View testID="sheet-body" pointerEvents="box-none" onLayout={laidOut}>
        <FrostGateContext.Provider value={frost.gate}>
          <FrostHoldContext.Provider value={hold}>
            <LayerHeadingContext.Provider value={heading}>
              <KeptLiftContext.Provider value={lift}>
                <SheetFrame {...frame} dragHandlers={frame.handle === false ? undefined : responder.panHandlers} onScrollY={from ? (v) => { from.current.scroll = v; } : undefined} />
              </KeptLiftContext.Provider>
            </LayerHeadingContext.Provider>
          </FrostHoldContext.Provider>
        </FrostGateContext.Provider>
      </View>
    </Animated.View>
  );
}

// ---- the way out of a layer that is already gone ----
// Where the v3 store itself closes a sheet or a dialog it forgets it, so it leaves the tree in one commit. What it
// showed last is handed to the host, which lets it fall for motion.sheet.fallMs: untouchable, unread, and only if nothing
// else has opened in its place. A picture holds a person's words, so it is never kept for later: the host forgets it the moment it
// may not be drawn (another layer opens, the host goes off, another account or none is signed in).

type Leaving = { id: number; /** Who was signed in when the layer opened. */ owner: string | null; /** A dialog goes as it came, backwards; without it, a sheet falls. */ dialog?: boolean; /** How far a dialog had come in, 0 to 1: it goes from there. */ shown?: number; y: number; scroll: number; /** The sheet's own height: how far it falls. */ height?: number; /** The keyboard it stood on: it goes from there, and the keyboard goes by itself. */ lift?: number; /** The frosted picture it had, drawn at once: the fall never pictures the screen again. */ frost?: KeptFrost | null; frame: Pick<SheetFrameProps, 'children' | 'head' | 'actions' | 'system' | 'tall' | 'maxFraction' | 'handle' | 'fadeBody'> };
type Picture = Omit<Leaving, 'id' | 'owner'>;
/** One open layer the person can close. */
type Fall = { /** False: it falls already, and this close is not called. */ leave(close: () => void): boolean; finish(): void };
export type ExitRegistry = { /** The open layers that fall by themselves, the last one on top. */ falls: Fall[]; open: number; /** Whose app it is now (LayerExitHost). */ owner: string | null; /** A picture to let fall, or null: forget the one there is. */ host: ((l: Omit<Leaving, 'id'> | null) => void) | null };
const ExitContext = createContext<ExitRegistry | null>(null);
export function LayerExitProvider({ children }: { children?: React.ReactNode }) {
  const registry = useRef<ExitRegistry>({ falls: [], open: 0, owner: null, host: null }).current;
  return <ExitContext.Provider value={registry}>{children}</ExitContext.Provider>;
}

// ---- a layer the person closes ----
// T-7: the scrim, the cross, a pull, Android's back and a dialog's cancel. The layer that is there falls at once, on the UI thread, with its
// scrim: nothing is mounted or drawn again before it moves, and what closes it (the store) is called when it is down. That call comes
// exactly once: at the end of the fall, or before it when the fall is cut short (another layer, a lock, the app left, reduced motion).

/** How much later than it was due the end of a fall may come before it is taken as come. */
const FALL_LATE_MS = 200;
/** After what closes a layer has been called: still on the screen then, it was not closed, or was asked for again, and it comes back up. */
const STILL_HERE_MS = 50;

/** What a page closes its layer through: `leave` lets the top layer fall and then calls `close` (false: a fall is under way and `close` is dropped), `finish` ends a fall under way now. */
export function useLeaveLayer(): { leave(close: () => void): boolean; finish(): void } {
  const registry = useContext(ExitContext);
  return useMemo(() => ({
    leave: (close) => { const top = registry?.falls[registry.falls.length - 1]; if (top) return top.leave(close); close(); return true; },
    finish: () => { registry?.falls.slice().forEach((f) => f.finish()); },
  }), [registry]);
}

/** The fall of the layer it is in; `way.fall` starts it and says whether there is one. `left`: it falls, or has fallen. */
function useFall(closes: boolean, fallMs: number, way: { fall(done: () => void): boolean; back(): void }): { left(): boolean } {
  const registry = useContext(ExitContext);
  const now = useRef({ way, fallMs });
  now.current = { way, fallMs };
  const it = useMemo(() => {
    let state: 'open' | 'falling' | 'down' = 'open';
    let close: (() => void) | null = null;
    let due: ReturnType<typeof setTimeout> | undefined;
    let app: { remove(): void } | null = null;
    /** While it falls no other layer's glass copies the window: it would hold this one half way down (RA-A33). */
    let counted: (() => void) | null = null;
    let here = true;
    const finish = () => {
      if (state !== 'falling') return;
      state = 'down';
      clearTimeout(due);
      app?.remove();
      app = null;
      counted?.();
      counted = null;
      const go = close;
      close = null;
      go?.();
      if (here) due = setTimeout(() => { if (state === 'down') { state = 'open'; now.current.way.back(); } }, STILL_HERE_MS);
    };
    return {
      left: () => state !== 'open',
      leave: (go: () => void) => {
        if (state === 'falling') return false;
        if (state === 'down') { go(); return true; }
        state = 'falling';
        close = go;
        if (!now.current.way.fall(finish)) { finish(); return true; }
        counted = frostLayerPresent(true, false);
        if (Keyboard.isVisible()) Keyboard.dismiss();
        due = setTimeout(finish, now.current.fallMs + FALL_LATE_MS);
        app = AppState.addEventListener('change', (to) => { if (to !== 'active') finish(); });
        return true;
      },
      finish,
      mounted: () => { here = true; },
      gone: () => { here = false; finish(); clearTimeout(due); },
    };
  }, []);
  useLayoutEffect(() => {
    if (!closes || !registry) return undefined;
    registry.falls.push(it);
    return () => { registry.falls.splice(registry.falls.indexOf(it), 1); };
  }, [closes, registry, it]);
  // Taken off the screen in the middle of its fall: what closes it is still called, now.
  useLayoutEffect(() => { it.mounted(); return it.gone; }, [it]);
  return it;
}

/** Counts the open layers, and on the way out of a sheet leaves its last picture with the host; null where nobody has seen it yet. */
export function useLeaving(picture?: () => Picture | null): void {
  const registry = useContext(ExitContext);
  const last = useRef(picture);
  last.current = picture;
  useLayoutEffect(() => {
    if (!registry) return undefined;
    registry.open += 1;
    registry.host?.(null);
    const { owner } = registry;
    return () => { registry.open -= 1; const l = last.current?.() ?? null; registry.host?.(l ? { ...l, owner } : null); };
  }, [registry]);
}

/**
 * Mounted once, over the screens' layers. `enabled` false drops what would fall (a lock or an ended session shows at once), and so
 * does a change of `owner`, the account that is signed in: a layer opened under one account never falls under another.
 */
export function LayerExitHost({ enabled = true, owner = null }: { enabled?: boolean; owner?: string | null }) {
  const registry = useContext(ExitContext);
  const { motion } = usePG();
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const plan = useRef({ enabled, owner, fallMs: motion.sheet.fallMs });
  plan.current = { enabled, owner, fallMs: motion.sheet.fallMs };
  if (registry) registry.owner = owner; // read by a layer as it opens, after this render
  const n = useRef(0);
  useLayoutEffect(() => {
    if (!registry) return undefined;
    registry.host = (l) => {
      const now = plan.current;
      if (!l || !now.enabled || now.fallMs <= 0 || l.owner !== now.owner) { setLeaving(null); return; }
      n.current += 1;
      setLeaving({ ...l, id: n.current });
    };
    return () => { registry.host = null; };
  }, [registry]);
  // RA-6: it holds a person's words, and while the app is away no frame comes to end it.
  useEffect(() => {
    if (!leaving) return undefined;
    const app = AppState.addEventListener('change', (to) => { if (to !== 'active') setLeaving(null); });
    return () => app.remove();
  }, [leaving]);
  if (!leaving) return null;
  // Forgotten, not only hidden: a hidden picture would fall later, over whatever screen and whoever is there then.
  if (!enabled || leaving.owner !== owner || (registry?.open ?? 0) > 0) { setLeaving(null); return null; }
  const Out = leaving.dialog ? GoingDialog : FallingSheet;
  return <Out key={leaving.id} leaving={leaving} onGone={() => setLeaving((l) => (l?.id === leaving.id ? null : l))} />;
}

/** The layer that goes stands on the lift it had and wears the frost it had, and its title is not the screen's: the ink's quiet band does not follow it (UI-1172). */
function Frosted({ leaving, children }: { leaving: Leaving; children: React.ReactNode }) {
  const hold = useMemo<FrostHold>(() => ({ leaving: true, kept: leaving.frost ?? null }), [leaving]);
  return <KeptLiftContext.Provider value={leaving.lift ?? 0}><FrostHoldContext.Provider value={hold}><QuietTextContext.Provider value={null}>{children}</QuietTextContext.Provider></FrostHoldContext.Provider></KeptLiftContext.Provider>;
}

/** Takes every touch over a copy that goes, until it moves: it still looks open, and a second tap is not the page's (RA-5). Only it is drawn again then. */
function Shield({ off }: { off: React.MutableRefObject<(() => void) | null> }) {
  const [takes, setTakes] = useState(true);
  off.current = () => setTakes(false);
  return <View testID="leaving-shield" collapsable={false} pointerEvents={takes ? 'auto' : 'none'} style={StyleSheet.absoluteFill} />;
}

function FallingSheet({ leaving, onGone }: { leaving: Leaving; onGone: () => void }) {
  const { motion } = usePG();
  const window = useWindowDimensions();
  const p = useRef(new Animated.Value(1)).current;
  const shield = useRef<(() => void) | null>(null);
  const lift = leaving.lift ?? 0;
  useEffect(() => {
    // T-7: this picture is a tree of its own, and putting it on the screen takes the UI thread a tenth of a second and more: the clock waits.
    const off = onceDrawn(() => { run(p, 0, motion.sheet.fallMs, motion.sheet.easing, 0, (finished) => { if (finished) onGone(); }); shield.current?.(); });
    return () => { off(); p.stopAnimation(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one fall per picture
  }, []);
  return (
    <View testID="sheet-leaving" pointerEvents="box-none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <View testID="sheet-leaving-picture" pointerEvents="none" style={styles.overlay}>
        <Scrim opacity={p} />
        <Animated.View style={[styles.dock, { bottom: lift, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [leaving.height === undefined ? window.height : leaving.height + lift, leaving.y] }) }] }]}>
          <Frosted leaving={leaving}><SheetFrame {...leaving.frame} startAtY={leaving.scroll} /></Frosted>
        </Animated.View>
      </View>
      <Shield off={shield} />
    </View>
  );
}

// ---- the dialog ----

const DG = PEBBLE.spacing.dialog;
/** .dialog top -30: it stands a little above the middle (:81). */
const DIALOG_LIFT_DP = 30;

type DialogFrameProps = { children?: React.ReactNode; actions?: React.ReactNode; testID?: string; actionsTestID?: string };

/** The card in the middle: it pops in once, its body scrolls, its buttons stay on their bar; closed, it goes the way it came. */
export function DialogCard(props: DialogFrameProps) {
  const { motion } = usePG();
  const setOff = useContext(SetOffContext);
  const { p, gate, forget } = usePopOnFrost(motion.dialog.popMs, motion.dialog.easing, setOff?.go);
  const fall = useFall(true, motion.leaveMs, {
    fall: (done) => {
      if (motion.leaveMs === 0 || gate?.waiting()) { forget(); return false; }
      run(p, 0, motion.leaveMs, motion.dialog.easing, 0, (finished) => { if (finished) done(); });
      setOff?.scrim.current?.(0, motion.leaveMs, motion.dialog.easing);
      return true;
    },
    back: () => {
      follow();
      setOff?.scrim.current?.(1, motion.scrimFadeMs, EASE);
      run(p, 1, motion.dialog.popMs, motion.dialog.easing);
    },
  });
  const { lift, follow } = useStandingLift(fall.left);
  const last = useRef<{ frost?: KeptFrost | null }>({});
  const hold = useMemo(() => holdIn(last), []);
  const heading = useLayerFocus(true, upMs(motion.dialog.popMs));
  // Kept by a listener, as a sheet's place is: an Animated.Value cannot be read when it is wanted.
  const shown = useRef(motion.dialog.popMs === 0 ? 1 : 0);
  useEffect(() => { const id = p.addListener(({ value }) => { shown.current = value; }); return () => p.removeListener(id); }, [p]);
  // Closed inside the short wait for its frost it was never on the screen: a copy that goes would be a flash of it (UI-1170).
  useLeaving(() => (fall.left() || gate?.waiting() ? null : { dialog: true, shown: shown.current, y: 0, scroll: 0, lift, ...last.current, frame: { children: props.children, actions: props.actions } }));
  return <FrostGateContext.Provider value={gate}><FrostHoldContext.Provider value={hold}><LayerHeadingContext.Provider value={heading}><KeptLiftContext.Provider value={lift}><DialogFrame {...props} p={p} caught={fall.left} /></KeptLiftContext.Provider></LayerHeadingContext.Provider></FrostHoldContext.Provider></FrostGateContext.Provider>;
}

function GoingDialog({ leaving, onGone }: { leaving: Leaving; onGone: () => void }) {
  const { motion } = usePG();
  const p = useRef(new Animated.Value(leaving.shown ?? 1)).current;
  const shield = useRef<(() => void) | null>(null);
  useEffect(() => {
    const off = onceDrawn(() => { run(p, 0, motion.leaveMs, motion.dialog.easing, 0, (finished) => { if (finished) onGone(); }); shield.current?.(); });
    return () => { off(); p.stopAnimation(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it goes once
  }, []);
  return (
    <View testID="dialog-leaving" pointerEvents="box-none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <View testID="dialog-leaving-picture" pointerEvents="none" style={styles.overlay}>
        <Scrim opacity={p} />
        <Frosted leaving={leaving}><DialogFrame {...leaving.frame} p={p} /></Frosted>
      </View>
      <Shield off={shield} />
    </View>
  );
}

function DialogFrame({ children, actions, testID, actionsTestID, p, caught }: DialogFrameProps & { p: Animated.Value; /** Whether it takes every touch itself now: it is falling. */ caught?: () => boolean }) {
  const env = usePG();
  const window = useWindowDimensions();
  const keyboard = useKeyboardLift();
  const huge = env.fontScale >= HUGE_TEXT;
  const { more, scroll } = useMoreBelow();
  const from = { translateYDp: env.motion.dialog.fromTranslateYDp, scale: env.motion.dialog.fromScale };
  return (
    <Animated.View onStartShouldSetResponderCapture={caught} style={[styles.center, huge ? styles.centerHuge : null, { bottom: keyboard }, popStyle(p, from)]} pointerEvents="box-none">
      <GlassPanel usage="dialogs" radius={PEBBLE.radius.dialog} testID={testID} style={[styles.card, { maxHeight: window.height - keyboard - (huge ? HUGE_DIALOG_INSET_DP : DG.maxHeightInsetDp), direction: env.direction }]}>
        <PrimaryScope>
          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} {...scroll} contentContainerStyle={[styles.cardContent, actions ? { paddingBottom: DG.gapDp + DIALOG_BAR_OVERLAP_DP } : null]}>{children}</ScrollView>
          {actions ? <ActionBar where="dialog" testID={actionsTestID} padX={DG.padDp} padTop={0} padBottom={DG.padDp} overlap={DIALOG_BAR_OVERLAP_DP} more={more}>{actions}</ActionBar> : null}
        </PrimaryScope>
      </GlassPanel>
    </Animated.View>
  );
}

/** The bar's gradient starts this far over the body: its own top padding, 16 in a sheet (.sbar :153) and 12 in a dialog (.acts :152). */
const BAR_OVERLAP_DP = 16;
const DIALOG_BAR_OVERLAP_DP = 12;
const SCROLL_THROTTLE_MS = 32;
const TALL_FRACTION = 0.86;
const HUGE_DIALOG_INSET_DP = 48;
/** Under a sheet's body, over its buttons: a body that fades ends at them; the shaded bar lies over the body's end. */
const BODY_END_DP = { fades: 0, shaded: S.gapDp + BAR_OVERLAP_DP };
const MORE_THRESHOLD_DP = 4;
const MORE_SHADE_DP = 24;
const SYSTEM_CORNER_DP = 24;
const SYSTEM_GAP_DP = 14;
const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  dock: { justifyContent: 'flex-end', ...StyleSheet.absoluteFill },
  panel: { width: '100%' },
  more: { position: 'absolute', left: 0, right: 0, top: -MORE_SHADE_DP, height: MORE_SHADE_DP, borderBottomWidth: BORDER_DP },
  clearLine: { position: 'absolute', top: -BORDER_DP, height: BORDER_DP },
  system: { width: '100%', borderTopLeftRadius: SYSTEM_CORNER_DP, borderTopRightRadius: SYSTEM_CORNER_DP },
  systemContent: { alignItems: 'center', paddingTop: S.padTopDp, paddingHorizontal: S.padXDp, gap: SYSTEM_GAP_DP },
  dragArea: { paddingTop: S.padTopDp, paddingHorizontal: S.padXDp, gap: S.gapDp, alignItems: 'stretch' },
  handle: { alignSelf: 'center', width: HANDLE.widthDp, height: HANDLE.heightDp, borderRadius: PEBBLE.radius.pill },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { paddingHorizontal: S.padXDp, paddingTop: S.gapDp, gap: S.gapDp },
  actions: { gap: S.gapDp },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: DG.marginXDp, paddingBottom: DIALOG_LIFT_DP * 2 },
  centerHuge: { paddingHorizontal: SPACE.s12, paddingBottom: SPACE.s0 },
  card: { width: '100%', maxWidth: PEBBLE.layout.contentMaxWidth.dialogsMaxDp },
  cardContent: { padding: DG.padDp, gap: DG.gapDp },
});
