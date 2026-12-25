// P9 export and sharing (SH.exp, SH.expauth, SH.share, SH.photodeny). The export needs a connection and the phone's
// own confirmation (screen lock, or a password / Google when there is none; a code from the email first on a new
// phone), and sends a mail on every export. Nothing is saved on the phone when the connection drops.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, Sheet, Txt, SheetHead } from '../../../app/ui/primitives';
import { Dialog, Field } from '../../../app/ui/forms';

import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';
import { useSecureScreen } from '../../../native/secureScreen';

const ITEMS: Array<[StrKey, StrKey]> = [
  ['exp.i.account', 'exp.i.account.sub'], ['exp.i.consents', 'exp.i.consents.sub'], ['exp.i.moments', 'exp.i.moments.sub'],
  ['exp.i.feedback', 'exp.i.feedback.sub'], ['exp.i.learned', 'exp.i.learned.sub'], ['exp.i.music', 'exp.i.music.sub'],
  ['exp.i.tracks', 'exp.i.tracks.sub'], ['exp.i.body', 'exp.i.body.sub'], ['exp.i.inferred', 'exp.i.inferred.sub'],
  ['exp.i.devices', 'exp.i.devices.sub'],
];

/** False once the sheet has gone, so an answer that comes back later sets nothing. */
function useAlive() {
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  return alive;
}

export function ExpSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const { view, online, serverDown, unsent } = useApp(useShallow((s) => ({ view: s.exportView, online: s.online, serverDown: s.serverDown, unsent: s.pendingMoments.length })));
  const [note, setNote] = useState<StrKey | null>(null);
  const [saving, setSaving] = useState(false);
  const alive = useAlive();
  const offline = !online || serverDown;

  const go = async () => {
    setNote(null);
    const r = await a.exportAll();
    if (r === 'reauth_needed') a.openSheet({ kind: 'expauth', then: 'export' });
    else if (r === 'offline') setNote('exp.offline');
  };
  const save = async (how: 'save' | 'share') => {
    // UI-982: one save or share at a time; a second press while one is out opened Android's share twice.
    if (saving) return;
    setSaving(true);
    const r = await (how === 'save' ? a.saveExport() : a.shareExport()).catch(() => 'failed' as const);
    if (alive.current) setSaving(false);
    if (r === 'unsupported') setNote('exp.noSave');
    else if (r === 'gone') setNote('exp.gone'); // the store went back to the start of the sheet
    else if (r === 'left_behind') setNote('exp.saveLeft');
    else if (r === 'failed') setNote(how === 'save' ? 'exp.saveFailed' : 'share.shareFailed');
    else if (r === 'ok') setNote(null); // the store closes the sheet and says where it was saved; 'no_space' is its toast
  };

  return (
    <Sheet onClose={() => (view.phase === 'busy' ? a.showToast('saving.wait') : a.closeSheet())} testID="exp-sheet">
      <SheetHead title={tr(view.phase === 'ready' ? 'exp.ready' : 'exp.title')} closeLabel={tr('common.close')} onClose={() => { if (view.phase !== 'busy') a.closeSheet(); }} />
      {view.phase === 'ready' ? (
        <>
          <Txt v="body" tone={2}>{tr('exp.files', { size: view.sizeLabel ?? '' })}</Txt>
          <Txt v="body" tone={2}>{tr('exp.health')}</Txt>
          <Txt v="caption" tone={2}>{tr('exp.saveNote')}</Txt>
          {note ? <Txt v="label" live testID="exp-note">{tr(note)}</Txt> : null}
          <PrimaryButton label={tr('exp.share')} busy={saving} onPress={() => { void save('share'); }} />
          <GlassButton label={tr('exp.save')} disabled={saving} onPress={() => { void save('save'); }} />
        </>
      ) : (
        <>
          <Txt v="body" tone={2}>{tr('exp.intro')}</Txt>
          {ITEMS.map(([h, b]) => (
            <View key={h} style={{ gap: space.s2 }}>
              <Txt v="label" bold>{tr(h)}</Txt>
              <Txt v="caption" tone={2}>{tr(b)}</Txt>
            </View>
          ))}
          <Txt v="caption" tone={2}>{tr('exp.mail')}</Txt>
          {unsent > 0 ? <Txt v="caption" tone={2}>{unsent === 1 ? tr('exp.unsent1') : tr('exp.unsentN', { n: unsent })}</Txt> : null}
          {view.phase === 'busy' ? <Txt v="label" live testID="exp-busy">{tr('exp.busy')}</Txt> : null}
          {view.phase === 'failed' ? <Txt v="label" live testID="exp-fail">{tr('exp.fail')}</Txt> : null}
          {note === 'exp.gone' && view.phase === 'idle' ? <Txt v="label" live testID="exp-gone">{tr('exp.gone')}</Txt> : null}
          {offline || note === 'exp.offline' ? <Txt v="label" live testID="exp-offline">{tr('exp.offline')}</Txt> : null}
          <PrimaryButton label={tr(view.phase === 'failed' ? 'exp.retry' : 'exp.go')} busy={view.phase === 'busy'} disabled={offline} onPress={() => { void go(); }} />
        </>
      )}
    </Sheet>
  );
}

export function ExpAuthDialog({ then }: { then: 'export' | 'delete' }) {
  const tr = useT();
  const a = useActions();
  const kind = useApp((s) => s.session?.kind);
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<StrKey | null>(null);
  const [busy, setBusy] = useState(false);
  const alive = useAlive();
  const google = kind === 'google';
  const go = async () => {
    // UI-982: one try at a time: a second press sent the password twice, and wrong ones lock the account sooner.
    if (busy) return;
    setBusy(true);
    setErr(null);
    const opts = google ? { reauth: true } : { password: pw };
    const r = await (then === 'export' ? a.exportAll(opts) : a.deleteAccount(opts)).catch(() => 'failed' as const);
    if (!alive.current) return;
    setBusy(false);
    if (r === 'wrong_password') setErr('del.pwWrong');
    else if (r === 'locked') setErr('del.pwLocked');
    else if (r === 'failed') setErr('exp.fail');
  };
  return (
    <Dialog onClose={() => a.closeSheet()} testID="expauth">
      <Txt v="voiceS">{tr(then === 'export' ? 'expauth.title' : 'expauth.deleteTitle')}</Txt>
      <Txt v="body" tone={2}>{tr(google ? 'expauth.google' : 'expauth.pw')}</Txt>
      {google ? null : <Field label={tr('expauth.password')} value={pw} onChangeText={setPw} secure testID="expauth-password" error={err ? tr(err) : null} />}
      {google && err ? <Txt v="label" live>{tr(err)}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.s12 }}>
        <GlassButton label={tr('common.cancel')} onPress={() => a.closeSheet()} style={{ flex: 1 }} />
        <PrimaryButton label={tr(google ? 'expauth.google.go' : 'expauth.ok')} busy={busy} disabled={!google && pw.length === 0} onPress={() => { void go(); }} />
      </View>
    </Dialog>
  );
}

/** Sharing a moment (SH.share, SH.photodeny) is drawn by the share lane's sheet; the store opens it as {kind:'share'}. */
export { ShareMoment as ShareSheet } from './share/ShareMoment';
