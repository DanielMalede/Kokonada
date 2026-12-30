// P13 the crash screen (V.crash, prototype:887; actions crashre :915, mailrep :914). It is what the app shows when the app
// itself failed, so it stands on react-native and the token data alone: no provider, no store, no Skia canvas, no loaded
// font (a face that did not load falls back to the system's). It draws its own plain pebble where the field's would be.
// Nothing about the error reaches it but a short code (crashCode); there is no message, no stack and no user data on it.
//
// The report button and its note are drawn only when `onReport` is given: today there is no support address (owner
// decision), so the boundary passes none and the screen shows "reopen" alone.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type TextStyle } from 'react-native';
import { themes, rgba, type ThemeName } from '../../../app/theme/pebble';
import { rgbaString } from '../../../design/pg/color/colour';
import { fontFace } from '../../../design/v2/typeface/faces';
import { PEBBLE } from '../../../design/pg/tokens/pebble.generated';
import { t, type Lang } from '../../../i18n/v3/t';
import { OFFLINE, PLAIN, blockTop, offlineTop, plainBox } from './plainMetrics';
import { watchOnline } from './crashOffline';
import { CrashEntrance } from './CrashEntrance';

/** The pebble's place in the prototype's frame (SCN.crash, :900): x 195, y 300, radius 84. */
const PEBBLE_AT = { x: 195, y: 300, r: 84, frameWidth: 390 } as const;
const LRI = '\u2066';
const PDI = '\u2069';
const TARGET = 48;

/** A bundled face, or nothing (the system face) if the app does not hold it: this screen must never throw while drawing. */
function face(family: string, weight: number): TextStyle {
  try {
    return fontFace(family, weight);
  } catch {
    return {};
  }
}

const VOICE_CAP = PEBBLE.typography.scale['voice.m'].sizeSp['200%'] / PEBBLE.typography.scale['voice.m'].sizeSp['100%'];

export type CrashScreenProps = {
  theme: ThemeName;
  lang: Lang;
  /** Short, from crashCode: "K-7F3A". */
  code: string;
  onReopen: () => void;
  /** Present only when a support address exists. */
  onReport?: () => void;
  /** The window's size; the window's own by default. */
  frame?: { width: number; height: number };
  /** The surface's pebble is not there when the app failed: draw a plain one (the boundary does; a test of the text can turn it off). */
  pebble?: boolean;
};

export function CrashScreen({ theme, lang, code, onReopen, onReport, frame, pebble = true }: CrashScreenProps) {
  const window = useWindowDimensions();
  // Nothing but this screen's own view is read: it is drawn when the app failed, so it takes no provider, no context and no store. Its
  // own measured size is the frame it stands in; on an edge-to-edge Android that runs under the navigation bar the window leaves
  // out, and the difference is the bar's inset. Until it is measured (or if it never is) the window and the prototype's margin.
  const [own, setOwn] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width: w, height: h } = e?.nativeEvent?.layout ?? { width: 0, height: 0 };
    setOwn((prev) => (prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }));
  };
  // The connection, read straight from the network module (crashOffline: react-native alone, cannot throw). Unknown means no line.
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => watchOnline(setOnline), []);
  const offline = online === false;
  const measured = own && own.width > 0 && own.height > 0 ? own : null;
  const { width, height } = frame ?? measured ?? window;
  const { bottom } = frame ? { bottom: PLAIN.bottom } : plainBox(window, measured, measured ? measured.height - window.height : null);
  const c = themes[theme];
  const direction = lang === 'he' ? 'rtl' : 'ltr';
  const text = (size: number, line: number, color: string, weight = 400, family = 'Heebo'): TextStyle => ({
    ...face(family, weight), fontSize: size, lineHeight: line, color, textAlign: 'left', writingDirection: direction,
  });

  return (
    <View testID="crash" onLayout={onLayout} style={[styles.fill, { backgroundColor: c.ground, direction }]}>
      <CrashEntrance>
      {pebble ? <PlainPebble theme={theme} width={width} height={height} /> : null}
      {offline ? <OfflineBar theme={theme} lang={lang} height={height} /> : null}
      <View testID="crash-block" style={{ position: 'absolute', top: blockTop(height, offline), bottom, left: PLAIN.inset, right: PLAIN.inset }}>
        <ScrollView style={styles.fill} fadingEdgeLength={{ start: 0, end: PLAIN.fadeBottom }}
          contentContainerStyle={{ paddingTop: PLAIN.scrollPadTop, paddingBottom: PLAIN.scrollTail, gap: PLAIN.scrollGap }}>
          <Text testID="crash-title" accessibilityRole="header" allowFontScaling maxFontSizeMultiplier={VOICE_CAP}
            style={text(PLAIN.title.size, PLAIN.title.line, rgba(c.text1), 400, 'Bellefair')}>{t('crash.title', lang)}</Text>
          <Text testID="crash-body" allowFontScaling style={text(PLAIN.body.size, PLAIN.body.line, rgba(c.text2))}>{t('crash.body', lang)}</Text>
          <Text testID="crash-code" allowFontScaling style={text(PLAIN.small.size, PLAIN.small.line, rgba(c.text3))}>
            {t('crash.code', lang, { code: `${LRI}${code}${PDI}` })}
          </Text>
        </ScrollView>
        <View testID="crash-actions" style={{ gap: PLAIN.actionsGap, marginTop: PLAIN.blockGap }}>
          <Pressable testID="crash-reopen" accessibilityRole="button" accessibilityLabel={t('crash.reopen', lang)} onPress={onReopen}
            style={({ pressed }) => [styles.primary, { backgroundColor: rgba(c.primaryFill), opacity: pressed ? 0.85 : 1 }]}>
            <Text allowFontScaling style={{ ...face('Heebo', 600), fontSize: PLAIN.body.size, lineHeight: PLAIN.ctaLine, color: rgba(c.primaryText) }}>{t('crash.reopen', lang)}</Text>
          </Pressable>
          {onReport ? (
            <>
              <Pressable testID="crash-report" accessibilityRole="button" accessibilityLabel={t('crash.report', lang)} onPress={onReport}
                style={({ pressed }) => [styles.link, { opacity: pressed ? 0.85 : 1 }]}>
                <Text testID="crash-report-label" allowFontScaling style={{ ...text(PLAIN.link.size, PLAIN.link.line, rgba(c.text2)), textAlign: 'center', textDecorationLine: 'underline' }}>{t('crash.report', lang)}</Text>
              </Pressable>
              <Text testID="crash-note" allowFontScaling style={{ ...text(PLAIN.small.size, PLAIN.small.line, rgba(c.text3)), textAlign: 'center' }}>{t('crash.note', lang)}</Text>
            </>
          ) : null}
        </View>
      </View>
      </CrashEntrance>
    </View>
  );
}

/**
 * The prototype's offline bar (.offl, :86) on the entry screens: a struck cloud and one line, 46 from the top. Plain: a tint and a
 * hairline from the theme's own ink instead of the surface's glass, and the cloud built of two views instead of an icon component.
 */
function OfflineBar({ theme, lang, height }: { theme: ThemeName; lang: Lang; height: number }) {
  const c = themes[theme];
  const ink = theme === 'night' ? PEBBLE.themes.night.text[1] : PEBBLE.themes.day.text[1];
  const line = rgba(c.text2);
  return (
    <View testID="crash-offline" accessibilityLiveRegion="polite" pointerEvents="none"
      style={{
        position: 'absolute', top: offlineTop(height), left: OFFLINE.inset, right: OFFLINE.inset, flexDirection: 'row', alignItems: 'center',
        gap: OFFLINE.between, paddingVertical: OFFLINE.padY, paddingHorizontal: OFFLINE.padX, borderRadius: OFFLINE.radius,
        backgroundColor: rgbaString(ink, OFFLINE.fillAlpha), borderWidth: PLAIN.rim, borderColor: rgbaString(ink, OFFLINE.rimAlpha),
      }}>
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: OFFLINE.icon, height: OFFLINE.icon, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: OFFLINE.icon - 2, height: OFFLINE.icon / 2, borderRadius: OFFLINE.icon / 3, borderWidth: OFFLINE.stroke, borderColor: line }} />
        <View style={{ position: 'absolute', width: OFFLINE.icon + 2, height: OFFLINE.stroke, backgroundColor: line, transform: [{ rotate: '45deg' }] }} />
      </View>
      <Text testID="crash-offline-text" allowFontScaling style={{ ...face('Heebo', 400), flexShrink: 1, fontSize: OFFLINE.text, lineHeight: OFFLINE.line, color: rgba(c.text1), textAlign: 'left', writingDirection: lang === 'he' ? 'rtl' : 'ltr' }}>
        {t('banner.entryOffline', lang)}
      </Text>
    </View>
  );
}

/**
 * The pebble when nothing else can draw it: a disc with a rim and one soft highlight, from the theme's own colours. It is
 * not the surface's living pebble (no field, no breathing, no mood): it is the one thing on this screen that has to work
 * with nothing loaded.
 */
function PlainPebble({ theme, width, height }: { theme: ThemeName; width: number; height: number }) {
  const sx = width / PEBBLE_AT.frameWidth;
  const sy = height / PLAIN.baseHeight;
  const r = PEBBLE_AT.r * Math.min(sx, sy);
  const c = themes[theme];
  const ink = theme === 'night' ? PEBBLE.themes.night.text[1] : PEBBLE.themes.day.text[1];
  return (
    <View testID="crash-pebble" accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none"
      style={{
        direction: 'ltr', position: 'absolute', left: PEBBLE_AT.x * sx - r, top: PEBBLE_AT.y * sy - r, width: r * 2, height: r * 2, borderRadius: r,
        backgroundColor: rgbaString({ hex: c.ground }, theme === 'night' ? 0.92 : 0.7), borderWidth: PLAIN.rim, borderColor: rgbaString(ink, 0.32),
      }}>
      <View style={{ position: 'absolute', left: r * 0.42, top: r * 0.42, width: r * 0.5, height: r * 0.22, borderRadius: r, backgroundColor: rgbaString(ink, theme === 'night' ? 0.55 : 0.85), transform: [{ rotate: '-24deg' }] }} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  primary: { minHeight: PLAIN.ctaHeight, minWidth: TARGET, borderRadius: PEBBLE.radius.pill, paddingHorizontal: PLAIN.ctaPadX, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  link: { minHeight: PLAIN.linkHeight, minWidth: TARGET, paddingHorizontal: PLAIN.linkPadX, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
