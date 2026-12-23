// P2 the board: the pebble, the plate (up to three points), the AI notice — with the body sentence only while
// body data is live (DEC-216) — and the one primary button, which appears only after a tap. Body data before a
// tap sets only the colour and a body word marked as an estimate; a mood word appears only after the user's own
// tap (DEC-207). "התאם לגוף" (BE-414) is not here: it has no contract yet and stays hidden.
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { PebbleSpace, Plate } from '../../../app/ui/Pebble';
import { aiNoticeKeys, pebbleFace, sectorOf } from '../../../state/v3/pebbleFace';
import type { StrKey } from '../../../i18n/v3/t';
import { layout, space } from '../../../app/theme/pebble';

export function SessionScreen() {
  const tr = useT();
  const a = useActions();
  const { taps, bodyState, afterMode, online, serverDown, nextPlan, phase } = useApp(useShallow((s) => ({
    taps: s.taps, bodyState: s.bodyState, afterMode: s.afterMode, online: s.online, serverDown: s.serverDown,
    nextPlan: s.nextPlan, phase: s.set.phase,
  })));
  const face = pebbleFace({ taps, bodyState, afterMode });
  const title: StrKey = afterMode ? 'session.title.after' : taps.length ? 'session.title.now' : face.kind === 'body' ? 'session.title.body' : 'session.title.how';
  const hint: StrKey | null = afterMode ? 'session.hint.after' : taps.length ? null : face.kind === 'body' ? 'session.hint.body' : 'session.hint.empty';
  const reachable = online && !serverDown;
  const canBuild = reachable && !!nextPlan && phase !== 'building' && phase !== 'playing';
  const last = taps[taps.length - 1];

  let primary: { label: StrKey; onPress: () => void } | null = null;
  if (taps.length) {
    if (afterMode) primary = { label: 'session.saveWithMoment', onPress: () => { void a.saveAfter(); } };
    else if (canBuild) primary = { label: 'session.make', onPress: () => { void a.makeSet(); } };
    else primary = { label: 'session.saveMoment', onPress: () => { void a.saveMoment(); } };
  }

  return (
    // N2: the surface draws the pebble fixed to the window, so the band down to the pebble (and the plate on it) does not
    // scroll; only what is under the pebble scrolls, in a ScrollView bounded by the band and the pinned footer.
    <ScreenFrame testID="session" scroll={false} footer={primary ? <PrimaryButton label={tr(primary.label)} onPress={primary.onPress} /> : null}>
      <Notice text={aiNoticeKeys(bodyState).map((k) => tr(k)).join(' ')} />
      <Txt v="voiceM" live>{tr(title)}</Txt>
      {/* The rim labels name the board's physical sides (a right tap means pleasant): left to right in both languages. */}
      <View testID="rim-row" style={{ direction: 'ltr', flexDirection: 'row', justifyContent: 'space-between' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Txt v="caption" tone={3}>{tr('rim.left')}</Txt>
        <Txt v="caption" tone={3}>{tr('rim.up')}</Txt>
        <Txt v="caption" tone={3}>{tr('rim.right')}</Txt>
      </View>
      {/* The surface draws the pebble here (SCN.session, radius 124); the plate lies on it: touching the pebble marks a point. */}
      <PebbleSpace fallback={<Plate taps={taps} onTap={(p) => a.tapPlate(p)} label={tr('session.plateLabel', { n: taps.length })} />}>
        {({ cx, cy, r }) => {
          const size = plateSizeFor(r);
          return (
            <View style={{ position: 'absolute', direction: 'ltr', left: cx - size / 2, top: cy - size / 2 }}>
              <Plate taps={taps} onTap={(p) => a.tapPlate(p)} label={tr('session.plateLabel', { n: taps.length })} size={size} />
            </View>
          );
        }}
      </PebbleSpace>
      <ScrollView testID="session-below" style={{ flex: 1 }} contentContainerStyle={{ gap: layout.gap }} keyboardShouldPersistTaps="handled">
        <Txt v="caption" tone={3} style={{ textAlign: 'center' }}>{tr('rim.down')}</Txt>
        <View style={{ alignItems: 'center', gap: space.s4 }}>
          {face.kind === 'mood' ? (
            <>
              <Txt v="voiceS">{tr(`mood.${face.anchor}` as StrKey)}</Txt>
              {last ? <Txt v="label" tone={2}>{tr(`sect.${sectorOf(last)}` as StrKey)}</Txt> : null}
              <Txt v="caption" tone={3}>{tr('session.plateCount', { n: taps.length })}</Txt>
            </>
          ) : face.kind === 'body' ? (
            <>
              <Txt v="voiceS">{tr(`body.${face.bodyState}` as StrKey)}</Txt>
              <Txt v="caption" tone={3}>{tr('session.plateBody')}</Txt>
            </>
          ) : null}
        </View>
        {hint ? <Txt v="label" tone={2}>{tr(hint)}</Txt> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }}>
          <GlassButton label={tr('session.pick')} onPress={() => a.openSheet({ kind: 'pick' })} />
          {taps.length ? <QuietButton label={tr('session.undo')} onPress={() => a.undo()} /> : null}
          {taps.length ? <QuietButton label={tr('session.clear')} onPress={() => a.clear()} /> : null}
          {!afterMode ? <GlassButton label={tr('session.context')} onPress={() => a.openSheet({ kind: 'context' })} /> : null}
          {!afterMode && nextPlan ? (
            <GlassButton label={tr('session.planPill', { m: nextPlan.persistent.setLenMin })} accessibilityLabel={tr('session.planPillLabel')}
              onPress={() => a.openSheet({ kind: 'setplan' })} />
          ) : null}
        </View>
        {taps.length && !afterMode && !online ? <Txt v="label" tone={2}>{tr('session.offlineNote')}</Txt> : null}
        {taps.length && !afterMode && online && serverDown ? <Txt v="label" tone={2}>{tr('session.serverNote')}</Txt> : null}
      </ScrollView>
    </ScreenFrame>
  );
}

/** The plate is the pebble's size, inside the contract's 220..236 (layout.plate). */
export function plateSizeFor(pebbleR: number): number {
  return Math.min(layout.plateMax, Math.max(layout.plateMin, 2 * pebbleR));
}
