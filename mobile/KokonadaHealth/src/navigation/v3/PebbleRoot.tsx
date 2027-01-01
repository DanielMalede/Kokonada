// The v3 root (mounted by App.tsx behind PEBBLE_APP_ENABLED): one screen at a time from the store, the tab bar
// on the main screens, the board's sheets drawn here (not in a Modal) and the toast. Everything sits on track 1's
// Pebble & Glass surface (ScreenSurface): the ink field and the pebble behind every screen, neutral on the entry, legal
// and lock screens, mood-coloured elsewhere from the store's taps and body word (surface.ts). No screen transition is
// drawn yet: A-02's 200 ms cross-fade is open as UI-722.
import React, { useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, BackHandler, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../app/AppContext';
import { StatusBarNote, useUi } from '../../app/ui/primitives';
import { SystemInsetsContext } from '../../design/v2/insets/systemInsets';
import { BannerContext } from '../../app/ui/surfaceScreen';
import { offlineLineOf } from './offlineBar';
import { PictureCache } from '../../pages/P3/v3/PictureCache';
import { phoneLeaves } from './androidBack';
import { navLift } from '../../design/pg/components/metrics';
import { lineOf } from '../../state/v3/boardHeader';
import { rgba } from '../../app/theme/pebble';
import { TabBar as PGTabBar } from '../../design/pg/components/TabBar';
import { Toast } from '../../design/pg/components/Toast';
import { PrimaryScope } from '../../design/pg/components/Buttons';
import type { GlyphName } from '../../design/pg/components/PGGlyph';
import { LayerExitHost } from '../../design/pg/components/layers';
import { FrostCopyHoldProvider, frostHoldOf } from '../../design/pg/glass/frostCopyPolicy';
import { windowCopier } from '../../native/frostCopy';
import { usePG } from '../../design/pg/theme/PGProvider';
import { rgbaString } from '../../design/pg/color/colour';
import { toastHoldMs, toastMs } from '../../design/pg/motion/motion';
import { SplashScreen } from '../../pages/P12/v3/SplashScreen';
import { DownScreen } from '../../pages/P13/v3/DownScreen';
import { UpdateOverlay } from '../../pages/P13/v3/UpdateOverlay';
import { updateShown } from '../../state/v3/updateSlice';
import { OnboardingScreen } from '../../pages/P10/v3/OnboardingScreen';
import { SessionScreen } from '../../pages/P2/v3/SessionScreen';
import { GenesisScreen } from '../../pages/P2/v3/GenesisScreen';
import { ContextSheet, PickSheet, SetPlanSheet } from '../../pages/P2/v3/BoardSheets';
import { PlayingScreen } from '../../pages/P3/v3/PlayingScreen';
import { ArchiveScreen, MomentSheet, PendingDialog } from '../../pages/P8/v3/ArchiveScreen';
import { ConsentScreen } from '../../pages/P5/v3/ConsentScreen';
import { LearnedScreen } from '../../pages/P9/v3/LearnedScreen';
import { YouScreen } from '../../pages/P9/v3/YouScreen';
import { ConnectScreen } from '../../pages/P6/v3/ConnectScreen';
import { BlePickSheet, BleLocSheet, HcDiscDialog, NoPremiumSheet, OsSheet, SpNotListedSheet, SpReconnDialog, SpotifySheet, SpotOffDialog } from '../../pages/P6/v3/ConnectSheets';
import { BodyScreen } from '../../pages/P7/v3/BodyScreen';
import { ReceiptScreen } from '../../pages/P4/v3/ReceiptScreen';
import { MusicScreen } from '../../pages/P9/v3/MusicScreen';
import { NotifScreen } from '../../pages/P9/v3/NotifScreen';
import { BgIntroSheet, NtfAskSheet, NtfSysSheet } from '../../pages/P9/v3/NotifSheets';
import { HcEntryScreen } from '../../pages/P1/v3/HcEntryScreen';
import { TrackFullSheet, UpNextSheet } from '../../pages/P3/v3/PlayingSheets';
import { GATE_SCREENS, type Screen } from '../../state/v3/appStore';
import { accountScreen } from './accountRoutes';
import { AccountSheets } from './AccountSheets';
import { ScreenSurface } from '../../design/pg/surface/ScreenSurface';
import { useModalLayer } from '../../design/pg/surface/modalLayer';
import { surfaceMoodOf, surfaceScreenOf } from './surface';
import { SurfaceScreenContext } from '../../app/ui/Pebble';

// :437 tabOf and :549: the receipt sits on the bar too, with "עכשיו" chosen.
const TABBED: Screen[] = ['session', 'playing', 'archive', 'body', 'receipt'];
const UNDER_STATUS_BAR = 8;
/** The offline bar's place (prototype .offl): 46 from the top, 16 from each side, over the screen and under the sheets. */
const OFFLINE_TOP = 46;
const OFFLINE_SIDE = 16;
const OFFLINE_Z = 7;
/** SP-5: the cover stands over every layer the root draws. */
const COVER_Z = 100;
/** body.nav3 :192: what an element placed from the bottom rises by on a three-button phone. */
const NAV3_AB_LIFT = 48;

/** The tab bar: track 1's (TabBar.tsx), an icon over each name, over the soft dark edge the prototype lays under it (.fadebot). */
function TabBar() {
  const tr = useT();
  const a = useActions();
  const { theme, c } = useUi();
  const { screen, phase } = useApp(useShallow((s) => ({ screen: s.screen, phase: s.set.phase })));
  const now = phase === 'playing' || phase === 'ended' ? 'playing' : 'session';
  const current = screen === 'archive' || screen === 'body' ? screen : now;
  const to: Array<[Screen, string, GlyphName]> = [[now, tr('session.tab'), 'tabNow'], ['body', tr('tab.body'), 'tabBody'], ['archive', tr('archive.tab'), 'tabArchive']];
  return (
    <>
      <View key={theme} testID="tab-fade" pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: TAB_FADE_DP, experimental_backgroundImage: `linear-gradient(to top, ${rgba(c.scrim)}, transparent)` }} />
      <PGTabBar over="ink" testID="tabs" accessibilityLabel={tr('nav.label')} value={current} onChange={(id) => a.go(id as Screen)}
        items={to.map(([id, label, icon]) => ({ id, label, icon, testID: id === current ? 'tab-current' : 'tab' }))} />
    </>
  );
}
/** .fadebot (:178). */
const TAB_FADE_DP = 180;

/** Where the toast stands (renderToast :695): under the top edge over a sheet and on the playing screen, over the board's button
 *  on the board and while a set is made, over the tab bar everywhere else. */
export function toastPlace(screen: Screen, sheetOpen: boolean, offline: boolean, navBottom = 0): { top: number } | { bottom: number } {
  if (sheetOpen) return { top: offline ? 104 : 64 };
  // body.nav3 :192: only these two are placed from the bottom in line, so only they rise 48 on a three-button phone; the 166 stays.
  if (screen === 'session' || screen === 'genesis') return { bottom: 236 + (navLift(navBottom) > 0 ? NAV3_AB_LIFT : 0) };
  if (screen === 'playing') return { top: 104 };
  return { bottom: 166 };
}

/** The toast (.toast :84), and under it the fall of a sheet that has just closed (LayerExitHost): both live over every screen. */
function ToastView() {
  const tr = useT();
  const a = useActions();
  const { toast: said, owner, screen, sheetOpen, online } = useApp(useShallow((s) => ({ toast: s.toast, owner: s.session?.id ?? null, screen: s.screen, sheetOpen: s.sheet !== null, online: s.online })));
  // What was on the screen when the account changed (a sign-out, a remote end, another sign-in) was said to the person before:
  // neither that toast nor its way out is drawn for whoever is here now. What the change itself says comes after it, and is.
  const [whose, setWhose] = useState<{ owner: string | null; past: typeof said }>({ owner, past: null });
  const toast = said === whose.past ? null : said;
  const text = toast ? tr(toast.key, toast.vars) : '';
  const navBottom = useContext(SystemInsetsContext)?.bottom ?? 0;
  const place = toastPlace(screen, sheetOpen, !online, navBottom);
  // The last toast stays for the .24 s it takes to go, in its own words and place; a new one takes its place at once.
  const [shown, setShown] = useState<{ of: typeof said; id: string | number; text: string; place: typeof place } | null>(null);
  if (whose.owner !== owner) { setWhose({ owner, past: shown?.of ?? null }); setShown(null); }
  else if (toast && (shown?.id !== toast.id || shown.text !== text)) setShown({ of: toast, id: toast.id, text, place });
  useEffect(() => {
    if (toast) {
      // The reading time starts at once; when Android's "time to take action" asks for longer, the rest is added (A11Y-17).
      const reading = toastMs(text);
      const start = Date.now();
      let live = true;
      let id = setTimeout(() => a.clearToast(toast.id), reading);
      void Promise.resolve(AccessibilityInfo.getRecommendedTimeoutMillis?.(reading)).then((asked) => {
        const hold = toastHoldMs(reading, asked);
        if (!live || hold <= reading) return;
        clearTimeout(id);
        id = setTimeout(() => a.clearToast(toast.id), Math.max(0, hold - (Date.now() - start)));
      }, () => undefined);
      return () => { live = false; clearTimeout(id); };
    }
    if (said) a.clearToast(said.id); // the person before's: the store lets it go too
    return undefined;
  }, [toast, said, text, a]);
  return (
    <>
      <LayerExitHost enabled={!GATE_SCREENS.includes(screen)} owner={owner} />
      {shown ? <Toast key={shown.id} text={shown.text} place={toast ? place : shown.place} leaving={!toast} onGone={() => setShown((s) => (s?.id === shown.id ? null : s))} /> : null}
    </>
  );
}

/** While a sheet or dialog of the store is open, the surface hides everything behind it (the screen, "אישי", the tab bar)
 *  from TalkBack: a layer registered from the surface's overlays (track 1's modal layer). */
/** SP-5: while the app is out of the foreground with a set or an account on, the app switcher's picture is one plain view
 *  in the theme's ground: no words, no fade, nothing for TalkBack. */
function AppCover() {
  const env = usePG();
  return (
    <View
      testID="app-cover"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { zIndex: COVER_Z, backgroundColor: rgbaString(env.t.ground) }]}
    />
  );
}

function CoverWhileOpen({ open }: { open: boolean }) {
  useModalLayer(open, 'v3 layer');
  return null;
}

/** Android's back by the prototype's table (androidBack.ts, :985-:994): the phone leaves the app on the board and the gate
 *  screens with nothing open, on onboarding's first step and with the remote withdrawal or the terms change open; otherwise
 *  the store's back handles it (a sheet first, then the screen's parent), so a gate is never left for the board. */
function useAndroidBack(a: ReturnType<typeof useActions>) {
  const store = useAppStore();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const s = store.getState();
      if (phoneLeaves({ screen: s.screen, sheet: s.sheet?.kind ?? null, afterMode: s.afterMode, onbStep: s.onbStep })) return false;
      a.back(true);
      return true;
    });
    return () => sub.remove();
  }, [a, store]);
}

function Current({ screen }: { screen: Screen }) {
  const a = useActions();
  const { ready, firstRun } = useApp(useShallow((s) => ({ ready: s.ready, firstRun: s.firstRun })));
  switch (screen) {
    case 'splash': return <SplashScreen ready={ready} onDone={() => a.go(firstRun ? 'onb' : 'session')} />;
    case 'onb': return <OnboardingScreen />;
    case 'session': return <SessionScreen />;
    case 'genesis': return <GenesisScreen />;
    case 'playing': return <PlayingScreen />;
    case 'archive': return <ArchiveScreen />;
    case 'consent': return <ConsentScreen />;
    case 'learned': return <LearnedScreen />;
    case 'you': return <YouScreen />;
    case 'connect': return <ConnectScreen />;
    case 'body': return <BodyScreen />;
    case 'receipt': return <ReceiptScreen />;
    case 'music': return <MusicScreen />;
    case 'notif': return <NotifScreen />;
    case 'hcentry': return <HcEntryScreen />;
    default: return accountScreen(screen) ?? <SessionScreen />;
  }
}

/** The sheets of the device layer and the playing screen: any screen can open them (the body screen asks for Health
 *  Connect again, the music screen for Spotify and notifications), so they are drawn here, not by one screen. */
function DeviceSheets() {
  const kind = useApp((s) => s.sheet?.kind);
  switch (kind) {
    case 'spotify': return <SpotifySheet />;
    case 'nopremium': return <NoPremiumSheet />;
    case 'spnotlisted': return <SpNotListedSheet />;
    case 'spreconn': return <SpReconnDialog />;
    case 'spotoff': return <SpotOffDialog />;
    case 'os': return <OsSheet />;
    case 'blepick': return <BlePickSheet />;
    case 'bleloc': return <BleLocSheet />;
    case 'hcdisc': return <HcDiscDialog />;
    case 'ntfask': return <NtfAskSheet />;
    case 'ntfsys': return <NtfSysSheet />;
    case 'bgintro': return <BgIntroSheet />;
    case 'trackfull': return <TrackFullSheet />;
    case 'upnext': return <UpNextSheet />;
    default: return null;
  }
}

/** The surface's mood from the store: primitives only (zustand re-renders on every new object a selector returns). */
function useSurfaceMood(screen: Screen) {
  const { taps, bodyState, afterMode, pulseWord, lastMood } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, pulseWord: s.grantId ? s.pulse.data?.body.bodyState ?? null : null, lastMood: s.lastMood,
  })));
  return useMemo(() => surfaceMoodOf({ screen, taps, bodyState, afterMode, pulseWord, lastMood }), [screen, taps, bodyState, afterMode, pulseWord, lastMood]);
}

export function PebbleRoot() {
  const tr = useT();
  const a = useActions();
  const { screen, sheet, ready, lang, startDown, downKind, locked, canContinue, liveField, line, spotifyOk, update, covered, sessionId } = useApp(useShallow((s) => ({
    screen: s.screen, sheet: s.sheet, ready: s.ready, lang: s.lang, startDown: s.startDown, downKind: s.downKind, locked: s.locked,
    canContinue: !!s.session || s.device.spotify === 'connected', liveField: s.device.prefs.liveField,
    line: lineOf(s), spotifyOk: s.device.spotify === 'connected', update: updateShown(s),
    covered: s.covered, sessionId: s.session?.id ?? null,
  })));
  // The server did not answer the start (V.down :889): its screen stands over every screen, without the tab bar or the avatar,
  // except behind the Kokonada lock, where nothing of the app is drawn.
  const down = startDown !== 'no' && !locked;
  useEffect(() => { if (!ready) void a.boot(); }, [a, ready]);
  useAndroidBack(a);
  const mood = useSurfaceMood(screen);
  // The update screen (version lane) takes the place of every screen but the lock, as the down screen does: nothing is drawn
  // behind its words (no board, no board sheet) and TalkBack has nothing behind to read. It stays in the overlays, not the
  // children, so the toast and the sheets of the account layer (support) stand above it.
  const surface = surfaceScreenOf(update ? 'update' : down ? 'down' : screen);
  const insets = useContext(SystemInsetsContext);
  const { width, height } = useWindowDimensions();
  const frame = useMemo(() => ({ width, height }), [width, height]);
  // No connection: one bar over every screen but the splash, with the screen's own words (prototype :693).
  // SP-27, MB-1004: the glass never pictures the screen from the window's copy behind the lock, nor just after the lock or the
  // account changed (frostCopyPolicy.ts).
  // MB-886: Android's window copier, handed to the glass; null without the module, and the glass then takes the old way.
  const copier = useMemo(() => windowCopier(), []);
  const offline = line === 'offline' && !(down && downKind === 'captive') ? offlineLineOf(down ? 'applock' : screen, spotifyOk) : null;

  return (
    <View testID="v3-root" style={{ flex: 1, direction: lang === 'he' ? 'rtl' : 'ltr' }}>
    <PictureCache />
    <FrostCopyHoldProvider copier={copier} {...frostHoldOf({ locked, applock: screen === 'applock', covered, sessionId })}>
    <SurfaceScreenContext.Provider value={surface}>
    <BannerContext.Provider value={offline !== null}>
    <ScreenSurface
      screen={surface}
      mood={mood}
      liveField={liveField}
      neutral={sheet?.kind === 'exp'}
      mirrored={lang === 'en'}
      overlays={(
        <>
          {offline ? (
            <View testID="offline-bar" pointerEvents="box-none" style={{ position: 'absolute', top: Math.max(OFFLINE_TOP, (insets?.top ?? 0) + UNDER_STATUS_BAR), start: OFFLINE_SIDE, end: OFFLINE_SIDE, zIndex: OFFLINE_Z }}>
              <StatusBarNote testID="offline">{tr(offline)}</StatusBarNote>
            </View>
          ) : null}
          {/* Over the offline bar, under the sheets and the toast (the prototype's toast is z 60, over all): it replaces the screen
              (see `Current` below), so the toast has to be drawn after it. */}
          <PrimaryScope><UpdateOverlay frame={frame} /></PrimaryScope>
          {!update && screen === 'session' && sheet?.kind === 'pick' ? <PickSheet /> : null}
          {!update && screen === 'session' && sheet?.kind === 'context' ? <ContextSheet /> : null}
          {!update && (screen === 'session' || screen === 'playing') && sheet?.kind === 'setplan' ? <SetPlanSheet /> : null}
          {!update && screen === 'archive' && sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}
          {!update && screen === 'archive' && sheet?.kind === 'pmoment' ? <PendingDialog clientId={sheet.clientId} /> : null}
          <DeviceSheets />
          <AccountSheets />
          <ToastView />
          <CoverWhileOpen open={sheet !== null} />
          {covered ? <AppCover /> : null}
        </>
      )}
    >
      {down ? (
        <DownScreen kind={downKind} canContinue={canContinue} busy={startDown === 'retrying'} onRetry={() => { void a.retryStart(); }} onContinue={() => a.continueWithoutServer()} />
      ) : update ? null : <Current screen={screen} />}
      {!down && !update && TABBED.includes(screen) ? <TabBar /> : null}
    </ScreenSurface>
    </BannerContext.Provider>
    </SurfaceScreenContext.Provider>
    </FrostCopyHoldProvider>
    </View>
  );
}
