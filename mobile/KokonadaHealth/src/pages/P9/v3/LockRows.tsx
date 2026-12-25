// The Kokonada lock row of "אישי" and its "when to lock" row, and the living-background row (prototype DEVG line 1023 and
// line 585): a switch row with a sub line that says its state in words, and, while the lock is on, a stacked row with the
// three delays in one glass segmented control and the note under it. Built on the typed shapes of stateBridge.ts.
import React from 'react';
import { View } from 'react-native';
import { useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { Segmented } from '../../../design/pg/components/Selection';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';
import { ToggleRow } from '../../../app/ui/primitives';
import { DimToggleRow, Row } from './kit';
import type { FieldPrefs, LockAfter, LockPrefs } from './stateBridge';

const AFTER: { id: LockAfter; label: StrKey }[] = [{ id: 'now', label: 'lockrow.now' }, { id: '1', label: 'lockrow.1' }, { id: '5', label: 'lockrow.5' }];

/**
 * The lock's switch. With no screen lock on the phone only the switch dims (prototype `SWR(S.appLock, S.noLock||S.lockGone)`, L1023); the words stay as bright
 * as any row's and the press still answers, with the toast that says what to do first (L1069).
 */
export function AppLockToggle({ lock }: { lock: LockPrefs }) {
  const tr = useT();
  const sub: StrKey = lock.blocked === 'gone' ? 'lockrow.gone' : lock.blocked === 'noScreenLock' ? 'lockrow.noScreenLock' : lock.on ? 'lockrow.on' : 'lockrow.off';
  return <DimToggleRow testID="lock-row" title={tr('lockrow.title')} sub={tr(sub)} value={lock.on} dim={!!lock.blocked} onChange={() => lock.toggle()} />;
}

/** "When to lock", shown while the lock is on: the three delays in one glass segmented control, and the note. A row of its own, so the group draws a hairline above it. */
export function AppLockAfter({ lock }: { lock: LockPrefs }) {
  const tr = useT();
  return (
    <Row stack testID="lock-after" title={tr('lockrow.when')}>
      <Segmented testID="lock-after-seg" accessibilityLabel={tr('lockrow.when')} items={AFTER.map((x) => ({ id: x.id, label: tr(x.label) }))} value={lock.after} onChange={(id) => lock.setAfter(id as LockAfter)} />
      <View style={{ marginTop: space.s4 }}>
        <PGText step="caption" tone={2} style={{ textAlign: 'left', lineHeight: 12 * 1.45 }}>{tr('lockrow.note')}</PGText>
      </View>
    </Row>
  );
}

/** "רקע חי": a switch row; its sub line is the device's reason when it cannot run the field, or battery saver's. */
export function FieldRow({ field }: { field: FieldPrefs }) {
  const tr = useT();
  const sub: StrKey = field.fail ? 'field.fail' : field.saver ? 'field.saver' : 'field.sub';
  return <ToggleRow testID="field-row" title={tr('field.row')} sub={tr(sub)} value={field.on} onChange={() => field.toggle()} />;
}
