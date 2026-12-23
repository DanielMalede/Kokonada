// The rows of the music and notification settings: a switch row (one control, 48dp, its state said in words by the
// sub line and by accessibilityState, never by colour alone) and a plain section head. Both are the area's glass kit
// (kit.tsx): the row is a row of a glass group, the head is the prototype's `.lbl`.
import React from 'react';
import { View } from 'react-native';
import { SwitchTrack } from '../../../app/ui/primitives';
import { Lbl, Row } from './kit';

export function Head({ children }: { children: string }) {
  return <Lbl>{children}</Lbl>;
}

/** The switch: the shared track (46 by 28, a 22dp thumb that slides over 300 ms, the prototype's shadow when off); a disabled one is at 40%. */
export function Switch({ on, testID, disabled }: { on: boolean; testID: string; disabled?: boolean }) {
  return <View style={{ opacity: disabled ? 0.4 : 1 }}><SwitchTrack value={on} testID={testID} /></View>;
}

export function ToggleRow({ title, sub, on, disabled, onPress, testID }: {
  title: string; sub?: string; on: boolean; disabled?: boolean; onPress: () => void; testID: string;
}) {
  return (
    <Row testID={testID} role="switch" title={title} sub={sub} state={{ checked: on, disabled: !!disabled }} onPress={onPress} trailing={<Switch on={on} testID={testID} disabled={disabled} />} />
  );
}
