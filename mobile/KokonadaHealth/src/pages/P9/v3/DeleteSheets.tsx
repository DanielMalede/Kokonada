// P9 sign-out, deletion and expiry dialogs (SH.logout, SH.del, SH.wdheldel, SH.expired). Logout and deletion erase,
// so they are erasure dialogs (R-04): two equal buttons and "אי אפשר לשחזר". The password field of the deletion sits
// inside the dialog; it never adds a third button.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../../app/AppContext';
import { ErasureDialog, PrimaryButton, QuietButton, Txt, Glyph } from '../../../app/ui/primitives';
import { Dialog, Field } from '../../../app/ui/forms';
import type { DeleteOutcome } from '../../../state/v3/accountSlice';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';
import { GlassCta } from './kit';

export function LogoutSheet() {
  const tr = useT();
  const a = useActions();
  const pendingDeletes = useApp((s) => s.pendingDeletes.length);
  const pendingForgets = useApp((s) => s.pendingForgets.length);
  const pendingMoments = useApp((s) => s.pendingMoments.length);
  const withdrawPending = useApp((s) => s.withdrawPending !== null);
  const offline = useApp((s) => !s.online || s.serverDown);
  const [busy, setBusy] = useState(false);
  const unsent = pendingDeletes > 0 || pendingForgets > 0 || withdrawPending || pendingMoments > 0;
  // L931-933: with something unsent the title is "some things have not been sent yet", and the line for moments says plainly that
  // signing out deletes them from the phone. The line about the requests still owed is there only when one is (L933).
  const lines = [tr('logout.body')];
  if (pendingMoments > 0) lines.push(pendingMoments === 1 ? tr('logout.unsentMoments1') : tr('logout.unsentMomentsN', { n: pendingMoments }));
  if (withdrawPending) lines.push(tr('logout.pendingWd'));
  if (pendingDeletes > 0) lines.push(tr('logout.pendingMoment'));
  if (pendingForgets > 0) lines.push(tr('logout.pendingForget'));
  if (pendingDeletes > 0 || pendingForgets > 0 || withdrawPending) lines.push(tr('logout.unsentSub'));
  return (
    <ErasureDialog
      title={tr(unsent ? 'logout.unsent' : 'logout.title')} lines={lines} cannotRestore={tr('logout.cannot')}
      confirm={tr(unsent ? 'logout.goAnyway' : 'logout.go')} cancel={tr(unsent ? 'logout.stay' : 'common.cancel')}
      busy={busy} onBusy={() => a.showToast('saving.wait')}
      // UI-981: a sign-out that throws leaves the dialog closable again; on success the screen changes under it.
      onConfirm={() => { setBusy(true); a.signOut().catch(() => setBusy(false)); }}
      onCancel={() => a.closeSheet()}
    >
      {/* L930: with no connection there is no file to make, so the offer is not there */}
      {offline ? null : <GlassCta label={tr('logout.export')} icon={<Glyph name="download" sizeDp={18} testID="download-glyph" />} onPress={() => a.openSheet({ kind: 'exp' })} />}
    </ErasureDialog>
  );
}

const DEL_NOTE: Partial<Record<DeleteOutcome, StrKey>> = {
  wrong_password: 'del.pwWrong', locked: 'del.pwLocked', reauth_needed: 'del.pwNeeded',
  needs_connection: 'del.offlineNewPhone', no_lock_offline: 'del.offlineNoLock', failed: 'del.failed',
};

export function DelDialog() {
  const tr = useT();
  const a = useActions();
  const { session, online, serverDown, deviceLock, phase } = useApp(useShallow((s) => ({ session: s.session, online: s.online, serverDown: s.serverDown, deviceLock: s.deviceLock, phase: s.deletion.phase })));
  const [pw, setPw] = useState('');
  const [note, setNote] = useState<StrKey | null>(null);
  const store = useAppStore();
  useEffect(() => { void a.refreshDeviceLock(); }, [a]);
  // A failure left from an earlier try is not this dialog's: it opens clean (review D-3; the store half is the account lane's).
  useEffect(() => { const d = store.getState().deletion; if (d.phase === 'failed') store.setState({ deletion: { ...d, phase: 'idle' } }); }, [store]);

  const offline = !online || serverDown;
  const newPhone = a.isNewPhone();
  const needsPassword = !offline && deviceLock === 'none' && !newPhone && session?.kind === 'email';
  const googleNote = !offline && deviceLock === 'none' && !newPhone && session?.kind === 'google';
  const busy = phase === 'busy';
  // L658: a refused password marks the password field itself (the thick edge and its sentence under it).
  const pwNote = needsPassword && (note === 'del.pwWrong' || note === 'del.pwLocked' || note === 'del.pwNeeded');

  const lines = [tr('del.body')];
  if (offline) lines.push(tr(newPhone ? 'del.offlineNewPhone' : 'del.offline'), tr(deviceLock === 'ok' ? 'del.offlineLock' : 'del.offlineNoLock'));
  if (googleNote) lines.push(tr('del.googleNote'));

  const go = async () => {
    setNote(null);
    // UI-981: a request that throws is a failed deletion, said as one, never an unhandled rejection with nothing on screen.
    const r: DeleteOutcome = await a.deleteAccount({ password: needsPassword ? pw : undefined, reauth: googleNote ? true : undefined }).catch(() => 'failed' as const);
    const n = DEL_NOTE[r];
    if (n) setNote(n);
  };

  return (
    <ErasureDialog
      title={tr('del.title')} lines={lines} cannotRestore={tr('del.cannot')}
      confirm={tr('del.go')} cancel={tr('common.cancel')} busy={busy} onBusy={() => a.showToast('saving.wait')} busyLabel={tr('delpend.busy')} busyText={tr('del.busySub')}
      failed={note && !pwNote ? tr(note === 'del.failed' ? 'del.failedSub' : note) : phase === 'failed' ? tr('del.failedSub') : undefined} retryLabel={note === 'del.failed' || (!note && phase === 'failed') ? undefined : null}
      onConfirm={() => { void go(); }} onCancel={() => a.closeSheet()}
    >
      {needsPassword ? (
        <View style={{ gap: space.s8 }}>
          <Field label={tr('del.password')} value={pw} onChangeText={setPw} secure testID="del-password" error={note && pwNote ? tr(note) : null} />
          <QuietButton underline label={tr('del.noPassword')} onPress={() => a.openEmail({ mode: 'reset' })} />
        </View>
      ) : null}
      {offline ? null : <GlassCta label={tr('logout.export')} icon={<Glyph name="download" sizeDp={18} testID="download-glyph" />} onPress={() => a.openSheet({ kind: 'exp' })} />}
    </ErasureDialog>
  );
}

export function WdHeldDelDialog() {
  const tr = useT();
  const a = useActions();
  const held = useApp((s) => s.wdHeld);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const del = held ? new Date(held.deleteAt).toLocaleString() : '';
  return (
    <ErasureDialog
      title={tr('wdheldel.title')} lines={[tr('wdheldel.body', { del })]} cannotRestore={tr('wdheldel.cannot')}
      confirm={tr('wdheldel.go')} cancel={tr('common.cancel')} busy={busy} onBusy={() => a.showToast('saving.wait')} failed={failed ? tr('wdheldel.failed') : undefined}
      onConfirm={() => { setBusy(true); setFailed(false); void a.deleteHeldNow().catch(() => 'failed' as const).then((r) => { setBusy(false); if (r !== 'ok') setFailed(true); }); }}
      onCancel={() => a.closeSheet()}
    />
  );
}

export function ExpiredDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog locked testID="expired">
      <Txt v="voiceS">{tr('expired.title')}</Txt>
      <Txt v="body" tone={2}>{tr('expired.body')}</Txt>
      <PrimaryButton label={tr('expired.go')} onPress={() => a.relogin()} />
    </Dialog>
  );
}
