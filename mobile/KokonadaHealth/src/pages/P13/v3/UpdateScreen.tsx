// P13 the update-required screen (V.update, prototype:888): the version on the phone no longer works with the server. A view:
// the versions and two callbacks in, nothing out but a press. Nothing here knows the store or checks a version itself; what
// decides that an update is needed (and so shows this screen) is the server check, which does not exist yet.
import React from 'react';
import { PrimaryButton, QuietButton, Txt, useUi } from '../../../app/ui/primitives';
import { bidiIsolate } from '../../../design/pg/type/typeScale';
import { t } from '../../../i18n/v3/t';
import { PLAIN_LINE, PlainLayout, type PlainFrame } from './PlainLayout';

export type UpdateScreenProps = {
  /** The version name on this phone ("1.0.3"). */
  haveVersion: string;
  /** The oldest version the server accepts ("1.1.0"). */
  needVersion: string;
  /** A deletion request is waiting to be sent: it is sent without the update too, and the screen says so. */
  deletionPending?: boolean;
  /** A consent withdrawal is waiting to be sent: same. */
  withdrawalPending?: boolean;
  /** Open the app's page in the store. */
  onUpdate: () => void;
  /** Open the support sheet. */
  onSupport: () => void;
  frame?: PlainFrame;
};

export function UpdateScreen({ haveVersion, needVersion, deletionPending, withdrawalPending, onUpdate, onSupport, frame }: UpdateScreenProps) {
  const { lang } = useUi();
  const tr = (k: Parameters<typeof t>[0], vars?: Record<string, string | number>) => t(k, lang, vars);
  const body = [tr('update.body'), deletionPending ? tr('update.pendingDelete') : null, withdrawalPending ? tr('update.pendingWithdrawal') : null].filter(Boolean).join(' ');
  return (
    <PlainLayout id="update" frame={frame} title={tr('update.title')}
      actions={<>
        <PrimaryButton label={tr('update.go')} onPress={onUpdate} />
        <QuietButton underline label={tr('update.support')} onPress={onSupport} />
      </>}>
      <Txt v="body" tone={2} style={PLAIN_LINE.body}>{body}</Txt>
      <Txt v="caption" tone={3} style={PLAIN_LINE.small}>{tr('update.versions', { have: bidiIsolate(haveVersion), need: bidiIsolate(needVersion) })}</Txt>
    </PlainLayout>
  );
}
