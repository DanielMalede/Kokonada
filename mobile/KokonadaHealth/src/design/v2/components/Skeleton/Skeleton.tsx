// Skeleton (F10 group E; P8 §2 "Loading", P9's pending identity; R5): a static placeholder shape.
//
//   · A bar at radius.xs, or a disc (a full circle), in color.skeleton.fill, at the size the page's spec gives (P8: a
//     64 × 12 day bar, a 40 disc, 96 × 14 and 144 × 12 bars). The sizes are the page's, never this component's.
//   · Static (skeleton.motion 'static'): no shimmer, no pulse, no motion at all (R5). The page crossfades it to its content.
//   · Decorative: hidden from TalkBack and from touch. The page says it is loading in words of its own (ProgressText).
//   · A size that is not a finite, positive number draws nothing rather than a guess.

import React from 'react';
import { View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';

export type SkeletonProps =
  | { readonly shape: 'bar'; readonly width: number; readonly height: number; readonly testID?: string }
  | { readonly shape: 'disc'; readonly size: number; readonly testID?: string };

const positive = (n: number) => Number.isFinite(n) && n > 0;

export function Skeleton(props: SkeletonProps) {
  const tokens = useTokens();
  const [width, height] = props.shape === 'bar' ? [props.width, props.height] : [props.size, props.size];
  if (!positive(width) || !positive(height)) return null;
  const borderRadius = props.shape === 'bar' ? tokens.direction.radius.xs : width / 2;
  return (
    <View
      testID={props.testID ?? 'skeleton'}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height, borderRadius, backgroundColor: tokens.color.skeleton.fill.hex }}
    />
  );
}
