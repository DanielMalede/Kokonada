// P6 sheets: the Spotify link (explanation, the wait, every way back), no Premium, a tester-list refusal, a
// reconnect within 5 days, disconnect (an erasure dialog), the illustrations of Android's own Health Connect
// sheet and Bluetooth chooser (shown only where the native layer is absent, so the same flow runs in a JS build;
// the person is told they are an illustration), the location sheet of Android 8 to 11, and Health Connect's
// disconnect dialog. Prototype: SH.spotify, nopremium, spnotlisted, spreconn, spotoff, os, blepick, bleloc, hcdisc
// (L654-655, L897-899, L945, L1120, L684). Design round 3: the look is the prototype's, built on the components lane's shared
// parts (Sheet with its head and sticky action bar, SystemSheet, EqualPair, Dialog); the behaviour is the app's own, unchanged.
import React, { useState } from 'react';
import { Pressable } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Dialog } from '../../../app/ui/forms';
import { EqualPair, ErasureDialog, GlassButton, PrimaryButton, QuietButton, Sheet, SystemSheet, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, stroke } from '../../../app/theme/pebble';
import { BusyCta } from '../../P12/v3/entryKit';
import { useOnce } from '../../../app/ui/useOnce';
import { useForegroundWait } from './useForegroundWait';

/** Prototype L654 / L769: the wait for Spotify's answer says "no answer" after this long in the foreground. The phone keeps listening past it. */
export const SPOTIFY_NO_ANSWER_MS = 30_000;

/** The prototype's sheet text: 14 px, text.2, line height 1.55 (every sheet body in P6). */
const BODY_LH = 14 * 1.55;
function SheetBody({ children, tone = 2, live }: { children: React.ReactNode; tone?: 1 | 2 | 3; live?: boolean }) {
  return <Txt v="label" tone={tone} live={live} style={{ lineHeight: BODY_LH }}>{children}</Txt>;
}

/** A centred dialog with two equal answers (.dialog gs, L899): the card, its words, the pair on its action bar. */
function Question({ title, body, cancel, confirm, onCancel, onConfirm, testID }: {
  title: string; body: string; cancel: string; confirm: string; onCancel: () => void; onConfirm: () => void; testID?: string;
}) {
  return (
    <Dialog testID={testID} onClose={onCancel}
      actions={<EqualPair buttons={[{ testID: 'dialog-action', label: cancel, onPress: onCancel }, { testID: 'dialog-action', label: confirm, onPress: onConfirm }]} />}>
      <Txt v="voiceS" testID="dialog-title">{title}</Txt>
      <SheetBody>{body}</SheetBody>
    </Dialog>
  );
}

export function SpotifySheet() {
  const tr = useT();
  const a = useActions();
  const { flow, online, screen } = useApp(useShallow((s) => ({ flow: s.device.spotifyFlow, online: s.online, screen: s.screen })));
  // Prototype L654: opened from "מוזיקה" or "אישי" the way back is "סגירה" and the words say "try later"; from the entry flow it is "בלי מוזיקה".
  const later = screen === 'music' || screen === 'you';
  // UI-1151 (row 6): after 30 s in the foreground the wait says so and offers "try again" (the seconds in Spotify do not count). The store goes on
  // waiting under it: an answer that comes later is still taken and closes the sheet; "try again" starts one clean wait.
  const slow = useForegroundWait(flow === 'waiting', SPOTIFY_NO_ANSWER_MS);
  const waiting = flow === 'waiting' && !slow.elapsed;
  const retry = flow === 'denied' || flow === 'no_answer' || (flow === 'waiting' && slow.elapsed);
  const noAnswer = flow === 'no_answer' || (flow === 'waiting' && slow.elapsed);
  // Prototype L654: the same sheet in every state; title 24, body 14, then one or two 50 dp glass buttons on the action bar.
  // The scrim and the way back of the waiting sheet go through closeSheet(), which cancels and says so (the state lane's rule).
  const close = () => (flow === 'waiting' && !slow.elapsed ? a.closeSheet() : a.spotifyNoMusic());
  if (!online && !waiting) {
    return (
      <Sheet onClose={close} testID="spotify-sheet" actions={<GlassButton size="cta" label={tr('common.close')} onPress={() => a.spotifyNoMusic()} />}>
        <Txt v="voiceS">{tr('spotify.offlineTitle')}</Txt>
        <SheetBody tone={1}>{tr('spotify.offline')}</SheetBody>
      </Sheet>
    );
  }
  if (waiting) {
    return (
      <Sheet onClose={close} testID="spotify-sheet"
        actions={<><BusyCta text={tr('spotify.waiting')} /><QuietButton underline label={tr('common.cancel')} onPress={() => a.spotifyCancel()} /></>}>
        <Txt v="voiceS" role="text">{tr('spotify.going')}</Txt>
        <SheetBody>{tr('spotify.intro')}</SheetBody>
      </Sheet>
    );
  }
  if (retry) {
    return (
      <Sheet onClose={close} testID="spotify-sheet"
        actions={<EqualPair buttons={[{ testID: 'glass', label: tr(later ? 'common.close' : 'spotify.noMusic'), onPress: () => a.spotifyNoMusic() }, { testID: 'glass', label: tr('common.tryAgain'), onPress: () => { slow.restart(); void a.spotifyGo(); } }]} />}>
        <Txt v="voiceS">{tr('spotify.failed')}</Txt>
        <SheetBody live>{tr(!noAnswer ? (later ? 'spotify.deniedLater' : 'spotify.denied') : later ? 'spotify.noAnswerLater' : 'spotify.noAnswer')}</SheetBody>
      </Sheet>
    );
  }
  return (
    <Sheet onClose={close} testID="spotify-sheet"
      actions={<><PrimaryButton label={tr('spotify.go')} onPress={() => { void a.spotifyGo(); }} /><QuietButton underline label={tr('common.cancel')} onPress={() => a.spotifyNoMusic()} /></>}>
      <Txt v="voiceS" role="text">{tr('spotify.going')}</Txt>
      <SheetBody>{tr('spotify.intro')}</SheetBody>
    </Sheet>
  );
}

export function NoPremiumSheet() {
  const tr = useT();
  const a = useActions();
  // B1-B2: with no item, opening Spotify goes to its Play listing, and only when Spotify is known not to be on the
  // phone; installed (or not known), the button would open nothing, so it is not there.
  const absent = useApp((s) => s.device.spotifyInstalled === false);
  const none = { testID: 'glass', label: tr('spotify.noMusic'), onPress: () => a.spotifyNoMusic() };
  return (
    <Sheet onClose={() => a.spotifyNoMusic()} testID="nopremium-sheet" title={tr('nopremium.title')} closeLabel={tr('common.close')}
      actions={absent
        ? <EqualPair buttons={[none, { testID: 'glass', label: tr('nopremium.open'), onPress: () => { void a.spotifyOpenApp(); } }]} />
        : <GlassButton size="cta" label={none.label} onPress={none.onPress} />}>
      <SheetBody>{tr('nopremium.body')}</SheetBody>
    </Sheet>
  );
}

/** Spotify refused the account because it is not on the tester list. There is no "ask to join" button until a
 *  support address exists (see the progress file). */
export function SpNotListedSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.spotifyNoMusic()} testID="spnotlisted-sheet" title={tr('spnl.title')} closeLabel={tr('common.close')}
      // Prototype L654 spnotlisted: two equal answers, "בלי מוזיקה" and "לבקש להצטרף" (the support mail; with no address set the app says so).
      actions={<EqualPair buttons={[{ testID: 'glass', label: tr('spotify.noMusic'), onPress: () => a.spotifyNoMusic() }, { testID: 'spnl-ask', label: tr('spnl.ask'), onPress: () => { void a.writeSupport('mail'); } }]} />}>
      <SheetBody>{tr('spnl.body')}</SheetBody>
    </Sheet>
  );
}

export function SpReconnDialog() {
  const tr = useT();
  const a = useActions();
  const revoked = useApp((s) => s.device.spotify === 'revoked'); // that person disconnected nothing (MB-811)
  return (
    <Question title={tr('sprc.title')} body={tr(revoked ? 'sprc.bodyRevoked' : 'sprc.body')} cancel={tr('common.cancel')} confirm={tr('sprc.go')}
      onCancel={() => a.closeSheet()} onConfirm={() => a.spotifyReconnect()} testID="spreconn-dialog" />
  );
}

export function SpotOffDialog() {
  const tr = useT();
  const a = useActions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // One disconnect at a time (UI-991): two taps in one frame, before "busy" drew, sent two; a throw left the dialog busy.
  const once = useOnce();
  const go = () => once.run(async () => {
    setBusy(true);
    setFailed(false);
    const r = await a.spotifyDisconnect().catch(() => 'failed' as const);
    setBusy(false);
    if (r === 'failed') setFailed(true);
  });
  return (
    <ErasureDialog title={tr('spoff.title')} lines={[tr('spoff.body')]} cannotRestore={tr('spoff.cannot')}
      confirm={tr('spoff.go')} cancel={tr('spoff.keep')} busy={busy} onBusy={() => a.showToast('saving.wait')} failed={failed ? tr('spoff.failed') : undefined}
      onConfirm={() => { void go(); }} onCancel={() => a.closeSheet()} />
  );
}

/** The illustration of the Android permission sheet for Health Connect (DEC-212: heart rate and resting heart
 *  rate, 30 days). Not our design, and says so: the components lane's SystemSheet draws Android's own colours (L655). */
export function OsSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <SystemSheet testID="os-sheet" note={tr('os.note')} title={tr('os.title')} onClose={() => { void a.hcAnswer('deny'); }}
      actions={[
        { label: tr('os.allow'), filled: true, testID: 'sys-allow', onPress: () => { void a.hcAnswer('allow'); } },
        { label: tr('os.deny'), testID: 'sys-deny', onPress: () => { void a.hcAnswer('deny'); } },
      ]}>
      <Txt v="label" tone={2} style={{ lineHeight: BODY_LH }}>{tr('os.data')}</Txt>
    </SystemSheet>
  );
}

/** The illustration of Android's Bluetooth device chooser (L945): a list of one device and "ביטול". */
export function BlePickSheet() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  return (
    <SystemSheet testID="blepick-sheet" note={tr('blep.note')} title={tr('blep.title')} onClose={() => { void a.strapPicked('cancel'); }}
      actions={[{ label: tr('common.cancel'), testID: 'sys-cancel', onPress: () => { void a.strapPicked('cancel'); } }]}>
      <Pressable testID="ble-device" accessibilityRole="button" accessibilityLabel={tr('blep.device')} onPress={() => { void a.strapPicked('pick'); }}
        style={{ minHeight: 56, justifyContent: 'center', borderBottomWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
        <Txt v="body">{tr('blep.device')}</Txt>
      </Pressable>
    </SystemSheet>
  );
}

/** Android 8 to 11 ask for the location permission before a Bluetooth search; our words come first (L1120). */
export function BleLocSheet() {
  const tr = useT();
  const a = useActions();
  return (
    <Sheet onClose={() => a.closeSheet()} testID="bleloc-sheet"
      actions={<EqualPair buttons={[{ testID: 'glass', label: tr('blel.notNow'), onPress: () => a.closeSheet() }, { testID: 'glass', label: tr('common.continue'), onPress: () => { void a.strapLocationOk(); } }]} />}>
      <Txt v="voiceS">{tr('blel.title')}</Txt>
      <SheetBody>{tr('blel.body')}</SheetBody>
    </Sheet>
  );
}

export function HcDiscDialog() {
  const tr = useT();
  const a = useActions();
  const once = useOnce();
  return (
    <Question title={tr('hcd.title')} body={tr('hcd.body')} cancel={tr('hcd.keep')} confirm={tr('hcd.go')}
      onCancel={() => a.closeSheet()} onConfirm={() => { void once.run(() => a.hcDisconnect().catch(() => undefined)); }} testID="hcdisc-dialog" />
  );
}
