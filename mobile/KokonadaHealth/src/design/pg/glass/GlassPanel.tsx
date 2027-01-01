// A glass panel: a tile, the secondary CTA, the tab bar, a sheet, a dialog. Its View paints the whole look (glassStyle.ts); what
// is behind it is blurred by whoever owns that: the ink canvas for a panel over the ink (it registers its rectangle with the
// surface), a frosted picture of the screen for a panel over other views (FrostLayer). Either one arriving late, or never,
// changes only how sharp the backdrop is: the fill, the sheen, the border and the shadow are there from the first frame.
import React, { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { glassLook, overlayLook, type GlassKind } from '../components/glassStyle';
import { usePG } from '../theme/PGProvider';
import { BORDER_DP } from '../components/metrics';
import { ceilingEffect } from './ceiling';
import { FROST_CEILING_MS } from './frostFirst';
import { FrostLayer } from './FrostLayer';
import { glassSpec, isOverlayUsage, type GlassEnterLink, type GlassRect, type GlassScrollLink, type GlassUsage } from './glassModel';

export type HostNode = React.ComponentRef<typeof View>;
type Box = { x: number; y: number; width: number; height: number };

/** Where a tile reports its rectangle; `set` says whether the surface took it. */
export type GlassSink = {
  set(id: string, rect: GlassRect): boolean;
  remove(id: string): void;
  origin(): { x: number; y: number };
  /** The view holding everything an overlay lies over (the ink canvas and the screen), and none of the overlays. Without it an overlay keeps its solid fill. */
  backdrop?(): HostNode | null;
  /**
   * The surface's own view, which holds the pictured view and the overlays: what every place on the surface is measured against. Fabric
   * places a node only against a view it lies in, and an overlay does not lie in `backdrop` (F-15). The two start at the same point.
   */
  root?(): HostNode | null;
  /**
   * Something on the surface was laid out. React Native tells a view only of a layout of its own, never that what stands around it moved it,
   * so whoever hears of a layout says so here, and on the next frame every tile and every list measures again where it stands (UI-1175).
   * `committed`: said in a layout effect, where Fabric has laid the commit out already: they measure at once, and the plates move with it.
   */
  moved?(committed?: boolean): void;
  /** Called when they are to measure. */
  onMoved?(listener: () => void): () => void;
};
export const GlassSinkContext = createContext<GlassSink | null>(null);

/** A signal to measure again. */
export type GlassScrollBus = { subscribe(listener: () => void): () => void };
export const GlassScrollContext = createContext<GlassScrollBus | null>(null);
/**
 * Every tile on the surface measures again (the surface provides it): it was resized, a screen's entrance is over. Never for a scroll: a
 * place measured on Fabric leaves the offset out, so a list of tiles is a GlassScrollView, whose offset the canvas follows (RA-11).
 */
export const GlassScrollNotifyContext = createContext<(() => void) | null>(null);

/** The list a tile is in, when that list is a GlassScrollView. */
export type GlassScrollHost = GlassScrollBus & { link: GlassScrollLink; content(): HostNode | null; box(): Box | null };
export const GlassScrollHostContext = createContext<GlassScrollHost | null>(null);

/** The entrance of the screen a tile is on (motion/Enter.tsx), while it runs; null once it is over. */
export const EnterMotionContext = createContext<GlassEnterLink | null>(null);

const sameBox = (a: Box | null, b: Box): boolean => a !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** A place that was refused is said, so that a trace never reads as if the glass were there (F-15). */
function notPlaced(what: string): void {
  if (__DEV__) console.log(`[koko-frost] not placed: ${what}`);
}

/** How often a layer's place is asked for in the window, and how many times (three seconds): a finger may hold it on its way. */
const ASK_AGAIN_MS = 100;
const MOST_ASKS = 30;

/** Where a node stands now, seen from the surface: with its transforms, so only for one that stands still. */
function placeInWindow(node: HostNode, root: HostNode, place: (box: Box) => void): void {
  root.measureInWindow((left, top) => node.measureInWindow((x, y, width, height) => { if (width > 0 && height > 0) place({ x: x - left, y: y - top, width, height }); }));
}

/** Where a node rests on the surface. Measured against the surface's own view when it has one: that leaves out a transform, so a page or a sheet that is still moving in gives the place it will rest at. */
export function placeOnSurface(node: HostNode, sink: GlassSink, size: { width: number; height: number }, place: (box: Box) => void, refused: () => void = () => notPlaced('a view of the page')): void {
  const root = sink.root?.();
  if (root) {
    node.measureLayout(root, (x, y, width, height) => place({ x, y, width, height }), refused);
    return;
  }
  node.measureInWindow((x, y) => {
    const o = sink.origin();
    place({ x: x - o.x, y: y - o.y, width: size.width, height: size.height });
  });
}

export type GlassPanelProps = {
  usage: GlassUsage;
  radius: number;
  /**
   * What is behind the panel. "ink": only the field and the pebble, so the canvas blurs it live (the default for tiles and the
   * secondary CTA). "content": other views, so a sheet, a dialog or a toast gets a frosted picture of them (their default).
   * The tab bar may say "ink" once the list above it fades out before it (GlassScrollView fadeBottom); by default it is solid.
   */
  over?: 'ink' | 'content';
  /** False for an overlay with no scrim behind it (a toast). Default true. */
  dimmed?: boolean;
  /** A button or a pill has the control border and no text at level 3. Default 'panel'. */
  kind?: GlassKind;
  /** A blur of its own behind a tile over the ink, where it is not the glass's 18 (the legal plate's 14): a pass of its own. */
  blurDp?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: React.ReactNode;
};

export function GlassPanel({ usage, radius, over, dimmed = true, kind = 'panel', blurDp, style, testID, children }: GlassPanelProps) {
  const env = usePG();
  // An overlay that says it is over the ink is a tile to the canvas.
  const drawnAs: GlassUsage = over === 'ink' && isOverlayUsage(usage) ? 'tiles' : usage;
  const spec = glassSpec(env, drawnAs);
  const sink = useContext(GlassSinkContext);
  const bus = useContext(GlassScrollContext);
  const list = useContext(GlassScrollHostContext);
  const enter = useContext(EnterMotionContext);
  const id = useId();
  const ref = useRef<HostNode>(null);
  const size = useRef<{ width: number; height: number } | null>(null);
  // The canvas works behind the panel: it blurs, and it holds the light down to what the text can stand (alone, with blur off).
  const ceiling = ceilingEffect() !== null;
  const onInk = spec.kind === 'blur' || (spec.kind === 'fallback' && ceiling);
  const [refused, setRefused] = useState(false);
  const frosted = env.blur && spec.kind === 'solid' && (usage !== 'tabBar' || over === 'content');
  const source = frosted ? sink?.backdrop?.() ?? null : null;
  const [rest, setRest] = useState<Box | null>(null);
  /** The wait for a layer to stand, when its place was refused; its longest way in is a sheet's. */
  const standing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** That this panel gets no frost was said. */
  const unplaced = useRef(false);
  const { riseMs } = env.motion.sheet;

  const measure = useCallback(() => {
    const node = ref.current;
    // Against the surface's own view measureLayout gives the size too, so a tile can measure before its first onLayout: in the layout
    // effects of the commit that mounted it, where Fabric has laid it out already (T-5). Measured in the window, it needs its onLayout.
    const last = size.current ?? (sink?.root?.() || list ? { width: 0, height: 0 } : null);
    if (!sink || !last || !node) return;
    if (frosted) {
      const root = sink.root?.();
      if (!root) {
        // Nothing to place it against: no frost at all. Its first layout is when that is known; before it the surface's own view may still be on its way.
        if (size.current && sink.backdrop?.() && !unplaced.current) { unplaced.current = true; notPlaced(usage); }
        return;
      }
      const put = (box: Box) => setRest((was) => (sameBox(was, box) ? was : box));
      placeOnSurface(node, sink, last, put, () => {
        if (standing.current !== undefined) return;
        notPlaced(usage);
        // In the window its place holds the way it still has to go: asked there once the layer should stand, by then the frost fades in, and
        // again until two answers agree, for a finger may hold it (RA-13). One that never stands keeps its solid fill: no picture at a wrong place.
        let asked = 0;
        let before: Box | null = null;
        const ask = () => {
          asked += 1;
          standing.current = asked < MOST_ASKS ? setTimeout(ask, ASK_AGAIN_MS) : undefined;
          placeInWindow(node, root, (box) => {
            if (!sameBox(before, box)) { before = box; return; }
            clearTimeout(standing.current);
            standing.current = undefined;
            put(box);
          });
        };
        standing.current = setTimeout(ask, FROST_CEILING_MS + riseMs);
      });
      return;
    }
    if (!onInk) return;
    const own = { ...(blurDp === undefined ? null : { blurDp }), ...(enter ? { enter } : null) };
    if (!list) {
      placeOnSurface(node, sink, last, (box) => { setRefused(sink.set(id, { ...box, radius, usage: drawnAs, ...own }) === false); });
      return;
    }
    const content = list.content();
    const box = list.box();
    if (!content || !box) return; // the list tells its tiles when it knows its own place
    node.measureLayout(content, (x, y, width, height) => {
      setRefused(sink.set(id, { x: box.x + x, y: box.y + y, width, height, radius, usage: drawnAs, link: list.link, clipTop: box.y, clipBottom: box.y + box.height, ...own }) === false);
    }, () => notPlaced('a tile in its list'));
  }, [sink, list, enter, onInk, frosted, id, radius, usage, drawnAs, blurDp, riseMs]);

  // Layout effects, all of them (T-5): the plate leaves the canvas in the commit that removes the tile, and a new tile is measured,
  // and listens, before the commit that mounted it is over, so its plate comes with it. A passive effect waits for a painted frame.
  useLayoutEffect(() => () => sink?.remove(id), [sink, id]);
  useLayoutEffect(() => { if (!onInk) sink?.remove(id); else measure(); }, [onInk, sink, id, measure]);
  // An overlay is moved by its holder (a keyboard lifts the sheet's dock, a toast goes to another edge) with no layout of its own to hear of: its
  // place is asked in every commit that draws it, from the layout of that commit, or its picture would travel with it.
  useLayoutEffect(() => { if (frosted) measure(); });
  useEffect(() => () => clearTimeout(standing.current), []);
  // A tile in a GlassScrollView moves with it and measures again only when the list itself does; any other, on every signal.
  const signal = list ?? bus;
  useLayoutEffect(() => (onInk && signal ? signal.subscribe(measure) : undefined), [onInk, signal, measure]);
  // Whatever moves it. A tile in a list is told by its list, which finds its own place first; a frosted panel lies over the lists.
  const inList = list !== null && !frosted;
  useLayoutEffect(() => ((onInk || frosted) && !inList ? sink?.onMoved?.(measure) : undefined), [onInk, frosted, inList, sink, measure]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    size.current = { width, height };
    measure();
    sink?.moved?.(); // what it pushed has no layout of its own to hear of
  };

  const overlay = spec.kind === 'solid';
  return (
    <View ref={ref} testID={testID} onLayout={onLayout} style={[overlay ? overlayLook(env, radius) : glassLook(env, radius, kind, onInk && ceiling && sink !== null && !refused), styles.clip, style]}>
      {source ? <FrostLayer source={source} panel={rest} dimmed={dimmed} corners={cornersOf(radius, style)} /> : null}
      {/* Glass inside an overlay lies over the overlay, not over the ink: it must not ask the canvas for a blur behind it. */}
      {overlay ? <GlassSinkContext.Provider value={null}>{children}</GlassSinkContext.Provider> : children}
    </View>
  );
}

const CORNERS = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'] as const;
/** The inside of the panel's border, corner by corner, its style's own over its radius (a sheet squares its bottom ones): what lies in the border and is as round as its outside leaves a dark line along it. */
function cornersOf(radius: number, style: StyleProp<ViewStyle>): ViewStyle {
  const own = StyleSheet.flatten(style) ?? {};
  const inside = (r: unknown) => (typeof r === 'number' ? Math.max(0, r - BORDER_DP) : r);
  const squared = CORNERS.filter((k) => own[k] !== undefined).map((k) => [k, inside(own[k])]);
  return { borderRadius: inside(own.borderRadius ?? radius) as ViewStyle['borderRadius'], ...(Object.fromEntries(squared) as ViewStyle) };
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
