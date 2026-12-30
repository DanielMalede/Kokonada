// The connections group of "אישי" (V.you, prototype line 580): Spotify, Health Connect and the heart-rate strap, each a row
// with its tile (Spotify's own icon; a neutral glyph for the others), its state in words and one glass pill at the end. The states and their words are the connect
// screen's (P6): one source of truth for what each connection says and does, drawn the way the prototype draws it here.
// Garmin Connect has no row: the app has no Garmin link in its store yet (TASKS row UI-806).
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { space } from '../../../app/theme/pebble';
import type { StrKey } from '../../../i18n/v3/t';
import { isolated } from '../../../i18n/v3/format';
import { HcTile, Pill, Row, Tile } from './kit';
import { SpotifyIconTile } from '../../P3/v3/SpotifyMark';
import { Glyph } from '../../../app/ui/primitives';
import { useHealthCardStates } from './stateBridge';

export function SpotifyConnRow() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  const again = sp === 'expired' || sp === 'revoked';
  const sub: StrKey = sp === 'expired' ? 'connect.sp.expired' : sp === 'revoked' ? 'connect.sp.revoked' : 'connect.sp.sub';
  const pill = sp === 'connected'
    ? <Pill testID="you-spotify-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'spotoff' })} />
    : <Pill testID="you-spotify" label={tr(again ? 'connect.reconnect' : 'connect.connect')} onPress={() => a.spotifyOpen()} />;
  return <Row testID="you-spotify-row" title="Spotify" sub={tr(sub)} lead={<SpotifyIconTile />} trailing={pill} />;
}

export function HealthConnectConnRow() {
  const tr = useT();
  const a = useActions();
  const { av, grant, denied, denials, lost, pending } = useApp(useShallow((s) => ({
    av: s.device.hcAvailability, grant: s.device.hcGrant, denied: s.device.hcDenied, denials: s.device.hcDenials, lost: s.device.hcLost, pending: !!s.withdrawPending,
  })));
  const lead = <HcTile />;
  const title = 'Health Connect';
  const rowId = 'you-hc-row';
  const link = (label: StrKey) => <Pill testID="you-hc" label={tr(label)} onPress={() => { void a.hcLink(); }} />;
  const off = <Pill testID="you-hc-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'hcdisc' })} />;
  // A withdrawal the server has not confirmed: the readings stopped on the phone, nothing to press (DEC-214).
  if (pending) return <Row testID={rowId} title={title} sub={tr('vault.c.pending')} lead={lead} />;
  if (av === 'unsupported') return <Row testID={rowId} title={title} sub={tr('connect.hc.unsupported')} lead={lead} />;
  if (av === 'notInstalled') return <Row testID={rowId} title={title} sub={tr('connect.hc.notInstalled')} lead={lead} trailing={link('connect.hc.install')} />;
  if (av === 'needsUpdate') return <Row testID={rowId} title={title} sub={tr('connect.hc.needsUpdate')} lead={lead} trailing={link('connect.hc.update')} />;
  if (grant === 'all') return <Row testID={rowId} title={title} sub={tr('connect.hc.on')} lead={lead} trailing={off} />;
  if (grant === 'partial') return <Row testID={rowId} title={title} sub={tr('connect.hc.partial')} lead={lead} trailing={<View style={{ gap: space.s4 }}>{link('connect.hc.complete')}{off}</View>} />;
  const sub: StrKey = lost ? 'connect.hc.gone' : denials >= 2 ? 'connect.hc.throttled' : denied ? 'connect.hc.denied' : 'connect.hc.sub';
  return <Row testID={rowId} title={title} sub={tr(sub)} lead={lead} trailing={link(denials >= 2 ? 'connect.hc.settings' : denied || lost ? 'connect.tryAgain' : 'connect.connect')} />;
}

export function StrapConnRow() {
  const tr = useT();
  const a = useActions();
  const { name, state, consent } = useApp(useShallow((s) => ({ name: s.device.strap.name, state: s.device.strap.state, consent: !!s.grantId })));
  const card = useHealthCardStates().strap;
  const title = tr('connect.strap');
  const rowId = 'you-strap-row';
  const lead = <Tile><Glyph name="strap" sizeDp={18} testID="pulse-glyph" /></Tile>;
  const off = <Pill testID="you-strap-off" label={tr('music.disconnect')} onPress={() => { void a.strapForget(); }} />;
  // Prototype L582: connected "מחוברת" + "ניתוק"; lost "הרצועה התנתקה" + "לחבר שוב"; no Bluetooth permission "אין הרשאת Bluetooth…" + "להגדרות".
  // A strap that is paired but not reading can still be let go, so "ניתוק" stands beside the mending pill (UI-1150).
  if (name && card === 'connected') {
    return <Row testID={rowId} title={title} sub={tr('connect.strap.on', { name: isolated(name) })} lead={lead} trailing={off} />;
  }
  if (name && card === 'lost') {
    return <Row testID={rowId} title={title} sub={tr('connect.strap.lost')} lead={lead}
      trailing={<View style={{ gap: space.s4 }}><Pill testID="you-strap" label={tr('connect.strap.relink')} onPress={() => { void a.strapLink(); }} />{off}</View>} />;
  }
  if (name && card === 'needsPermission') {
    return <Row testID={rowId} title={title} sub={tr('vault.strap.noBt')} lead={lead}
      trailing={<View style={{ gap: space.s4 }}><Pill testID="you-strap-settings" label={tr('connect.hc.settings')} onPress={() => { void a.openPhoneSettings(); }} />{off}</View>} />;
  }
  if (state === 'unsupported') return <Row testID={rowId} title={title} sub={tr('connect.strap.unsupported')} lead={lead} />;
  const sub: StrKey = state === 'notFound' ? 'connect.strap.notFound' : consent ? 'connect.strap.sub' : 'connect.strap.afterConsent';
  // L582: "חיבור" only with the consent given and no withdrawal on its way.
  return <Row testID={rowId} title={title} sub={tr(sub)} lead={lead}
    trailing={consent ? <Pill testID="you-strap" label={tr(state === 'notFound' ? 'connect.tryAgain' : 'connect.connect')} disabled={state === 'searching'} onPress={() => { void a.strapLink(); }} /> : undefined} />;
}
