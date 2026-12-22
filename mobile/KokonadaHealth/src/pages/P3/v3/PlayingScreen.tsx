// P3 playing and the end of the set. The set plays its frozen plan; "רך יותר / חי יותר" applies from the next
// track; a heart-rate offer card appears only when the server's flag is on and a candidate came (DEC-210), and it
// is reported shown once, when drawn. The end card asks "התאים?" only when the server drew it and the set learns;
// "עוד N דק׳ …" is the one primary (prototype ENDC). The AI notice, plus the body sentence only while body data
// is live (DEC-216).
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { aiNoticeKeys } from '../../../state/v3/pebbleFace';
import { endAgainChoice } from '../../../state/v3/planDraft';
import type { Reason } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';
import { layout, space } from '../../../app/theme/pebble';

const REASONS: Reason[] = ['too_soft', 'too_lively', 'not_style'];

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
    <View testID="offer-card" accessibilityLiveRegion="polite" style={{ gap: space.s8 }}>
      <Txt v="body">{tr(`offer.${offer.dir}` as StrKey)}</Txt>
      <View style={{ flexDirection: 'row', gap: space.s12 }}>
        <GlassButton label={tr(start ? 'offer.keep.start' : 'offer.keep')} onPress={() => { void a.answerOffer(false); }} style={{ flex: 1 }} />
        <GlassButton label={tr(start ? 'offer.accept.start' : 'offer.accept')} onPress={() => { void a.answerOffer(true); }} style={{ flex: 1 }} />
      </View>
      <Txt v="caption" tone={2}>{tr(offer.isLast ? 'offer.last' : 'offer.foot')}</Txt>
    </View>
  );
}

function EndCard() {
  const tr = useT();
  const a = useActions();
  const { end, plan, nextPlan } = useApp(useShallow((s) => ({ end: s.set.end, plan: s.set.plan, nextPlan: s.nextPlan })));
  if (!end) return null;

  let head: React.ReactNode;
  if (end.noLearn && !end.fit) head = <Txt v="voiceS">{tr('end.noLearn')}</Txt>;
  else if (end.fitAsk && !end.fit) {
    head = (
      <>
        <Txt v="voiceS">{tr('end.ask')}</Txt>
        <View style={{ flexDirection: 'row', gap: space.s8 }}>
          {(['yes', 'partial', 'no'] as const).map((f) => <GlassButton key={f} label={tr(`fit.${f}`)} onPress={() => { void a.answerFit(f); }} style={{ flex: 1 }} />)}
        </View>
      </>
    );
  } else if (end.fit && !end.reasonsDone) {
    head = (
      <>
        <Txt v="voiceS">{tr('end.whatNot')}</Txt>
        <Txt v="caption" tone={2}>{tr(end.noLearn ? 'end.whyNoLearn' : 'end.whyHint')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }}>
          {REASONS.map((r) => (
            <GlassButton key={r} label={tr(`why.${r}`)} selected={end.reasons.includes(r)} onPress={() => a.toggleReason(r)} />
          ))}
        </View>
        {end.reasons.includes('not_style') ? <Txt v="caption" tone={2}>{tr('end.notStyleNote')}</Txt> : null}
        <View style={{ flexDirection: 'row', gap: space.s8 }}>
          <QuietButton label={tr('common.skip')} onPress={() => { void a.skipReasons(); }} />
          <GlassButton label={tr('common.save')} onPress={() => { void a.saveReasons(); }} />
        </View>
      </>
    );
  } else if (end.fit) head = <Txt v="voiceS">{tr(end.saved === 'ok' ? 'end.thanks' : 'end.plain')}</Txt>;
  else {
    head = (
      <>
        <Txt v="voiceS">{tr('end.plain')}</Txt>
        {!end.noLearn ? <QuietButton label={tr('end.sayFit')} onPress={() => a.volunteerFit()} /> : null}
      </>
    );
  }

  let again: string | null = null;
  if (plan && nextPlan) {
    const ch = endAgainChoice(nextPlan, plan);
    again = ch.kind === 'same' ? tr('end.again.same', { m: ch.minutes })
      : ch.kind === 'dir' ? tr('end.again.dir', { m: ch.minutes, dir: tr(`dir.${ch.dir}` as StrKey) })
        : tr('end.again.next', { m: ch.minutes });
  }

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
      {end.afterTaps ? (end.saved === 'ok' ? <Txt v="label" tone={2}>{tr('end.afterSaved')}</Txt> : null) : (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <GlassButton label={tr('end.after')} onPress={() => a.startAfter()} />
          <Txt v="caption" tone={3}>{tr('end.afterHint')}</Txt>
        </View>
      )}
      {again ? <PrimaryButton label={again} onPress={() => { void a.again(); }} /> : null}
      <QuietButton label={tr('end.newSet')} onPress={() => a.newSet()} />
    </View>
  );
}

export function PlayingScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, steer, tracks, index, playing, bodyState, online, serverDown, momentId } = useApp(useShallow((s) => ({
    momentId: s.set.momentId, phase: s.set.phase, steer: s.set.steer, tracks: s.tracks, index: s.player.index, playing: s.player.playing,
    bodyState: s.bodyState, online: s.online, serverDown: s.serverDown,
  })));
  const track = index >= 0 ? tracks[index] : undefined;
  const ended = phase === 'ended';

  return (
    <ScreenFrame testID="playing">
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr('play.toBoard')} onPress={() => a.go('session')} />
      </View>
      <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
      {track && !ended ? (
        <Pressable testID="track-open" accessibilityRole="button" accessibilityLabel={`${track.title ?? ''} · ${track.artist ?? ''}`}
          onPress={() => a.openSheet({ kind: 'trackfull' })} style={{ minHeight: layout.touchTargetMin, justifyContent: 'center', gap: space.s2 }}>
          <Txt v="title" style={{ textAlign: 'center' }}>{track.title ?? ''}</Txt>
          <Txt v="label" tone={2} style={{ textAlign: 'center' }}>{track.artist ?? ''}</Txt>
        </Pressable>
      ) : null}
      {!ended ? (
        <>
          {/* The transport reads left to right in both languages (previous, play, next), like the media controls of the phone. */}
          <View testID="transport-row" style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'center', gap: space.s16 }}>
            <GlassButton label="‹‹" accessibilityLabel={tr('play.prev')} onPress={() => { void a.previous(); }} />
            {playing
              ? <GlassButton label="II" accessibilityLabel={tr('play.pause')} onPress={() => { void a.pause(); }} />
              : <GlassButton label="▶" accessibilityLabel={tr('play.play')} onPress={() => { void a.resume(); }} />}
            <GlassButton label="››" accessibilityLabel={tr('play.next')} onPress={() => { void a.next(); }} />
          </View>
          {!online ? <Txt v="label" tone={2}>{tr('play.offline')}</Txt> : serverDown ? <Txt v="label" tone={2}>{tr('banner.serverDownPlaying')}</Txt> : null}
          <Txt v="label" tone={2}>{tr('steer.group')}</Txt>
          <View style={{ flexDirection: 'row', gap: space.s12 }}>
            <GlassButton label={tr('steer.softer')} selected={steer.waiting === -1} onPress={() => { void a.steer(-1); }} style={{ flex: 1 }} />
            <GlassButton label={tr('steer.livelier')} selected={steer.waiting === 1} onPress={() => { void a.steer(1); }} style={{ flex: 1 }} />
          </View>
          {steer.now !== 0 && steer.waiting === null ? (
            <Txt v="caption" tone={2} live>{tr(steer.now < 0 ? 'steer.now.softer' : 'steer.now.livelier')}</Txt>
          ) : null}
          <OfferCard />
        </>
      ) : <EndCard />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
        {!ended ? <QuietButton label={tr('play.upNext')} onPress={() => a.openSheet({ kind: 'upnext' })} /> : null}
        {momentId ? <QuietButton label={tr(ended ? 'play.whatWas' : 'play.why')} onPress={() => { void a.openReceipt(momentId, 'playing'); }} /> : null}
      </View>
      {/* RA-3: a quiet way to end the set (not in the prototype; reported to the owner). */}
      {phase === 'playing' ? <QuietButton label={tr('play.endSet')} onPress={() => { void a.endSet('user_stopped'); }} /> : null}
    </ScreenFrame>
  );
}
