// The focus ring the controls draw while keyboard or D-pad focus is on them (WCAG 2.4.7, 2.4.11): a focus.width keyline in
// the focus token, focus.offset outside the control's shape, following its corner radius. It is drawn over the control's
// own box, in no layout, so focus never moves anything, and it takes no touch. A touch on Android gives a control no
// focus, so a tap never draws it. Shared by Button, IconButton, Link and Checkbox.

import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';

/** Whether focus is on the control, with the two handlers its Pressable takes. */
export function useFocused() {
  const [focused, setFocused] = useState(false);
  const onFocus = useCallback(() => setFocused(true), []);
  const onBlur = useCallback(() => setFocused(false), []);
  return { focused, onFocus, onBlur };
}

export interface FocusRingProps {
  readonly visible: boolean;
  /** The control's own corner radius; the ring's follows it at the offset. */
  readonly radius: number;
  readonly testID: string;
}

export function FocusRing({ visible, radius, testID }: FocusRingProps) {
  const tokens = useTokens();
  if (!visible) return null;
  const out = tokens.base.focus.offset + tokens.base.focus.width;
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[styles.ring, { top: -out, bottom: -out, left: -out, right: -out, borderWidth: tokens.base.focus.width, borderColor: tokens.color.focus.hex, borderRadius: radius + out }]}
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute' },
});
