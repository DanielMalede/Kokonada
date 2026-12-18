// The v3 root (mounted by App.tsx behind PEBBLE_APP_ENABLED): one screen at a time from the store, the tab bar
// on the main screens, the board's sheets drawn here (not in a Modal) and the toast. Screens cross-fade in 200 ms
// under reduced motion (A-02); no other motion is drawn yet (see the progress file).
import React, { useEffect } from 'react';
import { View } from 'react-native';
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
import { ArchiveScreen } from '../../pages/P8/v3/ArchiveScreen';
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
import type { Screen } from '../../state/v3/appStore';
import { accountScreen } from './accountRoutes';
import { AccountSheets } from './AccountSheets';

const TABBED: Screen[] = ['session', 'playing', 'archive', 'body'];

function TabBar() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { screen, phase } = useApp(useShallow((s) => ({ screen: s.screen, phase: s.set.phase })));
  const now = phase === 'playing' || phase === 'ended' ? 'playing' : 'session';
  const tabs: Array<[Screen, string]> = [[now, tr('session.tab')], ['body', tr('tab.body')], ['archive', tr('archive.tab')]];
  return (
    <View accessibilityRole="tablist" accessibilityLabel={tr('nav.label')}
      style={{ position: 'absolute', bottom: layout.tabBarBottom, alignSelf: 'center', width: layout.tabBarWidth, minHeight: layout.tabBarHeight, borderRadius: radius.pill, borderWidth: stroke.hairline, borderColor: rgba(c.glassBorder), backgroundColor: rgba(c.sheetFill), flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
      {tabs.map(([to, label]) => (
        <QuietButton key={label} label={label} accessibilityLabel={label} onPress={() => a.go(to)}
          testID={(to === 'archive' || to === 'body' ? screen === to : screen !== 'archive' && screen !== 'body') ? 'tab-current' : 'tab'} />
      ))}
    </View>
  );
}

function ToastView() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const toast = useApp((s) => s.toast);
  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => a.clearToast(toast.id), motion.toastMinVisibleMs);
    return () => clearTimeout(id);
  }, [toast, a]);
  if (!toast) return null;
  return (
    <View testID="toast" accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: layout.screenTop, left: layout.screenX, right: layout.screenX, borderRadius: radius.toast, padding: space.s16, backgroundColor: rgba(c.coachFill), borderWidth: stroke.hairline, borderColor: rgba(c.glassBorder) }}>
      <Txt v="label">{tr(toast.key, toast.vars)}</Txt>
    </View>
  );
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

export function PebbleRoot() {
  const tr = useT();
  const a = useActions();
  const { c } = useUi();
  const { screen, sheet, ready } = useApp(useShallow((s) => ({ screen: s.screen, sheet: s.sheet, ready: s.ready })));
  useEffect(() => { if (!ready) void a.boot(); }, [a, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: c.ground }}>
      <Current screen={screen} />
      {screen === 'session' || screen === 'archive' ? (
        <View style={{ position: 'absolute', top: 8, left: 8 }}>
          <QuietButton label={tr('nav.you')} onPress={() => a.go('you')} />
        </View>
      ) : null}
      {TABBED.includes(screen) ? <TabBar /> : null}
      {screen === 'session' && sheet?.kind === 'pick' ? <PickSheet /> : null}
      {screen === 'session' && sheet?.kind === 'context' ? <ContextSheet /> : null}
      {screen === 'session' && sheet?.kind === 'setplan' ? <SetPlanSheet /> : null}
      <DeviceSheets />
      <AccountSheets />
      <ToastView />
    </View>
  );
}
