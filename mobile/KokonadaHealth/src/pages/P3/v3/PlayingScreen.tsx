// P3 playing and the end of the set, laid out from the prototype (V.playing, L535). The set plays its frozen plan; "רך יותר /
// חי יותר" applies from the next track; a heart-rate offer card appears only when the server's flag is on and a candidate came
// (DEC-210), takes the place of the steering and the why row, and is reported shown once, when drawn. The end card asks
// "התאים?" only when the server drew it and the set learns; "עוד N דק׳ …" is the one primary (prototype ENDC). The AI notice,
// plus the body sentence only while body data is live (DEC-216).
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { aiNoticeKeys } from '../../../state/v3/pebbleFace';
import { endAgainChoice } from '../../../state/v3/planDraft';
import type { PlanDir, Reason } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { space } from '../../../app/theme/pebble';
import { Enter } from './Enter';
import { GlassCard, GlassCta } from './pageGlass';
import { ArtCard, SteerPill, TitleRow, TopBar, Transport, UpNextLink, WhyRow, ProgressBar } from './PlayingParts';

const REASONS: Reason[] = ['too_soft', 'too_lively', 'not_style'];
/** The note card of the prototype (`.gs.note`, L178): glass, 16dp corners, a 48dp minimum, text with an optional action. */
const NOTE_RADIUS = 16;

export function Note({ children, action, column }: { children: React.ReactNode; action?: React.ReactNode; column?: boolean }) {
  return (
    <GlassCard radius={NOTE_RADIUS} testID="note" style={{ paddingVertical: 8, paddingHorizontal: 14, minHeight: 48, flexDirection: column ? 'column' : 'row', alignItems: column ? 'stretch' : 'center', justifyContent: 'space-between', gap: column ? 8 : 10 }}>
      <Txt v="label" style={{ flex: column ? undefined : 1 }}>{children}</Txt>
      {action}
    </GlassCard>
  );
}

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
    <Enter>
      <GlassCard testID="offer-card" radius={18} style={{ paddingVertical: 12, paddingHorizontal: 14, gap: space.s8 }}>
        <View accessibilityLiveRegion="polite" style={{ gap: space.s8 }}>
          <Txt v="label" style={{ lineHeight: 20 }}>{tr(`offer.${offer.dir}` as StrKey)}</Txt>
          <View style={{ flexDirection: 'row', gap: space.s8 }}>
            <GlassButton label={tr(start ? 'offer.keep.start' : 'offer.keep')} onPress={() => { void a.answerOffer(false); }} style={{ flex: 1 }} />
            <GlassButton label={tr(start ? 'offer.accept.start' : 'offer.accept')} onPress={() => { void a.answerOffer(true); }} style={{ flex: 1 }} />
          </View>
          <Txt v="caption" tone={3}>{tr(offer.isLast ? 'offer.last' : 'offer.foot')}</Txt>
        </View>
      </GlassCard>
    </Enter>
  );
}

function EndCard() {
  const tr = useT();
  const a = useActions();
  const { end, plan, nextPlan } = useApp(useShallow((s) => ({ end: s.set.end, plan: s.set.plan, nextPlan: s.nextPlan })));
  if (!end) return null;

  let head: React.ReactNode;
  if (end.noLearn && !end.fit) head = <Enter><Note>{tr('end.noLearn')}</Note></Enter>;
  else if (end.fitAsk && !end.fit) {
    head = (
      <Enter>
        <GlassCard radius={NOTE_RADIUS} testID="fit-card" style={{ paddingVertical: 8, paddingHorizontal: 14, gap: 8 }}>
          <Txt v="label">{tr('end.ask')}</Txt>
          <View accessibilityRole="radiogroup" accessibilityLabel={tr('end.ask')} style={{ flexDirection: 'row', gap: 8 }}>
            {(['yes', 'partial', 'no'] as const).map((f) => <GlassButton key={f} label={tr(`fit.${f}`)} onPress={() => { void a.answerFit(f); }} style={{ flex: 1, minWidth: 72 }} />)}
          </View>
        </GlassCard>
      </Enter>
    );
  } else if (end.fit && !end.reasonsDone) {
    head = (
      <Enter>
        <GlassCard radius={20} testID="why-card" style={{ paddingVertical: 13, paddingHorizontal: 15, gap: 8 }}>
          <Txt v="body" style={{ fontWeight: '500' }}>{tr('end.whatNot')}</Txt>
          <Txt v="caption" tone={2}>{tr(end.noLearn ? 'end.whyNoLearn' : 'end.whyHint')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {REASONS.map((r) => (
              <GlassButton key={r} label={tr(`why.${r}`)} selected={end.reasons.includes(r)} onPress={() => a.toggleReason(r)} />
            ))}
          </View>
          {end.reasons.includes('not_style') ? <Txt v="caption" tone={2}>{tr('end.notStyleNote')}</Txt> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <GlassButton label={tr('common.save')} onPress={() => { void a.saveReasons(); }} style={{ flex: 1 }} />
            <GlassButton label={tr('common.skip')} onPress={() => { void a.skipReasons(); }} style={{ flex: 1 }} />
          </View>
        </GlassCard>
      </Enter>
    );
  } else if (end.fit) head = <Enter><Note>{tr(end.saved === 'ok' ? 'end.thanks' : 'end.plain')}</Note></Enter>;
  else {
    head = (
      <Enter>
        <Note action={!end.noLearn ? <QuietButton label={tr('end.sayFit')} onPress={() => a.volunteerFit()} /> : undefined}>{tr('end.plain')}</Note>
      </Enter>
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
        <GlassCta label={tr('end.after')} sub={tr('end.afterHint')} onPress={() => a.startAfter()} />
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {again ? <View style={{ flex: 1 }}><PrimaryButton label={again} onPress={() => { void a.again(); }} /></View> : null}
        <View style={{ flex: 1 }}><GlassButton label={tr('end.newSet')} onPress={() => a.newSet()} /></View>
      </View>
    </View>
  );
}

/** The one line of the why row (prototype RROW, L1243): what the person asked just now, else the set's direction. */
export function rowKey(p: { steerNow: -1 | 0 | 1; dir: PlanDir | null; taps: number }): StrKey {
  if (p.steerNow !== 0) return p.steerNow < 0 ? 'steer.now.softer' : 'steer.now.livelier';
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
  const { phase, steer, tracks, index, playing, online, serverDown, momentId, offerOpen, plan, taps, ended, endTrackIndex, asking, bodyState } = useApp(useShallow((s) => ({
    momentId: s.set.momentId, phase: s.set.phase, steer: s.set.steer, tracks: s.tracks, index: s.player.index, playing: s.player.playing,
    online: s.online, serverDown: s.serverDown, offerOpen: !!s.set.offer, plan: s.set.plan, taps: s.taps.length, ended: s.set.phase === 'ended',
    endTrackIndex: s.set.trackIndex, bodyState: s.bodyState,
    // The prototype hides the why row at the end while the "what didn't fit" card is open (L541).
    asking: !!s.set.end && s.set.end.fit !== null && !s.set.end.reasonsDone,
  })));
  const track = ended ? tracks[Math.max(0, Math.min(tracks.length - 1, endTrackIndex))] : index >= 0 ? tracks[index] : undefined;
  const sentence = tr(rowKey({ steerNow: steer.now, dir: plan?.dir ?? null, taps }));
  const whyLabel = tr(ended ? 'play.whatWas' : 'play.why');

  return (
    <ScreenFrame testID="playing">
      <TopBar showLeft={!ended} />
      <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
      <ArtCard track={track} ended={ended} />
      <TitleRow track={track} onOpenFull={() => a.openSheet({ kind: 'trackfull' })} />
      {!ended ? (
        <>
          {!online ? <Enter><Note>{tr('play.offline')}</Note></Enter> : <ProgressBar />}
          <Transport playing={playing} />
          {serverDown && online ? <Txt v="caption" tone={2}>{tr('banner.serverDownPlaying')}</Txt> : null}
          {!online ? <Status text={tr('steer.offline')} />
            : serverDown ? <Status text={tr('steer.server')} />
              : offerOpen ? null : <SteerPill waiting={steer.waiting} />}
          <OfferCard />
        </>
      ) : <EndCard />}
      {momentId && !offerOpen && !(ended && asking) ? <WhyRow sentence={sentence} label={whyLabel} onPress={() => { void a.openReceipt(momentId, 'playing'); }} /> : null}
      {!ended && !offerOpen ? <UpNextLink label={tr('play.upNext')} onPress={() => a.openSheet({ kind: 'upnext' })} /> : null}
      {/* RA-3: a quiet way to end the set (not in the prototype; reported to the owner). */}
      {phase === 'playing' ? <QuietButton label={tr('play.endSet')} onPress={() => { void a.endSet('user_stopped'); }} /> : null}
    </ScreenFrame>
  );
}
