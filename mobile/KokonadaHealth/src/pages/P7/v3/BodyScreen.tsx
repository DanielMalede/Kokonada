// P7 "גוף" (V.body): the body-state word as an estimate with its source and age (DEC-207; never an emotion word),
// the resting heart rate (Garmin Connect is display only, DEC-211), refresh, and the states without a grant. No HRV
// and no sleep (DEC-212). The estimate notice (DEC-216) sits with the word, and the screen says Kokonada is not a
// medical device. Without a current consent nothing is asked of the server and nothing is kept.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useApp, useActions, useAppStore, useT } from '../../../app/AppContext';
import { GlassButton, Notice, PrimaryButton, ScreenFrame, Txt, useUi } from '../../../app/ui/primitives';
import { Pebble } from '../../../app/ui/Pebble';
import { aiNoticeKeys, pebbleFace } from '../../../state/v3/pebbleFace';
import { rgba, space, spacing, stroke } from '../../../app/theme/pebble';
import type { PulseStateV3 } from '../../../net/wire';
import type { StrKey } from '../../../i18n/v3/t';

const MIN = 60_000;
const HOUR = 60 * MIN;

/** How old the reading is, in the words of the screen, and whether it is too old to call current. */
function ageOf(sampleAt: string | null, now: number): { when: { key: StrKey; n?: number } | null; old: boolean } {
  if (!sampleAt) return { when: null, old: false };
  const ms = Math.max(0, now - new Date(sampleAt).getTime());
  if (Number.isNaN(ms)) return { when: null, old: false };
  if (ms >= 24 * HOUR) return { when: { key: 'bodyScr.age.day' }, old: true };
  if (ms >= HOUR) return { when: { key: 'bodyScr.age.hours', n: Math.floor(ms / HOUR) }, old: false };
  if (ms >= MIN) return { when: { key: 'bodyScr.age.min', n: Math.floor(ms / MIN) }, old: false };
  return { when: { key: 'bodyScr.age.now' }, old: false };
}

function Reading({ data }: { data: PulseStateV3 }) {
  const tr = useT();
  const { c } = useUi();
  const word = data.body.bodyState;
  const { when, old } = ageOf(data.body.sampleAt, Date.now());
  const live = data.body.source === 'ble_strap' && when?.key === 'bodyScr.age.now';
  const rest = data.restingHr;
  return (
    <View style={{ gap: space.s12 }}>
      {word ? (
        <View style={{ gap: space.s4 }}>
          <Txt v="voiceL">{tr(`body.${word}` as StrKey)}</Txt>
          <Txt v="label" tone={2}>{tr('bodyScr.estimate')}{data.body.source ? ` · ${tr(`bodyScr.source.${data.body.source}` as StrKey)}` : ''}</Txt>
          {live ? <Txt v="caption" tone={2} live>{tr('bodyScr.live')}</Txt>
            : old ? <Txt v="caption" tone={2}>{tr('bodyScr.old')}</Txt>
              : when ? <Txt v="caption" tone={2}>{tr('bodyScr.updated', { when: tr(when.key, when.n === undefined ? undefined : { n: when.n }) })}</Txt> : null}
        </View>
      ) : <Txt v="voiceS" tone={2}>{tr('bodyScr.noReading')}</Txt>}
      {rest ? (
        <View style={{ gap: space.s4, paddingTop: space.s12, borderTopWidth: stroke.hairline, borderColor: rgba(c.hairline) }}>
          <Txt v="label" tone={2}>{tr('bodyScr.restHr')}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s8 }}>
            <Txt v="voiceM">{String(rest.bpm)}</Txt>
            <Txt v="label" tone={2}>{tr('bodyScr.bpm')}</Txt>
          </View>
          <Txt v="caption" tone={2}>{tr(`bodyScr.source.${rest.source}` as StrKey)}</Txt>
          {rest.source === 'garmin_connect' ? <Txt v="caption" tone={2}>{tr('bodyScr.garmin')}</Txt> : null}
        </View>
      ) : null}
    </View>
  );
}

export function BodyScreen() {
  const tr = useT();
  const a = useActions();
  const store = useAppStore();
  const { consent, wdPending, pulse, lost } = useApp(useShallow((s) => ({
    consent: !!s.grantId, wdPending: !!s.withdrawPending, pulse: s.pulse, lost: s.device.hcLost,
  })));
  const word = pulse.data?.body.bodyState ?? null;
  const [done, setDone] = useState(false);
  const loading = pulse.state === 'loading';

  const refresh = async () => {
    setDone(false);
    await a.refreshPulse();
    if (store.getState().pulse.state === 'ready') setDone(true);
  };

  if (!consent) {
    return (
      <ScreenFrame testID="body">
        <Txt v="voiceM">{tr('bodyScr.title')}</Txt>
        <Pebble face={pebbleFace({ taps: [], bodyState: null, afterMode: false })} size={96} />
        <Txt v="voiceS">{tr('bodyScr.emptyTitle')}</Txt>
        <Txt v="body" tone={2}>{tr('bodyScr.empty')}</Txt>
        {wdPending ? <Txt v="body" tone={2} live>{tr('bodyScr.wdPending')}</Txt> : <PrimaryButton label={tr('bodyScr.connect')} onPress={() => a.openConsent('body')} />}
        <Notice text={tr('bodyScr.notMedical')} />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame testID="body">
      <Txt v="voiceM">{tr('bodyScr.title')}</Txt>
      <Pebble face={pebbleFace({ taps: [], bodyState: word, afterMode: false })} size={96} />
      {pulse.data ? <Reading data={pulse.data} /> : pulse.state === 'loading' ? <Txt v="body" tone={2} live>{tr('bodyScr.syncing')}</Txt> : <Txt v="voiceS" tone={2}>{tr('bodyScr.noReading')}</Txt>}
      {pulse.state === 'error' ? <Txt v="label" live>{tr('bodyScr.error')}</Txt> : null}
      {done && pulse.state === 'ready' ? <Txt v="label" tone={2} live>{tr('bodyScr.updatedDone')}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: space.s8, flexWrap: 'wrap' }}>
        <GlassButton label={tr(loading ? 'bodyScr.syncing' : 'bodyScr.refresh')} disabled={loading} onPress={() => { void refresh(); }} />
      </View>
      {lost ? (
        <View style={{ gap: spacing.dialog.gap, alignItems: 'flex-start' }}>
          <Txt v="body" tone={2}>{tr('bodyScr.hcGone')}</Txt>
          <GlassButton label={tr('bodyScr.allowAgain')} onPress={() => { void a.hcLink(); }} />
        </View>
      ) : null}
      <Notice text={aiNoticeKeys(word).map((k) => tr(k)).join(' ')} />
      <Notice text={tr('bodyScr.notMedical')} />
    </ScreenFrame>
  );
}
