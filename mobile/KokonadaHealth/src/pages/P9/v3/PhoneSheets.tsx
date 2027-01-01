// P9 a sign-in you do not recognise, or a phone that is lost or replaced (SH.notme, SH.notme2, SH.lost, SH.remotewd).
import React, { useState } from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { EqualPair, GlassButton, PrimaryButton, Txt } from '../../../app/ui/primitives';
import { Dialog } from '../../../app/ui/forms';
import { space } from '../../../app/theme/pebble';

/** "A sign-in you do not recognise?": signs every other phone and the website out (H-42 not_me). */
export function NotMeDialog() {
  const tr = useT();
  const a = useActions();
  const kind = useApp((s) => s.session?.kind);
  const [busy, setBusy] = useState(false);
  const email = kind !== 'google';
  return (
    <Dialog onClose={() => { if (!busy) a.closeSheet(); }} testID="notme">
      <Txt v="voiceS">{tr('notme.title')}</Txt>
      <Txt v="body" tone={2}>{tr(email ? 'notme.email' : 'notme.google')}</Txt>
      {/* L944: a grid of two halves, cancel in glass and the action solid */}
      <View style={{ flexDirection: 'row', gap: space.s12 }}>
        <GlassButton label={tr('common.cancel')} onPress={() => a.closeSheet()} disabled={busy} style={{ flex: 1 }} />
        <View style={{ flex: 1 }}><PrimaryButton label={tr(email ? 'notme.goEmail' : 'notme.goGoogle')} busy={busy} onPress={() => { setBusy(true); void a.notMe().then(() => setBusy(false)); }} /></View>
      </View>
    </Dialog>
  );
}

/** "Someone else signed in?" from the remote-end screen: a reset code (email) or Google's own security first. */
export function NotMe2Dialog() {
  const tr = useT();
  const a = useActions();
  const email = useApp((s) => s.remoteAccountKind !== 'google');
  return (
    <Dialog onClose={() => a.closeSheet()} testID="notme2">
      <Txt v="voiceS">{tr('notme2.title')}</Txt>
      <Txt v="body" tone={2}>{tr(email ? 'notme2.email' : 'notme2.google')}</Txt>
      {/* L1117: both are glass, the same size; neither is the one to press */}
      <EqualPair testID="notme2-actions" buttons={[
        { testID: 'notme2-cancel', label: tr('common.cancel'), onPress: () => a.closeSheet() },
        email
          ? { testID: 'notme2-go', label: tr('notme2.getCode'), onPress: () => a.openEmail({ mode: 'reset' }) }
          : { testID: 'notme2-go', label: tr('notme2.google.go'), onPress: () => a.leaveRemote() },
      ]} />
    </Dialog>
  );
}

export function LostDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog onClose={() => a.closeSheet()} testID="lost">
      <Txt v="voiceS">{tr('lost.title')}</Txt>
      <Txt v="body" tone={2}>{tr('lost.words')}</Txt>
      <Txt v="body" tone={2}>{tr('lost.body')}</Txt>
      <GlassButton size="cta" label={tr('common.gotIt')} onPress={() => a.closeSheet()} />
    </Dialog>
  );
}

/** Consent was withdrawn from the website or another phone: the phone stopped reading and erased body data. */
export function RemoteWdDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog locked testID="remotewd">
      <Txt v="voiceS">{tr('remotewd.title')}</Txt>
      <Txt v="body" tone={2}>{tr('remotewd.body')}</Txt>
      <PrimaryButton label={tr('common.gotIt')} onPress={() => a.closeSheet()} />
    </Dialog>
  );
}
