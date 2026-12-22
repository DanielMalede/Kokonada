// The v3 root (mounted by App.tsx behind PEBBLE_APP_ENABLED): one screen at a time from the store, the tab bar
// on the main screens, the board's sheets drawn here (not in a Modal) and the toast. Everything sits on track 1's
// Pebble & Glass surface (ScreenSurface): the ink field and the pebble behind every screen, neutral on the entry, legal
// and lock screens, mood-coloured elsewhere from the store's taps and body word (surface.ts). No screen transition is
// drawn yet: A-02's 200 ms cross-fade is open as UI-722.
import React, { useEffect, useMemo } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../app/AppContext';
import { QuietButton, Txt, useUi } from '../../app/ui/primitives';
import { layout, motion, radius, rgba, space, stroke } from '../../app/theme/pebble';
import { SplashScreen } from '../../pages/P12/v3/SplashScreen';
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
import { GlassPanel } from '../../design/pg/glass/GlassPanel';
import { useModalLayer } from '../../design/pg/surface/modalLayer';
import { surfaceMoodOf, surfaceScreenOf } from './surface';
import { SurfaceScreenContext } from '../../app/ui/Pebble';

const TABBED: Screen[] = ['session', 'playing', 'archive', 'body'];

/** The tab bar on track 1's glass (a GlassPanel for the tab bar): role tab, the current tab selected and drawn on a
 *  translucent pill (R-03), 48dp hit boxes. */
function TabBar() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { screen, phase } = useApp(useShallow((s) => ({ screen: s.screen, phase: s.set.phase })));
  const now = phase === 'playing' || phase === 'ended' ? 'playing' : 'session';
  const tabs: Array<[Screen, string]> = [[now, tr('session.tab')], ['body', tr('tab.body')], ['archive', tr('archive.tab')]];
  const isCurrent = (to: Screen) => (to === 'archive' || to === 'body' ? screen === to : screen !== 'archive' && screen !== 'body');
  return (
    <GlassPanel usage="tabBar" radius={radius.pill}
      style={{ position: 'absolute', bottom: layout.tabBarBottom, alignSelf: 'center', width: layout.tabBarWidth, minHeight: layout.tabBarHeight, justifyContent: 'center' }}>
      <View accessibilityRole="tablist" accessibilityLabel={tr('nav.label')} style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: space.s4 }}>
        {tabs.map(([to, label]) => {
          const current = isCurrent(to);
          return (
            <Pressable key={label} testID={current ? 'tab-current' : 'tab'} accessibilityRole="tab" accessibilityLabel={label}
              accessibilityState={{ selected: current }} onPress={() => a.go(to)}
              style={{ flex: 1, minHeight: layout.touchTargetMin, minWidth: layout.touchTargetMin, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: current ? rgba(c.chipFill) : 'transparent' }}>
              <Txt v="caption" tone={current ? 1 : 2} bold={current} style={{ textAlign: 'center' }}>{label}</Txt>
            </Pressable>
          );
        })}
      </View>
    </GlassPanel>
  );
}

function ToastView() {
  const tr = useT();
  const a = useActions();
  const toast = useApp((s) => s.toast);
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => a.clearToast(toast.id), motion.toastMinVisibleMs);
    return () => clearTimeout(id);
  }, [toast, a]);
  if (!toast) return null;
  return (
    <GlassPanel usage="dialogs" radius={radius.toast} testID="toast-panel"
      style={{ position: 'absolute', top: layout.screenTop, left: layout.screenX, right: layout.screenX, padding: space.s16 }}>
      <View testID="toast" accessibilityLiveRegion="polite"><Txt v="label">{tr(toast.key, toast.vars)}</Txt></View>
    </GlassPanel>
  );
}

/** While a sheet or dialog of the store is open, the surface hides everything behind it (the screen, "אישי", the tab bar)
 *  from TalkBack: a layer registered from the surface's overlays (track 1's modal layer). */
function CoverWhileOpen({ open }: { open: boolean }) {
  useModalLayer(open, 'v3 layer');
  return null;
}

/** Android's back: the store's back (a sheet first, then the screen's parent); on the board and on the gate screens (the
 *  age check, the lock, a remote end, the terms refusal, a pending deletion: N1) with nothing open the phone handles it
 *  (leaves the app), so a gate is never left for the board. */
function useAndroidBack(a: ReturnType<typeof useActions>, screen: Screen, sheetOpen: boolean) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!sheetOpen && (screen === 'session' || GATE_SCREENS.includes(screen))) return false;
      a.back();
      return true;
    });
    return () => sub.remove();
  }, [a, screen, sheetOpen]);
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
  const { taps, bodyState, afterMode, pulseWord } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, pulseWord: s.grantId ? s.pulse.data?.body.bodyState ?? null : null,
  })));
  return useMemo(() => surfaceMoodOf({ screen, taps, bodyState, afterMode, pulseWord }), [screen, taps, bodyState, afterMode, pulseWord]);
}

export function PebbleRoot() {
  const tr = useT();
  const a = useActions();
  const { screen, sheet, ready, lang } = useApp(useShallow((s) => ({ screen: s.screen, sheet: s.sheet, ready: s.ready, lang: s.lang })));
  useEffect(() => { if (!ready) void a.boot(); }, [a, ready]);
  useAndroidBack(a, screen, sheet !== null);
  const mood = useSurfaceMood(screen);
  const surface = surfaceScreenOf(screen);

  return (
    <View testID="v3-root" style={{ flex: 1, direction: lang === 'he' ? 'rtl' : 'ltr' }}>
    <SurfaceScreenContext.Provider value={surface}>
    <ScreenSurface
      screen={surface}
      mood={mood}
      overlays={(
        <>
          {screen === 'session' && sheet?.kind === 'pick' ? <PickSheet /> : null}
          {screen === 'session' && sheet?.kind === 'context' ? <ContextSheet /> : null}
          {screen === 'session' && sheet?.kind === 'setplan' ? <SetPlanSheet /> : null}
          {screen === 'archive' && sheet?.kind === 'moment' ? <MomentSheet momentId={sheet.momentId} /> : null}
          {screen === 'archive' && sheet?.kind === 'pmoment' ? <PendingDialog clientId={sheet.clientId} /> : null}
          <DeviceSheets />
          <AccountSheets />
          <ToastView />
          <CoverWhileOpen open={sheet !== null} />
        </>
      )}
    >
      <Current screen={screen} />
      {screen === 'session' || screen === 'archive' ? (
        <View style={{ position: 'absolute', top: space.s8, left: space.s8 }}>
          <QuietButton label={tr('nav.you')} onPress={() => a.go('you')} />
        </View>
      ) : null}
      {TABBED.includes(screen) ? <TabBar /> : null}
    </ScreenSurface>
    </SurfaceScreenContext.Provider>
    </View>
  );
}
