// The bottom sheet (T-18): glass, 30dp top corners, at most 88% of the screen, drag the handle down to close, a bar of buttons
// over the end of a scrolling body, a scrim behind. Drawn in the root of the screen, never in a Modal (a Modal is a separate window
// that the ink canvas, the glass registry and the primary-button scope cannot see). A consent sheet is full screen on a small
// screen and at 200% text. Its parts and its motion are layers.tsx, shared with the v3 screens' sheet.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBackToClose, useModalLayer } from '../surface/modalLayer';
import { usePG } from '../theme/PGProvider';
import { PEBBLE } from '../tokens/pebble.generated';
import { PGText } from './PGText';
import { LayerSetOff, RisingSheet, Scrim } from './layers';

export { dragDecision } from './layers';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** The sticky bar under the body (the one primary button of the sheet). */
  actionBar?: React.ReactNode;
  /** A legal sheet (consent, a document): the field behind it turns neutral while it is open, over any screen. */
  legal?: boolean;
  /** An action is under way: the back button, the scrim and the handle do not close it. */
  busy?: boolean;
  /** Full screen on a small screen and at 200% text (the consent sheet). */
  fullScreenOnSmall?: boolean;
  children?: React.ReactNode;
  testID?: string;
};

export function Sheet({ visible, onClose, title, actionBar, busy = false, legal = false, fullScreenOnSmall = false, children, testID = 'sheet' }: SheetProps) {
  const env = usePG();
  const [mounted, setMounted] = useState(visible);
  useEffect(() => { if (visible) setMounted(true); }, [visible]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const close = useCallback(() => { if (!busyRef.current) onCloseRef.current(); }, []);
  useModalLayer(visible, 'Sheet', { neutral: legal });
  useBackToClose(visible, close, busy);

  if (!mounted) return null;
  const full = fullScreenOnSmall && (env.small || env.fontScale >= PEBBLE.typography.rules.reflow.decorationDroppedAtFontScale);
  return (
    <View style={styles.overlay} pointerEvents="box-none" accessibilityViewIsModal testID={testID}>
      <LayerSetOff>
        <Scrim testID={`${testID}.scrim`} onPress={busy ? undefined : onClose} />
        <RisingSheet testID={testID} full={full} actions={actionBar} closing={!visible} onPull={close} onGone={() => setMounted(false)}
          head={title ? <PGText step="voice.s" accessibilityRole="header">{title}</PGText> : null}>
          {children}
        </RisingSheet>
      </LayerSetOff>
    </View>
  );
}

const styles = StyleSheet.create({ overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' } });
