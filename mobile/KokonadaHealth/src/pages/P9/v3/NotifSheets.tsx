// P9 sheets: our own question before Android's (N-08), the illustration of Android's notification dialog (drawn only
// where the native layer is absent) and the explanation of offers with the screen off (DEC-210).
import React from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { EqualPair, GlassButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { radius, rgba, spacing, stroke } from '../../../app/theme/pebble';
import { useOnce } from './useOnce';

export function NtfAskSheet() {
  const tr = useT();
  const a = useActions();
  const after = useApp((s) => (s.sheet?.kind === 'ntfask' ? s.sheet.after : 'none'));
  // One question to Android at a time (UI-986): a second "continue" asked again while its dialog was up, and the answer to
  // the second could tell "denied" over the first.
  const once = useOnce();
  return (
    <Sheet onClose={() => a.ntfNo()} testID="ntfask-sheet">
      <Txt v="voiceS">{tr('ntfask.title')}</Txt>
      <Txt v="body" tone={2}>{tr(after === 'bg' ? 'ntfask.bg' : 'ntfask.body')}</Txt>
      {/* L1045: "not now" and "continue" are two equal glass buttons; neither is the one to press */}
      <EqualPair testID="ntfask-actions" busy={once.busy} buttons={[
        { testID: 'ntfask-no', label: tr('ntfask.notNow'), onPress: () => a.ntfNo() },
        { testID: 'ntfask-go', label: tr('common.continue'), busy: once.busy, onPress: () => { void once.run(() => a.ntfGo()); } },
      ]} />
    </Sheet>
  );
}

export function NtfSysSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const once = useOnce();
  return (
    <Sheet onClose={() => a.ntfNo()} testID="ntfsys-sheet">
      <Txt v="caption" tone={3}>{tr('ntfsys.note')}</Txt>
      <View style={{ gap: spacing.sheet.gap, padding: spacing.dialog.gap, borderRadius: radius.note, borderWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
        <Txt v="voiceS">{tr('ntfsys.title')}</Txt>
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton label={tr('ntfsys.deny')} disabled={once.busy} onPress={() => { void once.run(() => a.ntfAnswer('deny')); }} style={{ flex: 1 }} />
          <GlassButton label={tr('ntfsys.allow')} disabled={once.busy} onPress={() => { void once.run(() => a.ntfAnswer('allow')); }} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}

export function BgIntroSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => { void a.bgNo(); }} testID="bgintro-sheet">
      <Txt v="voiceS">{tr('bgi.title')}</Txt>
      <Txt v="body" tone={2}>{tr('bgi.body1')}</Txt>
      <Txt v="body" tone={2}>{tr('bgi.body2')}</Txt>
      <Txt v="caption" tone={2}>{tr('bgi.change')}</Txt>
      {/* L1047: reading heart rate with the screen off is asked as two equal glass buttons, never with a "yes" pushed */}
      <EqualPair testID="bgintro-actions" buttons={[
        { testID: 'bgintro-no', label: tr('bgi.no'), onPress: () => { void a.bgNo(); } },
        { testID: 'bgintro-yes', label: tr('bgi.yes'), onPress: () => { void a.bgYes(); } },
      ]} />
    </Sheet>
  );
}
