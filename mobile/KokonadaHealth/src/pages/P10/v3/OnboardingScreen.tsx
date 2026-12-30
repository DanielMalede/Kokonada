// P10 onboarding (prototype V.onb, L455-459): three lines, the AI notice under each (DEC-216), one primary button. "דילוג" and
// "להתחיל" mark it seen and lead on (the store's onbFinish: connect while Spotify is not connected, else the board).
// Layout from the reference render (he-dark/onb.json, 390 by 844): skip on the physical left at y 48; the pebble at its scene
// (195, 300, r 104); the line (voice.m 32, centred, 44 from each side) at y 470; three dots at y 594 (the current one 20 wide,
// the others 6, 6 high, 8 apart, the width eases over the state-change time); the primary 262 wide (64 each side), 50 high,
// bottom 110; the notice at bottom 34. The frame scrolls, and its footer is a bounded scroll of its own, so at a large font
// the notice is never clipped (designer must-fix 11).
import React, { useContext, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { usePG } from '../../../design/pg/theme/PGProvider';
import type { StrKey } from '../../../i18n/v3/t';
import { EntryFrame, PROTO, useProtoY } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';
import { SystemInsetsContext } from '../../../design/v2/insets/systemInsets';

const LINES: StrKey[] = ['onb.0', 'onb.1', 'onb.2'];
const DOT = M.dot;
/** CSS `ease`: the transition of L457 names no curve. */
const CSS_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);

/** One dot (L457 `transition: all .3s`): width and colour are one move of one value, so they arrive together. */
function Dot({ index, on }: { index: number; on: boolean }) {
  const { c } = useUi();
  const { reducedMotion } = usePG();
  const progress = useRef(new Animated.Value(on ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (reducedMotion) { progress.setValue(on ? 1 : 0); return undefined; }
    const run = Animated.timing(progress, { toValue: on ? 1 : 0, duration: M.dotMs, easing: CSS_EASE, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [on, reducedMotion, progress]);
  return (
    <Animated.View testID={`onb-dot-${index}`} style={{
      width: progress.interpolate({ inputRange: [0, 1], outputRange: [DOT.other, DOT.current] }), height: DOT.height, borderRadius: DOT.height / 2,
      backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [rgba(c.text3), rgba(c.text1)] }),
    }} />
  );
}
/** The prototype's insets: the primary 64 each side, the notice 40 each side, against the 22 of the screen padding. */
const CTA_INSET = 64 - PROTO.padX;
const NOTICE_INSET = 40 - PROTO.padX;
const LINE_INSET = 44 - PROTO.padX;
/** "דילוג" at the prototype's 44 from the top, and 8 under a taller status bar or cutout (UI-980). */
const SKIP_TOP = 44;
const UNDER_STATUS_BAR = 8;

export function OnboardingScreen() {
  const tr = useT();
  const step = useApp((s) => s.onbStep);
  const a = useActions();
  const y = useProtoY();
  const statusBar = useContext(SystemInsetsContext)?.top ?? 0;
  // The title's line box is 35.84 tall (32 at 1.12); the dots sit 594 from the top: 594 - (470 + 36) below it.
  const dotsGap = y(594, { shift: false }) - y(470 + 36, { shift: false });

  const next = () => { a.onbNext(); };

  return (
    <EntryFrame testID="onboarding" overlayFirst
      overlay={(
        // Physically left in both languages (L455 left:22px): React Native swaps left and right unless what holds the button is
        // left to right. The layer takes no touch of its own.
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 1, direction: 'ltr' }]}>
          <Pressable48 testID="onb-skip" onPress={() => a.onbFinish()} accessibilityLabel={tr('onb.skip')} style={{ position: 'absolute', zIndex: 1, top: Math.max(SKIP_TOP, statusBar + UNDER_STATUS_BAR), left: 22 }}>
            <Txt v="label" tone={2}>{tr('onb.skip')}</Txt>
          </Pressable48>
        </View>
      )}
      footer={(
        <>
          <View testID="onb-cta-wrap" style={{ marginHorizontal: CTA_INSET }}>
            <PrimaryButton label={tr(step >= 2 ? 'onb.start' : 'onb.next')} onPress={next} />
          </View>
          <View style={{ marginTop: space.s40, marginHorizontal: NOTICE_INSET }}><Txt v="caption" tone={3} testID="notice" style={{ textAlign: 'center', lineHeight: 12 * 1.4 }}>{tr('ai.notice')}</Txt></View>
        </>
      )}>
      <View testID="onb-line" style={{ marginTop: y(M.onbLineY), marginHorizontal: LINE_INSET }}>
        <Txt v="voiceM" live role="header" style={{ textAlign: 'center' }}>{tr(LINES[Math.min(step, 2)])}</Txt>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: 'row', justifyContent: 'center', gap: DOT.between, marginTop: dotsGap }}>
        {[0, 1, 2].map((i) => <Dot key={i} index={i} on={i === step} />)}
      </View>
    </EntryFrame>
  );
}
