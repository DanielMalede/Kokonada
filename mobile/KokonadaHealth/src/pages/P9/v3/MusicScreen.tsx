// P9 "הגדרות מוזיקה" (V.music): the provider (Spotify, swappable later), the next set's length (written to the
// plan, H-01/H-02, so only the next set changes), explicit content (Spotify's own setting), what Kokonada learned,
// "Spotify בזמן סט" (keep the set's order, kept on the phone) and offers with the screen off (DEC-210; it needs a
// strap, and its notification question is asked in context, N-08).
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, QuietButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { withSetLen } from '../../../state/v3/planDraft';
import { Head, ToggleRow } from './SettingsRows';
import { layout, rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { SetLenMin } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';

const LENS: SetLenMin[] = [20, 40, 60];

function ProviderRow() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  if (sp === 'connected') {
    return (
      <View style={{ gap: space.s8 }}>
        <Txt v="body" bold>Spotify</Txt>
        <Txt v="caption" tone={2}>{tr('music.spotifyOn')}</Txt>
        <View style={{ flexDirection: 'row' }}>
          <GlassButton testID="music-spotify-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'spotoff' })} />
        </View>
      </View>
    );
  }
  const again = sp === 'expired' || sp === 'revoked';
  const sub: StrKey = sp === 'expired' ? 'connect.sp.expired' : sp === 'revoked' ? 'connect.sp.revoked' : 'music.spotifyOff';
  return (
    <View style={{ gap: space.s8 }}>
      <Txt v="body" bold>Spotify</Txt>
      <Txt v="caption" tone={2}>{tr(sub)}</Txt>
      <View style={{ flexDirection: 'row' }}>
        <GlassButton testID="music-spotify" label={tr(again ? 'connect.reconnect' : 'connect.connect')} onPress={() => a.spotifyOpen()} />
      </View>
    </View>
  );
}

function SetLength() {
  const tr = useT();
  const a = useActions();
  const { plan, online } = useApp(useShallow((s) => ({ plan: s.nextPlan, online: s.online })));
  const off = !online || !plan;
  return (
    <View style={{ gap: space.s8 }}>
      <Txt v="body" bold>{tr('music.setLen')}</Txt>
      <View style={{ flexDirection: 'row', gap: spacing.chip.gap }}>
        {LENS.map((m) => (
          <GlassButton key={m} label={tr('plan.minutes', { m })} disabled={off} selected={plan?.persistent.setLenMin === m}
            onPress={() => { void a.editPlan((p) => withSetLen(p, m)); }} />
        ))}
      </View>
      {!online ? <Txt v="caption" tone={2} live>{tr('music.offline')}</Txt> : null}
    </View>
  );
}

export function MusicScreen() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { keepOrder, bgOffers, strap } = useApp(useShallow((s) => ({ keepOrder: s.device.prefs.keepOrder, bgOffers: s.device.prefs.bgOffers, strap: !!s.device.strap.name })));
  return (
    <ScreenFrame testID="music">
      <View style={{ alignItems: 'flex-start' }}><QuietButton label={tr('common.back')} onPress={() => a.back()} /></View>
      <Txt v="voiceM">{tr('music.title')}</Txt>
      <Txt v="body" tone={2}>{tr('music.sub')}</Txt>
      <Head>{tr('music.provider')}</Head>
      <ProviderRow />
      <Head>{tr('music.set')}</Head>
      <SetLength />
      <View style={{ gap: space.s2 }}>
        <Txt v="body" bold>{tr('music.explicit')}</Txt>
        <Txt v="caption" tone={2}>{tr('music.explicitBody')}</Txt>
      </View>
      <Head>{tr('music.learning')}</Head>
      <GlassButton label={tr('learned.title')} accessibilityLabel={tr('learned.title')} onPress={() => a.go('learned')} style={{ alignSelf: 'stretch' }} />
      <Txt v="caption" tone={2}>{tr('music.learnedSub')}</Txt>
      <Head>{tr('music.during')}</Head>
      <ToggleRow testID="music-keep-order" title={tr('music.keepOrder')} on={keepOrder} sub={tr(keepOrder ? 'music.keepOrderOn' : 'music.keepOrderOff')}
        onPress={() => { void a.setPrefs({ keepOrder: !keepOrder }); }} />
      <Head>{tr('music.bgHead')}</Head>
      <Txt v="caption" tone={2}>{tr('music.bgIntro')}</Txt>
      <ToggleRow testID="music-bg" title={tr('music.bgTitle')} on={bgOffers} sub={tr(bgOffers ? 'music.bgOn' : 'music.bgOff')}
        onPress={() => { void a.bgToggle(); }} />
      {!strap ? <Txt v="caption" tone={2}>{tr('music.bgNoStrap')}</Txt> : null}
      <View style={{ height: layout.touchTargetMin, borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline) }} />
    </ScreenFrame>
  );
}
