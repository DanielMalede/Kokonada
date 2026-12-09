// The strip slot (B1 P1 spec §2 "Strip slot", X-2; P1-L B; architect G4 P1-5): P1 defines the slot only.
// The injected ShellPorts.nowPlaying.Strip owns its presence, its tap and its link back (B2 G8-6); the
// slot reads only its laid-out height. No media component and no ports/playback.ts enters P1's closure:
// with nothing injected the slot is empty and takes no space.

import React from 'react';
import { View } from 'react-native';
import type { StripPlacement } from './contract.ts';
import { useShell } from './shellContext.ts';

export function StripSlot({ placement, onHeight }: { readonly placement: StripPlacement; readonly onHeight?: (height: number) => void }) {
  const { ports } = useShell();
  const Strip = ports.nowPlaying?.Strip;
  if (!Strip) return null;
  return (
    <View testID={`stripSlot.${placement}`} onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      <Strip placement={placement} />
    </View>
  );
}
