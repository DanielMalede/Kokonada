// P9 sheets: our own question before Android's (N-08), the illustration of Android's notification dialog (drawn only
// where the native layer is absent) and the explanation of offers with the screen off (DEC-210).
import React from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { radius, rgba, spacing, stroke } from '../../../app/theme/pebble';

export function NtfAskSheet() {
  const tr = useT();
  const a = useActions();
  const after = useApp((s) => (s.sheet?.kind === 'ntfask' ? s.sheet.after : 'none'));
  return (
    <Sheet onClose={() => a.ntfNo()} testID="ntfask-sheet">
      <Txt v="voiceS">{tr('ntfask.title')}</Txt>
      <Txt v="body" tone={2}>{tr(after === 'bg' ? 'ntfask.bg' : 'ntfask.body')}</Txt>
      <PrimaryButton label={tr('common.continue')} onPress={() => { void a.ntfGo(); }} />
      <QuietButton label={tr('ntfask.notNow')} onPress={() => a.ntfNo()} />
    </Sheet>
  );
}

export function NtfSysSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  return (
    <Sheet onClose={() => { void a.ntfAnswer('deny'); }} testID="ntfsys-sheet">
      <Txt v="caption" tone={3}>{tr('ntfsys.note')}</Txt>
      <View style={{ gap: spacing.sheet.gap, padding: spacing.dialog.gap, borderRadius: radius.note, borderWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
        <Txt v="voiceS">{tr('ntfsys.title')}</Txt>
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton label={tr('ntfsys.deny')} onPress={() => { void a.ntfAnswer('deny'); }} style={{ flex: 1 }} />
          <GlassButton label={tr('ntfsys.allow')} onPress={() => { void a.ntfAnswer('allow'); }} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}

export function BgIntroSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="bgintro-sheet">
      <Txt v="voiceS">{tr('bgi.title')}</Txt>
      <Txt v="body" tone={2}>{tr('bgi.body1')}</Txt>
      <Txt v="body" tone={2}>{tr('bgi.body2')}</Txt>
      <Txt v="caption" tone={2}>{tr('bgi.change')}</Txt>
      <PrimaryButton label={tr('bgi.yes')} onPress={() => { void a.bgYes(); }} />
      <GlassButton label={tr('bgi.no')} onPress={() => { void a.bgNo(); }} />
    </Sheet>
  );
}
