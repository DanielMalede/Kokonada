// P5 consent for body data (DEC-212, DEC-214) and its withdrawal. A legal surface: the pebble is neutral whatever
// the mood or the body says (rule R-07). The copy is the prototype's, verbatim (owner (c); see the progress file
// for the retention line). "לאשר" is the one primary; with a grant the screen offers the withdrawal, an erasure
// dialog (rule R-04).
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, GlassButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';

const SECTIONS: Array<[StrKey, StrKey]> = [
  ['consent.s.who', 'consent.s.who.body'], ['consent.s.from', 'consent.s.from.body'], ['consent.s.what', 'consent.s.what.body'],
  ['consent.s.when', 'consent.s.when.body'], ['consent.s.why', 'consent.s.why.body'], ['consent.s.sees', 'consent.s.sees.body'],
  ['consent.s.keep', 'consent.s.keep.body'], ['consent.s.how', 'consent.s.how.body'],
];

export function ConsentScreen() {
  const tr = useT();
  const a = useActions();
  const { grantId, online, serverDown } = useApp(useShallow((s) => ({ grantId: s.grantId, online: s.online, serverDown: s.serverDown })));
  const [note, setNote] = useState<StrKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const agree = async () => {
    setSaving(true);
    const r = await a.giveConsent();
    setSaving(false);
    setNote(r === 'offline' ? 'consent.offline' : r === 'error' ? 'consent.notSaved' : null);
  };

  const withdraw = async () => {
    setBusy(true);
    await a.withdrawConsent();
    setBusy(false);
    setConfirm(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenFrame testID="consent" covered={confirm}>
        {grantId ? <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View> : null}
        <Txt v="voiceM">{tr('consent.title')}</Txt>
        <Txt v="body" tone={2}>{tr('consent.sub')}</Txt>
        <Txt v="title">{tr('consent.shortTitle')}</Txt>
        <Txt v="body">{tr('consent.short')}</Txt>
        {SECTIONS.map(([h, b]) => (
          <View key={h} style={{ gap: space.s4 }}>
            <Txt v="title">{tr(h)}</Txt>
            <Txt v="body" tone={2}>{tr(b)}</Txt>
          </View>
        ))}
        {note ? <Txt v="label" live>{tr(note)}</Txt> : null}
        {grantId ? (
          <GlassButton label={tr('wd.go')} onPress={() => setConfirm(true)} />
        ) : (
          <>
          {/* A consent choice: the two answers are equal (R-04), side by side, neither one the primary. */}
          <View testID="consent-choices" style={{ flexDirection: 'row', gap: space.s12 }}>
            <GlassButton testID="consent-choice" label={tr('consent.yes')} disabled={saving} onPress={() => { void agree(); }} style={{ flex: 1 }} />
            <GlassButton testID="consent-choice" label={tr('consent.notNow')} disabled={saving} onPress={() => a.back()} style={{ flex: 1 }} />
          </View>
          {saving ? <Txt v="label" tone={2} live>{tr('consent.saving')}</Txt> : null}
          </>
        )}
      </ScreenFrame>
      {confirm ? (
        <ErasureDialog
          title={tr('wd.title')}
          lines={[tr(online && !serverDown ? 'wd.body' : 'wd.offline'), tr('wd.again')]}
          cannotRestore={tr('wd.cannotRestore')}
          confirm={tr('wd.go')}
          cancel={tr('wd.keep')}
          busy={busy}
          onConfirm={() => { void withdraw(); }}
          onCancel={() => setConfirm(false)}
        />
      ) : null}
    </View>
  );
}
