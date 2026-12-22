// P2 genesis: the build's progress lines, then the music — or the failure card, which keeps the points and the
// one-time choices (prototype fixB_t1 dev1): "לנסות שוב" (the one primary), "לנגן את הסט האחרון" when there is
// one, "לשמור בלי מוזיקה", "חזרה ללוח". "חזרה" while building cancels the build.
import React from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useT } from '../../../app/AppContext';
import { GlassButton, PrimaryButton, QuietButton, ScreenFrame, Txt } from '../../../app/ui/primitives';
import { Pebble } from '../../../app/ui/Pebble';
import { pebbleFace } from '../../../state/v3/pebbleFace';
import type { BuildFailure } from '../../../state/v3/setMachine';
import type { StrKey } from '../../../i18n/v3/t';

function failureCopy(f: BuildFailure | null, hasLast: boolean): [StrKey, StrKey] {
  if (f === 'offline') return ['gen.fail.offline.title', 'gen.fail.offline.sub'];
  if (f === 'already_playing') return ['gen.fail.busy.title', 'gen.fail.busy.sub'];
  // Designer must-fix 10, RA-1: the set was built and Spotify did not start it.
  if (f === 'no_provider') return ['gen.fail.noProvider.title', 'gen.fail.noProvider.sub'];
  if (f === 'timeout') return ['gen.fail.timeout.title', hasLast ? 'gen.fail.last' : 'gen.fail.first'];
  return ['gen.fail.title', hasLast ? 'gen.fail.last' : 'gen.fail.first'];
}

export function GenesisScreen() {
  const tr = useT();
  const a = useActions();
  const { phase, failure, buildCode, firstRun, lastSetMomentId, taps, orphanSet } = useApp(useShallow((s) => ({
    phase: s.set.phase, failure: s.set.failure, buildCode: s.set.buildCode, firstRun: s.firstRun,
    lastSetMomentId: s.lastSetMomentId, taps: s.taps, orphanSet: s.orphanSet,
  })));
  const face = pebbleFace({ taps, bodyState: null, afterMode: false });

  if (phase === 'failed') {
    const [title, sub] = failureCopy(failure, !!lastSetMomentId);
    return (
      <ScreenFrame testID="genesis-failed">
        <Pebble face={face} size={124} />
        <Txt v="voiceS" live>{tr(title)}</Txt>
        <Txt v="body" tone={2}>{tr(sub)}</Txt>
        <PrimaryButton label={tr('common.tryAgain')} onPress={() => { void a.retryBuild(); }} />
        {failure === 'already_playing' && orphanSet ? <GlassButton label={tr('play.endOther')} onPress={() => { void a.endOrphan(); }} /> : null}
        {failure === 'no_provider' ? <GlassButton label={tr('play.openSpotify')} onPress={() => { void a.spotifyOpenApp(); }} /> : null}
        {lastSetMomentId ? <GlassButton label={tr('gen.playLast')} onPress={() => { void a.playLastSet(); }} /> : null}
        <GlassButton label={tr('gen.saveNoMusic')} onPress={() => { void a.saveWithoutMusic(); }} />
        <QuietButton label={tr('gen.backToBoard')} onPress={() => a.backToBoard()} />
      </ScreenFrame>
    );
  }

  const line: StrKey = phase === 'ready' ? 'gen.2' : buildCode ? 'gen.1' : firstRun ? 'gen.first.0' : 'gen.0';
  return (
    <ScreenFrame testID="genesis">
      <View style={{ alignItems: 'flex-start' }}>
        <QuietButton label={tr('common.back')} onPress={() => a.back()} />
      </View>
      <Pebble face={face} size={124} />
      <Txt v="voiceS" live style={{ textAlign: 'center' }}>{tr(line)}</Txt>
    </ScreenFrame>
  );
}
