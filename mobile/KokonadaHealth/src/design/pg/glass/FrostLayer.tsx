// The frosted screen inside an overlay: the picture of what is behind it (frost.ts), held where the screen is, with the glass
// fill over it. The overlay waits for it before it comes in (frostFirst.ts), so it is glass from its first frame; a picture that
// comes after that wait fades in over the overlay's solid fill; if the capture fails, or blur is off, that fill is simply what stays.
import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PixelRatio, StyleSheet, View, type ViewStyle } from 'react-native';
import { AlphaType, ColorType, makeImageFromView, Skia, type SkImage } from '@shopify/react-native-skia';
import { FROST_COPY_WAIT_MS, type Box, type WindowCopier } from './windowCopy';
import { frostLayerPresent, frostLeaving, useFrostCopyAllowed, useWindowCopier } from './frostCopyPolicy';
import { DRAWN_FRAMES } from '../motion/anim';
import { frostLook } from '../components/glassStyle';
import { BORDER_DP } from '../components/metrics';
import { usePG } from '../theme/PGProvider';
import { FrostGateContext } from './frostFirst';
import { OWN_PICTURE, extremeUnder, frostGrid, frostScrim, makeFrost, type Frost } from './frost';

export type FrostLayerProps = {
  /** The view to picture: the screen, without the overlays. */
  source: React.ComponentRef<typeof View>;
  /** Where the overlay rests on it, in dp, or null until it is measured. */
  panel: { x: number; y: number; width: number; height: number } | null;
  /** The theme's scrim lies between the screen and this overlay (a sheet, a dialog); false for a toast. */
  dimmed: boolean;
  /** The corners of the room it fills, inside the overlay's border. */
  corners: ViewStyle;
};

type Place = NonNullable<FrostLayerProps['panel']>;
/** A frosted picture as it stood on the screen, and where its overlay rested on it. */
export type KeptFrost = { frost: Frost; panel: Place };
/**
 * Given by a layer that goes in a tree of its own (layers.tsx). While the layer is open its FrostLayer leaves in `kept` what is on the
 * screen; the copy that goes is given it with `leaving`, draws it at full from its first frame and never pictures the screen again.
 */
export type FrostHold = { kept: KeptFrost | null; readonly leaving: boolean };
export const FrostHoldContext = createContext<FrostHold | null>(null);

/** The fade of a late picture is half the scrim's, so it is over before the sheet has finished rising. */
const FADE_RATIO = 0.5;

/** A picture of the screen, and, for a window copy, the size it covers in dp (the picture is then the frost's grid itself). */
type Shot = { image: SkImage; size?: { width: number; height: number } };

/**
 * The old way: React Native Skia walks the view tree and draws it again, on the main thread. Async, so a Skia that throws at once
 * is a failed picture, as it was before MB-886, not an effect that throws.
 */
async function walked(source: React.ComponentRef<typeof View>): Promise<Shot | null> {
  const image = await makeImageFromView({ current: source } as unknown as Parameters<typeof makeImageFromView>[0]);
  return image ? { image } : null;
}

function boxOf(source: React.ComponentRef<typeof View>): Promise<Box | null> {
  const measure = (source as { measureInWindow?: (cb: (x: number, y: number, width: number, height: number) => void) => void }).measureInWindow;
  if (typeof measure !== 'function') return Promise.resolve(null);
  return new Promise((done) => { measure.call(source, (x, y, width, height) => done({ x, y, width, height })); });
}

/** What the copy came to: a picture, a refusal (the old walk then), or lateness (the walk once the layer stands). */
type Copied = Shot | 'refused' | 'late';

/**
 * Android's copy of the window, at the frost's grid (MB-886). The measurement and the copy share one wait (RA-A37); what comes after
 * it is dropped and nothing is made from it.
 */
function copied(source: React.ComponentRef<typeof View>, copier: WindowCopier, live: () => boolean, early: () => boolean): Promise<Copied> {
  let over = false;
  const ask = async (): Promise<Copied> => {
    const box = await boxOf(source);
    // RA-A38: set off while it was measured: the window may hold the layer now.
    if (over || !live() || !early()) return 'late';
    if (!box) return 'refused';
    const { cols, rows } = frostGrid(box.width, box.height);
    const copy = await copier(box, cols, rows);
    if (over || !live()) return 'late';
    if (!copy) return 'refused';
    const image = Skia.Image.MakeImage({ width: copy.cols, height: copy.rows, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul }, Skia.Data.fromBytes(copy.rgba), copy.cols * 4);
    return image ? { image, size: { width: box.width, height: box.height } } : 'refused';
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Copied>((done) => { timer = setTimeout(() => { over = true; done('late'); }, FROST_COPY_WAIT_MS); });
  return Promise.race([ask().catch((): Copied => 'refused'), late]).finally(() => clearTimeout(timer));
}

/**
 * T-1: a layer that opens as another goes used to walk the tree at once, 118 to 196 ms of the main thread on the phone. It waits until
 * the window has been drawn without the one that left, counted from the commit that took that one out of the tree, and copies. A lock or an account that changes means the walk.
 */
async function drawnWithout(may: () => 'now' | 'soon' | 'no', live: () => boolean, early: () => boolean): Promise<'copy' | 'walk' | 'late'> {
  let { leaves } = frostLeaving();
  for (let frames = 0; frames < DRAWN_FRAMES;) {
    await new Promise((next) => { requestAnimationFrame(next); });
    // Set off, or closed, meanwhile: the window holds the layer itself now (RA-A38).
    if (!live() || !early()) return 'late';
    const now = frostLeaving();
    if (may() === 'no') return 'walk';
    // RA-7: a layer still falls (a save closes its sheet and shows a toast): a walk would stall that fall, so it is waited out.
    frames = now.falling ? 0 : now.leaves === leaves ? frames + 1 : 1;
    leaves = now.leaves;
  }
  return 'copy';
}

type Way = 'copy' | 'walk' | 'late walk' | 'none';
const trace = (way: Way, started: number) => {
  if (__DEV__) console.log(way === 'copy' ? `[koko-frost] copy ${Date.now() - started}ms` : `[koko-frost] ${way}`);
};

/**
 * The window copy where the phone has it and it may be asked for, else the old walk. Without the module, or when the copy may hold
 * the wrong thing, the walk starts at once, in the same turn as it always did. A refusal falls back to the walk. A copy that is late, or a
 * layer that set off before it could be asked for, leaves the solid fill while the layer comes in: the window holds the layer now, and a
 * walk would stall its rise (RA-A32). Once it stands, `restMs` later, the screen is walked and the frost fades in (RA-3), so no layer
 * stays solid for as long as it is open. A layer that has closed asks for nothing more.
 */
function capture(source: React.ComponentRef<typeof View>, live: () => boolean, copier: WindowCopier | null, early: () => boolean, may: () => 'now' | 'soon' | 'no', restMs: number): Promise<Shot | null> {
  const started = Date.now();
  const walk = (way: Way = 'walk') => walked(source).then((shot) => { if (live()) trace(shot ? way : 'none', started); return shot; });
  const first = copier ? may() : 'no';
  if (!copier || first === 'no') return walk();
  const asked = async (): Promise<Copied> => {
    let way = first === 'now' ? 'copy' : await drawnWithout(may, live, early);
    while (way === 'copy') {
      const { leaves } = frostLeaving();
      const got = await copied(source, copier, live, early);
      if (typeof got === 'string' || !live() || frostLeaving().leaves === leaves) return got;
      // RA-4: another layer left while it was copied, so it may be in that picture: another one, without it.
      got.image.dispose();
      way = await drawnWithout(may, live, early);
    }
    return way === 'late' ? 'late' : 'refused';
  };
  return asked().then(async (got) => {
    if (got === 'refused') return live() ? walk() : null;
    if (got === 'late') {
      if (live()) await new Promise<void>((next) => { setTimeout(() => next(), restMs); });
      while (live() && frostLeaving().falling) await new Promise((next) => { requestAnimationFrame(next); });
      return live() ? walk('late walk') : null;
    }
    trace('copy', started);
    return got;
  });
}

export function FrostLayer({ source, panel: measured, dimmed, corners }: FrostLayerProps) {
  const { t, theme, motion, reducedMotion } = usePG();
  // Asked when the layer asks, after every layout effect of its commit; not a reason to ask again: a lock that comes up later does
  // not picture an open sheet anew.
  const copyAllowed = useFrostCopyAllowed();
  // RA-A43: read when the layer asks, so a new function from the root can never start a second picture.
  const copier = useRef<WindowCopier | null>(null);
  copier.current = useWindowCopier();
  const mayCopy = useRef<() => 'now' | 'soon' | 'no'>(() => 'no');
  // RA-A38: and only while the layer has not set off; once it has, the window holds the layer itself.
  mayCopy.current = () => (!gate || gate.waiting() ? copyAllowed(reducedMotion, dimmed) : 'no');
  /** By when a layer that has set off stands still: the longest way in, a sheet's. */
  const restMs = useRef(0);
  restMs.current = motion.sheet.riseMs;
  const hold = useContext(FrostHoldContext);
  const gate = useContext(FrostGateContext);
  const last = hold?.leaving ? hold : null;
  const [frost, setFrost] = useState<Frost | null>(last?.kept?.frost ?? null);
  const opacity = useRef(new Animated.Value(last ? 1 : 0)).current;
  const panel = last ? last.kept?.panel ?? null : measured;
  const going = last !== null;
  const shown = useRef(false);
  const keep = () => { if (hold && !going && shown.current) hold.kept = frost && panel ? { frost, panel } : null; };
  useEffect(keep);

  // Said in a layout effect: the layer asks in its own effects and in its first layout, and both come after this.
  useLayoutEffect(() => { if (!going) gate?.expect(); }, [going, gate]);
  // Counted in a layout effect too, so a layer that leaves in a commit is known to a layer of that commit before it asks (RA-A33).
  useLayoutEffect(() => frostLayerPresent(going, !dimmed), [going, dimmed]);

  useEffect(() => {
    if (going) return undefined;
    let live = true;
    capture(source, () => live, copier.current, () => !gate || gate.waiting(), () => mayCopy.current(), restMs.current)
      .then((shot) => {
        if (!shot) { if (live) gate?.settle(); return; }
        const { image, size } = shot;
        // The capture is the whole screen at its full size, some ten megabytes: it is let go as soon as it has been read.
        try {
          if (!live) return;
          const made = makeFrost(Skia, image, { pixelRatio: PixelRatio.get(), ground: t.ground, scrim: dimmed ? t.scrim : null, ...(size ? { size } : null) });
          setFrost(made);
          if (!made) gate?.settle();
        } finally {
          image.dispose();
        }
      })
      // A phone that cannot picture the screen keeps the solid fill, which is a finished look of its own.
      .catch(() => { if (live) { setFrost(null); gate?.settle(); } });
    return () => { live = false; };
  }, [source, t, dimmed, going, gate]);

  const scrim = useMemo(() => (frost && panel ? frostScrim(t, extremeUnder(frost, panel, theme)) : null), [frost, panel, t, theme]);
  if (!frost || !panel || !scrim) return null;
  // This Image shows our own picture and can load nothing else (outboundInventory.test.ts exempts it on that ground).
  if (!frost.uri.startsWith(OWN_PICTURE)) return null;
  const show = () => {
    if (going) return;
    shown.current = true;
    if (__DEV__) console.log('[koko-frost] shown');
    keep();
    // In time: it is simply there, and the overlay sets off with it.
    if (gate?.waiting()) { opacity.setValue(1); gate.settle(); return; }
    Animated.timing(opacity, { toValue: 1, duration: motion.scrimFadeMs * FADE_RATIO, useNativeDriver: true }).start();
  };
  // The picture is the size of the screen; the overlay is a window on it. Its place is the screen's own, so what holds it is laid out
  // left to right (styles.frost): under a right-to-left root React Native swaps left and right, and a panel off centre got another part
  // of the screen.
  const window = {
    left: -(panel.x + BORDER_DP),
    top: -(panel.y + BORDER_DP),
    right: -(frost.width - panel.x - panel.width + BORDER_DP),
    bottom: -(frost.height - panel.y - panel.height + BORDER_DP),
  };
  return (
    <Animated.View testID="glass.frost" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.frost, { opacity }]}>
      <Image testID="glass.frost.picture" source={{ uri: frost.uri }} fadeDuration={0} resizeMode="stretch" onLoad={show} style={[styles.picture, window]} />
      <View testID="glass.frost.fill" style={[StyleSheet.absoluteFill, corners, frostLook(t, scrim)]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ frost: { direction: 'ltr' }, picture: { position: 'absolute' } });
