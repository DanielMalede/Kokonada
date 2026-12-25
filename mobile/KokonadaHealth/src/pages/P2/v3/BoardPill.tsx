// The board's status pill (prototype :521, :524) in a component of its own, so a heart-rate change redraws the pill and not the
// whole board (C-12), and so a reading that turns old is noticed without anything else changing in the store (C-6): one timer,
// set to the moment the live reading is 30 s old (the limit of bodyReading.ts); a reading shown as minutes or hours is looked at
// again each minute, so its age does not stand still.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp, useT } from '../../../app/AppContext';
import { Txt } from '../../../app/ui/primitives';
import { radius } from '../../../app/theme/pebble';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { LIVE_FRESH_MS } from '../../../state/v3/bodyReading';
import { pillOf, type Pill } from '../../../state/v3/boardHeader';
import { pillText } from './boardStatus';
import { PILL_DOT_GAP, PILL_PAD_X } from './boardMetrics';

const MINUTE_MS = 60_000;
/** A moment past the limit, so the check lands on the old side of it. */
const PAST_LIMIT_MS = 1;

/** How long until the pill's words can change by the clock alone; null when they cannot. */
export function nextLookMs(pill: Pill, liveAt: number | null, now: number): number | null {
  if (pill.kind === 'live') return liveAt === null ? null : Math.max(0, liveAt + LIVE_FRESH_MS - now) + PAST_LIMIT_MS;
  if (pill.kind === 'reading') return MINUTE_MS;
  return null;
}

export function BoardPill() {
  const tr = useT();
  const { palette } = usePG();
  const strapName = useApp((s) => s.device.strap.name);
  const liveAt = useApp((s) => (s.liveHr && s.liveHr.source === undefined ? s.liveHr.at : null));
  const [, setLook] = useState(0);
  // The pill as one string (zustand compares a selector's output by value; the reading inside is a fresh object each call). The
  // selector reads the clock, and it runs again on each render, so a look by the timer below sees the time as it is then.
  const key = useApp((s) => JSON.stringify(pillOf(s, Date.now())));
  const pill = JSON.parse(key) as Pill;
  const status = pillText(pill, tr, strapName);

  const wait = nextLookMs(pill, liveAt, Date.now());
  useEffect(() => {
    if (wait === null) return undefined;
    const id = setTimeout(() => setLook((n) => n + 1), wait);
    return () => clearTimeout(id);
  }, [pill.kind, liveAt, key]); // eslint-disable-line react-hooks/exhaustive-deps -- one timer per reading; `wait` is its length

  return (
    <GlassPanel usage="secondaryCta" radius={radius.pill} testID="status-pill" style={styles.pill}>
      <View accessible accessibilityLabel={status.text} style={styles.pillRow}>
        {status.dot ? <Txt v="caption" medium style={{ color: palette.a }}>●</Txt> : null}
        <Txt v="caption" medium>{status.text}</Txt>
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 34, justifyContent: 'center', paddingHorizontal: PILL_PAD_X },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: PILL_DOT_GAP },
});
