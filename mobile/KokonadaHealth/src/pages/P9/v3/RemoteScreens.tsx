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
    <PageScroll testID="remote" top={0} plain footer={(
      <View style={{ gap: space.s12 - space.s2 }}>
        <PrimaryButton label={tr(c.go)} onPress={() => a.leaveRemote()} />
        {c.notme ? <GlassCta label={tr(c.notme)} onPress={() => a.openSheet({ kind: 'notme2' })} /> : null}
        <GlassCta testID="remote-support" label={tr('about.support')} onPress={() => a.openSheet({ kind: 'support' })} />
      </View>
    )}>
      <PebbleSpace />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr(c.title)}</PGText>
      <Para size={16} line={1.55}>{tr(c.body)}</Para>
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
      <PebbleSpace />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('termsno.title')}</PGText>
      <Para size={16} line={1.55}>{tr('termsno.body')}</Para>
    </PageScroll>
  );
}
