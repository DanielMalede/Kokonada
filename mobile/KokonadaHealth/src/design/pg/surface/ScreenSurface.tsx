// A screen: the ink canvas behind, the pebble where the contract places it for this screen, and the screen's one primary
// button slot. A legal or entry screen resolves its colours from the neutral palette whatever mood is passed (T-08).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { rgbaString } from '../color/colour';
import type { BodyWord, MoodPoint } from '../color/mood';
import { PrimaryScope } from '../components/Buttons';
import { GlassScrollContext, GlassScrollNotifyContext, GlassSinkContext, type GlassScrollBus, type GlassSink } from '../glass/GlassPanel';
import { GlassRegistry } from '../glass/glassModel';
import { InkCanvas, type FieldDraw } from '../ink/InkCanvas';
import { inkEffect } from '../ink/inkEffect';
import { inkOpacity } from '../ink/inkModel';
import { inkSpeed, tapEnergy } from '../ink/inkShader';
import { ModalLayerContext, OverlaySlotContext, type ModalLayerApi } from './modalLayer';
import { useInkClock, usePebbleGlide, type Placement, type Ticker } from '../ink/useInkClock';
import { PaletteScope, usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { isEntryScreen, isLegalScreen, isNeutralScreen, placementFor, type ScreenId } from './screens';
import { useMoodPalette } from './useMoodPalette';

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
  /** A test's stepped clock for the palette transitions. */
  ticker?: Ticker;
  /** A test's frame clock for the glass tiles' writes (default: requestAnimationFrame). */
  frame?: FrameScheduler;
  testID?: string;
};

const DEFAULT_RECENCY = 0.85;

export function ScreenSurface({ screen, mood, neutral = false, children, overlays, ticker, frame = realFrame, testID = 'screenSurface' }: ScreenSurfaceProps) {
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
  const { palette, mk, arousal } = useMoodPalette(
    { v: lastPoint.current.valence, a: lastPoint.current.arousal, rec: mood?.recency ?? DEFAULT_RECENCY, body, bodySource, colour: wantsColour && !isNeutralScreen(screen) && !neutral && neutralLayers === 0 },
    env.theme,
    env.reducedMotion,
    ticker,
  );
  // Reduced motion and battery saver both hold the field to one still frame (the contract's lowPowerFallback: redrawn only when
  // the colour changes); battery saver also drops the backdrop blur.
  const frozen = env.motion.fieldFrozen || env.lowPower;
  const effect = useMemo(() => inkEffect(), []);

  // The plain pebble of a legal screen is a decoration: 64dp on a small screen, gone at 200% text (T-14).
  const reflow = PEBBLE.typography.rules.reflow;
  const base = placementFor(screen, size.width, size.height);
  let target: Placement = base;
  if (legal && target.r > 0) {
    if (env.fontScale >= reflow.decorationDroppedAtFontScale) target = { ...target, r: 0 };
    else if (env.small) target = { ...target, r: Math.min(target.r, reflow.decorationShrinkSmallScreenPebbleDp) };
  }
  // The placement glides whole: a pebble that is not wanted glides to nothing, and the ink's own scale glides with it.
  const glided = usePebbleGlide(target, env.motion.pebbleGlideMs);
  const field = useMemo<FieldDraw | null>(
    () => (effect.status === 'ready' ? { effect: effect.effect, speed: inkSpeed({ energy: tapEnergy(arousal), saver: env.lowPower, frozen }), opacity: inkOpacity({ theme: env.theme, mk, fieldOn: true, ink: glided.opacity }) } : null),
    [effect, arousal, env.lowPower, frozen, env.theme, mk, glided.opacity],
  );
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
  // The scroll signal: a list calls notify (useGlassScroll) and every tile measures again.
  const scrollers = useRef(new Set<() => void>()).current;
  const scrollBus = useMemo<GlassScrollBus>(() => ({ subscribe(listener) { scrollers.add(listener); return () => { scrollers.delete(listener); }; } }), [scrollers]);
  const notifyScroll = useCallback(() => { scrollers.forEach((l) => l()); }, [scrollers]);
  // Tiles report from native measure callbacks, one by one, and a scroll makes every tile report: the registry takes each at
  // once (and answers whether it took it), but the canvas hears of them once a frame.
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const scheduled = useRef<unknown>(null);
  const flushGlass = useCallback(() => {
    scheduled.current = null;
    const next = registry.rects();
    setGlass((prev) => (sameRects(prev, next) ? prev : next));
  }, [registry]);
  const queueGlass = useCallback(() => {
    if (scheduled.current === null) scheduled.current = frameRef.current.request(flushGlass);
  }, [flushGlass]);
  useEffect(() => () => {
    if (scheduled.current !== null) frameRef.current.cancel(scheduled.current);
  }, []);
  const sink = useMemo<GlassSink>(() => ({
    set(id, rect) { const taken = registry.set(id, rect); queueGlass(); return taken; },
    remove(id) { registry.remove(id); queueGlass(); },
    origin: () => origin.current,
  }), [registry, queueGlass]);

  return (
    <PrimaryScope>
      <View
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
        <InkCanvas
          width={size.width}
          height={size.height}
          theme={env.theme}
          palette={palette}
          tMs={tMs}
          field={field}
          entry={isEntryScreen(screen)}
          mk={mk}
          breathing={!env.reducedMotion}
          frozen={frozen}
          pebble={glided.r > 3 ? glided : null}
          glass={glass}
          blur={env.blur}
        />
        <GlassSinkContext.Provider value={sink}>
          <GlassScrollContext.Provider value={scrollBus}>
            <GlassScrollNotifyContext.Provider value={notifyScroll}>
              <PaletteScope palette={palette}>
                <ModalLayerContext.Provider value={layerApi}>
                  <View
                    testID={`${testID}.content`}
                    style={styles.content}
                    importantForAccessibility={layers > 0 ? 'no-hide-descendants' : 'auto'}
                    accessibilityElementsHidden={layers > 0}
                  >
                    {children}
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
