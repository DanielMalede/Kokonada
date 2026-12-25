// The board's status pill (prototype :521, :524) in a component of its own, so a heart-rate change redraws the pill and not the
// whole board (C-12), and so a reading that turns old is noticed without anything else changing in the store (C-6): one timer,
// set to the moment the live reading is 30 s old (the limit of bodyReading.ts); a reading shown as minutes or hours is looked at
// again each minute, so its age does not stand still.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp, useAppStore, useT } from '../../../app/AppContext';
import type { AppState } from '../../../state/v3/appStore';
import type { ReadingAge } from '../../../state/v3/bodyReading';
import { Txt } from '../../../app/ui/primitives';
import { radius } from '../../../app/theme/pebble';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { LIVE_FRESH_MS } from '../../../state/v3/bodyReading';
import { STRAP_LOST_MS } from '../../../state/v3/healthCards';
import { pillOf, type Pill } from '../../../state/v3/boardHeader';
import { pillText } from './boardStatus';
import { PILL_DOT_GAP, PILL_PAD_X } from './boardMetrics';

const MINUTE_MS = 60_000;
/** A moment past the limit, so the check lands on the old side of it. */
const PAST_LIMIT_MS = 1;

/** How long until the pill's words can change by the clock alone; null when they cannot. `heardAt`: the strap's last reading. A
 *  strap that stopped is looked at again when it turns lost (UI-1147), whatever the pill says meanwhile. */
export function nextLookMs(pill: Pill, heardAt: number | null, now: number): number | null {
  if (pill.kind === 'live') return heardAt === null ? null : Math.max(0, heardAt + LIVE_FRESH_MS - now) + PAST_LIMIT_MS;
  const toLost = heardAt !== null && now - heardAt <= STRAP_LOST_MS ? heardAt + STRAP_LOST_MS - now + PAST_LIMIT_MS : null;
  const own = pill.kind === 'reading' || pill.kind === 'strapLost' ? MINUTE_MS : null;
  return toLost === null ? own : own === null ? toLost : Math.min(own, toLost);
}

/** The strap's last reading: the live one's time while it lasts, and after it stops (UI-1147). */
const liveAtOf = (s: AppState): number | null => (s.liveHr && s.liveHr.source === undefined ? s.liveHr.at : s.device.strapSeenAt);

/** What the board's title says of the reading's age (UI-1005), as one string: the hours' number only where the words carry it,
 *  so a minute that keeps the words is no change. */
export function titleAgeKey(pill: Pill): string {
  if (pill.kind === 'live') return 'live:0';
  if (pill.kind === 'strapLost') return pill.age === 'hours' ? `hours:${pill.ageN}` : 'min:0';
  if (pill.kind !== 'reading') return '';
  return pill.reading.age === 'hours' ? `hours:${pill.reading.ageN}` : `${pill.reading.age}:0`;
}

/**
 * The reading's age for the board's title, looked at again on the pill's own timer (nextLookMs, UI-1140): a strap that stops
 * sending moves the title on with nothing changing in the store. The timer redraws the board only when the title's words would
 * change; otherwise it waits again, so a heartbeat or a minute that keeps the words costs no board redraw.
 */
export function useTitleAge(): { age: ReadingAge; n: number } | null {
  const store = useAppStore();
  const key = useApp((s) => titleAgeKey(pillOf(s, Date.now())));
  const [, setLook] = useState(0);
  const keyRef = useRef(key);
  keyRef.current = key;
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      const now = Date.now();
      const s = store.getState();
      const wait = nextLookMs(pillOf(s, now), liveAtOf(s), now);
      if (wait === null) return;
      id = setTimeout(() => {
        if (titleAgeKey(pillOf(store.getState(), Date.now())) !== keyRef.current) setLook((n) => n + 1);
        else arm();
      }, wait);
    };
    arm();
    return () => { if (id !== undefined) clearTimeout(id); };
  }, [key, store]);
  if (!key) return null;
  const [age, n] = key.split(':');
  return { age: age as ReadingAge, n: Number(n) };
}

export function BoardPill() {
  const tr = useT();
  const { palette } = usePG();
  const strapName = useApp((s) => s.device.strap.name);
  const liveAt = useApp(liveAtOf);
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
        <Txt v="caption" medium style={styles.words}>{status.text}</Txt>
      </View>
    </GlassPanel>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 34, justifyContent: 'center', paddingHorizontal: PILL_PAD_X },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: PILL_DOT_GAP, flexShrink: 1, minWidth: 0 },
  // UI-1165: the pill gives way before the avatar; its words wrap instead of running under it.
  words: { flexShrink: 1 },
});
