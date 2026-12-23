// P6 sheets: the Spotify link (explanation, the wait, every way back), no Premium, a tester-list refusal, a
// reconnect within 5 days, disconnect (an erasure dialog), the illustrations of Android's own Health Connect
// sheet and Bluetooth chooser (shown only where the native layer is absent, so the same flow runs in a JS build;
// the person is told they are an illustration), the location sheet of Android 8 to 11, and Health Connect's
// disconnect dialog. Prototype: SH.spotify, nopremium, spnotlisted, spreconn, spotoff, os, blepick, bleloc, hcdisc.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { ErasureDialog, GlassButton, PrimaryButton, QuietButton, Sheet, Txt, useUi } from '../../../app/ui/primitives';
import { radius, rgba, spacing, stroke } from '../../../app/theme/pebble';

/** A centred dialog with two equal buttons (components.dialog), for a question that is not an erasure. */
function Dialog({ title, body, cancel, confirm, onCancel, onConfirm, testID }: {
  title: string; body: string; cancel: string; confirm: string; onCancel: () => void; onConfirm: () => void; testID?: string;
}) {
  const { c } = useUi();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID={testID}>
      <Pressable testID="scrim" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onCancel}
        style={[StyleSheet.absoluteFill, { backgroundColor: rgba(c.scrim) }]} />
      <View style={{ position: 'absolute', left: spacing.dialog.marginX, right: spacing.dialog.marginX, top: '25%', maxWidth: 560, borderRadius: radius.dialog, padding: spacing.dialog.pad, backgroundColor: rgba(c.sheetFill), borderColor: rgba(c.glassBorder), borderWidth: stroke.hairline, gap: spacing.dialog.gap }}>
        <Txt v="voiceS" testID="dialog-title">{title}</Txt>
        <Txt v="body" tone={2}>{body}</Txt>
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton testID="dialog-action" label={cancel} onPress={onCancel} style={{ flex: 1 }} />
          <GlassButton testID="dialog-action" label={confirm} onPress={onConfirm} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

export function SpotifySheet() {
  const tr = useT();
  const a = useActions();
  const { flow, online } = useApp(useShallow((s) => ({ flow: s.device.spotifyFlow, online: s.online })));
  const waiting = flow === 'waiting';
  const retry = flow === 'denied' || flow === 'no_answer';
  return (
    <Sheet onClose={() => (waiting ? a.spotifyCancel() : a.spotifyNoMusic())} testID="spotify-sheet">
      {!online && !waiting ? (
        <>
          <Txt v="voiceS">{tr('spotify.offlineTitle')}</Txt>
          <Txt v="body" tone={2}>{tr('spotify.offline')}</Txt>
          <PrimaryButton label={tr('spotify.go')} disabled onPress={() => undefined} />
          <QuietButton label={tr('spotify.noMusic')} onPress={() => a.spotifyNoMusic()} />
        </>
      ) : waiting ? (
        <>
          <Txt v="voiceS">{tr('spotify.going')}</Txt>
          <Txt v="body" tone={2} live>{tr('spotify.waiting')}</Txt>
          <QuietButton label={tr('common.cancel')} onPress={() => a.spotifyCancel()} />
        </>
      ) : retry ? (
        <>
          <Txt v="voiceS">{tr('spotify.failed')}</Txt>
          <Txt v="body" tone={2} live>{tr(flow === 'denied' ? 'spotify.denied' : 'spotify.noAnswer')}</Txt>
          <PrimaryButton label={tr('common.tryAgain')} onPress={() => { void a.spotifyGo(); }} />
          <QuietButton label={tr('spotify.noMusic')} onPress={() => a.spotifyNoMusic()} />
        </>
      ) : (
        <>
          <Txt v="voiceS">{tr('connect.music')}</Txt>
          <Txt v="body" tone={2}>{tr('spotify.intro')}</Txt>
          <PrimaryButton label={tr('spotify.go')} onPress={() => { void a.spotifyGo(); }} />
          <QuietButton label={tr('spotify.noMusic')} onPress={() => a.spotifyNoMusic()} />
        </>
      )}
    </Sheet>
  );
}

export function NoPremiumSheet() {
  const tr = useT();
  const a = useActions();
  // B1-B2: with no item, opening Spotify goes to its Play listing, and only when Spotify is known not to be on the
  // phone; installed (or not known), the button would open nothing, so it is not there.
  const absent = useApp((s) => s.device.spotifyInstalled === false);
  return (
    <Sheet onClose={() => a.spotifyNoMusic()} testID="nopremium-sheet">
      <Txt v="voiceS">{tr('nopremium.title')}</Txt>
      <Txt v="body" tone={2}>{tr('nopremium.body')}</Txt>
      {absent ? <PrimaryButton label={tr('nopremium.open')} onPress={() => { void a.spotifyOpenApp(); }} /> : null}
      <QuietButton label={tr('spotify.noMusic')} onPress={() => a.spotifyNoMusic()} />
    </Sheet>
  );
}

/** Spotify refused the account because it is not on the tester list. There is no "ask to join" button until a
 *  support address exists (see the progress file). */
export function SpNotListedSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.spotifyNoMusic()} testID="spnotlisted-sheet">
      <Txt v="voiceS">{tr('spnl.title')}</Txt>
      <Txt v="body" tone={2}>{tr('spnl.body')}</Txt>
      <PrimaryButton label={tr('spotify.noMusic')} onPress={() => a.spotifyNoMusic()} />
    </Sheet>
  );
}

export function SpReconnDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog title={tr('sprc.title')} body={tr('sprc.body')} cancel={tr('common.cancel')} confirm={tr('sprc.go')}
      onCancel={() => a.closeSheet()} onConfirm={() => a.spotifyReconnect()} testID="spreconn-dialog" />
  );
}

export function SpotOffDialog() {
  const tr = useT();
  const a = useActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setBusy(true);
    setFailed(false);
    const r = await a.spotifyDisconnect();
    setBusy(false);
    if (r === 'failed') setFailed(true);
  };
  return (
    <ErasureDialog title={tr('spoff.title')} lines={[tr('spoff.body')]} cannotRestore={tr('spoff.cannot')}
      confirm={tr('spoff.go')} cancel={tr('spoff.keep')} busy={busy} failed={failed ? tr('spoff.failed') : undefined}
      onConfirm={() => { void go(); }} onCancel={() => a.closeSheet()} />
  );
}

/** The illustration of the Android permission sheet for Health Connect (DEC-212: heart rate and resting heart
 *  rate, 30 days). Not our design, and says so. */
export function OsSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  return (
    <Sheet onClose={() => { void a.hcAnswer('deny'); }} testID="os-sheet">
      <Txt v="caption" tone={3}>{tr('os.note')}</Txt>
      <View style={{ gap: spacing.sheet.gap, padding: spacing.dialog.gap, borderRadius: radius.note, borderWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
        <Txt v="voiceS">{tr('os.title')}</Txt>
        <Txt v="body" tone={2}>{tr('os.data')}</Txt>
        <View style={{ flexDirection: 'row', gap: spacing.dialog.gap }}>
          <GlassButton label={tr('os.deny')} onPress={() => { void a.hcAnswer('deny'); }} style={{ flex: 1 }} />
          <GlassButton label={tr('os.allow')} onPress={() => { void a.hcAnswer('allow'); }} style={{ flex: 1 }} />
        </View>
      </View>
    </Sheet>
  );
}

/** The illustration of Android's Bluetooth device chooser. */
export function BlePickSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  return (
    <Sheet onClose={() => { void a.strapPicked('cancel'); }} testID="blepick-sheet">
      <Txt v="caption" tone={3}>{tr('blep.note')}</Txt>
      <View style={{ gap: spacing.sheet.gap, padding: spacing.dialog.gap, borderRadius: radius.note, borderWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
        <Txt v="voiceS">{tr('blep.title')}</Txt>
        <GlassButton label={tr('blep.device')} onPress={() => { void a.strapPicked('pick'); }} />
        <QuietButton label={tr('common.cancel')} onPress={() => { void a.strapPicked('cancel'); }} />
      </View>
    </Sheet>
  );
}

/** Android 8 to 11 ask for the location permission before a Bluetooth search; our words come first. */
export function BleLocSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="bleloc-sheet">
      <Txt v="voiceS">{tr('blel.title')}</Txt>
      <Txt v="body" tone={2}>{tr('blel.body')}</Txt>
      <PrimaryButton label={tr('common.continue')} onPress={() => { void a.strapLocationOk(); }} />
      <QuietButton label={tr('blel.notNow')} onPress={() => a.closeSheet()} />
    </Sheet>
  );
}

export function HcDiscDialog() {
  const tr = useT();
  const a = useActions();
  return (
    <Dialog title={tr('hcd.title')} body={tr('hcd.body')} cancel={tr('hcd.keep')} confirm={tr('hcd.go')}
      onCancel={() => a.closeSheet()} onConfirm={() => { void a.hcDisconnect(); }} testID="hcdisc-dialog" />
  );
}
