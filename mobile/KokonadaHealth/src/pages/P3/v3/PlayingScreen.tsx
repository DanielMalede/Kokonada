// P3 playing and the end of the set, laid out from the prototype (V.playing, L535). The set plays its frozen plan; "רך יותר /
// חי יותר" applies from the next track; a heart-rate offer card appears only when the server's flag is on and a candidate came
// (DEC-210), takes the place of the steering and the why row, and is reported shown once, when drawn. The end card asks
// "התאים?" only when the server drew it and the set learns; "עוד N דק׳ …" is the one primary (prototype ENDC). The AI notice,
// plus the body sentence only while body data is live (DEC-216).
import React, { useContext, useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, GlassPanel, Note, Notice, PrimaryButton, QuietButton, ScreenFrame, StatusBarNote, Txt } from '../../../app/ui/primitives';
import { BannerContext } from '../../../app/ui/surfaceScreen';
import { aiNoticeKeys } from '../../../state/v3/pebbleFace';
import { endAgainChoice } from '../../../state/v3/planDraft';
import { landsLater } from '../../../state/v3/setMachine';
import type { PlanDir, Reason } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { layout, space, tabBarClearance } from '../../../app/theme/pebble';
import { EnterView } from '../../../design/pg/motion/Enter';
import { ArtCard, SteerPill, TitleRow, TopBar, Transport, UpNextLink, WhyRow, ProgressBar } from './PlayingParts';
import { isStopped, PlayIssueNote, usePlayIssue } from './playNotes';
import { pm } from '../../pageMetrics';
import { bannerExtraFrom, bannerExtraOf, playingLayout, STACK_BOTTOM, titleLinesOf } from './playingLayout';
import { useSurfaceFrame } from '../../../design/pg/surface/ScreenSurface';
import { usePG } from '../../../design/pg/theme/PGProvider';

const REASONS: Reason[] = ['too_soft', 'too_lively', 'not_style'];
/** The cards of the end of the set and the offer: tile glass, as the prototype's `.gs.note` (16dp) and `.gs.tile` (20dp). */
const NOTE_RADIUS = 16;
/** The bar of the server, as the board draws it (prototype :693): 46 from the top (under the status bar), 16 from the sides. */
const BANNER_TOP = 46;
const BANNER_SIDE = 16;
const UNDER_STATUS_BAR = 8;

/** A centred 12sp line where a control cannot work (the steering offline or with the server down): 48dp high, `role=status`. */
function Status({ text }: { text: string }) {
  return (
    <View testID="steer-status" accessibilityLiveRegion="polite" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Txt v="caption" tone={2} style={{ textAlign: 'center' }}>{text}</Txt>
    </View>
  );
}

function OfferCard() {
  const tr = useT();
  const a = useActions();
  const offer = useApp((s) => s.set.offer);
  useEffect(() => {
    if (offer && !offer.shown) void a.offerShown();
  }, [offer, a]);
  if (!offer) return null;
  const start = offer.dir === 'slower_rise';
  return (
    <EnterView joins style={{ flex: 0 }}>
      <GlassPanel usage="tiles" testID="offer-card" radius={18} style={{ paddingVertical: space.s12, paddingHorizontal: pm.n14, gap: space.s8 }}>
        <View accessibilityLiveRegion="polite" style={{ gap: space.s8 }}>
          <Txt v="label" style={{ lineHeight: pm.n20 }}>{tr(`offer.${offer.dir}` as StrKey)}</Txt>
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            {/* L1239: the offer's own button first ("לעבור"), then "להשאיר כך"; the notification has the same order. */}
            <GlassButton label={tr(start ? 'offer.accept.start' : 'offer.accept')} onPress={() => { void a.answerOffer(true); }} style={{ flex: 1 }} />
            <GlassButton label={tr(start ? 'offer.keep.start' : 'offer.keep')} onPress={() => { void a.answerOffer(false); }} style={{ flex: 1 }} />
          </View>
          <Txt v="caption" tone={3}>{tr(offer.isLast ? 'offer.last' : 'offer.foot')}</Txt>
        </View>
      </GlassPanel>
    </EnterView>
  );
}

function EndCard() {
  const tr = useT();
  const a = useActions();
  const { end, plan, nextPlan } = useApp(useShallow((s) => ({ end: s.set.end, plan: s.set.plan, nextPlan: s.nextPlan })));
  if (!end) return null;

  let head: React.ReactNode;
  if (end.noLearn && !end.fit) head = <EnterView joins style={{ flex: 0 }}><Note>{tr('end.noLearn')}</Note></EnterView>;
  else if (end.fitAsk && !end.fit) {
    head = (
      <EnterView joins style={{ flex: 0 }}>
        <GlassPanel usage="tiles" radius={NOTE_RADIUS} testID="fit-card" style={{ paddingVertical: space.s8, paddingHorizontal: pm.n14, gap: space.s8 }}>
          <Txt v="label">{tr('end.ask')}</Txt>
          {/* A11Y-14: one tap answers, so these are plain buttons in a plain row (the question above names them), not a radio group of buttons nobody can check. */}
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            {(['yes', 'partial', 'no'] as const).map((f) => <GlassButton key={f} label={tr(`fit.${f}`)} onPress={() => { void a.answerFit(f); }} style={{ flex: 1, minWidth: 72 }} />)}
          </View>
        </GlassPanel>
      </EnterView>
    );
  } else if (end.fit && !end.reasonsDone) {
    head = (
      <EnterView joins style={{ flex: 0 }}>
        <GlassPanel usage="tiles" radius={20} testID="why-card" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: space.s8 }}>
          <Txt v="body" style={{ fontWeight: '500' }}>{tr('end.whatNot')}</Txt>
          <Txt v="caption" tone={2}>{tr(end.noLearn ? 'end.whyNoLearn' : 'end.whyHint')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pm.n6 }}>
            {REASONS.map((r) => (
              <GlassButton key={r} multi label={tr(`why.${r}`)} selected={end.reasons.includes(r)} onPress={() => a.toggleReason(r)} />
            ))}
          </View>
          {end.reasons.includes('not_style') ? (
            <>
              <Txt v="caption" tone={2}>{tr('end.notStyleNote')}</Txt>
              {/* L1265: under the sentence, a link that opens the set plan to choose styles for the next set. */}
              <View style={{ alignSelf: 'flex-start' }}><QuietButton underline testID="end-pick-styles" label={tr('end.pickStyles')} onPress={() => a.openSheet({ kind: 'setplan' })} /></View>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            {/* L1265: "לשמור" is the solid one; "עוד N דק׳" below it is glass while this card is open, so there is still one primary (DEC-218). */}
            <View style={{ flex: 1 }}><PrimaryButton label={tr('common.save')} onPress={() => { void a.saveReasons(); }} /></View>
            <GlassButton label={tr('common.skip')} onPress={() => { void a.skipReasons(); }} style={{ flex: 1 }} />
          </View>
        </GlassPanel>
      </EnterView>
    );
  } else if (end.fit) head = <EnterView joins style={{ flex: 0 }}><Note>{tr(end.saved === 'ok' ? 'end.thanks' : 'end.plain')}</Note></EnterView>;
  else {
    head = (
      <EnterView joins style={{ flex: 0 }}>
        <Note action={!end.noLearn ? <QuietButton label={tr('end.sayFit')} onPress={() => a.volunteerFit()} /> : undefined}>{tr('end.plain')}</Note>
      </EnterView>
    );
  }

  let again: string | null = null;
  if (plan && nextPlan) {
    const ch = endAgainChoice(nextPlan, plan);
    again = ch.kind === 'same' ? tr('end.again.same', { m: ch.minutes })
      : ch.kind === 'dir' ? tr('end.again.dir', { m: ch.minutes, dir: tr(`dir.${ch.dir}` as StrKey) })
        : tr('end.again.next', { m: ch.minutes });
  }

  const asking = !!end.fit && !end.reasonsDone;
  return (
    <View testID="end-card" accessibilityLiveRegion="polite" style={{ gap: space.s12 }}>
      {head}
      {/* Item 4: "saved" is said only once the server kept the answers; a refusal says so and offers the same answers again. */}
      {end.saved === 'failed' ? (
        <View testID="end-not-saved" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.s8 }}>
          <Txt v="label" tone={2}>{tr('end.notSaved')}</Txt>
          {end.fit ? <QuietButton label={tr('common.tryAgain')} onPress={() => { void a.retryAnswers(); }} /> : null}
        </View>
      ) : null}
      {asking ? null : end.afterTaps ? (end.saved === 'ok' ? <Note>{tr('end.afterSaved')}</Note> : null) : (
        <GlassButton size="cta" label={tr('end.after')} second={tr('end.afterHint')} accessibilityLabel={tr('end.after')} onPress={() => a.startAfter()} />
      )}
      <View style={{ flexDirection: 'row', gap: pm.n10 }}>
        {again ? <View style={{ flex: 1 }}>{asking ? <GlassButton size="cta" label={again} onPress={() => { void a.again(); }} /> : <PrimaryButton label={again} onPress={() => { void a.again(); }} />}</View> : null}
        <View style={{ flex: 1 }}><GlassButton size="cta" label={tr('end.newSet')} onPress={() => a.newSet()} /></View>
      </View>
    </View>
  );
}

/** The one line of the why row (prototype RROW, L1243): what the person asked just now, a strap that still settles, else the direction. */
export function rowKey(p: { steerNow: -1 | 0 | 1; dir: PlanDir | null; taps: number; bleWarm?: boolean }): StrKey {
  if (p.steerNow !== 0) return p.steerNow < 0 ? 'steer.now.softer' : 'steer.now.livelier';
  if (p.bleWarm) return 'row.bleWarm';
  switch (p.dir) {
    case 'stay': return 'row.stay';
    case 'down': return 'row.down';
    case 'up': return 'row.up';
    default: return p.taps ? 'row.auto.taps' : 'row.auto.none';
  }
}

export function PlayingScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, steer, later, tracks, index, playing, online, serverDown, killed, momentId, offerOpen, plan, taps, ended, endTrackIndex, asking, bodyState, bleWarm } = useApp(useShallow((s) => ({
    momentId: s.set.momentId, phase: s.set.phase, steer: s.set.steer, later: landsLater(s.set), tracks: s.tracks, index: s.player.index, playing: s.player.playing,
    online: s.online, serverDown: s.serverDown, killed: s.bgKilledPlaying, offerOpen: !!s.set.offer, plan: s.set.plan, taps: s.taps.length, ended: s.set.phase === 'ended',
    endTrackIndex: s.set.trackIndex, bodyState: s.bodyState, bleWarm: s.bleWarm,
    // The prototype hides the why row at the end while the "what didn't fit" card is open (L541).
    asking: !!s.set.end && s.set.end.fit !== null && !s.set.end.reasonsDone,
  })));
  const { issue, ext } = usePlayIssue();
  const track = ended ? tracks[Math.max(0, Math.min(tracks.length - 1, endTrackIndex))] : index >= 0 ? tracks[index] : undefined;
  const sentence = tr(rowKey({ steerNow: steer.now, dir: plan?.dir ?? null, taps, bleWarm }));
  const stopped = isStopped(issue);
  const noteIssue = issue !== null && issue !== 'buffer';
  // One view that does not scroll (prototype L535-L541): steer, why and up next are pinned at 192, 142 and 90 above the bottom, outside the
  // list; the list above them holds the rest and the cover takes the room that is left (playingLayout).
  const win = useWindowDimensions();
  const frame = useSurfaceFrame();
  const { insets, fontScale } = usePG();
  const rootBar = useContext(BannerContext);
  // One bar at a time, the prototype's BNR (L929): no connection (the root's own bar) first, then Android ending the app in the
  // background, then the server not answering.
  const killedBar = killed && online && !ended;
  const serverBar = serverDown && online && !ended && !killedBar;
  const topBar = killedBar || serverBar;
  const bannerUp = rootBar || topBar;
  const barTop = Math.max(BANNER_TOP, insets.top + UNDER_STATUS_BAR);
  const barWords = killedBar ? tr('banner.killedPlaying') : serverBar ? tr('banner.serverDownPlaying') : '';
  // The estimate is the first frame's value; once the bar has been laid out its own height is what moves the start (UI-1166).
  const [barH, setBarH] = useState<number | null>(null);
  useEffect(() => { if (!topBar) setBarH(null); }, [topBar]);
  const bannerExtra = !topBar ? 0 : barH !== null ? bannerExtraFrom({ top: barTop, height: barH })
    : bannerExtraOf({ chars: barWords.length + (killedBar ? 1 : 0), width: frame?.width ?? win.width, fontScale, top: barTop });
  const notice = aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ');
  const lay = playingLayout({
    width: frame?.width ?? win.width, height: frame?.height ?? win.height, navBottom: insets.bottom, fontScale, ended, offer: offerOpen, note: noteIssue || !online,
    noticeChars: notice.length, bannerUp, bannerExtra, asking: ended && asking, endSet: phase === 'playing',
    titleLines: titleLinesOf(tracks.map((t) => (t.title ?? '').length), frame?.width ?? win.width, fontScale),
  });
  const whyLabel = tr(ended ? 'play.whatWas' : 'play.why');
  const why = momentId && !offerOpen && !(ended && asking)
    ? <WhyRow sentence={sentence} label={whyLabel} onPress={() => { void a.openReceipt(momentId, 'playing'); }} /> : null;
  const upNext = !ended && !offerOpen ? <UpNextLink label={tr('play.upNext')} onPress={() => a.openSheet({ kind: 'upnext' })} /> : null;
  // RA-3: a quiet way to end the set (not in the prototype; reported to the owner). On the up-next line at normal text, under the transport at large text.
  const endSet = phase === 'playing' ? <QuietButton testID="end-set" label={tr('play.endSet')} onPress={() => { void a.endSet('user_stopped'); }} /> : null;
  const steerSlot = !online ? <Status text={tr('steer.offline')} />
    : serverDown ? <Status text={tr('steer.server')} />
      : offerOpen ? null : <SteerPill waiting={steer.waiting} later={later} />;
  const gapUp = lay.large ? space.s8 : space.s4;
  const gapWhy = lay.large ? space.s8 : space.s2;

  // The pinned stack is the screen's footer: its bottom is 90 over the frame's bottom (the frame's own clearance is 32 more).
  const footer = (
    <View testID="play-stack" style={{ marginTop: -layout.gap, marginBottom: -(tabBarClearance - STACK_BOTTOM) }}>
      {ended ? why : offerOpen ? <OfferCard /> : (
        <>
          {steerSlot}
          {why ? <View style={{ marginTop: gapWhy }}>{why}</View> : null}
          {!lay.compact ? <View style={{ marginTop: gapUp }}><UpNextRow upNext={upNext} endSet={lay.endSetInline ? endSet : null} /></View> : null}
        </>
      )}
      {offerOpen && !ended && lay.endSetInline ? <UpNextRow upNext={null} endSet={endSet} /> : null}
    </View>
  );

  return (
    <BannerContext.Provider value={bannerUp}>
      <View style={{ flex: 1 }}>
        {topBar ? (
          <View testID="play-banner" pointerEvents="box-none" onLayout={(e) => setBarH(Math.round(e.nativeEvent.layout.height))} style={{ position: 'absolute', top: barTop, start: BANNER_SIDE, end: BANNER_SIDE }}>
            <StatusBarNote action={killedBar ? <QuietButton testID="play-banner-battery" label={tr('banner.cut.battery')} onPress={() => { void a.openPhoneSettings(); }} /> : undefined}>{barWords}</StatusBarNote>
          </View>
        ) : null}
        <ScreenFrame testID="playing" footer={footer}>
          {bannerExtra > 0 ? <View testID="play-banner-room" style={{ height: bannerExtra, marginBottom: -layout.gap }} /> : null}
          <TopBar showLeft={!ended && (issue === null || issue === 'buffer')} />
          <Notice text={notice} />
          <ArtCard track={track} ended={ended} cardFit={lay.cover} />
          <TitleRow track={track} onOpenFull={() => a.openSheet({ kind: 'trackfull' })} loading={!ended && issue === 'buffer'} mark={lay.cover.hidden} />
          {!ended ? (
            <>
              {!online ? <EnterView joins style={{ flex: 0 }}><Note>{tr('play.offline')}</Note></EnterView>
                : noteIssue ? <PlayIssueNote issue={issue} ext={ext} /> : <ProgressBar dim={issue === 'buffer'} />}
              <Transport playing={playing && !stopped} />
              {!lay.endSetInline ? endSet : null}
              {lay.compact ? upNext : null}
            </>
          ) : (
            <>
              {/* After a long pause the pause timer ended the set (P-11): the note is drawn in the ended state, words only. */}
              {issue === 'ext' && ext === 'long' ? <PlayIssueNote issue={issue} ext={ext} /> : null}
              <EndCard />
            </>
          )}
        </ScreenFrame>
      </View>
    </BannerContext.Provider>
  );
}

/** The up-next line (L537): "up next" centred, "end set" at its end; the two never share a hit area, and the label stays centred. */
function UpNextRow({ upNext, endSet }: { upNext: React.ReactNode; endSet: React.ReactNode }) {
  const [endW, setEndW] = useState(0);
  return (
    <View testID="upnext-row" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
      {upNext && endSet ? <View style={{ width: endW }} /> : null}
      <View style={{ flex: 1 }}>{upNext}</View>
      {endSet ? <View onLayout={(e) => setEndW(Math.round(e.nativeEvent.layout.width))}>{endSet}</View> : null}
    </View>
  );
}
