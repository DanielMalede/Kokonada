// The frosted screen inside an overlay: the picture of what is behind it (frost.ts), held where the screen is, with the glass
// fill over it. The overlay waits for it before it comes in (frostFirst.ts), so it is glass from its first frame; a picture that
// comes after that wait fades in over the overlay's solid fill; if the capture fails, or blur is off, that fill is simply what stays.
import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PixelRatio, StyleSheet, View, type ViewStyle } from 'react-native';
import { makeImageFromView, Skia, type SkImage } from '@shopify/react-native-skia';
import { frostLook } from '../components/glassStyle';
import { BORDER_DP } from '../components/metrics';
import { usePG } from '../theme/PGProvider';
import { FrostGateContext } from './frostFirst';
import { OWN_PICTURE, extremeUnder, frostScrim, makeFrost, type Frost } from './frost';

export type FrostLayerProps = {
  /** The view to picture: the screen, without the overlays. */
  source: React.ComponentRef<typeof View>;
  /** Where the overlay rests on it, in dp, or null until it is measured. */
  panel: { x: number; y: number; width: number; height: number } | null;
  /** The theme's scrim lies between the screen and this overlay (a sheet, a dialog); false for a toast. */
  dimmed: boolean;
  /** The overlay's own corners. */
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

async function capture(source: React.ComponentRef<typeof View>): Promise<SkImage | null> {
  return makeImageFromView({ current: source } as unknown as Parameters<typeof makeImageFromView>[0]);
}

export function FrostLayer({ source, panel: measured, dimmed, corners }: FrostLayerProps) {
  const { t, theme, motion } = usePG();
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

  useEffect(() => {
    if (going) return undefined;
    let live = true;
    capture(source)
      .then((image) => {
        if (!image) { if (live) gate?.settle(); return; }
        // The capture is the whole screen at its full size, some ten megabytes: it is let go as soon as it has been read.
        try {
          if (!live) return;
          const made = makeFrost(Skia, image, { pixelRatio: PixelRatio.get(), ground: t.ground, scrim: dimmed ? t.scrim : null });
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
    keep();
    // In time: it is simply there, and the overlay sets off with it.
    if (gate?.waiting()) { opacity.setValue(1); gate.settle(); return; }
    Animated.timing(opacity, { toValue: 1, duration: motion.scrimFadeMs * FADE_RATIO, useNativeDriver: true }).start();
  };
  // The picture is the size of the screen; the overlay is a window on it. All four edges are given, and no width, because a
  // right to left layout swaps left and right.
  const window = {
    left: -(panel.x + BORDER_DP),
    top: -(panel.y + BORDER_DP),
    right: -(frost.width - panel.x - panel.width + BORDER_DP),
    bottom: -(frost.height - panel.y - panel.height + BORDER_DP),
  };
  return (
    <Animated.View testID="glass.frost" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Image testID="glass.frost.picture" source={{ uri: frost.uri }} fadeDuration={0} resizeMode="stretch" onLoad={show} style={[styles.picture, window]} />
      <View testID="glass.frost.fill" style={[StyleSheet.absoluteFill, corners, frostLook(t, scrim)]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ picture: { position: 'absolute' } });
