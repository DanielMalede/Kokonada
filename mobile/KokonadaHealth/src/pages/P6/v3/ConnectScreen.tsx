// P6 "מה לחבר?" (V.connect): Spotify for the music, and two optional, separate body sources: Health Connect (heart
// rate and resting heart rate, 30 days; DEC-212) and a Bluetooth heart-rate strap (any strap, DEC-211). Body data is
// never required: the one primary is "להמשיך" once Spotify is connected, otherwise "אחר כך". Health Connect and the
// strap lead to the consent first and come back here (prototype A.hclink, A.ble).
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { layout, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';

function Row({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  const { c } = useUi();
  return (
    <View style={{ minHeight: spacing.row.minHeight, paddingVertical: spacing.row.padY, borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline), gap: space.s8 }}>
      <Txt v="body" bold>{title}</Txt>
      <Txt v="caption" tone={2}>{sub}</Txt>
      {children ? <View style={{ flexDirection: 'row', gap: space.s8, alignItems: 'center', flexWrap: 'wrap' }}>{children}</View> : null}
    </View>
  );
}

function SpotifyRow() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  if (sp === 'connected') {
    return (
      <Row title="Spotify" sub={tr('connect.sp.on')}>
        <GlassButton testID="connect-spotify-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'spotoff' })} />
      </Row>
    );
  }
  const again = sp === 'expired' || sp === 'revoked';
  return (
    <Row title="Spotify" sub={tr(sp === 'expired' ? 'connect.sp.expired' : sp === 'revoked' ? 'connect.sp.revoked' : 'connect.sp.sub')}>
      <GlassButton testID="connect-spotify" label={tr(again ? 'connect.reconnect' : 'connect.connect')} onPress={() => a.spotifyOpen()} />
    </Row>
  );
}

function HealthConnectRow() {
  const tr = useT();
  const a = useActions();
  const { av, grant, denied, denials, lost } = useApp(useShallow((s) => ({
    av: s.device.hcAvailability, grant: s.device.hcGrant, denied: s.device.hcDenied, denials: s.device.hcDenials, lost: s.device.hcLost,
  })));
  const title = 'Health Connect';
  if (av === 'unsupported') return <Row title={title} sub={tr('connect.hc.unsupported')} />;
  const link = (label: StrKey) => <GlassButton testID="connect-hc" label={tr(label)} onPress={() => { void a.hcLink(); }} />;
  if (av === 'notInstalled') return <Row title={title} sub={tr('connect.hc.notInstalled')}>{link('connect.hc.install')}</Row>;
  if (av === 'needsUpdate') return <Row title={title} sub={tr('connect.hc.needsUpdate')}>{link('connect.hc.update')}</Row>;
  const off = <GlassButton testID="connect-hc-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'hcdisc' })} />;
  if (grant === 'all') return <Row title={title} sub={tr('connect.hc.on')}>{off}</Row>;
  if (grant === 'partial') return <Row title={title} sub={tr('connect.hc.partial')}>{link('connect.hc.complete')}{off}</Row>;
  // Not connected: say why when it was lost or refused; after two refusals Android shows nothing, so the
  // button leads to Health Connect's own settings.
  const sub = lost ? 'connect.hc.gone' : denials >= 2 ? 'connect.hc.throttled' : denied ? 'connect.hc.denied' : 'connect.hc.sub';
  return <Row title={title} sub={tr(sub)}>{link(denials >= 2 ? 'connect.hc.settings' : denied || lost ? 'connect.tryAgain' : 'connect.connect')}</Row>;
}

function StrapRow() {
  const tr = useT();
  const a = useActions();
  const { name, state, consent } = useApp(useShallow((s) => ({ name: s.device.strap.name, state: s.device.strap.state, consent: !!s.grantId })));
  const title = tr('connect.strap');
  if (name) {
    return (
      <Row title={title} sub={tr('connect.strap.on', { name })}>
        <GlassButton testID="connect-strap-off" label={tr('connect.strap.forget')} onPress={() => { void a.strapForget(); }} />
      </Row>
    );
  }
  if (state === 'unsupported') return <Row title={title} sub={tr('connect.strap.unsupported')} />;
  const sub = state === 'notFound' ? 'connect.strap.notFound' : consent ? 'connect.strap.sub' : 'connect.strap.afterConsent';
  return (
    <Row title={title} sub={tr(sub)}>
      <GlassButton testID="connect-strap" label={tr(state === 'notFound' ? 'connect.tryAgain' : 'connect.connect')}
        disabled={state === 'searching'} onPress={() => { void a.strapLink(); }} />
    </Row>
  );
}

export function ConnectScreen() {
  const tr = useT();
  const a = useActions();
  const { sp, online } = useApp(useShallow((s) => ({ sp: s.device.spotify, online: s.online })));
  const [why, setWhy] = useState(false);
  return (
    <ScreenFrame testID="connect">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Txt v="voiceM">{tr('connect.title')}</Txt>
      <Txt v="body" tone={2}>{tr('connect.sub')}</Txt>
      {!online ? <Txt v="label" tone={2} live>{tr('banner.entryOffline')}</Txt> : null}
      <Txt v="label" tone={2}>{tr('connect.music')}</Txt>
      <SpotifyRow />
      <Txt v="label" tone={2}>{tr('connect.bodyHead')}</Txt>
      <Txt v="caption" tone={2}>{tr('connect.bodySub')}</Txt>
      <HealthConnectRow />
      <StrapRow />
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr('connect.why')} onPress={() => setWhy((w) => !w)} />
      </View>
      {why ? <Txt v="body" tone={2}>{tr('connect.why.body')}</Txt> : null}
      <View style={{ minHeight: layout.touchTargetMin }}>
        <PrimaryButton label={tr(sp === 'connected' ? 'common.continue' : 'connect.later')} onPress={() => a.go('session')} />
      </View>
    </ScreenFrame>
  );
}
