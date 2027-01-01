// P6 "מה לחבר?" (prototype V.connect, L505): Spotify for the music, and two optional, separate body sources: Health Connect (heart
// rate and resting heart rate, 30 days; DEC-212) and a Bluetooth heart-rate strap (any strap, DEC-211). Body data is never
// required. Health Connect and the strap lead to the consent first and come back here (prototype A.hclink, A.ble).
// Layout from he-dark/connect.json: a flowing screen (58 from the top, 22 each side, 12 apart): the title (voice.m), the 14 px
// lead, the small label "מוזיקה", a glass group with the Spotify row; the label "נתוני גוף · לא חובה" with its 12 px line, a glass
// group (21 radius) with the Health Connect row, the strap row and the "why" row; every row has a 36 px tile, the title (16, 500), a
// 13 px line in text.2 and its action at the end. At the bottom, pinned: with Spotify connected the one primary "להמשיך",
// otherwise the Spotify "חיבור" is the one ivory control and "אחר כך" is a link under it (L505).
import React, { useContext, useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { Glyph, GlassButton, PrimaryButton, Txt, useUi } from '../../../app/ui/primitives';
import { layout, radius, rgba, space } from '../../../app/theme/pebble';
import { Pressable48 } from '../../../design/pg/components/Pressable48';
import { usePG } from '../../../design/pg/theme/PGProvider';
import { rgbaString } from '../../../design/pg/color/colour';
import type { StrKey } from '../../../i18n/v3/t';
import { isolated } from '../../../i18n/v3/format';
import { QuietButton, WidePill } from '../../../design/pg/components/Buttons';
import { HUGE_TEXT, LARGE_TEXT } from '../../../design/pg/components/metrics';
import { useOnce } from '../../../app/ui/useOnce';
import { useHealthCardStates } from '../../P9/v3/stateBridge';
import { useLiveBpm } from './useLiveBpm';
import { BackBar, EnterBlock, EntryFrame, GlassNote, GroupCard, GroupRow, HalfTurn, LINK_CENTER, RowTile, ScreenColumn, type IconName } from '../../P12/v3/entryKit';
import { M } from '../../P12/v3/entryMetrics';
import { SpotifyIconTile } from '../../P3/v3/SpotifyMark';

/** The label over a group (.lbl: 12.5 px, weight 500, text.3, 6 in from each side). */
function Label({ children }: { children: string }) {
  return <Txt v="caption" tone={3} style={{ fontWeight: '500', letterSpacing: M.labelTracking, marginHorizontal: M.labelInset, marginBottom: -space.s4, marginTop: M.labelInset }}>{children}</Txt>;
}

/** A row: the tile, the title and its 13 px line, and what the row offers at the end. */
function Row({ icon, title, sub, first, children }: { icon: IconName | 'spotify'; title: string; sub?: string; first?: boolean; children?: React.ReactNode }) {
  const { fontScale } = usePG();
  const stacked = fontScale >= LARGE_TEXT;
  const huge = fontScale >= HUGE_TEXT;
  return (
    <GroupRow first={first} testID="connect-row" stacks>
      <View testID="connect-row.head" style={{ flex: stacked ? undefined : 1, flexDirection: huge ? 'column' : 'row', alignItems: huge ? 'flex-start' : 'center', gap: space.s12 }}>
        {icon === 'spotify' ? <SpotifyIconTile /> : <RowTile icon={icon} />}
        <View style={{ flex: huge ? undefined : 1 }}>
          <Txt v="body" style={{ fontWeight: '500' }}>{title}</Txt>
          {sub ? <Txt v="notice" tone={2} style={{ lineHeight: 13 * 1.4 }}>{sub}</Txt> : null}
        </View>
      </View>
      {children ? <View testID="connect-row.end" style={{ flexDirection: stacked ? 'column' : 'row', alignItems: stacked ? 'stretch' : 'center', gap: space.s8 }}>{children}</View> : null}
    </GroupRow>
  );
}

/** The "✓" of a connected row, drawn: the state, not a button. */
function Done() {
  const { c } = useUi();
  return (
    <View testID="connect-done">
      <Glyph name="check" sizeDp={18} color={rgba(c.text2)} />
    </View>
  );
}

/** .pill.gs.solid: the ivory pill of the prototype's Spotify "חיבור" (the screen's one ivory control while Spotify is not connected). */
function SolidPill({ label, onPress, testID, who }: { label: string; onPress: () => void; testID: string; /** What it connects: said after the action, so a control list is not three of the same word. */ who: string }) {
  const { t } = usePG();
  const wide = useContext(WidePill);
  return (
    <Pressable48 testID={testID} visualTestID={`${testID}.visual`} onPress={onPress} accessibilityLabel={`${label}, ${who}`}
      visualStyle={{ minHeight: wide ? layout.touchTargetMin : M.pill, paddingHorizontal: space.s16, borderRadius: radius.pill, backgroundColor: rgbaString(t.primary.fill), alignItems: 'center', justifyContent: 'center' }}>
      <Txt v="label" style={{ fontWeight: '600', color: rgbaString(t.primary.text) }}>{label}</Txt>
    </Pressable48>
  );
}

function SpotifyRow() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  const connected = sp === 'connected';
  const again = sp === 'expired' || sp === 'revoked';
  const sub = tr(sp === 'expired' ? 'connect.sp.expired' : sp === 'revoked' ? 'connect.sp.revoked' : 'connect.sp.sub');
  return (
    <Row icon="spotify" first title="Spotify" sub={sub}>
      {connected ? (
        // The prototype's connected row is the word "✓ מחובר" and nothing else (L507); disconnecting is on "אישי" and "הגדרות מוזיקה" (L582, L591).
        <Txt v="label" tone={2}>{tr('connect.sp.on')}</Txt>
      ) : <SolidPill testID="connect-spotify" label={tr(again ? 'connect.reconnect' : 'connect.connect')} who="Spotify" onPress={() => a.spotifyOpen()} />}
    </Row>
  );
}

function HealthConnectRow() {
  const tr = useT();
  const a = useActions();
  const { av, grant, denied, denials, lost } = useApp(useShallow((s) => ({
    av: s.device.hcAvailability, grant: s.device.hcGrant, denied: s.device.hcDenied, denials: s.device.hcDenials, lost: s.device.hcLost,
  })));
  const title = 'Health Connect';
  // One Health Connect request per frame (UI-991): a double tap asked Android twice, and the second answer could count as a refusal.
  const once = useOnce();
  const wdPending = useApp((s) => !!s.withdrawPending);
  if (av === 'unsupported') return <Row icon="heart" first title={title} sub={tr('connect.hc.unsupported')} />;
  // While a withdrawal is on its way nothing connects (prototype L1372); the screen's note says when.
  const link = (label: StrKey) => wdPending ? null : <GlassButton testID="connect-hc" label={tr(label)} accessibilityLabel={`${tr(label)}, ${title}`} onPress={() => { void once.run(() => a.hcLink()); }} />;
  if (av === 'notInstalled') return <Row icon="heart" first title={title} sub={tr('connect.hc.notInstalled')}>{link('connect.hc.install')}</Row>;
  if (av === 'needsUpdate') return <Row icon="heart" first title={title} sub={tr('connect.hc.needsUpdate')}>{link('connect.hc.update')}</Row>;
  if (grant === 'all') return <Row icon="heart" first title={title} sub={tr('connect.hc.on')}><Done /></Row>;
  if (grant === 'partial') return <Row icon="heart" first title={title} sub={tr('connect.hc.partial')}>{link('connect.hc.complete')}</Row>;
  // Not connected: say why when it was lost or refused; after two refusals Android shows nothing, so the
  // button leads to Health Connect's own settings.
  const sub = lost ? 'connect.hc.gone' : denials >= 2 ? 'connect.hc.throttled' : denied ? 'connect.hc.denied' : 'connect.hc.sub';
  return <Row icon="heart" first title={title} sub={tr(sub)}>{link(denials >= 2 ? 'connect.hc.settings' : denied || lost ? 'connect.tryAgain' : 'connect.hc.choose')}</Row>;
}

function StrapRow() {
  const tr = useT();
  const a = useActions();
  const { name, state, consent } = useApp(useShallow((s) => ({ name: s.device.strap.name, state: s.device.strap.state, consent: !!s.grantId })));
  const card = useHealthCardStates().strap;
  const bpm = useLiveBpm();
  const wdPending = useApp((s) => !!s.withdrawPending);
  const title = tr('connect.strap');
  const pill = (testID: string, label: StrKey, onPress: () => void, disabled?: boolean) => (
    <GlassButton testID={testID} label={tr(label)} accessibilityLabel={`${tr(label)}, ${title}`} disabled={disabled} onPress={onPress} />
  );
  // Prototype L507: a connected strap is "מחוברת · {hr} לדקה" and a ✓, nothing to press; disconnecting is on "אישי" (L582). A strap that
  // lost its link, or has no Bluetooth permission, says so with the words of L582 and offers what mends it (UI-1150).
  if (name && card === 'connected') {
    return <Row icon="strap" title={title} sub={bpm !== null ? tr('connect.strap.onLive', { bpm }) : tr('connect.strap.on', { name: isolated(name) })}><Done /></Row>;
  }
  if (name && card === 'lost') return <Row icon="strap" title={title} sub={tr('connect.strap.lost')}>{pill('connect-strap', 'connect.strap.relink', () => { void a.strapLink(); })}</Row>;
  if (name && card === 'needsPermission') return <Row icon="strap" title={title} sub={tr('vault.strap.noBt')}>{pill('connect-strap-settings', 'connect.hc.settings', () => { void a.openPhoneSettings(); })}</Row>;
  if (state === 'unsupported') return <Row icon="strap" title={title} sub={tr('connect.strap.unsupported')} />;
  const sub = state === 'searching' ? 'connect.strap.searching' : state === 'notFound' ? 'connect.strap.notFound' : consent ? 'connect.strap.sub' : 'connect.strap.afterConsent';
  // Before the consent the row is words alone (L507: "נפתח אחרי ההסכמה"); a withdrawal on its way offers nothing either.
  return (
    <Row icon="strap" title={title} sub={tr(sub)}>
      {wdPending || !consent ? null : pill('connect-strap', state === 'notFound' ? 'connect.tryAgain' : 'connect.connect', () => { void a.strapLink(); }, state === 'searching')}
    </Row>
  );
}

/** The wash of a `button.row` covers the whole row (L119): the button takes the row's own padding back and pads itself with it. */
const WHY_FILLS_ROW = { flex: 1, alignSelf: 'stretch', marginVertical: -space.s12, marginHorizontal: -M.rowPadX, paddingVertical: space.s12, paddingHorizontal: M.rowPadX } as const;

/** The "why do we ask" row (button.row): the words at the start, a chevron that turns over when it is open. */
function WhyRow({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const tr = useT();
  const { c } = useUi();
  return (
    <GroupRow>
      <Pressable48 testID="connect-why" onPress={onToggle} accessibilityLabel={tr('connect.why')} accessibilityState={{ expanded: open }} scaleOnPress={false} colourOnPress style={WHY_FILLS_ROW}
        visualStyle={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' }}>
        <Txt v="label" tone={2}>{tr('connect.why')}</Txt>
        <HalfTurn testID="connect-why-chevron" open={open}>
          <Glyph name="chevronDown" sizeDp={18} color={rgba(c.text2)} />
        </HalfTurn>
      </Pressable48>
    </GroupRow>
  );
}

export function ConnectScreen() {
  const tr = useT();
  const a = useActions();
  const sp = useApp((s) => s.device.spotify);
  const wdPending = useApp((s) => !!s.withdrawPending);
  // The prototype's connect screen has no back bar (title at 58, :505): on the first run nothing is behind it; from settings it has one.
  // As it was when the page opened: the start's read may end the first run under the page, and a bar must not appear under the finger.
  const firstNow = useApp((s) => s.firstRun);
  const [firstRun] = useState(firstNow);
  const [why, setWhy] = useState(false);
  const connected = sp === 'connected';
  return (
    <EntryFrame testID="connect" footerBottom={30}
      footer={(
        <View style={{ paddingTop: M.connectFootTop }}>
          {connected
            ? <PrimaryButton label={tr('common.continue')} onPress={() => a.go('session')} />
            : <QuietButton underline testID="connect-later" label={tr('connect.later')} onPress={() => a.go('session')} style={[LINK_CENTER, { paddingHorizontal: space.s16 }]} />}
        </View>
      )}>
      <ScreenColumn>
        {firstRun ? null : <BackBar label={tr('common.back')} onPress={() => a.back()} />}
        <Txt v="voiceM">{tr('connect.title')}</Txt>
        <Txt v="label" tone={2} style={{ marginTop: -M.leadPull }}>{tr('connect.sub')}</Txt>
        <Label>{tr('connect.music')}</Label>
        <GroupCard testID="connect-music"><SpotifyRow /></GroupCard>
        <Label>{tr('connect.bodyHead')}</Label>
        {wdPending ? <GlassNote testID="connect-wd-note" text={tr('connect.afterWd')} /> : null}
        <Txt v="caption" tone={2} style={{ marginHorizontal: space.s4, marginTop: -space.s4, marginBottom: M.hairGap, lineHeight: 12 * 1.45 }}>{tr('connect.bodySub')}</Txt>
        <GroupCard testID="connect-body">
          <HealthConnectRow />
          <StrapRow />
          <WhyRow open={why} onToggle={() => setWhy((w) => !w)} />
          {why ? <EnterBlock><Txt v="label" tone={2} style={{ lineHeight: 14 * 1.55, paddingHorizontal: M.rowPadX, paddingBottom: M.whyPadBottom }}>{tr('connect.why.body')}</Txt></EnterBlock> : null}
        </GroupCard>
      </ScreenColumn>
    </EntryFrame>
  );
}
