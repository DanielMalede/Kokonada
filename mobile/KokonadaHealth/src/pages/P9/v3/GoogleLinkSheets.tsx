// P9 Google on an email account (SH.glinkacct, SH.gunlink, prototype L892-893): a second way in, added and taken off by the person
// themselves (http.md H-69, H-70). The store keeps what is running and why it did not work, so an answer that comes after the mailed
// code of a new phone is on the sheet too. Email accounts only, behind EMAIL_ACCOUNTS_ENABLED.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useActions, useApp, useT } from '../../../app/AppContext';
import { Dialog } from '../../../app/ui/forms';
import { GoogleButton } from '../../../app/ui/GoogleButton';
import { EqualPair, Note, Sheet, SheetHead, Txt } from '../../../app/ui/primitives';
import { useSecureScreen } from '../../../native/secureScreen';
import type { StrKey } from '../../../i18n/v3/t';
import type { GoogleLinkErr } from '../../../state/v3/accountSlice';

const SAID: Record<GoogleLinkErr, StrKey> = {
  other: 'glink.err.other', taken: 'glink.err.taken', unverified: 'glink.err.unverified', cancelled: 'si.err.cancel', offline: 'glink.err.offline',
  server: 'e.err.server',
};
/** The address reads left to right inside a Hebrew sentence (the prototype's bdi). */
const ltr = (s: string) => `\u2066${s}\u2069`;

export function GLinkSheet() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const { busy, err, email } = useApp(useShallow((s) => ({ busy: s.googleLink.busy, err: s.googleLink.err, email: s.session?.email ?? '' })));
  // L986: Android's back waits for an answer that is on its way; the cross still closes, and the answer is then said in a toast.
  const leave = () => { if (busy) a.showToast('saving.wait'); else a.closeSheet(); };
  return (
    <Sheet onClose={leave} testID="glinkacct-sheet">
      <SheetHead title={tr('glink.title')} closeLabel={tr('common.close')} onClose={() => a.closeSheet()} />
      {err ? <Note alert testID="glink-error">{tr(SAID[err])}</Note> : null}
      <Txt v="label" tone={2} line={1.55} testID="glink-body">{tr('glink.body', { email: ltr(email) })}</Txt>
      <GoogleButton testID="glink-go" hint={tr('glink.title')} busy={busy} onPress={() => { void a.linkGoogle(); }} />
      {busy ? <Txt v="caption" tone={2} live style={{ textAlign: 'center' }} testID="glink-busy">{tr('glink.busy')}</Txt> : null}
      <Txt v="caption" tone={3} line={1.45} testID="glink-small">{tr('glink.small')}</Txt>
    </Sheet>
  );
}

export function GUnlinkDialog() {
  useSecureScreen();
  const tr = useT();
  const a = useActions();
  const busy = useApp((s) => s.googleLink.busy);
  return (
    <Dialog onClose={() => { if (busy) a.showToast('saving.wait'); else a.closeSheet(); }} testID="gunlink">
      <Txt v="voiceS">{tr('gunlink.title')}</Txt>
      <Txt v="label" tone={2} line={1.55}>{tr('gunlink.body')}</Txt>
      <Txt v="label" tone={2} line={1.55}>{tr('gunlink.others')}</Txt>
      {/* L893: both are glass, the same size; neither is the one to press */}
      <EqualPair testID="gunlink-actions" busy={busy} buttons={[
        { testID: 'gunlink-cancel', label: tr('common.cancel'), onPress: () => a.closeSheet() },
        { testID: 'gunlink-go', label: tr('gunlink.go'), busy, onPress: () => { void a.unlinkGoogle(); } },
      ]} />
    </Dialog>
  );
}
