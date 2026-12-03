// ProgressTrack (F10 G8-6; P3 §2 item 11; QA-131, RA-79, CMP-016): a read-only, stepped readout of where the track is.
//
//   · A slider.track (4) bar, the elapsed part in text.primary over the rest in line.hairline, laid LTR in every direction.
//   · Under it, elapsed at the left and the duration at the right, in ui.label with tabular figures, each LTR-isolated, so
//     a Hebrew page never reorders the times or the row (P3 §4: ProgressTrack stays LTR).
//   · The position is clamped to [0, duration] (progressFraction); the page's positionClock steps it at 1 Hz and stops it
//     while P3 is blurred, covered or in the background (QA-018), so the component draws only what it is given.
//   · An unknown duration (null, 0, negative, not finite) gives no bar and no duration: the elapsed time alone.
//   · One accessibility node named by the caller's position.a11y: no thumb, no seek, no adjustable role, no value range,
//     and never a live region (it would speak every second).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTokens } from '../../tokens/useTokens.ts';
import { LRI, PDI } from '../LegalReader/legalDocument.ts';
import { textStyle, type TextScript } from '../Text/Text.tsx';

/** A time in ms as m:ss, or h:mm:ss from an hour; a negative or non-finite time reads 0:00. */
export function formatClock(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const knownDuration = (d: number | null): d is number => d !== null && Number.isFinite(d) && d > 0;

/** The elapsed fraction in [0, 1], or null when the duration is unknown. */
export function progressFraction(positionMs: number | null, durationMs: number | null): number | null {
  if (!knownDuration(durationMs)) return null;
  if (positionMs === null || !Number.isFinite(positionMs) || positionMs <= 0) return 0;
  return Math.min(positionMs, durationMs) / durationMs;
}

export interface ProgressTrackProps {
  readonly positionMs: number | null;
  readonly durationMs: number | null;
  /** playing.position.a11y, resolved by the caller. */
  readonly accessibilityLabel: string;
  readonly script: TextScript;
  readonly testID?: string;
}

export function ProgressTrack({ positionMs, durationMs, accessibilityLabel, script, testID = 'progressTrack' }: ProgressTrackProps) {
  const tokens = useTokens();
  const fraction = progressFraction(positionMs, durationMs);
  const clampedMs = fraction === null || durationMs === null ? (positionMs ?? 0) : fraction * durationMs;
  const time = [textStyle(tokens, 'label', script, 'secondary'), styles.tabular];
  const track = tokens.base.slider.track;
  return (
    <View testID={testID} accessible accessibilityLabel={accessibilityLabel} accessibilityLiveRegion="none" style={styles.root}>
      {fraction === null ? null : (
        <View testID={`${testID}.bar`} style={[styles.bar, { height: track, backgroundColor: tokens.color.line.hairline.hex }]}>
          <View testID={`${testID}.fill`} style={{ height: track, width: `${fraction * 100}%`, backgroundColor: tokens.color.text.primary.hex }} />
        </View>
      )}
      <View testID={`${testID}.times`} style={[styles.times, { marginTop: tokens.base.spacing['3'] }]}>
        <Text testID={`${testID}.elapsed`} style={time}>
          {`${LRI}${formatClock(clampedMs)}${PDI}`}
        </Text>
        {fraction === null || durationMs === null ? null : (
          <Text testID={`${testID}.duration`} style={time}>
            {`${LRI}${formatClock(durationMs)}${PDI}`}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  bar: { alignSelf: 'stretch', direction: 'ltr', flexDirection: 'row' },
  times: { flexDirection: 'row', justifyContent: 'space-between', direction: 'ltr' },
  tabular: { fontVariant: ['tabular-nums'] },
});
