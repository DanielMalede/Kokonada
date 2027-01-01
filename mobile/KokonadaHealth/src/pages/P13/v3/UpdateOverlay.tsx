// P13 UI-820 the update-required screen with its trigger: it reads the store's `update` and draws UpdateScreen when the
// server no longer accepts this build. It draws nothing otherwise, and nothing while the Kokonada lock is up (the lock is the
// one thing above it). The surface mounts it above every screen, with no tab bar and no avatar; see requests.md.
//
// It stops nothing: the store, the outbox and the socket go on under it, so a deletion or a consent withdrawal that is
// waiting is still sent, and the two optional lines of the screen say so.
import React from 'react';
import { useActions, useApp } from '../../../app/AppContext';
import { deletionOwed, updateShown, withdrawalOwed } from '../../../state/v3/updateSlice';
import { UpdateScreen } from './UpdateScreen';
import type { PlainFrame } from './PlainLayout';

export function UpdateOverlay({ frame }: { frame?: PlainFrame }) {
  const update = useApp((s) => s.update);
  const shown = useApp(updateShown);
  const deletionPending = useApp(deletionOwed);
  const withdrawalPending = useApp(withdrawalOwed);
  const a = useActions();
  if (!update || !shown) return null;
  return (
    <UpdateScreen
      haveVersion={update.have}
      needVersion={update.need}
      deletionPending={deletionPending}
      withdrawalPending={withdrawalPending}
      onUpdate={() => { void a.openUpdateListing(); }}
      onSupport={() => a.openSheet({ kind: 'support' })}
      frame={frame}
    />
  );
}
