// P9 an account that ended on another side (V.remote) and the blocked state after declining new terms (V.termsno).
import React from 'react';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Pebble } from '../../../app/ui/Pebble';
import type { StrKey } from '../../../i18n/v3/t';

const COPY: Record<'deleted' | 'signed_out' | 'other_phone', { title: StrKey; body: StrKey; go: StrKey; notme?: StrKey }> = {
  deleted: { title: 'remote.deleted.title', body: 'remote.deleted.body', go: 'remote.deleted.go', notme: 'remote.deleted.notme' },
  signed_out: { title: 'remote.out.title', body: 'remote.out.body', go: 'remote.out.go' },
  other_phone: { title: 'remote.other.title', body: 'remote.other.bodyPlain', go: 'remote.other.go', notme: 'remote.other.notme' },
};

export function RemoteScreen() {
  const tr = useT();
  const a = useActions();
  const kind = useApp((s) => s.remote?.kind ?? 'signed_out');
  const c = COPY[kind];
  return (
    <ScreenFrame testID="remote">
      <Pebble face={{ kind: 'empty' }} size={84} legal />
      <Txt v="voiceM">{tr(c.title)}</Txt>
      <Txt v="body" tone={2}>{tr(c.body)}</Txt>
      <PrimaryButton label={tr(c.go)} onPress={() => a.leaveRemote()} />
      {c.notme ? <QuietButton label={tr(c.notme)} onPress={() => a.openSheet({ kind: 'notme2' })} /> : null}
      <GlassButton label={tr('about.support')} onPress={() => a.openSheet({ kind: 'support' })} />
    </ScreenFrame>
  );
}

export function TermsNoScreen() {
  const tr = useT();
  const a = useActions();
  return (
    <ScreenFrame testID="termsno">
      <Pebble face={{ kind: 'empty' }} size={84} legal />
      <Txt v="voiceM">{tr('termsno.title')}</Txt>
      <Txt v="body" tone={2}>{tr('termsno.body')}</Txt>
      <PrimaryButton label={tr('termsno.read')} onPress={() => a.openSheet({ kind: 'termschg' })} />
      <GlassButton label={tr('termsno.export')} onPress={() => a.openSheet({ kind: 'exp' })} />
      <GlassButton label={tr('termsno.delete')} onPress={() => a.openSheet({ kind: 'del' })} />
    </ScreenFrame>
  );
}
