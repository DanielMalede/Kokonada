// P9 an account that ended on another side (V.remote) and the blocked state after declining new terms (V.termsno), the
// prototype's PLAIN layout (line 885): the title in the voice face under the pebble, the body at 16/1.55, the buttons
// pinned at the bottom (the one primary, then glass full-width ones, two side by side on the terms page).
import React from 'react';
import { View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PrimaryButton } from '../../../app/ui/primitives';
import { PebbleSpace } from '../../../app/ui/Pebble';
import { PGText } from '../../../design/pg/components/PGText';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';
import { GlassCta, PageScroll, Para } from './kit';
import { PLAIN_PEBBLE_TAIL } from './metrics';

/** L934-936: the button that is not the way on opens support for an account deleted from elsewhere, and the "not me" dialog for another phone. */
const COPY: Record<'deleted' | 'signed_out' | 'other_phone', { title: StrKey; body: StrKey; go: StrKey; notme?: StrKey; opens?: 'support' | 'notme2' }> = {
  deleted: { title: 'remote.deleted.title', body: 'remote.deleted.body', go: 'remote.deleted.go', notme: 'remote.deleted.notme', opens: 'support' },
  signed_out: { title: 'remote.out.title', body: 'remote.out.body', go: 'remote.out.go' },
  other_phone: { title: 'remote.other.title', body: 'remote.other.bodyPlain', go: 'remote.other.go', notme: 'remote.other.notme', opens: 'notme2' },
};

export function RemoteScreen() {
  const tr = useT();
  const a = useActions();
  const kind = useApp((s) => s.remote?.kind ?? 'signed_out');
  const owed = useApp((s) => s.remote?.kind !== 'deleted' && (!!s.remote?.owed || s.withdrawRefused)); // MB-827, MB-834: this phone can send nothing more by itself, so the page does not say it will
  const c = COPY[kind];
  return (
    <PageScroll testID="remote" top={0} plain footer={(
      <View style={{ gap: space.s12 - space.s2 }}>
        <PrimaryButton label={tr(c.go)} onPress={() => a.leaveRemote()} />
        {c.notme ? <GlassCta label={tr(c.notme)} onPress={() => a.openSheet({ kind: c.opens ?? 'notme2' })} /> : null}
      </View>
    )}>
      <PebbleSpace tail={PLAIN_PEBBLE_TAIL} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr(c.title)}</PGText>
      <Para size={16} line={1.55}>{tr(owed ? 'remote.out.bodyOwed' : c.body)}</Para>
    </PageScroll>
  );
}

export function TermsNoScreen() {
  const tr = useT();
  const a = useActions();
  return (
    <PageScroll testID="termsno" top={0} plain footer={(
      <View style={{ gap: space.s12 - space.s2 }}>
        <PrimaryButton label={tr('termsno.read')} onPress={() => a.openSheet({ kind: 'termschg' })} />
        <View style={{ flexDirection: 'row', gap: space.s12 - space.s2 }}>
          <View style={{ flex: 1 }}><GlassCta label={tr('termsno.export')} onPress={() => a.openSheet({ kind: 'exp' })} /></View>
          <View style={{ flex: 1 }}><GlassCta label={tr('termsno.delete')} onPress={() => a.openSheet({ kind: 'del' })} /></View>
        </View>
      </View>
    )}>
      <PebbleSpace tail={PLAIN_PEBBLE_TAIL} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('termsno.title')}</PGText>
      <Para size={16} line={1.55}>{tr('termsno.body')}</Para>
    </PageScroll>
  );
}
