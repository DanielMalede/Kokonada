// P3 playing and the end of the set, laid out from the prototype (V.playing, L535). The set plays its frozen plan; "רך יותר /
// חי יותר" applies from the next track; a heart-rate offer card appears only when the server's flag is on and a candidate came
// (DEC-210), takes the place of the steering and the why row, and is reported shown once, when drawn. The end card asks
// "התאים?" only when the server drew it and the set learns; "עוד N דק׳ …" is the one primary (prototype ENDC). The AI notice,
// plus the body sentence only while body data is live (DEC-216).
import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, GlassPanel, Note, Notice, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { aiNoticeKeys } from '../../../state/v3/pebbleFace';
import { endAgainChoice } from '../../../state/v3/planDraft';
import type { PlanDir, Reason } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';
import { EnterView } from '../../../design/pg/motion/Enter';
import { ArtCard, SteerPill, TitleRow, TopBar, Transport, UpNextLink, WhyRow, ProgressBar } from './PlayingParts';
import { isStopped, PlayIssueNote, usePlayIssue } from './playNotes';
import { pm } from '../../pageMetrics';
import { playingLayout } from './playingLayout';
import { useSurfaceFrame } from '../../../design/pg/surface/ScreenSurface';
import { usePG } from '../../../design/pg/theme/PGProvider';

const REASONS: Reason[] = ['too_soft', 'too_lively', 'not_style'];
/** The cards of the end of the set and the offer: tile glass, as the prototype's `.gs.note` (16dp) and `.gs.tile` (20dp). */
const NOTE_RADIUS = 16;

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
    <EnterView style={{ flex: 0 }}>
      <GlassPanel usage="tiles" testID="offer-card" radius={18} style={{ paddingVertical: space.s12, paddingHorizontal: pm.n14, gap: space.s8 }}>
        <View accessibilityLiveRegion="polite" style={{ gap: space.s8 }}>
          <Txt v="label" style={{ lineHeight: pm.n20 }}>{tr(`offer.${offer.dir}` as StrKey)}</Txt>
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            <GlassButton label={tr(start ? 'offer.keep.start' : 'offer.keep')} onPress={() => { void a.answerOffer(false); }} style={{ flex: 1 }} />
            <GlassButton label={tr(start ? 'offer.accept.start' : 'offer.accept')} onPress={() => { void a.answerOffer(true); }} style={{ flex: 1 }} />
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
  if (end.noLearn && !end.fit) head = <EnterView style={{ flex: 0 }}><Note>{tr('end.noLearn')}</Note></EnterView>;
  else if (end.fitAsk && !end.fit) {
    head = (
      <EnterView style={{ flex: 0 }}>
        <GlassPanel usage="tiles" radius={NOTE_RADIUS} testID="fit-card" style={{ paddingVertical: space.s8, paddingHorizontal: pm.n14, gap: space.s8 }}>
          <Txt v="label">{tr('end.ask')}</Txt>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr('end.ask')} style={{ flexDirection: 'row', gap: space.s8 }}>
            {(['yes', 'partial', 'no'] as const).map((f) => <GlassButton key={f} label={tr(`fit.${f}`)} onPress={() => { void a.answerFit(f); }} style={{ flex: 1, minWidth: 72 }} />)}
          </View>
        </GlassPanel>
      </EnterView>
    );
  } else if (end.fit && !end.reasonsDone) {
    head = (
      <EnterView style={{ flex: 0 }}>
        <GlassPanel usage="tiles" radius={20} testID="why-card" style={{ paddingVertical: pm.n13, paddingHorizontal: pm.n15, gap: space.s8 }}>
          <Txt v="body" style={{ fontWeight: '500' }}>{tr('end.whatNot')}</Txt>
          <Txt v="caption" tone={2}>{tr(end.noLearn ? 'end.whyNoLearn' : 'end.whyHint')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: pm.n6 }}>
            {REASONS.map((r) => (
              <GlassButton key={r} label={tr(`why.${r}`)} selected={end.reasons.includes(r)} onPress={() => a.toggleReason(r)} />
            ))}
          </View>
          {end.reasons.includes('not_style') ? <Txt v="caption" tone={2}>{tr('end.notStyleNote')}</Txt> : null}
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            <GlassButton label={tr('common.save')} onPress={() => { void a.saveReasons(); }} style={{ flex: 1 }} />
            <GlassButton label={tr('common.skip')} onPress={() => { void a.skipReasons(); }} style={{ flex: 1 }} />
          </View>
        </GlassPanel>
      </EnterView>
    );
  } else if (end.fit) head = <EnterView style={{ flex: 0 }}><Note>{tr(end.saved === 'ok' ? 'end.thanks' : 'end.plain')}</Note></EnterView>;
  else {
    head = (
      <EnterView style={{ flex: 0 }}>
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
        <GlassButton size="cta" label={`${tr('end.after')} · ${tr('end.afterHint')}`} accessibilityLabel={tr('end.after')} onPress={() => a.startAfter()} />
      )}
      <View style={{ flexDirection: 'row', gap: pm.n10 }}>
        {again ? <View style={{ flex: 1 }}><PrimaryButton label={again} onPress={() => { void a.again(); }} /></View> : null}
        <View style={{ flex: 1 }}><GlassButton label={tr('end.newSet')} onPress={() => a.newSet()} /></View>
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
  const { phase, steer, tracks, index, playing, online, serverDown, momentId, offerOpen, plan, taps, ended, endTrackIndex, asking, bodyState, bleWarm } = useApp(useShallow((s) => ({
    momentId: s.set.momentId, phase: s.set.phase, steer: s.set.steer, tracks: s.tracks, index: s.player.index, playing: s.player.playing,
    online: s.online, serverDown: s.serverDown, offerOpen: !!s.set.offer, plan: s.set.plan, taps: s.taps.length, ended: s.set.phase === 'ended',
    endTrackIndex: s.set.trackIndex, bodyState: s.bodyState, bleWarm: s.bleWarm,
    // The prototype hides the why row at the end while the "what didn't fit" card is open (L541).
    asking: !!s.set.end && s.set.end.fit !== null && !s.set.end.reasonsDone,
  })));
  const { issue, ext } = usePlayIssue();
  const track = ended ? tracks[Math.max(0, Math.min(tracks.length - 1, endTrackIndex))] : index >= 0 ? tracks[index] : undefined;
  const sentence = tr(rowKey({ steerNow: steer.now, dir: plan?.dir ?? null, taps, bleWarm }));
  const stopped = isStopped(issue);
  const noteIssue = issue !== null && issue !== 'buffer';
  // The phone's edges (prototype :192, :1427-:1433): three buttons scale the card, large text shrinks it to the room that is left.
  const win = useWindowDimensions();
  const frame = useSurfaceFrame();
  const { insets, fontScale } = usePG();
  const lay = playingLayout({ width: frame?.width ?? win.width, height: frame?.height ?? win.height, navBottom: insets.bottom, fontScale, ended, offer: offerOpen, note: noteIssue || !online });
  const whyLabel = tr(ended ? 'play.whatWas' : 'play.why');

  return (
    <ScreenFrame testID="playing">
      <TopBar showLeft={!ended && (issue === null || issue === 'buffer')} />
      <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
      <ArtCard track={track} ended={ended} fit={lay.cover} />
      <TitleRow track={track} onOpenFull={() => a.openSheet({ kind: 'trackfull' })} loading={!ended && issue === 'buffer'} />
      {!ended ? (
        <>
          {!online ? <EnterView style={{ flex: 0 }}><Note>{tr('play.offline')}</Note></EnterView>
            : noteIssue ? <PlayIssueNote issue={issue} ext={ext} /> : <ProgressBar dim={issue === 'buffer'} />}
          <Transport playing={playing && !stopped} />
          {serverDown && online ? <Txt v="caption" tone={2}>{tr('banner.serverDownPlaying')}</Txt> : null}
          {!online ? <Status text={tr('steer.offline')} />
            : serverDown ? <Status text={tr('steer.server')} />
              : offerOpen ? null : <SteerPill waiting={steer.waiting} />}
          <OfferCard />
        </>
      ) : (
        <>
          {/* After a long pause the pause timer ended the set (P-11): the note is drawn in the ended state, words only. */}
          {issue === 'ext' && ext === 'long' ? <PlayIssueNote issue={issue} ext={ext} /> : null}
          <EndCard />
        </>
      )}
      {momentId && !offerOpen && !(ended && asking) ? <WhyRow sentence={sentence} label={whyLabel} onPress={() => { void a.openReceipt(momentId, 'playing'); }} /> : null}
      {!ended && !offerOpen ? <UpNextLink label={tr('play.upNext')} onPress={() => a.openSheet({ kind: 'upnext' })} /> : null}
      {/* RA-3: a quiet way to end the set (not in the prototype; reported to the owner). */}
      {phase === 'playing' ? <QuietButton label={tr('play.endSet')} onPress={() => { void a.endSet('user_stopped'); }} /> : null}
    </ScreenFrame>
  );
}
