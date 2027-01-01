// A screen: the ink canvas behind, the pebble where the contract places it for this screen, and the screen's one primary
// button slot. A legal or entry screen resolves its colours from the neutral palette whatever mood is passed (T-08).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { rgbaString } from '../color/colour';
import type { BodyWord, MoodPoint } from '../color/mood';
import { PrimaryScope } from '../components/Buttons';
import { GlassScrollContext, GlassScrollNotifyContext, GlassSinkContext, placeOnSurface, type GlassScrollBus, type GlassSink, type HostNode } from '../glass/GlassPanel';
import { GlassRegistry } from '../glass/glassModel';
import { InkCanvas, type FieldDraw } from '../ink/InkCanvas';
import { inkEffect } from '../ink/inkEffect';
import { TEXT_TOP_END_DP, inkOpacity, quietFollows } from '../ink/inkModel';
import { inkSpeed, tapEnergy } from '../ink/inkShader';
import { ModalLayerContext, OverlaySlotContext, type ModalLayerApi } from './modalLayer';
import { useInkClock, type Placement, type Ticker } from '../ink/useInkClock';
import type { MoodTarget } from '../color/moodField';
import { PaletteScope, usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { firstPlacement, isEntryScreen, isLegalScreen, isNeutralScreen, placementFor, type ScreenId } from './screens';
import { useMoodPalette } from './useMoodPalette';
import { SurfaceFrameContext, type SurfaceFrame } from './surfaceFrame';
import { QuietTextContext, type QuietEdges, type QuietTextSink } from './quietText';

/** What the user's own taps and body say about the colour of this screen. */
export type SurfaceMood = {
  /** The mood point the taps mean (their mean), or absent before any tap. */
  point?: MoodPoint | null;
  /** 0..1, how fresh it is: 0.85 with a live reading, 0.65 without (the prototype's). Default 0.85. */
  recency?: number;
  /** The body word colouring the pebble before a tap. */
  body?: BodyWord | null;
};

/** The frame clock the tiles' writes ride on: the next display frame. A test steps its own. */
export type FrameScheduler = { request(callback: () => void): unknown; cancel(handle: unknown): void };
const realFrame: FrameScheduler = { request: (callback) => requestAnimationFrame(callback), cancel: (handle) => cancelAnimationFrame(handle as number) };

const sameRects = (a: ReadonlyArray<object>, b: ReadonlyArray<object>): boolean => a.length === b.length && a.every((r, i) => JSON.stringify(r) === JSON.stringify(b[i]));

export type ScreenSurfaceProps = {
  screen: ScreenId;
  mood?: SurfaceMood;
  /** Turn the field neutral whatever the screen (a legal layer the screen shows itself). A legal Sheet does this on its own. */
  neutral?: boolean;
  children?: React.ReactNode;
  /** Layers over the screen (a Sheet, an ErasureDialog): drawn above the content, which is hidden from TalkBack while one is open. */
  overlays?: React.ReactNode;
  /** The "live background" setting (prototype fieldOn): false holds the field still at its off opacity. Default true. */
  liveField?: boolean;
  /** English: the scene stands mirrored (prototype :391, x = 390 - x), so an off-centre pebble moves to the other side. */
  mirrored?: boolean;
  /** A test's stepped clock for the palette transitions. */
  ticker?: Ticker;
  /** A test's frame clock for the glass tiles' writes (default: requestAnimationFrame). */
  frame?: FrameScheduler;
  testID?: string;
};

const DEFAULT_RECENCY = 0.85;

// The frame's context lives in surfaceFrame.ts (a light module); these names stay importable from here.
export { SurfaceFrameContext, useSurfaceFrame, type SurfaceFrame } from './surfaceFrame';

export function ScreenSurface({ screen, mood, neutral = false, liveField = true, mirrored = false, children, overlays, ticker, frame = realFrame, testID = 'screenSurface' }: ScreenSurfaceProps) {
  const env = usePG();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: env.widthDp, height: window.height });
  const legal = isLegalScreen(screen);
  const [neutralLayers, setNeutralLayers] = useState(0);
  const point = mood?.point ?? null;
  const body = mood?.body ?? null;
  const lastPoint = useRef<MoodPoint>({ valence: 0, arousal: 0 });
  if (point) lastPoint.current = point;
  // The prototype's colour rule: the body screen wears colour only from a live body reading; any other screen from a tap or a body.
  const bodySource = body !== null && (screen === 'body' || point === null);
  const wantsColour = screen === 'body' ? bodySource : point !== null || body !== null;
  const moodTarget: MoodTarget = { v: lastPoint.current.valence, a: lastPoint.current.arousal, rec: mood?.recency ?? DEFAULT_RECENCY, body, bodySource, colour: wantsColour && !isNeutralScreen(screen) && !neutral && neutralLayers === 0 };
  const { palette, mk, arousal } = useMoodPalette(
    moodTarget,
    env.theme,
    env.reducedMotion,
    ticker,
  );
  // Reduced motion holds the field to one still frame; battery saver slows it to the prototype's share (:398).
  const frozen = env.motion.fieldFrozen || !liveField;
  const effect = useMemo(() => inkEffect(), []);

  // The plain pebble of a legal screen is a decoration: 64dp on a small screen, gone at 200% text (T-14).
  const reflow = PEBBLE.typography.rules.reflow;
  const base = placementFor(screen, size.width, size.height, env.fontScale);
  let settled: Placement = base;
  if (legal && settled.r > 0) {
    if (env.fontScale >= reflow.decorationDroppedAtFontScale) settled = { ...settled, r: 0 };
    else if (env.small) settled = { ...settled, r: Math.min(settled.r, reflow.decorationShrinkSmallScreenPebbleDp) };
  }
  if (mirrored) settled = { ...settled, cx: size.width - settled.cx };
  // MG-243: the canvas's first frame stands at the prototype's opening place, and from the next frame it glides to the screen's.
  // The screens lay themselves out round the settled place from the start.
  const [opened, setOpened] = useState(false);
  useEffect(() => { setOpened(true); }, []);
  const target: Placement = opened ? settled : firstPlacement(size.width, size.height);
  // The canvas glides to the target itself, on the UI thread (the scene): the surface hands it over once and never re-renders on a
  // glide tick. A pebble that is not wanted is a target of r 0, so it leaves by shrinking.
  const field = useMemo<FieldDraw | null>(
    () => (effect.status === 'ready' ? { effect: effect.effect, speed: inkSpeed({ energy: tapEnergy(arousal), saver: env.lowPower, frozen }), opacity: inkOpacity({ theme: env.theme, mk, fieldOn: liveField, ink: target.opacity }) } : null),
    [effect, arousal, env.lowPower, frozen, env.theme, mk, target.opacity, liveField],
  );
  const frameValue = useMemo<SurfaceFrame>(() => ({ width: size.width, height: size.height, place: settled }), [size.width, size.height, settled.cx, settled.cy, settled.r, settled.opacity]); // eslint-disable-line react-hooks/exhaustive-deps
  // The picture behind the overlays: the canvas and the content, never the overlays themselves (glass -> surface).
  const behind = useRef<React.ComponentRef<typeof View>>(null);
  // This surface's own view: the one that holds the screen and the overlays alike, so any of them can be placed against it.
  const outer = useRef<React.ComponentRef<typeof View>>(null);
  // The three-blob fallback is the only thing the JS clock moves; with the shader it never starts.
  const tMs = useInkClock(frozen || field !== null);

  const registry = useRef(new GlassRegistry(size)).current;
  const [glass, setGlass] = useState<ReturnType<GlassRegistry['rects']>>([]);
  const origin = useRef({ x: 0, y: 0 });
  // Open layers over the content: while any is open the content is hidden from TalkBack.
  const [layers, setLayers] = useState(0);
  const layerApi = useMemo<ModalLayerApi>(() => ({
    open(options) {
      const isNeutral = options?.neutral === true;
      setLayers((n) => n + 1);
      if (isNeutral) setNeutralLayers((n) => n + 1);
      return () => { setLayers((n) => n - 1); if (isNeutral) setNeutralLayers((n) => n - 1); };
    },
  }), []);
  // The signal by which every tile measures again: the surface was resized, an entrance is over.
  const scrollers = useRef(new Set<() => void>()).current;
  const scrollBus = useMemo<GlassScrollBus>(() => ({ subscribe(listener) { scrollers.add(listener); return () => { scrollers.delete(listener); }; } }), [scrollers]);
  const notifyScroll = useCallback(() => { scrollers.forEach((l) => l()); }, [scrollers]);
  // Tiles report from native measure callbacks, one by one, and a scroll makes every tile report: the registry takes each at
  // once (and answers whether it took it), but the canvas hears of them once a frame.
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const scheduled = useRef<unknown>(null);
  // Something was laid out (UI-1175): the tiles and the lists measure again in that same frame, before the canvas is told.
  const movers = useRef(new Set<() => void>()).current;
  const laidOut = useRef(false);
  const measuring = useRef(false);
  const tellCanvas = useCallback(() => {
    if (laidOut.current) {
      laidOut.current = false;
      measuring.current = true; // what they say now is read just below: it asks for no frame of its own
      try { movers.forEach((l) => l()); } finally { measuring.current = false; }
    }
    const next = registry.rects();
    setGlass((prev) => (sameRects(prev, next) ? prev : next));
  }, [registry, movers]);
  const flushGlass = useCallback(() => { scheduled.current = null; tellCanvas(); }, [tellCanvas]);
  // T-3: the canvas hears at the end of the task the reports came in (a layout's onLayout, a scroll event), not on the next frame of the
  // display: a busy JavaScript thread holds that frame back, and an old plate stood where no tile was any more. The frame stays asked
  // for as well, for a task that never ends in a microtask (a test's synchronous act).
  const queueGlass = useCallback(() => {
    if (scheduled.current !== null || measuring.current) return;
    const handle = frameRef.current.request(flushGlass);
    scheduled.current = handle;
    void Promise.resolve().then(() => {
      if (scheduled.current !== handle) return;
      frameRef.current.cancel(handle);
      flushGlass();
    });
  }, [flushGlass]);
  // One commit draws several entrances again: the first has the tiles measure at once, for all of them; the others leave it to the next frame.
  const justTold = useRef(false);
  const tellNow = useCallback(() => {
    if (justTold.current) { queueGlass(); return; }
    justTold.current = true;
    void Promise.resolve().then(() => { justTold.current = false; });
    tellCanvas();
  }, [queueGlass, tellCanvas]);
  useEffect(() => () => {
    if (scheduled.current !== null) frameRef.current.cancel(scheduled.current);
  }, []);
  const sink = useMemo<GlassSink>(() => ({
    set(id, rect) { const taken = registry.set(id, rect); queueGlass(); return taken; },
    // T-5: the plate leaves the canvas now, in the commit that removed its tile (it is said in a layout effect), and does not wait for
    // a frame of the display, which a busy JavaScript thread holds back for hundreds of ms. What stood after it may have moved up: that
    // is measured on the next frame, as before.
    remove(id) {
      registry.remove(id);
      const next = registry.rects();
      setGlass((prev) => (sameRects(prev, next) ? prev : next));
      laidOut.current = true;
      queueGlass();
    },
    origin: () => origin.current,
    backdrop: () => behind.current,
    root: () => outer.current,
    moved(committed = false) {
      if (movers.size === 0 || measuring.current) return;
      laidOut.current = true;
      if (committed) tellNow(); else queueGlass();
    },
    onMoved(listener) { movers.add(listener); return () => { movers.delete(listener); }; },
  }), [registry, queueGlass, tellNow, movers]);

  // Where the text at the top and the bottom stands, asked only where it can reach past the ink's usual bands (UI-714).
  const follows = quietFollows(size.height, env.fontScale);
  const texts = useRef(new Map<string, QuietEdges>()).current;
  const [quiet, setQuiet] = useState<QuietEdges>({});
  const quietText = useMemo<QuietTextSink | null>(() => (follows ? {
    tell(id, edges) {
      if (edges) texts.set(id, edges); else texts.delete(id);
      const tops = [...texts.values()].flatMap((e) => (e.top === undefined ? [] : [e.top]));
      const bottoms = [...texts.values()].flatMap((e) => (e.bottom === undefined ? [] : [e.bottom]));
      const next: QuietEdges = { top: tops.length > 0 ? Math.max(...tops) : undefined, bottom: bottoms.length > 0 ? Math.min(...bottoms) : undefined };
      setQuiet((prev) => (prev.top === next.top && prev.bottom === next.bottom ? prev : next));
    },
    titleEnd(node, end) {
      placeOnSurface(node as unknown as HostNode, sink, { width: 0, height: 0 }, (box) => { if (box.y < TEXT_TOP_END_DP) end(box.y + box.height); });
    },
  } : null), [follows, texts, sink]);

  return (
    <PrimaryScope>
      <View
        ref={outer}
        collapsable={false}
        testID={testID}
        style={[styles.root, { backgroundColor: rgbaString(env.t.ground) }]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== size.width || height !== size.height) {
            registry.resize({ width, height });
            setSize({ width, height });
            notifyScroll(); // the surface moved: every tile measures again
          }
        }}
      >
        <GlassSinkContext.Provider value={sink}>
          <GlassScrollContext.Provider value={scrollBus}>
            <GlassScrollNotifyContext.Provider value={notifyScroll}>
              <PaletteScope palette={palette} mk={mk}>
                <ModalLayerContext.Provider value={layerApi}>
                  <View ref={behind} testID={`${testID}.behind`} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                    <InkCanvas
                      scene={{ place: target, mood: moodTarget }}
                      fieldOn={liveField}
                      saver={env.lowPower}
                      width={size.width}
                      height={size.height}
                      theme={env.theme}
                      palette={palette}
                      tMs={tMs}
                      field={field}
                      entry={isEntryScreen(screen)}
                      quietTop={follows ? quiet.top : undefined}
                      quietBottom={follows ? quiet.bottom : undefined}
                      mk={mk}
                      breathing={!env.reducedMotion}
                      frozen={frozen}
                      pebble={target.r > 3 ? target : null}
                      glass={glass}
                      blur={env.blur}
                    />
                    <SurfaceFrameContext.Provider value={frameValue}>
                      <View
                        testID={`${testID}.content`}
                        style={styles.content}
                        importantForAccessibility={layers > 0 ? 'no-hide-descendants' : 'auto'}
                        accessibilityElementsHidden={layers > 0}
                      >
                        <QuietTextContext.Provider value={quietText}>{children}</QuietTextContext.Provider>
                      </View>
                    </SurfaceFrameContext.Provider>
                  </View>
                  <OverlaySlotContext.Provider value>
                    <View testID={`${testID}.overlays`} style={StyleSheet.absoluteFill} pointerEvents="box-none">{overlays}</View>
                  </OverlaySlotContext.Provider>
                </ModalLayerContext.Provider>
              </PaletteScope>
            </GlassScrollNotifyContext.Provider>
          </GlassScrollContext.Provider>
        </GlassSinkContext.Provider>
      </View>
    </PrimaryScope>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, overflow: 'hidden' }, content: { flex: 1 } });
