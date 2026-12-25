// The frosted screen inside an overlay: the picture of what is behind it (frost.ts), held where the screen is, with the glass
// fill over it. It fades in over the overlay's solid fill while the overlay is still coming in, so there is no jump; if the
// capture fails, or blur is off, the solid fill is simply what stays.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PixelRatio, StyleSheet, View, type ViewStyle } from 'react-native';
import { makeImageFromView, Skia, type SkImage } from '@shopify/react-native-skia';
import { frostLook } from '../components/glassStyle';
import { BORDER_DP } from '../components/metrics';
import { usePG } from '../theme/PGProvider';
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

/** The fade is half the scrim's, so it is over before the sheet has finished rising. */
const FADE_RATIO = 0.5;

async function capture(source: React.ComponentRef<typeof View>): Promise<SkImage | null> {
  return makeImageFromView({ current: source } as unknown as Parameters<typeof makeImageFromView>[0]);
}

export function FrostLayer({ source, panel, dimmed, corners }: FrostLayerProps) {
  const { t, theme, motion } = usePG();
  const [frost, setFrost] = useState<Frost | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let live = true;
    capture(source)
      .then((image) => {
        if (!image) return;
        // The capture is the whole screen at its full size, some ten megabytes: it is let go as soon as it has been read.
        try {
          if (live) setFrost(makeFrost(Skia, image, { pixelRatio: PixelRatio.get(), ground: t.ground, scrim: dimmed ? t.scrim : null }));
        } finally {
          image.dispose();
        }
      })
      // A phone that cannot picture the screen keeps the solid fill, which is a finished look of its own.
      .catch(() => { if (live) setFrost(null); });
    return () => { live = false; };
  }, [source, t, dimmed]);

  const scrim = useMemo(() => (frost && panel ? frostScrim(t, extremeUnder(frost, panel, theme)) : null), [frost, panel, t, theme]);
  if (!frost || !panel || !scrim) return null;
  // This Image shows our own picture and can load nothing else (outboundInventory.test.ts exempts it on that ground).
  if (!frost.uri.startsWith(OWN_PICTURE)) return null;
  const show = () => Animated.timing(opacity, { toValue: 1, duration: motion.scrimFadeMs * FADE_RATIO, useNativeDriver: true }).start();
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
