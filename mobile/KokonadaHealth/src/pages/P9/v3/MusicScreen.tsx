// P9 "הגדרות מוזיקה" (V.music, prototype.html line 588): the provider (Spotify, swappable later), the next set's length
// (written to the plan, H-01/H-02, so only the next set changes), explicit content (Spotify's own setting), what Kokonada
// learned, "Spotify בזמן סט" (keep the set's order, kept on the phone) and offers with the screen off (DEC-210; it needs a
// strap, and its notification question is asked in context, N-08). Drawn as the prototype draws it: a back bar to "אישי",
// the title in the voice face, and glass groups under labels.
// The styles row opens the styles sheet (GenresSheet). Not built, for want of a place in the store (TASKS row UI-807): the
// variety steps ("כמה גיוון"), left out for now: an architect is planning its contract.
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { PGText } from '../../../design/pg/components/PGText';
import { Segmented } from '../../../design/pg/components/Selection';
import { GlassPanel } from '../../../design/pg/glass/GlassPanel';
import { withSetLen } from '../../../state/v3/planDraft';
import { ToggleRow } from './SettingsRows';
import { GenresSheet, stylesLine } from './GenresSheet';
import { BackBar, Group, Lbl, PageScroll, Pill, Row, Tile } from './kit';
import { radius, space, spacing } from '../../../app/theme/pebble';
import type { SetLenMin } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';

const LENS: SetLenMin[] = [20, 40, 60];

function ProviderRow() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  const again = sp === 'expired' || sp === 'revoked';
  const sub: StrKey = sp === 'connected' ? 'music.spotifyOn' : sp === 'expired' ? 'connect.sp.expired' : sp === 'revoked' ? 'connect.sp.revoked' : 'music.spotifyOff';
  const pill = sp === 'connected'
    ? <Pill testID="music-spotify-off" label={tr('music.disconnect')} onPress={() => a.openSheet({ kind: 'spotoff' })} />
    : <Pill testID="music-spotify" label={tr(again ? 'connect.reconnect' : 'connect.connect')} onPress={() => a.spotifyOpen()} />;
  return <Row title="Spotify" sub={tr(sub)} lead={<Tile top={tr('you.logo')} bottom="Spotify" />} trailing={pill} />;
}

/** "אורך הסט": a stacked row, the title and the three lengths in one glass segmented control (`.seg3`). */
function SetLength() {
  const tr = useT();
  const a = useActions();
  const { plan, online } = useApp(useShallow((s) => ({ plan: s.nextPlan, online: s.online })));
  const off = !online || !plan;
  return (
    <Row stack title={tr('music.setLen')} testID="music-setlen">
      <Segmented testID="music-setlen-seg" disabled={off} items={LENS.map((m) => ({ id: String(m), label: tr('plan.minutes', { m }) }))} value={String(plan?.persistent.setLenMin ?? '')}
          onChange={(id) => { void a.editPlan((p) => withSetLen(p, Number(id) as SetLenMin)); }} />
    </Row>
  );
}

/** A note on a glass tile (`.gs.tile`): the offline line. */
function OfflineTile({ text }: { text: string }) {
  return (
    <GlassPanel usage="tiles" radius={radius.tile} style={{ paddingHorizontal: spacing.row.padX - 2, paddingVertical: space.s12 }}>
      <PGText step="label" tone={2} accessibilityLiveRegion="polite" style={{ textAlign: 'left', lineHeight: 14 * 1.5 }}>{text}</PGText>
    </GlassPanel>
  );
}

export function MusicScreen() {
  const tr = useT();
  const a = useActions();
  const online = useApp((s) => s.online);
  const [genres, setGenres] = useState(false);
  const plan = useApp((s) => s.nextPlan);
  const { keepOrder, bgOffers, strap } = useApp(useShallow((s) => ({ keepOrder: s.device.prefs.keepOrder, bgOffers: s.device.prefs.bgOffers, strap: !!s.device.strap.name })));
  return (
    <View testID="music-frame" style={{ flex: 1 }}>
    <PageScroll testID="music">
      <BackBar label={tr('nav.you')} onPress={() => a.back()} />
      <PGText step="voice.m" style={{ textAlign: 'left' }} accessibilityRole="header">{tr('music.title')}</PGText>
      <PGText step="label" tone={2} style={{ textAlign: 'left', marginTop: -space.s4 - space.s2 }}>{tr('music.sub')}</PGText>
      {!online ? <OfflineTile text={tr('music.offline')} /> : null}

      <Lbl>{tr('music.provider')}</Lbl>
      <Group><ProviderRow /></Group>

      <Lbl>{tr('music.set')}</Lbl>
      <Group testID="group-set">
        <SetLength />
        <Row testID="music-styles" title={tr('music.styles')} sub={stylesLine(plan, tr)} chevron onPress={() => setGenres(true)} />
        <Row title={tr('music.explicit')} sub={tr('music.explicitBody')} />
      </Group>

      <Lbl>{tr('music.learning')}</Lbl>
      <Group>
        <Row title={tr('learned.title')} sub={tr('music.learnedSub')} chevron onPress={() => a.go('learned')} />
      </Group>

      <Lbl>{tr('music.during')}</Lbl>
      <Group>
        <ToggleRow testID="music-keep-order" title={tr('music.keepOrder')} on={keepOrder} sub={tr(keepOrder ? 'music.keepOrderOn' : 'music.keepOrderOff')}
          onPress={() => { void a.setPrefs({ keepOrder: !keepOrder }); }} />
      </Group>

      <Lbl>{tr('music.bgHead')}</Lbl>
      <Group>
        <ToggleRow testID="music-bg" title={tr('music.bgTitle')} on={bgOffers} sub={tr(bgOffers ? 'music.bgOn' : 'music.bgOff')} onPress={() => { void a.bgToggle(); }} />
        {bgOffers ? <Row testID="music-battery" title={tr('music.battery')} sub={tr('music.batterySub')} chevron onPress={() => { void Linking.openSettings(); }} /> : null}
      </Group>
      <View style={{ gap: space.s8 }}>
        <PGText step="caption" tone={3} style={{ textAlign: 'left', lineHeight: 12 * 1.45 }}>{tr('music.bgIntro')}</PGText>
        {!strap ? <PGText step="caption" tone={3} style={{ textAlign: 'left', lineHeight: 12 * 1.45 }}>{tr('music.bgNoStrap')}</PGText> : null}
      </View>
      <PGText step="caption" tone={3} testID="music-data-note" style={{ textAlign: 'left', lineHeight: 12 * 1.45 }}>{tr('music.dataNote')}</PGText>
    </PageScroll>
    {genres ? <GenresSheet onClose={() => setGenres(false)} /> : null}
    </View>
  );
}
