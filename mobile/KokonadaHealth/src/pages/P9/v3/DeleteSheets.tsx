// P9 sign-out, deletion and expiry dialogs (SH.logout, SH.del, SH.wdheldel, SH.expired). Logout and deletion erase,
// so they are erasure dialogs (R-04): two equal buttons and "אי אפשר לשחזר". The password field of the deletion sits
// inside the dialog; it never adds a third button.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../../app/AppContext';
import { ErasureDialog, PrimaryButton, QuietButton, Txt, Glyph } from '../../../app/ui/primitives';
import { Dialog, Field } from '../../../app/ui/forms';
import type { DeleteOutcome } from '../../../state/v3/accountSlice';
import type { StrKey } from '../../../i18n/v3/t';
import { whenText } from '../../../i18n/v3/format';
import { space } from '../../../app/theme/pebble';
import { GlassCta } from './kit';
import { useOnce } from './useOnce';
import { useSecureScreen } from '../../../native/secureScreen';

export function LogoutSheet() {
  const tr = useT();
  const a = useActions();
  // Signing out deletes every moment that waits here, so all of them are named as lost. One whose upload got no clear answer may be at the
  // server too: its deletion there is then owed (MB-856), so the line of the deletions is said as well (MB-861). One refused never arrived.
  const maybeUp = useApp((s) => s.pendingMoments.filter((m) => m.sent && !m.refused).length);
  const pendingDeletes = useApp((s) => s.pendingDeletes.length) + maybeUp;
  const pendingForgets = useApp((s) => s.pendingForgets.length);
  const pendingMoments = useApp((s) => s.pendingMoments.length);
  const withdrawPending = useApp((s) => s.withdrawPending !== null);
  const pendingReports = useApp((s) => s.pendingReports.length);
  const spotifyOwed = useApp((s) => s.spotifyOwed !== null);
  const offline = useApp((s) => !s.online || s.serverDown);
  const [busy, setBusy] = useState(false);
  // MB-856: with a connection what waits goes now, before the person decides: the lines below are only for what could not be sent.
  useEffect(() => { void a.flushPending(); }, [a]);
  const unsent = pendingDeletes > 0 || pendingForgets > 0 || withdrawPending || pendingMoments > 0 || pendingReports > 0 || spotifyOwed;
  // L931-933: with something unsent the title is "some things have not been sent yet", and the line for moments says plainly that
  // signing out deletes them from the phone. The line about the requests still owed is there only when one is (L933).
  const lines = [tr('logout.body')];
  if (pendingMoments > 0) lines.push(pendingMoments === 1 ? tr('logout.unsentMoments1') : tr('logout.unsentMomentsN', { n: pendingMoments }));
  if (withdrawPending) lines.push(tr('logout.pendingWd'));
  if (pendingDeletes > 0) lines.push(tr('logout.pendingMoment'));
  if (pendingForgets > 0) lines.push(tr('logout.pendingForget'));
  if (spotifyOwed) lines.push(tr('logout.pendingSpotify')); // MB-843: kept for this account's next sign-in here; until then the server still holds the link
  if (pendingReports > 0) lines.push(tr('logout.pendingReport')); // L931: a sentence report waits too, named like the others
  // MB-841 (H-53: the server takes a request only from a signed-in session). A withdrawal goes on its own from the phone's outbox, and that
  // permission is all the phone keeps; a deletion and a forget are kept for this account's next sign-in here, so the line about one
  // permission would be untrue with them: only its last sentence, about the website, is said. Moments and reports are deleted, not kept.
  // The Spotify disconnect is kept too, so with it the one-permission line is untrue as well; the website only deletes accounts, so it is
  // not named for the disconnect alone.
  if (pendingDeletes > 0 || pendingForgets > 0 || (withdrawPending && spotifyOwed)) lines.push(tr('logout.unsentSite'));
  else if (withdrawPending) lines.push(tr('logout.unsentSub'));
  return (
    <ErasureDialog
      title={tr(unsent ? 'logout.unsent' : 'logout.title')} lines={lines} cannotRestore={tr('logout.cannot')}
      confirm={tr(pendingMoments > 0 || pendingReports > 0 ? 'logout.goAnyway' : 'logout.go')} cancel={tr(unsent ? 'logout.stay' : 'common.cancel')}
      busy={busy} onBusy={() => a.showToast('saving.wait')}
      // UI-981: a sign-out that throws leaves the dialog closable again; on success the screen changes under it.
      onConfirm={() => { setBusy(true); a.signOut().catch(() => setBusy(false)); }}
      onCancel={() => a.closeSheet()}
    >
      {/* L930: with no connection there is no file to make, so the offer is not there; L938-939: the dialog of the unsent things is the list and the two buttons */}
      {offline || unsent ? null : <GlassCta label={tr('logout.export')} icon={<Glyph name="download" sizeDp={18} testID="download-glyph" />} onPress={() => a.openSheet({ kind: 'exp' })} />}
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
  useSecureScreen();
  const { session, online, serverDown, deviceLock, phase } = useApp(useShallow((s) => ({ session: s.session, online: s.online, serverDown: s.serverDown, deviceLock: s.deviceLock, phase: s.deletion.phase })));
  const [pw, setPw] = useState('');
  const [note, setNote] = useState<StrKey | null>(null);
  const store = useAppStore();
  // What the deletion answered after the mailed code (the store keeps it for the dialog that is back on the screen). One left from an
  // earlier try is not this dialog's, so only a new one counts.
  const resumed = useApp((s) => s.resumed);
  const seen = useRef(resumed);
  useEffect(() => {
    if (resumed === seen.current || resumed?.action !== 'delete') return;
    const n = DEL_NOTE[resumed.outcome as DeleteOutcome];
    if (n) setNote(n);
  }, [resumed]);
  useEffect(() => { void a.refreshDeviceLock(); }, [a]);
  // A failure left from an earlier try is not this dialog's: it opens clean (review D-3; the store half is the account lane's).
  useEffect(() => { const d = store.getState().deletion; if (d.phase === 'failed') store.setState({ deletion: { ...d, phase: 'idle' } }); }, [store]);

  const offline = !online || serverDown;
  const newPhone = a.isNewPhone();
  const needsPassword = !offline && deviceLock === 'none' && !newPhone && session?.kind === 'email';
  const googleNote = !offline && deviceLock === 'none' && !newPhone && session?.kind === 'google';
  const once = useOnce(); // MB-828: as the export's button
  // From the press on (RA-14): the phone is asked first, and a cancel in that time was taken together with the deletion.
  const busy = phase === 'busy' || once.busy;
  // L658: a refused password marks the password field itself (the thick edge and its sentence under it).
  const pwNote = needsPassword && (note === 'del.pwWrong' || note === 'del.pwLocked' || note === 'del.pwNeeded');

  // L658: offline there is a glass note (not on a new phone, which has its own strong line) and one line under it by why it may or may not
  // go on; online, a Google account with no screen lock is told that Google's window opens. The action is dimmed when it cannot be done.
  const noLock = deviceLock !== 'ok';
  const remarks: { text: string; strong?: boolean }[] = [];
  if (offline) remarks.push(newPhone ? { text: tr('del.offlineNewPhone'), strong: true } : noLock ? { text: tr('del.offlineNoLock'), strong: true } : { text: tr('del.offlineLock') });
  if (googleNote) remarks.push({ text: tr('del.googleNote') });
  const failedDeletion = note === 'del.failed' || (!note && phase === 'failed');

  const go = async () => {
    setNote(null);
    // UI-981: a request that throws is a failed deletion, said as one, never an unhandled rejection with nothing on screen.
    const r: DeleteOutcome = await a.deleteAccount({ password: needsPassword ? pw : undefined, reauth: googleNote ? true : undefined }).catch(() => 'failed' as const);
    const n = DEL_NOTE[r];
    if (n) setNote(n);
  };

  return (
    <ErasureDialog
      title={tr('del.title')} lines={[tr('del.body')]} cannotRestore={tr('del.cannot')}
      note={offline && !newPhone ? tr('del.offline') : undefined} remarks={remarks} confirmDisabled={offline && (newPhone || noLock)}
      confirm={tr('del.go')} cancel={tr('common.cancel')} busy={busy} onBusy={() => a.showToast('saving.wait')} busyLabel={tr('delpend.busy')} busyText={tr('del.busySub')}
      failedTitle={failedDeletion ? tr('del.failed') : undefined}
      failed={failedDeletion ? tr('del.failedSub') : note && !pwNote ? tr(note) : undefined} retryLabel={failedDeletion ? undefined : null}
      onConfirm={() => { void once.run(go); }} onCancel={() => a.closeSheet()}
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
  const lang = useApp((s) => s.lang);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const del = held ? whenText(held.deleteAt, lang) : '';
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
