// The withdrawal of the health-data consent, asked where the button is (prototype L604: `sheet:withdraw` opens the dialog over the
// vault, in place). The consent screen asks the same question with the same words (P5 owns that copy); here it is one press for
// "ביטול ההסכמה" and one for the dialog's confirm, never a trip through the whole consent text first. Two equal buttons and a
// "cannot be restored" line, as every erasure dialog (R-04).
import React, { useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog } from '../../../app/ui/primitives';
import { useLeaveLayer } from '../../../design/pg/components/layers';

export function WithdrawConsentDialog({ onClose }: { onClose: () => void }) {
  const tr = useT();
  const a = useActions();
  /** The dialog falls as it stands, and is let go when it is down (T-7). */
  const { leave } = useLeaveLayer();
  const { online, serverDown } = useApp(useShallow((s) => ({ online: s.online, serverDown: s.serverDown })));
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const withdraw = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    await a.withdrawConsent().catch(() => undefined);
    inFlight.current = false;
    setBusy(false);
    onClose();
  };
  return (
    <ErasureDialog
      title={tr('wd.title')}
      lines={[tr(online && !serverDown ? 'wd.body' : 'wd.offline'), tr('wd.again')]}
      cannotRestore={tr('wd.cannotRestore')}
      confirm={tr('wd.go')}
      cancel={tr('wd.keep')}
      busy={busy} onBusy={() => a.showToast('saving.wait')}
      onConfirm={() => { void withdraw(); }}
      onCancel={() => leave(onClose)}
    />
  );
}
