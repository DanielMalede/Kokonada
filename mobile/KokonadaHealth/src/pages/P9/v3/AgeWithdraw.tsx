// The age-consent withdrawal (prototype SH.agewd, line 686): the age check cannot be withdrawn without the account, so the
// dialog says that, and its one way on is the account deletion (A.agewdgo opens the delete dialog). Two equal glass buttons
// ("להשאיר" and "למחוק את החשבון"), neither favoured. On a phone that signed in less than a day ago deletion needs a code
// by email and a connection, so the deleting button waits (prototype L1209) and the words say where else to ask.
// The store has no sheet kind for it (requests.md, pages-you -> state), so the vault draws it over itself.
import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Dialog } from '../../../app/ui/forms';
import { EqualPair, Txt } from '../../../app/ui/primitives';
import { useLeaveLayer } from '../../../design/pg/components/layers';
import type { StrKey } from '../../../i18n/v3/t';

export function AgeWithdrawDialog({ onClose }: { onClose: () => void }) {
  const tr = useT();
  const a = useActions();
  /** The dialog falls as it stands, and is let go when it is down (T-7). */
  const { leave } = useLeaveLayer();
  const close = () => leave(onClose);
  const { online, serverDown } = useApp(useShallow((s) => ({ online: s.online, serverDown: s.serverDown })));
  const newPhone = a.isNewPhone();
  const offline = !online;
  const down = serverDown && online;
  const body: StrKey = newPhone && (offline || down) ? (down ? 'agewd.bodyNewDown' : 'agewd.bodyNewOffline') : offline ? 'agewd.bodyOffline' : 'agewd.body';
  const waits = newPhone && (offline || serverDown);
  // A deleting button that must wait looks like it waits (prototype L686): `disabled` is the per-button flag EqualPair is to draw dimmed (requests.md).
  const keep = { testID: 'agewd-keep', label: tr('agewd.keep'), onPress: close };
  const go = { testID: 'agewd-go', label: tr('agewd.go'), disabled: waits, onPress: () => { if (!waits) a.openSheet({ kind: 'del' }); } };
  return (
    <Dialog onClose={close} testID="agewd">
      <Txt v="voiceS">{tr('agewd.title')}</Txt>
      <Txt v="body" tone={2}>{tr(body)}</Txt>
      <EqualPair testID="agewd-actions" buttons={[keep, go]} />
    </Dialog>
  );
}
