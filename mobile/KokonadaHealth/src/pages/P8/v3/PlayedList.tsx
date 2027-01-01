// "What played" of one moment (the moment sheet's tile, SH.moment L1114, and the receipt's section 5, L548), drawn from the
// titles the store holds for the open moment (momentTrackTitles, H-12; the moment itself keeps ids only). States: loading (rows
// of skeleton), ready (title, artist and Spotify's own cover at 4dp, unaltered), a track Spotify did not name (neutral words, never an
// id, not openable), a partial answer (say so, with the wait when the server gave one, and ask again), and every way it can fail, said from the closed
// code alone. At most 20 tracks are drawn (owner, 22 Dec), then a row that opens Spotify, which is also the visible link label. Each
// row opens its track in Spotify; the logo and its words sit in the header the parent draws.
import React from 'react';
import { Image, View } from 'react-native';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, GlassButton, QuietButton, Row, RowGroup, Skeleton, Txt, useUi } from '../../../app/ui/primitives';
import { rgba, space } from '../../../app/theme/pebble';
import { momentTrackTitles, type MomentTitlesView } from '../../../state/v3/appStore';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { PGText } from '../../../design/pg/components/PGText';
import { isLinkable, SPOTIFY_LIST_MAX } from '../../P3/v3/SpotifyMark';
import { useSpotifyLabel } from '../../P3/v3/spotifyLabel';
import { ART_PLACEHOLDER, artOf } from '../../P3/v3/PlayingParts';
import type { StrKey } from '../../../i18n/v3/t';
import { pm } from '../../pageMetrics';

const THUMB = 40;
const THUMB_RADIUS = 4;
const WAIT_UNIT_S = 60;
/** Spotify's cover where the picture came from Spotify, 40dp at 4dp corners, drawn whole and untouched (the up-next list's rule). */
function Thumb({ art }: { art: string | null }) {
  const src = artOf({ uri: '', title: null, artist: null, art });
  return (
    <View testID="played-art" style={{ width: THUMB, height: THUMB, borderRadius: THUMB_RADIUS, overflow: 'hidden', backgroundColor: ART_PLACEHOLDER }}>
      {src ? <Image testID="played-art-image" source={{ uri: src }} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} /> : null}
    </View>
  );
}

/** The wait the server asked for, in the words of the screen: seconds, or minutes from a minute up. */
export function waitWords(tr: (k: StrKey, v?: Record<string, string | number>) => string, sec: number): string {
  return sec >= WAIT_UNIT_S ? tr('played.wait.min', { n: Math.ceil(sec / WAIT_UNIT_S) }) : tr('played.wait.sec', { n: Math.max(1, Math.ceil(sec)) });
}

type Variant = 'tile' | 'group';

export function PlayedListView({ view, variant, onOpen, onRetry, onOpenSpotify }: {
  view: MomentTitlesView; variant: Variant; onOpen: (uri: string) => void; onRetry: () => void; onOpenSpotify: () => void;
}) {
  const tr = useT();
  const { c } = useUi();
  const playLabel = useSpotifyLabel('play');
  const openLabel = useSpotifyLabel('open');
  // Each state has its own key: Android kept the loading view's label on the ready list that took its view (seen on the phone).
  if (view.state === 'idle' || view.state === 'loading') {
    return (
      <View key="played-loading" testID="played-loading" accessibilityLiveRegion="polite" accessibilityLabel={tr('played.loading')} style={{ gap: space.s8 }}>
        {[0, 1, 2].map((i) => <Skeleton key={i} testID="played-skeleton" heightDp={THUMB + 8} radius={12} />)}
      </View>
    );
  }
  if (view.state === 'failed') {
    const code = view.failure ?? 'SERVER';
    // Connecting again is the Spotify screen's job; for a refusal that will not change, a retry would only repeat it.
    const canRetry = code !== 'SPOTIFY_NOT_CONNECTED' && code !== 'NOT_FOUND';
    return (
      <View key="played-failed" testID="played-failed" accessibilityLiveRegion="polite" style={{ gap: space.s4, alignItems: 'flex-start' }}>
        <Txt v="label" tone={2} style={{ lineHeight: pm.n21 }}>{tr(`played.fail.${code}` as StrKey)}</Txt>
        {canRetry ? <QuietButton testID="played-retry" label={tr('common.tryAgain')} onPress={onRetry} /> : null}
      </View>
    );
  }
  // At most 20 of Spotify's items in a list (owner, 22 Dec); the list ends with a row that opens Spotify, which is also the visible link label.
  const rows = view.tracks.slice(0, SPOTIFY_LIST_MAX).map((t) => {
    const artists = t.artists.join(', ');
    if (t.title === null) {
      return variant === 'tile'
        ? <View key={t.id} testID="played-unnamed" style={{ minHeight: 48, justifyContent: 'center' }}><Txt v="label" tone={2}>{tr('played.unnamed')}</Txt></View>
        : <Row key={t.id} testID="played-unnamed" title={tr('played.unnamed')} />;
    }
    const label = artists ? `${t.title} — ${artists}` : t.title;
    const openable = isLinkable(t.uri ?? '');
    if (variant === 'tile') {
      return (
        <Pressable48 key={t.id} testID="played-row" accessibilityLabel={tr('moment.played', { title: label })} disabled={!openable} onPress={() => onOpen(t.uri as string)} style={{ alignSelf: 'stretch' }} visualStyle={{ alignSelf: 'stretch' }}>
          <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s8 }}>
            <Thumb art={t.art} />
            <PGText step="label" style={{ flex: 1, writingDirection: 'ltr', textAlign: 'left' }}>{label}</PGText>
            <Glyph name="chevron" sizeDp={12} color={rgba(c.text3)} />
          </View>
        </Pressable48>
      );
    }
    return (
      <Row cover key={t.id} testID="played-row" title={t.title} sub={artists} accessibilityLabel={label} leading={<Thumb art={t.art} />}
        onPress={openable ? () => onOpen(t.uri as string) : undefined}
        trailing={openable ? <Txt v="caption" tone={2} style={{ fontWeight: '600', letterSpacing: pm.n0p6 }}>{playLabel}</Txt> : undefined} />
    );
  });
  return (
    <View key="played-ready" testID="played-ready" style={{ gap: space.s4 }}>
      {variant === 'group' ? <RowGroup testID="played-rows">{rows}</RowGroup> : rows}
      {rows.length ? <GlassButton testID="played-open-spotify" size="pill" caps label={openLabel} onPress={onOpenSpotify} style={{ alignSelf: 'flex-start' }} /> : null}
      {!view.complete ? (
        <View testID="played-partial" accessibilityLiveRegion="polite" style={{ gap: space.s2, alignItems: 'flex-start' }}>
          <Txt v="caption" tone={2}>{view.retryAfterSec !== null ? tr('played.partialWait', { w: waitWords(tr, view.retryAfterSec) }) : tr('played.partial')}</Txt>
          <QuietButton testID="played-retry" label={tr('common.tryAgain')} onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

/** The same, wired to the store: the titles of `momentId` (loaded by the store when the moment opens), the retry and the next page. */
export function PlayedList({ momentId, variant }: { momentId: string; variant: Variant }) {
  const a = useActions();
  const view = useApp((s) => momentTrackTitles(s, momentId));
  return <PlayedListView view={view} variant={variant} onOpen={(uri) => { void a.spotifyOpenApp(uri); }} onRetry={() => { void a.loadMomentTitles(momentId); }} onOpenSpotify={() => { void a.spotifyOpenDoor(); }} />;
}
