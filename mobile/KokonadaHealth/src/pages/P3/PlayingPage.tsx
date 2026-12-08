// P3 · Playing (B2 P3 spec v2; charter §1). ONE JOB: show what is playing (its cover, title and artist, credited to
// Spotify, with a way to that exact track there) and let the person steer it. Kokonada never plays on its own.
//
// The page reads one port, PlaybackPort (provider-neutral, QA-134), and never infers the provider: SourceTag
// provider.beta renders only from the Spotify adapter's view. It sends a command only when pressed (P3-23), never a
// listening event (H-B2-1), and never asks for a set itself (More like this is the port's, through SessionPort).
//
//   · PlayingView: the page, over explicit props (the port, the navigation callbacks, focus and foreground).
//   · PlayingScreen: the route component. It reads the port from P3PlaybackProvider (the composition root binds it),
//     the navigation from the native stack, focus from P1's useScreenFocus and the foreground from AppState.
//
// The position clock stops while P3 is blurred (P4's modal over it is a blur too) and in the background (RA-118).

import React, { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { PlaybackPort } from '../../app/ports/playback.ts';
import {
  Announcer,
  AttributionSlot,
  Button,
  CoverArt,
  EmptyState,
  LinkBack,
  ProgressText,
  ProgressTrack,
  SourceTag,
  Text,
  TopBar,
  TrackMeta,
  Transport,
  type AttributionLogos,
  type TextScript,
} from '../../design/v2/components/index.ts';
import { InlineNotice } from '../../design/v2/components/InlineNotice/InlineNotice.tsx';
import { useCopy } from '../../design/v2/copy/useCopy.ts';
import { useSystemInsets } from '../../design/v2/insets/systemInsets.ts';
import type { MotionTier } from '../../design/v2/motion/useMotionPolicy.ts';
import { useTokens } from '../../design/v2/tokens/useTokens.ts';
import { createPositionClock, readPosition } from '../../playback/model/positionClock.ts';
import type { MoreLikeThisOutcome } from '../../playback/model/types.ts';
import { useScreenFocus } from '../P1/navigation/useScreenFocus.ts';
import { LOCKED, p3Text } from './copy/keys.ts';
import { playingState, type EmptyPlayingState, type ItemPlayingState } from './model/transportModel.ts';
import { SPOTIFY_LOGOS } from './spotifyLogos.ts';
import { UpNextSheet } from './UpNextSheet.tsx';

/** Where P3's actions go (the native stack's routes). */
export interface PlayingNav {
  back(): void;
  /** P2.session: nothing playing, foreign, end of set without More. */
  toSession(): void;
  /** P6.integrations: noProvider. */
  toIntegrations(): void;
  /** P4.receipt{trackId}: Why this music. */
  toReceipt(trackId: string): void;
}

/** (spec §2 Cover law) S = clamp(min(stage, H − R), cover.min, cover.max); the cover tokens are planned. */
const COVER_MIN = 200;
const COVER_MAX = 360;
const COVER_RESERVE = 440;
const WIDE_MIN = 600;

const monotonicNow = (): number =>
  (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

/** Re-renders on every port change; the port's reads are cheap and its view is stable between changes. */
function usePortVersion(port: PlaybackPort): number {
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => port.subscribe(bump), [port]);
  return version;
}

export interface PlayingViewProps {
  readonly port: PlaybackPort;
  readonly nav: PlayingNav;
  readonly tier: MotionTier;
  /** P3 is the focused screen (no blur, no P4 modal over it). */
  readonly focused: boolean;
  /** The app is in the foreground. */
  readonly active: boolean;
  readonly logos?: AttributionLogos;
  /** The monotonic clock the port stamps positionAt on. */
  readonly now?: () => number;
}

export function PlayingView({ port, nav, tier, focused, active, logos = SPOTIFY_LOGOS, now = monotonicNow }: PlayingViewProps) {
  usePortVersion(port);
  const tokens = useTokens();
  const copy = useCopy();
  const insets = useSystemInsets();
  const { width, height } = useWindowDimensions();
  const script: TextScript = 'latin';
  const t = (key: string, args?: Readonly<Record<string, string | number>>) => p3Text(copy, key, args);

  const availability = port.availability();
  const view = port.nowPlaying();
  const installed = port.installed?.() ?? null;
  const state = playingState(availability, view, installed);
  const [sheetOpen, setSheetOpen] = useState(false);

  // The position clock: 1 Hz, only while focused, in the foreground and playing (RA-118, QA-131).
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const clockOn = focused && active && view !== null && !view.foreign && view.isPlaying && view.position !== null;
  useEffect(() => {
    const clock = createPositionClock({
      schedule: (fn, ms) => setTimeout(fn, ms) as unknown as number,
      cancel: (h) => clearTimeout(h as unknown as ReturnType<typeof setTimeout>),
      onTick: tick,
    });
    clock.setActive(clockOn);
    return () => clock.dispose();
  }, [clockOn]);

  // (spec §3 connecting) The ProgressText only after feedback.progressDelay.
  const connecting = state.kind === 'item' && state.slot === 'connecting';
  const [connectingShown, setConnectingShown] = useState(false);
  useEffect(() => {
    if (!connecting) { setConnectingShown(false); return undefined; }
    const h = setTimeout(() => setConnectingShown(true), tokens.base.feedback.progressDelay);
    return () => clearTimeout(h);
  }, [connecting, tokens.base.feedback.progressDelay]);

  // (spec §3 track change) one announcement per new item.
  const trackId = view?.trackId ?? null;
  const lastTrack = useRef(trackId);
  const [announce, setAnnounce] = useState<string | null>(null);
  useEffect(() => {
    if (trackId !== null && lastTrack.current !== null && trackId !== lastTrack.current) setAnnounce(t('playing.trackChanged.a11y'));
    lastTrack.current = trackId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId]);

  // (spec §2 Cover law) once per window, so a long title never resizes the art.
  const gutter = tokens.direction.layout.gutter;
  const wide = width >= WIDE_MIN && width > height;
  const side = useMemo(() => {
    const stage = Math.min(width, tokens.base.content.maxWidth) - 2 * gutter;
    const room = height - insets.top - insets.bottom - COVER_RESERVE;
    return Math.max(COVER_MIN, Math.min(COVER_MAX, Math.min(wide ? stage / 2 : stage, wide ? height : room)));
  }, [width, height, insets.top, insets.bottom, gutter, wide, tokens.base.content.maxWidth]);

  const topBar = (
    <TopBar
      variant="pushed"
      title={t('playing.title')}
      back={{ label: t('shell.back'), onPress: () => { if (sheetOpen) setSheetOpen(false); else nav.back(); } }}
      script={script}
      topInset={insets.top}
      testID="p3.topBar"
    />
  );

  if (state.kind === 'empty') {
    return (
      <View testID="p3" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
        {topBar}
        <EmptyBody state={state} port={port} nav={nav} script={script} tier={tier} t={t} />
      </View>
    );
  }

  const v = view!;
  const reading = readPosition(v.position, v.isPlaying, now());
  return (
    <View testID="p3" style={[styles.fill, { backgroundColor: tokens.color.ground.hex }]}>
      {topBar}
      <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: gutter, paddingBottom: insets.bottom + tokens.base.spacing['5'] }]}>
        <View style={[wide ? styles.row : null, { marginTop: tokens.base.spacing['5'] }]}>
          <View style={styles.center}>
            <CoverArt
              cover={v.cover}
              side={side}
              accessibilityLabel={t(v.cover === 'retrying' ? 'playing.coverRetrying.a11y' : 'playing.cover.a11y')}
              accessibilityHint={t('playing.cover.hint')}
              onPress={() => port.openItemPage?.()}
              testID="p3.cover"
            />
          </View>
          <View style={wide ? [styles.pane, { marginStart: tokens.base.spacing['10'] }] : { marginTop: tokens.base.spacing['7'] }}>
            <TrackMeta
              title={v.title}
              artist={v.artist}
              fallback={{ title: t('track.unknownTitle'), artist: t('track.unknownArtist') }}
              script={script}
              variant="full"
              onTitlePress={() => port.openItemPage?.()}
              titleHint={t('playing.title.hint')}
              testID="p3.meta"
            />
            <ItemCredit state={state} port={port} logos={logos} script={script} t={t} />
            {state.sourceTag ? (
              <View style={{ marginTop: tokens.base.spacing['2'] }}>
                <SourceTag label={t('provider.beta')} script={script} testID="p3.sourceTag" />
              </View>
            ) : null}
            <View style={{ marginTop: tokens.base.spacing['7'] }}>
              <ProgressTrack
                positionMs={reading?.ms ?? null}
                durationMs={reading?.durationMs ?? null}
                accessibilityLabel={t('playing.position.a11y')}
                script={script}
                testID="p3.progress"
              />
            </View>
            <View style={[styles.slot, { marginTop: tokens.base.spacing['7'] }]}>
              <TransportSlot state={state} port={port} script={script} tier={tier} t={t} connectingShown={connectingShown} isPlaying={v.isPlaying} restrictions={v.restrictions} />
            </View>
            {state.endOfSet ? <EndOfSet port={port} nav={nav} script={script} tier={tier} t={t} /> : null}
            <View style={[styles.actions, { marginTop: tokens.base.spacing['7'], minHeight: tokens.base.target.min }]}>
              <Button label={t('playing.why')} variant="text" script={script} tier={tier} onPress={() => { if (v.trackId) nav.toReceipt(v.trackId); }} testID="p3.why" />
              <Button label={t('playing.upNext.open')} variant="text" script={script} tier={tier} onPress={() => setSheetOpen(true)} testID="p3.upNext" />
            </View>
          </View>
        </View>
      </ScrollView>
      <UpNextSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} port={port} logos={logos} script={script} tier={tier} insets={insets} linkBack={state.linkBack} />
      <Announcer message={announce} />
    </View>
  );
}

type T = (key: string, args?: Readonly<Record<string, string | number>>) => string;

/** The attribution row (min 48): AttributionSlot .m at the start, the LinkBack at the end, once probed. */
function ItemCredit({ state, port, logos, script, t }: { state: ItemPlayingState; port: PlaybackPort; logos: AttributionLogos; script: TextScript; t: T }) {
  const tokens = useTokens();
  const label = state.linkBack === 'open' ? LOCKED.open : state.linkBack === 'get' ? LOCKED.get : null;
  return (
    <View style={[styles.credit, { marginTop: tokens.base.spacing['4'], minHeight: tokens.base.target.min }]}>
      <AttributionSlot size="m" logos={logos} label={LOCKED.provider} testID="p3.attribution" />
      <LinkBack
        label={label}
        script={script}
        onPress={() => port.openInProvider()}
        accessibilityHint={t(state.linkBack === 'get' ? 'linkBack.hint.store' : 'linkBack.hint.app')}
      />
    </View>
  );
}

/** The transport slot: the transport, or the cover failure, the disconnected notice or the connecting text. */
function TransportSlot(props: {
  state: ItemPlayingState; port: PlaybackPort; script: TextScript; tier: MotionTier; t: T; connectingShown: boolean;
  isPlaying: boolean; restrictions: { next: boolean; previous: boolean; toggle: boolean };
}) {
  const { state, port, script, tier, t, connectingShown, isPlaying, restrictions } = props;
  if (state.slot === 'coverFailed' || state.slot === 'disconnected') {
    const failed = state.slot === 'coverFailed';
    return (
      <View style={styles.stretch}>
        <InlineNotice
          body={t(failed ? 'playing.coverFailed.body' : 'playing.disconnected.body')}
          script={script}
          actions={[{ kind: 'button', label: t(failed ? 'playing.coverFailed.retry' : 'playing.reconnect'), onPress: failed ? () => port.retryCover() : () => port.reconnect() }]}
          testID="p3.notice"
        />
      </View>
    );
  }
  if (state.slot === 'connecting') {
    return connectingShown ? <ProgressText label={t('playing.connecting')} script={script} tier={tier} testID="p3.connecting" /> : null;
  }
  return (
    <Transport
      isPlaying={isPlaying}
      restrictions={restrictions}
      labels={{ previous: t('playing.transport.previous'), next: t('playing.transport.next'), play: t('playing.transport.play'), pause: t('playing.transport.pause') }}
      restrictedNote={state.restrictedNote ? t('playing.restricted.body') : null}
      script={script}
      tier={tier}
      onPrevious={() => port.previous()}
      onToggle={() => port.toggle()}
      onNext={() => port.next()}
    />
  );
}

/** (spec §3 end of set) More only while the port offers it (RA-78); otherwise back to the session. Single flight. */
function EndOfSet({ port, nav, script, tier, t }: { port: PlaybackPort; nav: PlayingNav; script: TextScript; tier: MotionTier; t: T }) {
  const tokens = useTokens();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<MoreLikeThisOutcome | null>(null);
  const offline = outcome?.kind === 'failed' && outcome.reason === 'offline';
  const press = () => {
    if (busy) return;
    setBusy(true);
    port.moreLikeThis.request().then(
      (o) => { setOutcome(o); setBusy(false); },
      () => { setOutcome({ kind: 'failed', reason: 'generic' }); setBusy(false); },
    );
  };
  return (
    <View testID="p3.endOfSet" style={{ marginTop: tokens.base.spacing['7'] }}>
      <Text role="body" script={script} tone="primary" testID="p3.endOfSet.title">{t('playing.endOfSet.title')}</Text>
      <View style={{ marginTop: tokens.base.spacing['4'] }}>
        {offline ? (
          <Text role="caption" script={script} tone="secondary" testID="p3.more.offline">{t('playing.more.offline')}</Text>
        ) : port.moreLikeThis.available || busy ? (
          <Button label={t('playing.more')} variant="ink" script={script} tier={tier} busy={busy} onPress={press} testID="p3.more" />
        ) : (
          <Button label={t('playing.empty.action')} variant="secondary" script={script} tier={tier} onPress={() => nav.toSession()} testID="p3.endOfSet.session" />
        )}
      </View>
    </View>
  );
}

/** The states that replace the page: nothing playing, foreign, needsSignIn, noProvider, notInstalled without a set. */
function EmptyBody({ state, port, nav, script, tier, t }: { state: EmptyPlayingState; port: PlaybackPort; nav: PlayingNav; script: TextScript; tier: MotionTier; t: T }) {
  const run = () => {
    switch (state.action) {
      case 'session': nav.toSession(); return;
      case 'integrations': nav.toIntegrations(); return;
      case 'signIn': port.signIn(); return;
      case 'store': port.openStoreListing(); return;
      case 'reconnect': port.reconnect(); return;
    }
  };
  const label = state.actionKey === null ? LOCKED.get : t(state.actionKey);
  return (
    <View style={styles.emptyBox}>
      <EmptyState body={t(state.bodyKey)} script={script} tier={tier} action={{ label, onPress: run }} testID="p3.empty" />
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// The route component and its provider.

export interface P3PlaybackValue {
  readonly port: PlaybackPort;
  readonly tier?: MotionTier;
}

const P3PlaybackContext = createContext<P3PlaybackValue | null>(null);

/** The composition root binds the playback port for P3 (and its strip) here. */
export function P3PlaybackProvider({ value, children }: { value: P3PlaybackValue; children?: ReactNode }) {
  return <P3PlaybackContext.Provider value={value}>{children}</P3PlaybackContext.Provider>;
}

function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

type LooseNav = { navigate(name: string, params?: object): void; goBack(): void; canGoBack(): boolean };

/** The route component for `P3.playing`. */
export function PlayingScreen() {
  const value = useContext(P3PlaybackContext);
  if (value === null) throw new Error('PlayingScreen needs a P3PlaybackProvider above it (the composition root binds the playback port)');
  const navigation = useNavigation() as unknown as LooseNav;
  const focused = useScreenFocus();
  const active = useAppActive();
  const nav = useMemo<PlayingNav>(() => ({
    back: () => { if (navigation.canGoBack()) navigation.goBack(); },
    toSession: () => navigation.navigate('P2.session'),
    toIntegrations: () => navigation.navigate('P6.integrations'),
    toReceipt: (trackId) => navigation.navigate('P4.receipt', { trackId }),
  }), [navigation]);
  return <PlayingView port={value.port} nav={nav} tier={value.tier ?? 'full'} focused={focused} active={active} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { alignItems: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  center: { alignItems: 'center' },
  pane: { flex: 1, maxWidth: 400 },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { alignItems: 'center' },
  stretch: { alignSelf: 'stretch' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  emptyBox: { flex: 1, justifyContent: 'center' },
});
